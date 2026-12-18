import { isValidAvatar } from '../avatars/catalog';
import { LIMITS } from './limits';
import {
  activePlayers,
  currentQuestion,
  eligibleVoters,
  findPlayer,
  isLastQuestion,
  playersWhoAnswered,
  playersWhoVoted,
  voteTargets,
} from './rules';
import {
  ANSWER_GRACE_MS,
  EARLY_ANSWER_TOLERANCE_MS,
  isValidAnswerTimeLimit,
  QUESTION_INTRO_MAX_MS,
  QUESTION_INTRO_MS,
} from './timing';
import { cleanMultilineText, cleanText, nameKey, textLength } from './text';
import type {
  Actor,
  Command,
  GameError,
  GameErrorCode,
  GameSettings,
  GameState,
  MissedReason,
  Phase,
  Question,
  Result,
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
};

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
  'finish_game',
  'restart_game',
]);

const PLAYER_COMMANDS: ReadonlySet<Command['type']> = new Set([
  'update_avatar',
  'leave',
  'submit_answer',
  'cast_vote',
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
  return null;
}

export interface CreateGameInput {
  roomCode: string;
  roomName: string;
  hostName: string;
  questions: Question[];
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

  const questions: Question[] = [];
  const ids = new Set<string>();
  for (const question of input.questions) {
    const text = validateText(question.text, LIMITS.questionMaxLength, 'A pergunta', true);
    if ('error' in text) return { ok: false, error: text.error };
    if (ids.has(question.id)) {
      return { ok: false, error: error('invalid_input', 'Perguntas com identificador repetido.') };
    }
    ids.add(question.id);
    questions.push({ id: question.id, text: text.text });
  }

  const settings: GameSettings = { ...DEFAULT_SETTINGS, ...input.settings };
  const settingsError = validateSettings(settings);
  if (settingsError) return { ok: false, error: settingsError };

  return {
    ok: true,
    value: {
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
  if (command.type === 'set_connection' || command.type === 'expire_question') {
    return actor.role === 'system' ? null : denied;
  }
  if (PLAYER_COMMANDS.has(command.type)) {
    if (actor.role !== 'player') return denied;
    const player = findPlayer(state, actor.playerId);
    if (!player || player.status !== 'active') return denied;
    return null;
  }
  return denied;
}

/** Abre a janela de respostas da pergunta atual: a contagem começa depois da abertura. */
function openQuestion(draft: GameState, now: number): void {
  const opensAt = now + draft.questionIntroMs;
  const limit = draft.settings.answerTimeLimitSec;
  draft.answerWindow = { opensAt, deadline: limit === null ? null : opensAt + limit * 1_000 };
}

/**
 * Fecha a pergunta atual: quem não respondeu fica registrado como "sem resposta", com o
 * motivo (tempo esgotado, sem conexão ou pergunta fechada pelo administrador).
 */
function closeQuestion(draft: GameState, now: number, cause: 'timeout' | 'closed'): void {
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
  }

  if (isLastQuestion(draft)) {
    draft.phase = 'answers_closed';
    draft.answerWindow = null;
  } else {
    draft.questionIndex += 1;
    draft.viewIndex = draft.questionIndex;
    openQuestion(draft, now);
  }
}

/** Avança sozinho quando todos já responderam ou votaram. */
function checkAutoProgress(draft: GameState, now: number): void {
  const question = currentQuestion(draft);
  if (!question) return;

  if (draft.phase === 'answering' && draft.settings.autoAdvance) {
    const everyoneAnswered =
      playersWhoAnswered(draft, question.id).length === activePlayers(draft).length;
    if (everyoneAnswered) closeQuestion(draft, now, 'closed');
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

function run(draft: GameState, actor: Actor, command: Command, now: number): GameError | null {
  const actorId = actor.role === 'player' ? actor.playerId : null;

  switch (command.type) {
    case 'add_question': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      if (draft.questions.length >= LIMITS.maxQuestions) {
        return error('too_many_questions', `O limite é de ${LIMITS.maxQuestions} perguntas.`);
      }
      if (draft.questions.some((question) => question.id === command.questionId)) {
        return error('invalid_input', 'Essa pergunta já existe.');
      }
      const text = validateText(command.text, LIMITS.questionMaxLength, 'A pergunta', true);
      if ('error' in text) return text.error;
      draft.questions.push({ id: command.questionId, text: text.text });
      return null;
    }

    case 'edit_question': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      const question = draft.questions.find((item) => item.id === command.questionId);
      if (!question) return error('not_found', 'Pergunta não encontrada.');
      const text = validateText(command.text, LIMITS.questionMaxLength, 'A pergunta', true);
      if ('error' in text) return text.error;
      question.text = text.text;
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
      draft.settings = next;
      return null;
    }

    case 'kick_player': {
      const player = findPlayer(draft, command.playerId);
      if (!player || player.status !== 'active') {
        return error('not_found', 'Jogador não encontrado.');
      }
      if (draft.phase === 'lobby') {
        removePlayer(draft, player.id);
      } else {
        player.status = 'kicked';
        player.connected = false;
        checkAutoProgress(draft, now);
      }
      return null;
    }

    case 'start_game': {
      if (draft.phase !== 'lobby') return WRONG_PHASE;
      if (draft.questions.length === 0) {
        return error('no_questions', 'Adicione pelo menos uma pergunta.');
      }
      if (activePlayers(draft).length < LIMITS.minPlayers) {
        return error(
          'not_enough_players',
          `São necessários pelo menos ${LIMITS.minPlayers} jogadores.`,
        );
      }
      draft.phase = 'answering';
      draft.questionIndex = 0;
      draft.viewIndex = 0;
      draft.answers = Object.fromEntries(draft.questions.map((question) => [question.id, {}]));
      draft.votes = Object.fromEntries(draft.questions.map((question) => [question.id, {}]));
      openQuestion(draft, now);
      return null;
    }

    case 'close_question': {
      if (draft.phase !== 'answering') return WRONG_PHASE;
      closeQuestion(draft, now, 'closed');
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
      closeQuestion(draft, now, 'timeout');
      return null;
    }

    case 'start_reveal': {
      if (draft.phase !== 'answers_closed') return WRONG_PHASE;
      draft.phase = 'revealing';
      draft.questionIndex = 0;
      draft.viewIndex = 0;
      return null;
    }

    case 'open_voting': {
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
      if (isLastQuestion(draft)) {
        draft.phase = 'podium';
      } else {
        draft.phase = 'revealing';
        draft.questionIndex += 1;
        draft.viewIndex = draft.questionIndex;
      }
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
      draft.viewIndex = command.index;
      return null;
    }

    case 'show_ranking': {
      if (draft.phase !== 'podium') return WRONG_PHASE;
      draft.phase = 'ranking';
      return null;
    }

    case 'finish_game': {
      if (draft.phase !== 'ranking') return WRONG_PHASE;
      draft.phase = 'finished';
      return null;
    }

    case 'restart_game': {
      if (!RESULT_PHASES.has(draft.phase)) return WRONG_PHASE;
      draft.players = activePlayers(draft);
      draft.phase = 'lobby';
      draft.questionIndex = 0;
      draft.viewIndex = 0;
      draft.answers = {};
      draft.votes = {};
      draft.answerWindow = null;
      return null;
    }

    case 'join': {
      if (draft.phase !== 'lobby') {
        return error('game_started', 'A partida já começou. Espere a próxima!');
      }
      if (findPlayer(draft, command.playerId)) {
        return error('invalid_input', 'Este jogador já está na sala.');
      }
      const name = validateText(command.name, LIMITS.playerNameMaxLength, 'O apelido');
      if ('error' in name) return name.error;
      if (!isValidAvatar(command.avatar)) return error('invalid_input', 'Avatar inválido.');
      if (activePlayers(draft).length >= draft.settings.maxPlayers) {
        return error('room_full', 'A sala está cheia.');
      }
      const key = nameKey(name.text);
      if (activePlayers(draft).some((player) => player.nameKey === key)) {
        return error('name_taken', 'Já tem alguém com esse apelido. Escolha outro.');
      }
      draft.players.push({
        id: command.playerId,
        name: name.text,
        nameKey: key,
        avatar: { ...command.avatar },
        status: 'active',
        connected: true,
        joinedAt: now,
      });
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
      if (draft.phase === 'lobby') {
        removePlayer(draft, player.id);
      } else {
        player.status = 'left';
        player.connected = false;
        checkAutoProgress(draft, now);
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
      const text = validateText(command.text, LIMITS.answerMaxLength, 'A resposta');
      if ('error' in text) return text.error;
      const answers = (draft.answers[question.id] ??= {});
      if (answers[actorId] && !draft.settings.allowEditAnswer) {
        return error('already_answered', 'Você já respondeu esta pergunta.');
      }
      answers[actorId] = { playerId: actorId, text: text.text, status: 'submitted', at: now };
      checkAutoProgress(draft, now);
      return null;
    }

    case 'cast_vote': {
      if (draft.phase !== 'voting') return WRONG_PHASE;
      const question = currentQuestion(draft);
      if (!question || !actorId) return WRONG_PHASE;
      const votes = (draft.votes[question.id] ??= {});
      if (votes[actorId] !== undefined) {
        return error('already_voted', 'Você já votou nesta pergunta.');
      }
      if (command.authorId === actorId) {
        return error('cannot_vote', 'Não dá para votar na própria resposta.');
      }
      if (!voteTargets(draft, question.id, actorId).includes(command.authorId)) {
        return error('cannot_vote', 'Essa resposta não pode receber votos.');
      }
      votes[actorId] = command.authorId;
      checkAutoProgress(draft, now);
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
  const failure = run(draft, actor, command, options.now);
  if (failure) return { ok: false, error: failure };

  if (draft.phase !== state.phase || draft.questionIndex !== state.questionIndex) {
    draft.phaseStartedAt = options.now;
  }
  draft.version = state.version + 1;
  draft.updatedAt = options.now;
  return { ok: true, value: draft };
}
