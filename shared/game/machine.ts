import { isValidAvatar } from '../avatars/catalog';
import { findCard } from '../cards/catalog';
import {
  createCardState,
  dealForNextQuestion,
  discardHand,
  drawCards,
  HAND_RULES,
  shuffle,
  takeFromHand,
  type Random,
} from './cards';
import { findBankQuestion } from '../questions/catalog';
import { planTrim } from '../questions/target';
import { LIMITS } from './limits';
import { PODIUM_CUES } from './podium';
import { computeRanking } from './ranking';
import { votesWithTopBonus } from './scoring';
import { PACK_IDS } from '../questions/packs';
import {
  activePlayers,
  currentQuestion,
  eligibleVoters,
  findPlayer,
  isLastQuestion,
  playersWhoAnswered,
  playersWhoVoted,
  seatedPlayers,
  playsQuestion,
  voteTargets,
} from './rules';
import {
  ANSWER_GRACE_MS,
  EARLY_ANSWER_TOLERANCE_MS,
  isValidAnswerTimeLimit,
  QUESTION_INTRO_MAX_MS,
  QUESTION_INTRO_MS,
  RESULT_HIGHLIGHT_MS,
} from './timing';
import { cleanMultilineText, cleanText, nameKey, textLength } from './text';
import type {
  Actor,
  Command,
  GameError,
  GameErrorCode,
  GameMode,
  GameSettings,
  GameState,
  MissedReason,
  NightEntry,
  NightScore,
  Player,
  Phase,
  Question,
  QuestionInput,
  QuestionKind,
  Result,
  ThemeId,
} from './types';

/*
 * Máquina de estados da partida. Funções puras: recebem um estado e devolvem
 * um estado novo (ou um erro), sem tocar em rede, relógio ou aleatoriedade.
 * Identificadores e horário chegam prontos de quem chama (o servidor).
 */

export const DEFAULT_SETTINGS: GameSettings = {
  maxPlayers: LIMITS.defaultMaxPlayers,
  autoAdvance: false,
  allowEditAnswer: false,
  answerTimeLimitSec: null,
  votingTiming: 'end',
  cardRating: 'normal',
  resetHandEachQuestion: false,
  handResetLimit: 1,
  anonymousAnswers: false,
  anonymousVotes: false,
  allowSelfVote: true,
  allowOwnAnswerVote: false,
  shuffleOrder: 'off',
  questionTarget: null,
  theme: 'notebook',
  hostPlays: false,
  packs: [],
};

export const THEMES: readonly ThemeId[] = ['notebook', 'chalkboard', 'kraft', 'blueprint'];

/** Placar da noite vazio (sala nova ou noite zerada). */
export function emptyNight(countedRound = 0): NightScore {
  return { matches: 0, countedRound, entries: [] };
}

export const GAME_MODES: readonly GameMode[] = ['classic', 'likely', 'cards', 'custom'];
export const QUESTION_KINDS: readonly QuestionKind[] = ['write', 'cards', 'vote'];

/** Tipo fixo das perguntas de cada modo (o Personalizado não tem: cada pergunta tem o seu). */
export function kindForMode(mode: GameMode): QuestionKind | null {
  if (mode === 'classic') return 'write';
  if (mode === 'cards') return 'cards';
  if (mode === 'likely') return 'vote';
  return null;
}

const BANK_ID = /^[wcv][na]\d{3}$/;

/**
 * Confere e normaliza uma pergunta: texto, tipo (o do modo, fora do Personalizado),
 * classificação e, se veio do banco, o identificador dele.
 */
function normalizeQuestion(
  mode: GameMode,
  id: string,
  input: QuestionInput,
): { question: Question } | { error: GameError } {
  const text = validateText(input.text, LIMITS.questionMaxLength, 'A pergunta', true);
  if ('error' in text) return text;
  const fixed = kindForMode(mode);
  const kind = fixed ?? input.kind;
  if (!kind || !QUESTION_KINDS.includes(kind)) {
    return { error: error('invalid_input', 'Escolha o tipo da pergunta.') };
  }
  const rating = input.rating ?? 'normal';
  if (rating !== 'normal' && rating !== 'adult') {
    return { error: error('invalid_input', 'Classificação da pergunta inválida.') };
  }
  if (input.bankId !== undefined) {
    // Pergunta do banco: o texto, o tipo e a classificação têm de ser os originais.
    const original = BANK_ID.test(input.bankId) ? findBankQuestion(input.bankId) : undefined;
    if (!original) return { error: error('invalid_input', 'Pergunta do banco inválida.') };
    if (original.text !== text.text || original.kind !== kind || original.rating !== rating) {
      return {
        error: error(
          'invalid_input',
          `A pergunta do banco "${original.text}" foi alterada. Perguntas do banco não podem ser editadas.`,
        ),
      };
    }
  }
  return {
    question: {
      id,
      text: text.text,
      kind,
      rating,
      ...(input.bankId !== undefined ? { bankId: input.bankId } : {}),
    },
  };
}

const REVEAL_ID_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/** Identificador curto e sorteado de uma resposta (não revela quem a escreveu). */
function newRevealId(random: Random, taken: ReadonlySet<string | undefined>): string {
  for (;;) {
    let id = 'r';
    for (let i = 0; i < 10; i += 1) {
      id += REVEAL_ID_ALPHABET[Math.floor(random() * REVEAL_ID_ALPHABET.length)] ?? '0';
    }
    if (!taken.has(id)) return id;
  }
}

const HOST_COMMANDS: ReadonlySet<Command['type']> = new Set([
  'add_question',
  'edit_question',
  'remove_question',
  'move_question',
  'update_settings',
  'kick_player',
  'start_game',
  'close_question',
  'start_reveal',
  'open_voting',
  'close_voting',
  'next_reveal',
  'view_question',
  'show_ranking',
  'show_podium',
  'finish_game',
  'restart_game',
  'reset_night',
]);

const PLAYER_COMMANDS: ReadonlySet<Command['type']> = new Set([
  'update_avatar',
  'leave',
  'submit_answer',
  'cast_vote',
  'reset_hand',
]);

/** Fases da partida em andamento (depois do lobby e antes do pódio). */
const PLAYING_PHASES: ReadonlySet<Phase> = new Set([
  'answering',
  'answers_closed',
  'revealing',
  'voting',
  'vote_closed',
]);

/** Fases em que o administrador pode rever perguntas anteriores (fora da votação aberta). */
const BROWSE_PHASES: ReadonlySet<Phase> = new Set(['revealing', 'vote_closed']);
const RESULT_PHASES: ReadonlySet<Phase> = new Set(['podium', 'ranking', 'finished']);

function error(code: GameErrorCode, message: string): GameError {
  return { code, message };
}

const WRONG_PHASE = error('wrong_phase', 'Isso não pode ser feito nesta fase da partida.');

function validateText(
  input: unknown,
  maxLength: number,
  what: string,
  multiline = false,
): { text: string } | { error: GameError } {
  if (typeof input !== 'string') return { error: error('invalid_input', `${what} inválido.`) };
  const text = multiline ? cleanMultilineText(input) : cleanText(input);
  if (text.length === 0) return { error: error('invalid_input', `${what} não pode ficar vazio.`) };
  if (textLength(text) > maxLength) {
    return { error: error('invalid_input', `${what} pode ter no máximo ${maxLength} caracteres.`) };
  }
  return { text };
}

function validateSettings(settings: GameSettings, currentPlayers = 0): GameError | null {
  const { maxPlayers, autoAdvance, allowEditAnswer } = settings;
  if (
    !Number.isInteger(maxPlayers) ||
    maxPlayers < LIMITS.minPlayers ||
    maxPlayers > LIMITS.maxPlayersCap
  ) {
    return error(
      'invalid_input',
      `O limite de jogadores deve ficar entre ${LIMITS.minPlayers} e ${LIMITS.maxPlayersCap}.`,
    );
  }
  if (maxPlayers < currentPlayers) {
    return error('invalid_input', `Já há ${currentPlayers} jogadores na sala.`);
  }
  if (typeof autoAdvance !== 'boolean' || typeof allowEditAnswer !== 'boolean') {
    return error('invalid_input', 'Configuração inválida.');
  }
  if (!isValidAnswerTimeLimit(settings.answerTimeLimitSec)) {
    return error('invalid_input', 'Tempo para responder inválido.');
  }
  if (settings.votingTiming !== 'end' && settings.votingTiming !== 'each') {
    return error('invalid_input', 'Momento da votação inválido.');
  }
  if (settings.cardRating !== 'normal' && settings.cardRating !== 'adult') {
    return error('invalid_input', 'Modalidade das cartas inválida.');
  }
  if (
    typeof settings.resetHandEachQuestion !== 'boolean' ||
    typeof settings.anonymousAnswers !== 'boolean' ||
    typeof settings.anonymousVotes !== 'boolean'
  ) {
    return error('invalid_input', 'Configuração inválida.');
  }
  const limit = settings.handResetLimit;
  if (limit !== null && !(Number.isInteger(limit) && limit >= 0 && limit <= 3)) {
    return error('invalid_input', 'Limite de reinicialização da mão inválido.');
  }
  if (
    typeof settings.allowSelfVote !== 'boolean' ||
    typeof settings.allowOwnAnswerVote !== 'boolean'
  ) {
    return error('invalid_input', 'Configuração de votação inválida.');
  }
  if (!['off', 'bank', 'all'].includes(settings.shuffleOrder)) {
    return error('invalid_input', 'Opção de embaralhar inválida.');
  }
  if (!THEMES.includes(settings.theme)) return error('invalid_input', 'Tema inválido.');
  if (typeof settings.hostPlays !== 'boolean') {
    return error('invalid_input', 'Configuração inválida.');
  }
  if (
    !Array.isArray(settings.packs) ||
    settings.packs.some((pack) => !PACK_IDS.includes(pack)) ||
    new Set(settings.packs).size !== settings.packs.length
  ) {
    return error('invalid_input', 'Pacotes de perguntas inválidos.');
  }
  const target = settings.questionTarget;
  if (
    target !== null &&
    !(Number.isInteger(target) && target >= 1 && target <= LIMITS.maxQuestions)
  ) {
    return error(
      'invalid_input',
      `A quantidade de perguntas deve ficar entre 1 e ${LIMITS.maxQuestions}.`,
    );
  }
  return null;
}

/** A lista nunca passa da quantidade desejada (quando há uma). */
function checkTarget(count: number, target: number | null): GameError | null {
  if (target === null || count <= target) return null;
  return error(
    'too_many_questions',
    `A sala tem ${count} perguntas, mais do que a quantidade desejada (${target}). Tire perguntas ou aumente a quantidade.`,
  );
}

export interface CreateGameInput {
  roomCode: string;
  roomName: string;
  hostName: string;
  /** Perguntas com identificador; o tipo só é obrigatório no Personalizado. */
  questions: Array<{ id: string } & QuestionInput>;
  /** Modo de jogo; o padrão é o tradicional. */
  mode?: GameMode;
  settings?: Partial<GameSettings>;
  /** Duração da abertura de cada pergunta; o padrão é QUESTION_INTRO_MS. */
  questionIntroMs?: number;
  now: number;
}

/** Cria a partida já no lobby, pronta para receber jogadores. */
export function createGame(input: CreateGameInput): Result<GameState> {
  const roomName = validateText(input.roomName, LIMITS.roomNameMaxLength, 'O nome da sala');
  if ('error' in roomName) return { ok: false, error: roomName.error };
  const hostName = validateText(input.hostName, LIMITS.playerNameMaxLength, 'O seu nome');
  if ('error' in hostName) return { ok: false, error: hostName.error };

  if (input.questions.length === 0) {
    return { ok: false, error: error('no_questions', 'Adicione pelo menos uma pergunta.') };
  }
  if (input.questions.length > LIMITS.maxQuestions) {
    return {
      ok: false,
      error: error('too_many_questions', `O limite é de ${LIMITS.maxQuestions} perguntas.`),
    };
  }

  const mode = input.mode ?? 'classic';
  if (!GAME_MODES.includes(mode))
    return { ok: false, error: error('invalid_input', 'Modo inválido.') };

  const questions: Question[] = [];
  const ids = new Set<string>();
  for (const item of input.questions) {
    const normalized = normalizeQuestion(mode, item.id, item);
    if ('error' in normalized) return { ok: false, error: normalized.error };
    if (ids.has(item.id)) {
      return { ok: false, error: error('invalid_input', 'Perguntas com identificador repetido.') };
    }
    ids.add(item.id);
    const bank = normalized.question.bankId;
    if (bank !== undefined && questions.some((question) => question.bankId === bank)) {
      return {
        ok: false,
        error: error('invalid_input', 'Essa pergunta do banco já está na lista.'),
      };
    }
    questions.push(normalized.question);
  }

  const settings: GameSettings = { ...DEFAULT_SETTINGS, ...input.settings };
  const settingsError = validateSettings(settings);
  if (settingsError) return { ok: false, error: settingsError };
  const targetError = checkTarget(questions.length, settings.questionTarget);
  if (targetError) return { ok: false, error: targetError };

  return {
    ok: true,
    value: {
      mode,
      roomCode: input.roomCode,
      roomName: roomName.text,
      hostName: hostName.text,
      settings,
      questions,
      players: [],
      phase: 'lobby',
      questionIndex: 0,
      viewIndex: 0,
      answers: {},
      votes: {},
      phaseStartedAt: input.now,
      questionIntroMs: Math.min(
        QUESTION_INTRO_MAX_MS,
        Math.max(0, Math.round(input.questionIntroMs ?? QUESTION_INTRO_MS)),
      ),
      answerWindow: null,
      cards: null,
      round: 0,
      openedAt: {},
      throwTally: {},
      night: emptyNight(),
      version: 1,
      createdAt: input.now,
      updatedAt: input.now,
    },
  };
}

function checkPermission(state: GameState, actor: Actor, command: Command): GameError | null {
  const denied = error('forbidden', 'Você não tem permissão para fazer isso.');

  if (HOST_COMMANDS.has(command.type)) return actor.role === 'host' ? null : denied;
  if (command.type === 'join') return actor.role === 'guest' ? null : denied;
  if (
    command.type === 'set_connection' ||
    command.type === 'expire_question' ||
    command.type === 'advance_after_result' ||
    command.type === 'tally_throws'
  ) {
    return actor.role === 'system' ? null : denied;
  }
  if (PLAYER_COMMANDS.has(command.type)) {
    if (actor.role !== 'player') return denied;
    const player = findPlayer(state, actor.playerId);
    // Quem espera a próxima pergunta só pode sair: ainda não joga nada.
    if (player?.status === 'waiting') return command.type === 'leave' ? null : denied;
    if (!player || player.status !== 'active') return denied;
    return null;
  }
  return denied;
}

/**
 * Abre a pergunta atual: a contagem começa depois da abertura. No modo cards, a partir da
 * segunda pergunta, as mãos são renovadas (ou recebem cartas novas) aqui.
 */
function openQuestion(draft: GameState, now: number, random: Random): void {
  draft.phase = 'answering';
  draft.viewIndex = draft.questionIndex;
  const opensAt = now + draft.questionIntroMs;
  const limit = draft.settings.answerTimeLimitSec;
  draft.answerWindow = { opensAt, deadline: limit === null ? null : opensAt + limit * 1_000 };
  const opening = currentQuestion(draft);
  if (opening) draft.openedAt[opening.id] = opensAt;
  // A mão recebe cartas novas em cada pergunta de cartas depois da primeira (no Personalizado,
  // as perguntas de outros tipos não mexem na mão).
  const question = currentQuestion(draft);
  const earlierCards = draft.questions
    .slice(0, draft.questionIndex)
    .some((item) => item.kind === 'cards');
  if (draft.cards && question?.kind === 'cards' && earlierCards) {
    dealForNextQuestion(
      draft.cards,
      activePlayers(draft).map((player) => player.id),
      draft.settings.resetHandEachQuestion,
      random,
    );
  }
  admitWaiting(draft, random);
}

/**
 * Quem chegou com a partida em andamento entra aqui, no começo de uma pergunta: passa a
 * jogar a partir dela e, se a partida tem cartas, recebe uma mão nova do monte (sem repetir
 * nenhuma carta que esteja em outra mão).
 */
function admitWaiting(draft: GameState, random: Random): void {
  for (const player of draft.players) {
    if (player.status !== 'waiting') continue;
    player.status = 'active';
    player.firstQuestion = draft.questionIndex;
    if (draft.cards) drawCards(draft.cards, player.id, HAND_RULES.start, random);
  }
}

/**
 * Pontos de quem saiu por conta própria antes do pódio: os votos que já tinha recebido, pela
 * mesma regra da partida. O ranking da partida não muda; isto só vale para o placar da noite.
 */
function pointsOfLeavers(draft: GameState): Array<{ player: Player; points: number }> {
  const leavers = draft.players.filter((player) => player.status === 'left');
  if (leavers.length === 0) return [];
  const scores = votesWithTopBonus({
    ...draft,
    players: draft.players.map((player) =>
      player.status === 'left' ? { ...player, status: 'active' as const } : player,
    ),
  });
  return leavers.map((player) => ({ player, points: scores.get(player.id)?.points ?? 0 }));
}

/** Soma a partida que acabou de chegar ao pódio no placar da noite (uma vez por partida). */
function addToNight(draft: GameState): void {
  if (draft.round === 0 || draft.night.countedRound === draft.round) return;
  const night = draft.night;
  // Uma linha por pessoa: quem saiu e voltou na mesma partida tem dois jogadores nela.
  const people = new Map<string, { player: Player; points: number }>();
  const add = (player: Player, points: number) => {
    const known = people.get(player.personId);
    people.set(player.personId, { player, points: points + (known?.points ?? 0) });
  };
  for (const { player, points } of pointsOfLeavers(draft)) add(player, points);
  for (const entry of computeRanking(draft)) {
    const player = findPlayer(draft, entry.playerId);
    if (player) add(player, entry.points);
  }
  for (const [personId, { player, points }] of people) {
    // Quem voltou e ainda espera a próxima partida já é o dono da linha.
    const current = seatedPlayers(draft).find((item) => item.personId === personId) ?? player;
    const existing = night.entries.find((item) => item.key === personId);
    if (existing) {
      existing.points += points;
      existing.matches += 1;
      claimNightEntry(existing, current);
    } else {
      night.entries.push({
        key: personId,
        playerId: current.id,
        name: current.name,
        avatar: { ...current.avatar },
        points,
        matches: 1,
      });
    }
  }
  night.matches += 1;
  night.countedRound = draft.round;
}

/** A linha do placar passa a mostrar o jogador atual da pessoa (id, apelido e personagem). */
function claimNightEntry(entry: NightEntry, player: Player): void {
  entry.playerId = player.id;
  entry.name = player.name;
  entry.avatar = { ...player.avatar };
}

/**
 * Fase em que uma pergunta chega à tela depois das respostas. Nas de votação, a escolha já foi
 * o voto: vai direto ao resultado. Nas de escrita e de cartas, as respostas aparecem com a
 * votação já aberta (sem a etapa de só ler); sem ninguém para votar, vai ao resultado.
 */
function resultPhaseFor(draft: GameState): Phase {
  const question = currentQuestion(draft);
  if (!question || question.kind === 'vote') return 'vote_closed';
  return eligibleVoters(draft, question.id).length > 0 ? 'voting' : 'vote_closed';
}

/**
 * Embaralha a ordem das perguntas conforme a configuração. Com "bank", as perguntas escritas
 * pelo administrador ficam nas posições delas e só as do banco trocam de lugar entre si.
 */
function shuffleQuestions(draft: GameState, random: Random): void {
  const mode = draft.settings.shuffleOrder;
  if (mode === 'all') {
    draft.questions = shuffle(draft.questions, random);
    return;
  }
  if (mode === 'bank') {
    const slots = draft.questions
      .map((question, index) => (question.bankId !== undefined ? index : -1))
      .filter((index) => index >= 0);
    const mixed = shuffle(
      slots.map((index) => draft.questions[index]!),
      random,
    );
    const next = [...draft.questions];
    slots.forEach((slot, position) => {
      next[slot] = mixed[position]!;
    });
    draft.questions = next;
  }
}

/**
 * Depois do resultado de uma pergunta: segue para a próxima pergunta (votação a cada
 * pergunta), para o próximo resultado (votação no final) ou, na última, para o pódio.
 */
function advanceFromResult(draft: GameState, now: number, random: Random): void {
  if (isLastQuestion(draft)) {
    draft.phase = 'podium';
    return;
  }
  draft.questionIndex += 1;
  draft.viewIndex = draft.questionIndex;
  if (draft.settings.votingTiming === 'each') {
    openQuestion(draft, now, random);
  } else {
    draft.phase = resultPhaseFor(draft);
  }
}

/**
 * Fecha a pergunta atual: quem não respondeu fica registrado como "sem resposta", com o
 * motivo (tempo esgotado, sem conexão ou pergunta fechada pelo administrador).
 */
function closeQuestion(
  draft: GameState,
  now: number,
  cause: 'timeout' | 'closed',
  random: Random,
): void {
  const question = currentQuestion(draft);
  if (question) {
    const answers = (draft.answers[question.id] ??= {});
    for (const player of activePlayers(draft)) {
      const missedReason: MissedReason = player.connected ? cause : 'disconnected';
      answers[player.id] ??= {
        playerId: player.id,
        text: null,
        status: 'missed',
        missedReason,
        at: now,
      };
    }
    // As cartas jogadas na mesa vão para o descarte quando a pergunta fecha.
    if (draft.cards) {
      for (const answer of Object.values(answers)) {
        if (answer.cardId) draft.cards.discard.push(answer.cardId);
      }
    }
  }

  draft.answerWindow = null;
  if (draft.settings.votingTiming === 'each') {
    draft.viewIndex = draft.questionIndex;
    draft.phase = resultPhaseFor(draft);
  } else if (isLastQuestion(draft)) {
    draft.phase = 'answers_closed';
  } else {
    draft.questionIndex += 1;
    openQuestion(draft, now, random);
  }
}

/** Avança sozinho quando todos já responderam ou votaram. */
function checkAutoProgress(draft: GameState, now: number, random: Random): void {
  const question = currentQuestion(draft);
  if (!question) return;

  if (draft.phase === 'answering' && draft.settings.autoAdvance) {
    const everyoneAnswered =
      playersWhoAnswered(draft, question.id).length === activePlayers(draft).length;
    if (everyoneAnswered) closeQuestion(draft, now, 'closed', random);
    return;
  }

  if (draft.phase === 'voting') {
    const everyoneVoted =
      playersWhoVoted(draft, question.id).length === eligibleVoters(draft, question.id).length;
    if (everyoneVoted) draft.phase = 'vote_closed';
  }
}

function removePlayer(draft: GameState, playerId: string): void {
  draft.players = draft.players.filter((player) => player.id !== playerId);
}

/** Quem sai no meio da partida devolve a mão ao descarte. */
function releaseHand(draft: GameState, playerId: string): void {
  if (draft.cards) discardHand(draft.cards, playerId);
}

function run(
  draft: GameState,
  actor: Actor,
  command: Command,
  now: number,
  random: Random,
): GameError | null {
  const actorId = actor.role === 'player' ? actor.playerId : null;

  switch (command.type) {
    case 'add_question': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      if (draft.questions.length >= LIMITS.maxQuestions) {
        return error('too_many_questions', `O limite é de ${LIMITS.maxQuestions} perguntas.`);
      }
      const target = draft.settings.questionTarget;
      if (target !== null && draft.questions.length >= target) {
        return error(
          'too_many_questions',
          `A sala já tem as ${target} perguntas desejadas. Aumente a quantidade desejada para adicionar mais.`,
        );
      }
      if (draft.questions.some((question) => question.id === command.questionId)) {
        return error('invalid_input', 'Essa pergunta já existe.');
      }
      if (
        command.bankId !== undefined &&
        draft.questions.some((question) => question.bankId === command.bankId)
      ) {
        return error('invalid_input', 'Essa pergunta do banco já está na lista.');
      }
      const normalized = normalizeQuestion(draft.mode, command.questionId, command);
      if ('error' in normalized) return normalized.error;
      draft.questions.push(normalized.question);
      return null;
    }

    case 'edit_question': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      const index = draft.questions.findIndex((item) => item.id === command.questionId);
      const question = draft.questions[index];
      if (!question) return error('not_found', 'Pergunta não encontrada.');
      // O texto das perguntas do banco é fixo; elas só podem mudar de lugar ou sair da lista.
      if (question.bankId !== undefined) {
        return error(
          'invalid_input',
          'Perguntas do banco não podem ser editadas. Você pode mudar a ordem ou tirá-las da lista.',
        );
      }
      const normalized = normalizeQuestion(draft.mode, question.id, {
        text: command.text,
        kind: command.kind ?? question.kind,
        rating: command.rating ?? question.rating,
      });
      if ('error' in normalized) return normalized.error;
      draft.questions[index] = normalized.question;
      return null;
    }

    case 'remove_question': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      const before = draft.questions.length;
      draft.questions = draft.questions.filter((item) => item.id !== command.questionId);
      return draft.questions.length === before
        ? error('not_found', 'Pergunta não encontrada.')
        : null;
    }

    case 'move_question': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      const from = draft.questions.findIndex((item) => item.id === command.questionId);
      if (from < 0) return error('not_found', 'Pergunta não encontrada.');
      if (!Number.isInteger(command.toIndex)) return error('invalid_input', 'Posição inválida.');
      const to = Math.min(Math.max(command.toIndex, 0), draft.questions.length - 1);
      const [moved] = draft.questions.splice(from, 1);
      if (moved) draft.questions.splice(to, 0, moved);
      return null;
    }

    case 'update_settings': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      const next: GameSettings = { ...draft.settings, ...command.settings };
      const settingsError = validateSettings(next, activePlayers(draft).length);
      if (settingsError) return settingsError;
      // Desligar "Eu também vou jogar" tira o administrador da lista de jogadores.
      if (!next.hostPlays) draft.players = draft.players.filter((player) => !player.isHost);
      // Diminuir a quantidade desejada ajusta a lista: saem primeiro as perguntas do banco
      // (do fim para o começo) e depois as escritas à mão. O console avisa antes de pedir.
      if (next.questionTarget !== null && draft.questions.length > next.questionTarget) {
        draft.questions = planTrim(draft.questions, next.questionTarget).keep;
      }
      draft.settings = next;
      return null;
    }

    case 'kick_player': {
      const player = findPlayer(draft, command.playerId);
      if (!player || (player.status !== 'active' && player.status !== 'waiting')) {
        return error('not_found', 'Jogador não encontrado.');
      }
      if (draft.phase === 'lobby') {
        removePlayer(draft, player.id);
      } else {
        player.status = 'kicked';
        player.connected = false;
        releaseHand(draft, player.id);
        checkAutoProgress(draft, now, random);
      }
      return null;
    }

    case 'start_game': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      if (draft.questions.length === 0) {
        return error('no_questions', 'Adicione pelo menos uma pergunta.');
      }
      const targetError = checkTarget(draft.questions.length, draft.settings.questionTarget);
      if (targetError) return targetError;
      if (activePlayers(draft).length < LIMITS.minPlayers) {
        return error(
          'not_enough_players',
          `São necessários pelo menos ${LIMITS.minPlayers} jogadores.`,
        );
      }
      draft.questionIndex = 0;
      draft.round += 1;
      draft.openedAt = {};
      draft.throwTally = {};
      shuffleQuestions(draft, random);
      draft.answers = Object.fromEntries(draft.questions.map((question) => [question.id, {}]));
      draft.votes = Object.fromEntries(draft.questions.map((question) => [question.id, {}]));
      if (draft.questions.some((question) => question.kind === 'cards')) {
        draft.cards = createCardState(draft.settings.cardRating, random);
        for (const player of activePlayers(draft)) {
          drawCards(draft.cards, player.id, HAND_RULES.start, random);
        }
      }
      openQuestion(draft, now, random);
      return null;
    }

    case 'close_question': {
      if (draft.phase !== 'answering') return WRONG_PHASE;
      closeQuestion(draft, now, 'closed', random);
      return null;
    }

    case 'expire_question': {
      // Só vale para a pergunta que ainda está aberta e cujo prazo (com a tolerância) passou.
      const deadline = draft.answerWindow?.deadline ?? null;
      if (
        draft.phase !== 'answering' ||
        draft.questionIndex !== command.questionIndex ||
        deadline === null ||
        now < deadline + ANSWER_GRACE_MS
      ) {
        return WRONG_PHASE;
      }
      closeQuestion(draft, now, 'timeout', random);
      return null;
    }

    case 'start_reveal': {
      if (draft.phase !== 'answers_closed') return WRONG_PHASE;
      // Primeiro volta à primeira pergunta: a fase do resultado depende do tipo dela.
      draft.questionIndex = 0;
      draft.viewIndex = 0;
      draft.phase = resultPhaseFor(draft);
      return null;
    }

    case 'open_voting': {
      // Compatibilidade: a etapa de só ler as respostas não existe mais, porque a votação já
      // abre junto com elas. Um console antigo que ainda mande este pedido com a votação aberta
      // não muda nada; ele só tem efeito num estado antigo, ainda em "revealing".
      if (draft.phase === 'voting') return null;
      if (draft.phase !== 'revealing') return WRONG_PHASE;
      const question = currentQuestion(draft);
      if (!question) return WRONG_PHASE;
      draft.viewIndex = draft.questionIndex;
      // Sem ninguém para votar (por exemplo, ninguém respondeu), a votação é pulada.
      draft.phase = eligibleVoters(draft, question.id).length > 0 ? 'voting' : 'vote_closed';
      return null;
    }

    case 'close_voting': {
      if (draft.phase !== 'voting') return WRONG_PHASE;
      draft.phase = 'vote_closed';
      return null;
    }

    case 'next_reveal': {
      if (draft.phase !== 'vote_closed') return WRONG_PHASE;
      advanceFromResult(draft, now, random);
      return null;
    }

    case 'advance_after_result': {
      // Fim do destaque do vencedor: só vale para o resultado que ainda está na tela,
      // depois do tempo de destaque. Com o administrador revendo uma pergunta anterior, a
      // partida espera por ele. Na última pergunta, o pódio fica com o administrador.
      if (
        draft.phase !== 'vote_closed' ||
        draft.questionIndex !== command.questionIndex ||
        draft.viewIndex !== draft.questionIndex ||
        isLastQuestion(draft) ||
        now < draft.phaseStartedAt + RESULT_HIGHLIGHT_MS
      ) {
        return WRONG_PHASE;
      }
      advanceFromResult(draft, now, random);
      return null;
    }

    case 'view_question': {
      // Durante a votação, todos precisam ver a mesma pergunta: a que está sendo votada.
      if (!BROWSE_PHASES.has(draft.phase)) return WRONG_PHASE;
      if (
        !Number.isInteger(command.index) ||
        command.index < 0 ||
        command.index > draft.questionIndex
      ) {
        return error('invalid_input', 'Só dá para ver perguntas que já foram reveladas.');
      }
      // De volta de uma revisão, o resultado atual ganha o tempo de destaque inteiro outra vez.
      if (
        draft.phase === 'vote_closed' &&
        draft.viewIndex !== draft.questionIndex &&
        command.index === draft.questionIndex
      ) {
        draft.phaseStartedAt = now;
      }
      draft.viewIndex = command.index;
      return null;
    }

    case 'show_ranking': {
      if (draft.phase !== 'podium') return WRONG_PHASE;
      draft.phase = 'ranking';
      return null;
    }

    case 'show_podium': {
      if (draft.phase !== 'ranking' && draft.phase !== 'finished') return WRONG_PHASE;
      draft.phase = 'podium';
      return null;
    }

    case 'finish_game': {
      if (draft.phase !== 'ranking') return WRONG_PHASE;
      draft.phase = 'finished';
      return null;
    }

    case 'restart_game': {
      if (!RESULT_PHASES.has(draft.phase)) return WRONG_PHASE;
      // Quem esperava a próxima partida entra junto com todo mundo.
      draft.players = seatedPlayers(draft).map((player) => {
        const next = { ...player, status: 'active' as const };
        delete next.firstQuestion;
        return next;
      });
      draft.openedAt = {};
      draft.throwTally = {};
      draft.phase = 'lobby';
      draft.questionIndex = 0;
      draft.viewIndex = 0;
      draft.answers = {};
      draft.votes = {};
      draft.answerWindow = null;
      draft.cards = null;
      return null;
    }

    case 'join': {
      // Com a partida em andamento, quem chega espera: entra na próxima pergunta (ou na
      // próxima partida), sem respostas, cartas ou votos das perguntas que já passaram.
      if (findPlayer(draft, command.playerId)) {
        return error('invalid_input', 'Este jogador já está na sala.');
      }
      const name = validateText(command.name, LIMITS.playerNameMaxLength, 'O apelido');
      if ('error' in name) return name.error;
      if (!isValidAvatar(command.avatar)) return error('invalid_input', 'Avatar inválido.');
      if (command.asHost === true) {
        if (!draft.settings.hostPlays) {
          return error('forbidden', 'Nesta sala, o administrador não joga.');
        }
        if (seatedPlayers(draft).some((player) => player.isHost)) {
          return error('invalid_input', 'O administrador já está jogando.');
        }
      }
      if (seatedPlayers(draft).length >= draft.settings.maxPlayers) {
        return error('room_full', 'A sala está cheia.');
      }
      const key = nameKey(name.text);
      if (seatedPlayers(draft).some((player) => player.nameKey === key)) {
        return error('name_taken', 'Já tem alguém com esse apelido. Escolha outro.');
      }
      // De volta à sala: continua a mesma pessoa, a não ser que ela já esteja jogando.
      const { personId } = command;
      const returning =
        personId !== undefined &&
        !seatedPlayers(draft).some((player) => player.personId === personId);
      const player: Player = {
        id: command.playerId,
        name: name.text,
        nameKey: key,
        personId: returning ? personId : command.playerId,
        avatar: { ...command.avatar },
        status: draft.phase === 'lobby' ? 'active' : 'waiting',
        connected: true,
        joinedAt: now,
        ...(command.asHost === true ? { isHost: true } : {}),
      };
      draft.players.push(player);
      const entry = draft.night.entries.find((item) => item.key === player.personId);
      if (entry) claimNightEntry(entry, player);
      return null;
    }

    case 'tally_throws': {
      if (!RESULT_PHASES.has(draft.phase)) return WRONG_PHASE;
      const counts: Record<string, number> = {};
      for (const [playerId, count] of Object.entries(command.counts)) {
        if (findPlayer(draft, playerId) && Number.isInteger(count) && count > 0) {
          counts[playerId] = count;
        }
      }
      draft.throwTally = counts;
      return null;
    }

    case 'reset_night': {
      if (draft.phase !== 'lobby' && !RESULT_PHASES.has(draft.phase)) return WRONG_PHASE;
      // A partida atual (se já foi somada) não volta para o placar novo.
      draft.night = emptyNight(draft.night.countedRound);
      return null;
    }

    case 'update_avatar': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      if (!isValidAvatar(command.avatar)) return error('invalid_input', 'Avatar inválido.');
      const player = actorId ? findPlayer(draft, actorId) : undefined;
      if (!player) return error('not_found', 'Jogador não encontrado.');
      player.avatar = { ...command.avatar };
      return null;
    }

    case 'leave': {
      const player = actorId ? findPlayer(draft, actorId) : undefined;
      if (!player) return error('not_found', 'Jogador não encontrado.');
      if (draft.phase === 'lobby' || player.status === 'waiting') {
        removePlayer(draft, player.id);
      } else {
        player.status = 'left';
        player.connected = false;
        releaseHand(draft, player.id);
        checkAutoProgress(draft, now, random);
      }
      return null;
    }

    case 'submit_answer': {
      if (draft.phase !== 'answering') return WRONG_PHASE;
      const question = currentQuestion(draft);
      if (!question || !actorId) return WRONG_PHASE;
      const window = draft.answerWindow;
      if (window && now < window.opensAt - EARLY_ANSWER_TOLERANCE_MS) {
        return error('wrong_phase', 'A pergunta ainda não abriu.');
      }
      if (window?.deadline != null && now > window.deadline + ANSWER_GRACE_MS) {
        return error('time_up', 'O tempo acabou! Sua resposta não foi enviada.');
      }
      const answers = (draft.answers[question.id] ??= {});
      const previous = answers[actorId];
      if (previous && !draft.settings.allowEditAnswer) {
        return error('already_answered', 'Você já respondeu esta pergunta.');
      }

      if (question.kind === 'vote') {
        // A resposta é um jogador da partida; a própria pessoa só se a sala permitir.
        const chosen =
          typeof command.choiceId === 'string' ? findPlayer(draft, command.choiceId) : undefined;
        if (!chosen || chosen.status !== 'active') {
          return error('invalid_input', 'Escolha um dos jogadores da partida.');
        }
        if (chosen.id === actorId && !draft.settings.allowSelfVote) {
          return error('cannot_vote', 'Nesta sala, não dá para escolher você mesmo.');
        }
        answers[actorId] = {
          playerId: actorId,
          text: null,
          choiceId: chosen.id,
          status: 'submitted',
          at: now,
        };
      } else if (question.kind === 'cards') {
        // A resposta é uma carta da própria mão; o servidor confere que ela está lá.
        const cards = draft.cards;
        const cardId = command.cardId;
        if (!cards || typeof cardId !== 'string')
          return error('invalid_input', 'Escolha uma carta.');
        if (previous?.cardId === cardId) return null;
        const card = findCard(cardId);
        if (!card || !takeFromHand(cards, actorId, cardId)) {
          return error('not_in_hand', 'Essa carta não está na sua mão.');
        }
        // Trocando de carta: a anterior volta para a mão.
        if (previous?.cardId) (cards.hands[actorId] ??= []).push(previous.cardId);
        answers[actorId] = {
          playerId: actorId,
          text: card.text,
          cardId,
          status: 'submitted',
          at: now,
        };
      } else {
        // Pergunta de escrita.
        const text = validateText(command.text, LIMITS.answerMaxLength, 'A resposta');
        if ('error' in text) return text.error;
        // O identificador sorteado esconde o autor na votação anônima; trocar a resposta
        // mantém o mesmo identificador.
        const taken = new Set(Object.values(answers).map((answer) => answer.revealId));
        const revealId = previous?.revealId ?? newRevealId(random, taken);
        answers[actorId] = {
          playerId: actorId,
          text: text.text,
          revealId,
          status: 'submitted',
          at: now,
        };
      }
      checkAutoProgress(draft, now, random);
      return null;
    }

    case 'cast_vote': {
      if (draft.phase !== 'voting') return WRONG_PHASE;
      const question = currentQuestion(draft);
      if (!question || !actorId) return WRONG_PHASE;
      const voter = findPlayer(draft, actorId);
      if (voter && !playsQuestion(voter, draft.questionIndex)) {
        return error('cannot_vote', 'Você entrou depois desta pergunta e não vota nela.');
      }
      const votes = (draft.votes[question.id] ??= {});
      if (votes[actorId] !== undefined) {
        return error('already_voted', 'Você já votou nesta pergunta.');
      }
      // Com autores escondidos, o voto vem pela carta (modo cards) ou pelo identificador
      // sorteado da resposta (anônimo): o servidor descobre quem a escreveu.
      const answers = Object.values(draft.answers[question.id] ?? {}).filter(
        (answer) => answer.status === 'submitted',
      );
      let target: string | undefined;
      if (command.cardId !== undefined) {
        target =
          question.kind === 'cards'
            ? answers.find((answer) => answer.cardId === command.cardId)?.playerId
            : undefined;
      } else if (command.answerId !== undefined) {
        target = answers.find((answer) => answer.revealId === command.answerId)?.playerId;
      } else {
        target = command.authorId;
      }
      if (target === undefined) {
        return error('cannot_vote', 'Essa resposta não pode receber votos.');
      }
      if (target === actorId && !draft.settings.allowOwnAnswerVote) {
        return error('cannot_vote', 'Nesta sala, não dá para votar na própria resposta.');
      }
      if (!voteTargets(draft, question.id, actorId).includes(target)) {
        return error('cannot_vote', 'Essa resposta não pode receber votos.');
      }
      votes[actorId] = target;
      checkAutoProgress(draft, now, random);
      return null;
    }

    case 'reset_hand': {
      // Só no modo em que a mão acumula: com reinício automático, ele já acontece sozinho.
      const cards = draft.cards;
      if (!cards || !actorId || !PLAYING_PHASES.has(draft.phase)) {
        return WRONG_PHASE;
      }
      if (draft.settings.resetHandEachQuestion) {
        return error('wrong_phase', 'As cartas já são renovadas a cada pergunta.');
      }
      const used = cards.resetsUsed[actorId] ?? 0;
      const limit = draft.settings.handResetLimit;
      if (limit !== null && used >= limit) {
        return error('no_resets_left', 'Você já usou todas as reinicializações da mão.');
      }
      discardHand(cards, actorId);
      drawCards(cards, actorId, HAND_RULES.start, random);
      cards.resetsUsed[actorId] = used + 1;
      return null;
    }

    case 'set_connection': {
      const player = findPlayer(draft, command.playerId);
      if (!player) return error('not_found', 'Jogador não encontrado.');
      player.connected = command.connected;
      return null;
    }
  }
}

export interface ApplyOptions {
  now: number;
  /**
   * Sorteio usado para embaralhar e distribuir cartas. O servidor passa um gerador
   * seguro; os testes passam um gerador previsível. Sem ele, usa Math.random.
   */
  random?: Random;
  /** Versão que o autor do comando estava vendo. Se a partida mudou, o comando é recusado. */
  expectedVersion?: number;
}

/**
 * Aplica um comando à partida. Devolve o estado novo, com a versão incrementada,
 * ou um erro explicando por que o comando foi recusado. O estado recebido nunca é alterado.
 */
export function applyCommand(
  state: GameState,
  actor: Actor,
  command: Command,
  options: ApplyOptions,
): Result<GameState> {
  const permissionError = checkPermission(state, actor, command);
  if (permissionError) return { ok: false, error: permissionError };

  if (options.expectedVersion !== undefined && options.expectedVersion !== state.version) {
    return {
      ok: false,
      error: error('stale_version', 'A partida mudou enquanto você agia. Tente de novo.'),
    };
  }

  const draft = structuredClone(state);
  const failure = run(draft, actor, command, options.now, options.random ?? Math.random);
  if (failure) return { ok: false, error: failure };

  if (draft.phase !== state.phase || draft.questionIndex !== state.questionIndex) {
    draft.phaseStartedAt = options.now;
  }
  // A partida chegou ao pódio: os pontos dela entram no placar da noite.
  if (draft.phase === 'podium') addToNight(draft);
  // De volta ao pódio pela lista: ele aparece já montado, sem repetir a apresentação.
  if (command.type === 'show_podium') draft.phaseStartedAt = options.now - PODIUM_CUES.end;
  draft.version = state.version + 1;
  draft.updatedAt = options.now;
  return { ok: true, value: draft };
}
