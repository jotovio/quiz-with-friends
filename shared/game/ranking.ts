import type { AvatarChoice } from '../avatars/catalog';
import { activePlayers } from './rules';
import { votesWithTopBonus, type ScoringRule } from './scoring';
import type { GameState } from './types';

export interface RankingEntry {
  playerId: string;
  name: string;
  avatar: AvatarChoice;
  points: number;
  votesReceived: number;
  /** Em quantas perguntas teve a resposta mais votada (cada uma rende o bônus). */
  topAnswers: number;
  /** Empatados dividem a posição: 1º, 1º, 3º. */
  position: number;
}

export interface BestAnswer {
  questionIndex: number;
  question: string;
  text: string;
  votes: number;
}

export interface PlayerResult {
  position: number;
  totalPlayers: number;
  points: number;
  votesReceived: number;
  topAnswers: number;
  answersSubmitted: number;
  totalQuestions: number;
  /** A resposta do jogador que recebeu mais votos; null se nenhuma recebeu. */
  bestAnswer: BestAnswer | null;
}

/** Ranking final dos jogadores ainda na partida, do primeiro ao último. */
export function computeRanking(
  state: GameState,
  rule: ScoringRule = votesWithTopBonus,
): RankingEntry[] {
  const scores = rule(state);
  const entries = activePlayers(state)
    .map((player) => {
      const score = scores.get(player.id) ?? { points: 0, votesReceived: 0, topAnswers: 0 };
      return {
        playerId: player.id,
        name: player.name,
        avatar: player.avatar,
        points: score.points,
        votesReceived: score.votesReceived,
        topAnswers: score.topAnswers,
        position: 0,
      };
    })
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'pt-BR'));

  entries.forEach((entry, index) => {
    const previous = entries[index - 1];
    entry.position = previous && previous.points === entry.points ? previous.position : index + 1;
  });

  return entries;
}

function bestAnswerOf(state: GameState, playerId: string): BestAnswer | null {
  let best: BestAnswer | null = null;

  for (const [questionIndex, question] of state.questions.entries()) {
    const answer = state.answers[question.id]?.[playerId];
    if (answer?.status !== 'submitted' || answer.text === null) continue;
    const votes = Object.entries(state.votes[question.id] ?? {}).filter(
      ([voterId, authorId]) => authorId === playerId && voterId !== playerId,
    ).length;
    if (votes > 0 && (best === null || votes > best.votes)) {
      best = { questionIndex, question: question.text, text: answer.text, votes };
    }
  }

  return best;
}

/** Resumo individual de um jogador, para a tela de resultado no celular. */
export function playerResult(
  state: GameState,
  playerId: string,
  ranking: RankingEntry[] = computeRanking(state),
): PlayerResult | null {
  const entry = ranking.find((item) => item.playerId === playerId);
  if (!entry) return null;

  const answersSubmitted = state.questions.filter(
    (question) => state.answers[question.id]?.[playerId]?.status === 'submitted',
  ).length;

  return {
    position: entry.position,
    totalPlayers: ranking.length,
    points: entry.points,
    votesReceived: entry.votesReceived,
    topAnswers: entry.topAnswers,
    answersSubmitted,
    totalQuestions: state.questions.length,
    bestAnswer: bestAnswerOf(state, playerId),
  };
}
