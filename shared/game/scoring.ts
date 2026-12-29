import { findPlayer } from './rules';
import type { GameState } from './types';

export interface PlayerScore {
  points: number;
  votesReceived: number;
  /** Pontos que vieram de bônus (resposta mais votada). */
  bonusPoints: number;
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
  /** Bônus para a resposta mais votada da pergunta, quando ela é a única no topo. */
  topAnswerBonus: 3,
  /** Bônus para cada uma quando exatamente duas respostas empatam no topo. */
  twoWayTieBonus: 2,
} as const;

/** Bônus de cada resposta no topo, conforme quantas empataram (três ou mais: nenhum). */
export function topBonus(tiedAtTop: number): number {
  if (tiedAtTop === 1) return SCORING.topAnswerBonus;
  if (tiedAtTop === 2) return SCORING.twoWayTieBonus;
  return 0;
}

/**
 * Votos válidos de cada pergunta, por autor: em resposta enviada, para um autor ainda na
 * partida, e de outro jogador (a não ser que a sala permita votar na própria resposta).
 *
 * Nas perguntas de votação, a escolha de cada jogador já é o voto: conta quantas pessoas
 * escolheram cada jogador ainda na partida (inclusive quem escolheu a si mesmo, quando a
 * sala permite).
 */
export function validVotesByQuestion(state: GameState): Map<string, Map<string, number>> {
  const result = new Map<string, Map<string, number>>();

  for (const question of state.questions) {
    const answers = state.answers[question.id] ?? {};
    const received = new Map<string, number>();

    if (question.kind === 'vote') {
      for (const answer of Object.values(answers)) {
        if (answer.status !== 'submitted' || !answer.choiceId) continue;
        if (findPlayer(state, answer.playerId)?.status !== 'active') continue;
        if (findPlayer(state, answer.choiceId)?.status !== 'active') continue;
        if (answer.choiceId === answer.playerId && !state.settings.allowSelfVote) continue;
        received.set(answer.choiceId, (received.get(answer.choiceId) ?? 0) + 1);
      }
      result.set(question.id, received);
      continue;
    }

    const votes = state.votes[question.id] ?? {};
    for (const [voterId, authorId] of Object.entries(votes)) {
      if (voterId === authorId && !state.settings.allowOwnAnswerVote) continue;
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
 * Regra padrão: cada voto recebido vale 10 pontos. Na resposta mais votada de
 * cada pergunta entra um bônus: 3 pontos se ela for a única no topo; 2 pontos
 * para cada uma se duas empatarem; nenhum se três ou mais empatarem.
 * Pergunta sem nenhum voto não dá bônus a ninguém.
 */
export const votesWithTopBonus: ScoringRule = (state) => {
  const scores = new Map<string, PlayerScore>(
    state.players.map((player) => [player.id, { points: 0, votesReceived: 0, bonusPoints: 0 }]),
  );

  for (const received of validVotesByQuestion(state).values()) {
    const top = Math.max(0, ...received.values());
    const tiedAtTop = [...received.values()].filter((count) => count === top).length;
    const bonus = top > 0 ? topBonus(tiedAtTop) : 0;

    for (const [authorId, count] of received) {
      const score = scores.get(authorId);
      if (!score) continue;
      score.votesReceived += count;
      score.points += count * SCORING.pointsPerVote;
      if (count === top && bonus > 0) {
        score.bonusPoints += bonus;
        score.points += bonus;
      }
    }
  }

  return scores;
};
