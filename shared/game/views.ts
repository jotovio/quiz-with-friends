import type { AvatarChoice } from '../avatars/catalog';
import { findCard } from '../cards/catalog';
import { computeAwards, type Award } from './awards';
import { computeRanking, playerResult, type PlayerResult, type RankingEntry } from './ranking';
import { validVotesByQuestion } from './scoring';
import {
  activePlayers,
  currentQuestion,
  eligibleVoters,
  findPlayer,
  nextEntryPoint,
  playersOfQuestion,
  playersWhoAnswered,
  playersWhoVoted,
  playsQuestion,
  questionAt,
  voteTargets,
} from './rules';
import type {
  GameMode,
  GameSettings,
  GameState,
  MissedReason,
  NightEntry,
  Phase,
  PlayerStatus,
  Question,
  QuestionKind,
} from './types';

/*
 * Visões por papel. O servidor nunca envia o estado completo: cada aparelho
 * recebe só o que pode ver naquele momento. É aqui que fica o sigilo do jogo.
 *
 * - Ninguém vê as respostas antes da revelação (nem o administrador).
 * - Ninguém vê em quem cada pessoa votou, nunca.
 * - Pontos só aparecem no pódio.
 * - Perguntas futuras só aparecem para o administrador.
 */

export type ViewRole = 'host' | 'display' | 'player';

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: AvatarChoice;
  status: PlayerStatus;
  connected: boolean;
  /** É o administrador, jogando também. */
  isHost: boolean;
}

/** Linha do placar da noite, com a posição (empatados dividem a posição). */
export interface NightRow extends NightEntry {
  position: number;
}

export interface NightView {
  matches: number;
  rows: NightRow[];
}

export interface Progress {
  /**
   * Quem já respondeu ou votou (só quem, nunca o quê). Vazio quando é um voto e a votação
   * é anônima: aí só a contagem sai do servidor.
   */
  doneIds: string[];
  /** Quantos já responderam ou votaram. */
  doneCount: number;
  /** Quem ainda deveria responder ou votar. */
  expectedIds: string[];
  /** Votação anônima: a lista de quem já votou não é enviada. */
  anonymous: boolean;
}

/** Monta o progresso; com a votação anônima, um voto vira só um número. */
function progressOf(doneIds: string[], expectedIds: string[], anonymous: boolean): Progress {
  return {
    doneIds: anonymous ? [] : doneIds,
    doneCount: doneIds.length,
    expectedIds,
    anonymous,
  };
}

export interface RevealedAnswer {
  /**
   * Identifica a resposta na votação: o autor nos modos com texto livre e a carta no modo
   * cards (em que os autores ficam escondidos até a votação terminar).
   */
  key: string;
  /** Autor da resposta; null enquanto ela é anônima (modo cards, antes do resultado). */
  authorId: string | null;
  text: string;
}

/** Resultado de uma pergunta já votada: votos de cada opção e quem ganhou. */
export interface QuestionResult {
  /**
   * Votos por opção, da mais votada para a menos votada. No likely, as opções são os
   * jogadores; nos outros modos, os autores das respostas.
   */
  counts: Array<{ targetId: string; votes: number }>;
  /** Mais votados (mais de um quando há empate); vazio se ninguém recebeu voto. */
  winnerIds: string[];
  tie: boolean;
}

/** Uma pergunta na revisão do administrador ("Rever votação"). */
export interface ReviewEntry {
  index: number;
  question: string;
  kind: QuestionKind;
  /** Respostas com autor (vazio no likely, em que as opções são os jogadores). */
  answers: RevealedAnswer[];
  result: QuestionResult;
  missingIds: string[];
}

/** Carta na mão do jogador (só ele recebe a própria mão). */
export interface HandCard {
  id: string;
  text: string;
}

export interface RevealView {
  index: number;
  question: string;
  /** Tipo da pergunta mostrada (define se há cartões de resposta e votação). */
  kind: QuestionKind;
  answers: RevealedAnswer[];
  /** Presente quando a votação desta pergunta já terminou. */
  result: QuestionResult | null;
  /** Jogadores que não responderam esta pergunta. */
  missingIds: string[];
  /** Por que cada um ficou sem resposta (tempo, conexão ou pergunta fechada). */
  missingReasons: Record<string, MissedReason>;
}

export interface MyView {
  playerId: string;
  /** Minha resposta para a pergunta em andamento (fase de respostas). */
  myAnswer: string | null;
  /** Modo cards: carta que joguei na pergunta em andamento. */
  myCardId: string | null;
  /** Modo likely: jogador que escolhi na pergunta em andamento. */
  myChoiceId: string | null;
  /** Modo cards: minha mão (ninguém mais recebe estas cartas). */
  hand: HandCard[] | null;
  /** Modo cards: reinicializações de mão restantes (null: sem limite). */
  handResetsLeft: number | null;
  /** Modo cards: posso reiniciar a mão agora. */
  canResetHand: boolean;
  /** Chave da resposta em que votei na pergunta em votação (veja RevealedAnswer.key). */
  myVote: string | null;
  /** Chaves das respostas em que posso votar agora; vazio fora da votação. */
  voteTargets: string[];
  /** Chave da minha própria resposta na pergunta mostrada na revelação. */
  myRevealKey: string | null;
  result: PlayerResult | null;
  /**
   * Cheguei com a partida em andamento: entro na próxima pergunta ('question') ou só na
   * próxima partida ('game'). null quando já estou jogando.
   */
  waiting: 'question' | 'game' | null;
  /** Primeira pergunta de que participo (0, a não ser que eu tenha entrado no meio). */
  firstQuestion: number;
}

export interface GameView {
  mode: GameMode;
  /** Partida atual (cresce a cada "Começar"); separa os lançamentos de uma partida e da outra. */
  round: number;
  role: ViewRole;
  version: number;
  roomCode: string;
  roomName: string;
  hostName: string;
  phase: Phase;
  /** Início da etapa atual, pelo relógio do servidor (veja GameState.phaseStartedAt). */
  phaseStartedAt: number;
  settings: GameSettings;
  totalQuestions: number;
  questionIndex: number;
  players: PublicPlayer[];
  /** Lista completa de perguntas: só para o administrador. */
  questions: Question[] | null;
  /** Pergunta sendo respondida agora, com a janela de respostas (relógio do servidor). */
  currentQuestion: {
    index: number;
    text: string;
    /** Tipo da pergunta: define a mecânica de resposta no celular. */
    kind: QuestionKind;
    opensAt: number;
    /** Fim do tempo; null quando não há limite. */
    deadline: number | null;
  } | null;
  answerProgress: Progress | null;
  reveal: RevealView | null;
  voteProgress: Progress | null;
  ranking: RankingEntry[] | null;
  /** Revisão de todas as votações: só para o administrador, depois que elas terminam. */
  review: ReviewEntry[] | null;
  /** Prêmios da partida (com a lista completa aberta). */
  awards: Award[] | null;
  /** Placar da noite: no lobby e nas telas de resultado, depois da primeira partida. */
  night: NightView | null;
  me: MyView | null;
}

function publicPlayers(state: GameState): PublicPlayer[] {
  return state.players.map(({ id, name, avatar, status, connected, isHost }) => ({
    id,
    name,
    avatar,
    status,
    connected,
    isHost: isHost === true,
  }));
}

/** Placar da noite em ordem, com a posição de cada um. */
export function nightView(state: GameState): NightView | null {
  const night = state.night;
  if (night.matches === 0) return null;
  const sorted = [...night.entries].sort(
    (a, b) => b.points - a.points || a.name.localeCompare(b.name, 'pt-BR'),
  );
  const rows: NightRow[] = [];
  sorted.forEach((entry, index) => {
    const previous = rows[index - 1];
    rows.push({
      ...entry,
      avatar: { ...entry.avatar },
      position: previous && previous.points === entry.points ? previous.position : index + 1,
    });
  });
  return { matches: night.matches, rows };
}

/** Votos de cada opção numa pergunta, com o vencedor (ou os empatados). */
export function questionResult(state: GameState, questionId: string): QuestionResult {
  const received = validVotesByQuestion(state).get(questionId) ?? new Map<string, number>();
  const answers = state.answers[questionId] ?? {};
  const index = state.questions.findIndex((item) => item.id === questionId);
  const kind = state.questions[index]?.kind;
  // Nas de votação, as opções são as pessoas que participavam daquela pergunta.
  const options =
    kind === 'vote'
      ? playersOfQuestion(state, index).map((player) => player.id)
      : activePlayers(state)
          .filter((player) => answers[player.id]?.status === 'submitted')
          .map((player) => player.id);
  const counts = options
    .map((targetId) => ({ targetId, votes: received.get(targetId) ?? 0 }))
    .sort((a, b) => b.votes - a.votes);
  const top = counts[0]?.votes ?? 0;
  const winnerIds =
    top > 0 ? counts.filter((item) => item.votes === top).map((item) => item.targetId) : [];
  return { counts, winnerIds, tie: winnerIds.length > 1 };
}

const REVEAL_PHASES: ReadonlySet<Phase> = new Set(['revealing', 'voting', 'vote_closed']);
const RESULT_PHASES: ReadonlySet<Phase> = new Set(['podium', 'ranking', 'finished']);

/**
 * Os autores ficam escondidos até o resultado: sempre nas perguntas de cartas e, nas de
 * escrita, se a sala pedir respostas anônimas.
 */
export function hidesAuthors(kind: QuestionKind, settings: Pick<GameSettings, 'anonymousAnswers'>) {
  return kind === 'cards' || (kind === 'write' && settings.anonymousAnswers);
}

/** A sala tem perguntas de escrita (onde a opção de respostas anônimas faz sentido). */
export function modeHasKind(mode: GameMode, kind: QuestionKind, questions?: Question[] | null) {
  if (mode === 'custom') return questions ? questions.some((item) => item.kind === kind) : true;
  return (
    (mode === 'classic' && kind === 'write') ||
    (mode === 'cards' && kind === 'cards') ||
    (mode === 'likely' && kind === 'vote')
  );
}

/**
 * Chave de votação da resposta de um autor: a carta no modo cards, o identificador sorteado
 * nas respostas anônimas e o próprio autor nos outros casos.
 */
function answerKey(state: GameState, questionId: string, authorId: string): string | null {
  const answer = state.answers[questionId]?.[authorId];
  if (!answer || answer.status !== 'submitted') return null;
  const kind = state.questions.find((item) => item.id === questionId)?.kind ?? 'write';
  if (kind === 'cards') return answer.cardId ?? authorId;
  if (hidesAuthors(kind, state.settings)) return answer.revealId ?? authorId;
  return authorId;
}

function revealView(state: GameState, index: number): RevealView | null {
  const question = questionAt(state, index);
  if (!question) return null;
  const answers = state.answers[question.id] ?? {};

  // O resultado aparece quando a votação da pergunta terminou: a atual em vote_closed,
  // ou uma anterior que o administrador voltou para ver (ou qualquer uma, na revisão final).
  const concluded =
    index < state.questionIndex || state.phase === 'vote_closed' || RESULT_PHASES.has(state.phase);
  const anonymous = hidesAuthors(question.kind, state.settings) && !concluded;

  const revealed: RevealedAnswer[] = [];
  const missingIds: string[] = [];
  const missingReasons: Record<string, MissedReason> = {};
  for (const player of activePlayers(state)) {
    // Quem entrou depois desta pergunta não aparece como "sem resposta".
    if (!playsQuestion(player, index)) continue;
    const answer = answers[player.id];
    if (answer?.status === 'submitted') {
      // No likely, a resposta é uma pessoa (sem texto): conta como respondida, mas não é
      // um cartão de resposta.
      if (answer.text !== null) {
        revealed.push({
          key: answerKey(state, question.id, player.id) ?? player.id,
          authorId: anonymous ? null : player.id,
          text: answer.text,
        });
      }
    } else {
      missingIds.push(player.id);
      missingReasons[player.id] = answer?.missedReason ?? 'closed';
    }
  }
  // Com autores escondidos, as respostas seguem a ordem das chaves sorteadas, e não a de
  // entrada dos jogadores, para a posição não entregar quem escreveu o quê. A ordem continua
  // a mesma no resultado, para os cartões não trocarem de lugar quando os autores aparecem.
  if (hidesAuthors(question.kind, state.settings)) {
    revealed.sort((a, b) => a.key.localeCompare(b.key));
  }

  return {
    index,
    question: question.text,
    kind: question.kind,
    answers: revealed,
    result: concluded ? questionResult(state, question.id) : null,
    missingIds,
    missingReasons,
  };
}

function reviewOf(state: GameState): ReviewEntry[] {
  return state.questions.flatMap((question, index) => {
    const reveal = revealView(state, index);
    if (!reveal) return [];
    return [
      {
        index,
        question: question.text,
        kind: question.kind,
        answers: reveal.answers,
        result: questionResult(state, question.id),
        missingIds: reveal.missingIds,
      },
    ];
  });
}

/**
 * Monta a visão de um papel. Para `player`, informe o id do jogador;
 * um id desconhecido recebe a mesma visão da tela, sem dados pessoais.
 */
export function buildView(state: GameState, role: ViewRole, playerId?: string): GameView {
  const question = currentQuestion(state);
  const answering = state.phase === 'answering' && question !== undefined;
  const inReveal = REVEAL_PHASES.has(state.phase);
  const inResults = RESULT_PHASES.has(state.phase);
  const ranking = inResults ? computeRanking(state) : null;

  let me: MyView | null = null;
  const player = role === 'player' && playerId ? findPlayer(state, playerId) : undefined;
  if (player && question) {
    const voting = state.phase === 'voting';
    const myVote = state.votes[question.id]?.[player.id] ?? null;
    const mine = state.answers[question.id]?.[player.id];
    const cards = state.cards;
    const limit = state.settings.handResetLimit;
    const used = cards?.resetsUsed[player.id] ?? 0;
    const resetsLeft = limit === null ? null : Math.max(0, limit - used);
    me = {
      playerId: player.id,
      myAnswer: answering ? (mine?.text ?? null) : null,
      myCardId: answering ? (mine?.cardId ?? null) : null,
      myChoiceId: answering ? (mine?.choiceId ?? null) : null,
      hand: cards
        ? (cards.hands[player.id] ?? []).map((id) => ({ id, text: findCard(id)?.text ?? '' }))
        : null,
      handResetsLeft: cards ? resetsLeft : null,
      canResetHand:
        cards !== null &&
        player.status === 'active' &&
        !state.settings.resetHandEachQuestion &&
        !inResults &&
        (resetsLeft === null || resetsLeft > 0),
      myVote: inReveal && myVote !== null ? answerKey(state, question.id, myVote) : null,
      voteTargets:
        voting && player.status === 'active' && myVote === null
          ? voteTargets(state, question.id, player.id).flatMap(
              (authorId) => answerKey(state, question.id, authorId) ?? [],
            )
          : [],
      myRevealKey: inReveal
        ? (() => {
            const shown = questionAt(state, state.viewIndex);
            return shown ? answerKey(state, shown.id, player.id) : null;
          })()
        : null,
      result: ranking ? playerResult(state, player.id, ranking) : null,
      waiting: player.status === 'waiting' ? nextEntryPoint(state) : null,
      firstQuestion: player.firstQuestion ?? 0,
    };
  }

  return {
    mode: state.mode,
    round: state.round,
    role,
    version: state.version,
    roomCode: state.roomCode,
    roomName: state.roomName,
    hostName: state.hostName,
    phase: state.phase,
    phaseStartedAt: state.phaseStartedAt,
    settings: state.settings,
    totalQuestions: state.questions.length,
    questionIndex: state.questionIndex,
    players: publicPlayers(state),
    questions: role === 'host' ? state.questions.map((item) => ({ ...item })) : null,
    currentQuestion: answering
      ? {
          index: state.questionIndex,
          text: question.text,
          kind: question.kind,
          opensAt: state.answerWindow?.opensAt ?? state.phaseStartedAt,
          deadline: state.answerWindow?.deadline ?? null,
        }
      : null,
    // Numa pergunta de votação, responder já é votar: com a votação anônima, só a contagem.
    answerProgress: answering
      ? progressOf(
          playersWhoAnswered(state, question.id),
          activePlayers(state).map((item) => item.id),
          state.settings.anonymousVotes && question.kind === 'vote',
        )
      : null,
    reveal: inReveal ? revealView(state, state.viewIndex) : null,
    voteProgress:
      inReveal && question && state.phase !== 'revealing' && question.kind !== 'vote'
        ? progressOf(
            playersWhoVoted(state, question.id),
            eligibleVoters(state, question.id),
            state.settings.anonymousVotes,
          )
        : null,
    ranking,
    review: role === 'host' && inResults ? reviewOf(state) : null,
    awards: state.phase === 'ranking' || state.phase === 'finished' ? computeAwards(state) : null,
    night: state.phase === 'lobby' || inResults ? nightView(state) : null,
    me,
  };
}
