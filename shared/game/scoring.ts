import { findPlayer } from './rules';
import type { GameState } from './types';

export interface PlayerScore {
  points: number;
  votesReceived: number;
  /** Em quantas perguntas a resposta do jogador foi a mais votada. */
  topAnswers: number;
}

/**
 * Uma regra de pontuação recebe a partida e devolve os pontos de cada jogador.
 * Para criar outra regra, basta escrever outra função com esta assinatura.
 */
export type ScoringRule = (state: GameState) => Map<string, PlayerScore>;

/** Valores da regra padrão. */
export const SCORING = {
  /** Pontos por voto recebido. */
  pointsPerVote: 10,
  /** Bônus para a resposta mais votada de cada pergunta (empatados ganham todos). */
  topAnswerBonus: 3,
} as const;

/**
 * Votos válidos de cada pergunta, por autor: em resposta enviada, de outro
 * jogador, para um autor ainda na partida.
 */
export function validVotesByQuestion(state: GameState): Map<string, Map<string, number>> {
  const result = new Map<string, Map<string, number>>();

  for (const question of state.questions) {
    const answers = state.answers[question.id] ?? {};
    const votes = state.votes[question.id] ?? {};
    const received = new Map<string, number>();

    for (const [voterId, authorId] of Object.entries(votes)) {
      if (voterId === authorId) continue;
      if (answers[authorId]?.status !== 'submitted') continue;
      if (findPlayer(state, authorId)?.status !== 'active') continue;
      received.set(authorId, (received.get(authorId) ?? 0) + 1);
    }
    result.set(question.id, received);
  }

  return result;
}

/** Total de votos válidos recebidos por jogador, somando todas as perguntas. */
export function countValidVotes(state: GameState): Map<string, number> {
  const total = new Map<string, number>();
  for (const received of validVotesByQuestion(state).values()) {
    for (const [authorId, count] of received) {
      total.set(authorId, (total.get(authorId) ?? 0) + count);
    }
  }
  return total;
}

/**
 * Regra padrão: cada voto recebido vale 10 pontos, e a resposta mais votada de
 * cada pergunta ganha 3 pontos extras. Se houver empate no topo, todos os
 * empatados ganham o bônus. Pergunta sem nenhum voto não dá bônus a ninguém.
 */
export const votesWithTopBonus: ScoringRule = (state) => {
  const scores = new Map<string, PlayerScore>(
    state.players.map((player) => [player.id, { points: 0, votesReceived: 0, topAnswers: 0 }]),
  );

  for (const received of validVotesByQuestion(state).values()) {
    const top = Math.max(0, ...received.values());
    for (const [authorId, count] of received) {
      const score = scores.get(authorId);
      if (!score) continue;
      score.votesReceived += count;
      score.points += count * SCORING.pointsPerVote;
      if (top > 0 && count === top) {
        score.topAnswers += 1;
        score.points += SCORING.topAnswerBonus;
      }
    }
  }

  return scores;
};
