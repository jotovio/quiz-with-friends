import { findPlayer } from './rules';
import type { GameState } from './types';

export interface PlayerScore {
  points: number;
  votesReceived: number;
}

/**
 * Uma regra de pontuação recebe a partida e devolve os pontos de cada jogador.
 * Para criar outra regra (por exemplo, bônus para a resposta mais votada),
 * basta escrever outra função com esta assinatura.
 */
export type ScoringRule = (state: GameState) => Map<string, PlayerScore>;

/** Só contam votos válidos: em resposta enviada, de outro jogador, para um autor ainda na partida. */
export function countValidVotes(state: GameState): Map<string, number> {
  const received = new Map<string, number>();

  for (const question of state.questions) {
    const answers = state.answers[question.id] ?? {};
    const votes = state.votes[question.id] ?? {};

    for (const [voterId, authorId] of Object.entries(votes)) {
      if (voterId === authorId) continue;
      if (answers[authorId]?.status !== 'submitted') continue;
      if (findPlayer(state, authorId)?.status !== 'active') continue;
      received.set(authorId, (received.get(authorId) ?? 0) + 1);
    }
  }

  return received;
}

/** Regra padrão: cada voto recebido vale um ponto. */
export const onePointPerVote: ScoringRule = (state) => {
  const votes = countValidVotes(state);
  return new Map(
    state.players.map((player) => {
      const received = votes.get(player.id) ?? 0;
      return [player.id, { points: received, votesReceived: received }];
    }),
  );
};
