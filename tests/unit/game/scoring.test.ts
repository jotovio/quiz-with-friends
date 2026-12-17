import { describe, expect, it } from 'vitest';
import { computeRanking, playerResult } from '../../../shared/game/ranking';
import type { GameState } from '../../../shared/game/types';
import { act, host, inReveal, player } from './helpers';

/** Vota numa rodada inteira, a partir da revelação, e passa para a próxima. */
function voteRound(state: GameState, votes: Record<string, string>): GameState {
  let next = act(state, host, { type: 'open_voting' });
  for (const [voter, author] of Object.entries(votes)) {
    next = act(next, player(voter), { type: 'cast_vote', authorId: author });
  }
  if (next.phase === 'voting') next = act(next, host, { type: 'close_voting' });
  return act(next, host, { type: 'next_reveal' });
}

describe('pontuação e ranking', () => {
  it('cada voto vale 10 pontos e a mais votada de cada pergunta ganha 3 de bônus', () => {
    // Pergunta 1: a Bia é a mais votada. Pergunta 2: o Caio é o mais votado.
    let state = inReveal(['ana', 'bia', 'caio'], 2);
    state = voteRound(state, { ana: 'bia', caio: 'bia', bia: 'caio' });
    state = voteRound(state, { ana: 'caio', bia: 'caio', caio: 'ana' });

    const ranking = computeRanking(state);
    expect(ranking.map((e) => [e.name, e.points, e.votesReceived, e.topAnswers])).toEqual([
      ['caio', 10 + 23, 3, 1],
      ['bia', 23, 2, 1],
      ['ana', 10, 1, 0],
    ]);
  });

  it('empate no topo dá o bônus a todos os empatados, e empate no total divide a posição', () => {
    let state = inReveal(['ana', 'bia', 'caio', 'davi'], 2);
    state = voteRound(state, { ana: 'bia', bia: 'caio', caio: 'bia', davi: 'bia' });
    state = voteRound(state, { ana: 'caio', bia: 'caio', caio: 'ana', davi: 'ana' });
    expect(state.phase).toBe('podium');

    const ranking = computeRanking(state);
    expect(ranking.map((entry) => [entry.name, entry.points, entry.position])).toEqual([
      ['bia', 33, 1],
      ['caio', 33, 1],
      ['ana', 23, 3],
      ['davi', 0, 4],
    ]);
  });

  it('pergunta sem votos não dá bônus a ninguém', () => {
    let state = inReveal(['ana', 'bia'], 1);
    state = voteRound(state, {});
    expect(computeRanking(state).every((entry) => entry.points === 0)).toBe(true);
  });

  it('jogador expulso sai do ranking e os votos nele deixam de contar', () => {
    let state = inReveal(['ana', 'bia', 'caio'], 1);
    state = act(state, host, { type: 'open_voting' });
    state = act(state, player('ana'), { type: 'cast_vote', authorId: 'caio' });
    state = act(state, host, { type: 'kick_player', playerId: 'caio' });
    state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });

    const ranking = computeRanking(state);
    expect(ranking.map((entry) => entry.playerId)).not.toContain('caio');
    expect(ranking.every((entry) => entry.points === 0)).toBe(true);
  });

  it('resultado individual traz posição, votos e a melhor resposta', () => {
    let state = inReveal(['ana', 'bia', 'caio'], 2);
    state = voteRound(state, { bia: 'ana', caio: 'ana', ana: 'bia' });
    state = voteRound(state, { bia: 'ana', caio: 'bia', ana: 'caio' });

    const result = playerResult(state, 'ana');
    expect(result).toMatchObject({
      position: 1,
      totalPlayers: 3,
      // Pergunta 1: 2 votos e a mais votada (23). Pergunta 2: empate triplo com 1 voto (13).
      points: 36,
      votesReceived: 3,
      topAnswers: 2,
      answersSubmitted: 2,
      totalQuestions: 2,
    });
    expect(result?.bestAnswer).toMatchObject({
      questionIndex: 0,
      votes: 2,
      text: 'ana na rodada 0',
    });
  });

  it('jogador sem votos não tem melhor resposta', () => {
    let state = inReveal(['ana', 'bia'], 1);
    state = voteRound(state, {});
    expect(playerResult(state, 'ana')?.bestAnswer).toBeNull();
  });
});
