import type { AvatarChoice } from '../avatars/catalog';
import { computeRanking, playerResult, type PlayerResult, type RankingEntry } from './ranking';
import {
  activePlayers,
  currentQuestion,
  eligibleVoters,
  findPlayer,
  playersWhoAnswered,
  playersWhoVoted,
  questionAt,
  voteTargets,
} from './rules';
import type { GameSettings, GameState, MissedReason, Phase, PlayerStatus, Question } from './types';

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
}

export interface Progress {
  /** Quem já respondeu ou votou (só quem, nunca o quê). */
  doneIds: string[];
  /** Quem ainda deveria responder ou votar. */
  expectedIds: string[];
}

export interface RevealedAnswer {
  authorId: string;
  text: string;
}

export interface RevealView {
  index: number;
  question: string;
  answers: RevealedAnswer[];
  /** Jogadores que não responderam esta pergunta. */
  missingIds: string[];
  /** Por que cada um ficou sem resposta (tempo, conexão ou pergunta fechada). */
  missingReasons: Record<string, MissedReason>;
}

export interface MyView {
  playerId: string;
  /** Minha resposta para a pergunta em andamento (fase de respostas). */
  myAnswer: string | null;
  /** Em quem votei na pergunta em votação. */
  myVote: string | null;
  /** Em quem posso votar agora; vazio fora da votação. */
  voteTargets: string[];
  result: PlayerResult | null;
}

export interface GameView {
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
    opensAt: number;
    /** Fim do tempo; null quando não há limite. */
    deadline: number | null;
  } | null;
  answerProgress: Progress | null;
  reveal: RevealView | null;
  voteProgress: Progress | null;
  ranking: RankingEntry[] | null;
  me: MyView | null;
}

function publicPlayers(state: GameState): PublicPlayer[] {
  return state.players.map(({ id, name, avatar, status, connected }) => ({
    id,
    name,
    avatar,
    status,
    connected,
  }));
}

function revealView(state: GameState, index: number): RevealView | null {
  const question = questionAt(state, index);
  if (!question) return null;
  const answers = state.answers[question.id] ?? {};

  const revealed: RevealedAnswer[] = [];
  const missingIds: string[] = [];
  const missingReasons: Record<string, MissedReason> = {};
  for (const player of activePlayers(state)) {
    const answer = answers[player.id];
    if (answer?.status === 'submitted' && answer.text !== null) {
      revealed.push({ authorId: player.id, text: answer.text });
    } else {
      missingIds.push(player.id);
      missingReasons[player.id] = answer?.missedReason ?? 'closed';
    }
  }

  return { index, question: question.text, answers: revealed, missingIds, missingReasons };
}

const REVEAL_PHASES: ReadonlySet<Phase> = new Set(['revealing', 'voting', 'vote_closed']);
const RESULT_PHASES: ReadonlySet<Phase> = new Set(['podium', 'ranking', 'finished']);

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
    me = {
      playerId: player.id,
      myAnswer: answering ? (state.answers[question.id]?.[player.id]?.text ?? null) : null,
      myVote: inReveal ? myVote : null,
      voteTargets:
        voting && player.status === 'active' && myVote === null
          ? voteTargets(state, question.id, player.id)
          : [],
      result: ranking ? playerResult(state, player.id, ranking) : null,
    };
  }

  return {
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
          opensAt: state.answerWindow?.opensAt ?? state.phaseStartedAt,
          deadline: state.answerWindow?.deadline ?? null,
        }
      : null,
    answerProgress: answering
      ? {
          doneIds: playersWhoAnswered(state, question.id),
          expectedIds: activePlayers(state).map((item) => item.id),
        }
      : null,
    reveal: inReveal ? revealView(state, state.viewIndex) : null,
    voteProgress:
      inReveal && question && state.phase !== 'revealing'
        ? {
            doneIds: playersWhoVoted(state, question.id),
            expectedIds: eligibleVoters(state, question.id),
          }
        : null,
    ranking,
    me,
  };
}
