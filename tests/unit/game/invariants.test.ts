import { afterAll, describe, expect, it } from 'vitest';
import { AVATAR_COLORS } from '../../../shared/avatars/catalog';
import { LIMITS } from '../../../shared/game/limits';
import { applyCommand } from '../../../shared/game/machine';
import { computeRanking } from '../../../shared/game/ranking';
import type { Actor, Command, GameState } from '../../../shared/game/types';
import { newGame, NOW } from './helpers';

/** Gerador pseudoaleatório com semente, para o teste ser reproduzível. */
function random(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1_103_515_245 + 12_345) % 2_147_483_648;
    return value / 2_147_483_648;
  };
}

const PLAYERS = ['ana', 'bia', 'caio', 'davi', 'eva'];

function randomAction(next: () => number): { actor: Actor; command: Command } {
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!;
  const someone = pick([...PLAYERS, 'intruso']);
  const roll = next();

  if (roll < 0.15) {
    return {
      actor: { role: 'guest' },
      command: {
        type: 'join',
        playerId: someone,
        name: pick(['Ana', 'ana', 'Bia', 'Caio', 'Davi', 'Eva', '']),
        avatar: { base: 'redondo', color: pick(AVATAR_COLORS).id, accessory: 'nenhum' },
      },
    };
  }
  if (roll < 0.5) {
    return {
      actor: { role: 'player', playerId: someone },
      command: {
        type: 'submit_answer',
        text: pick(['oi', 'resposta', 'Wi-Fi da vizinha', 'x'.repeat(200), '  ']),
      },
    };
  }
  if (roll < 0.86) {
    return {
      actor: { role: 'player', playerId: someone },
      command: { type: 'cast_vote', authorId: pick(PLAYERS) },
    };
  }
  if (roll < 0.87) {
    return { actor: { role: 'host' }, command: { type: 'kick_player', playerId: pick(PLAYERS) } };
  }
  return {
    actor: pick<Actor>([{ role: 'host' }, { role: 'player', playerId: someone }]),
    command: pick<Command>([
      { type: 'start_game' },
      { type: 'close_question' },
      { type: 'start_reveal' },
      { type: 'open_voting' },
      { type: 'close_voting' },
      { type: 'next_reveal' },
      { type: 'show_ranking' },
      { type: 'show_ranking' },
      { type: 'restart_game' },
    ]),
  };
}

function checkInvariants(state: GameState): void {
  const ids = new Set(state.players.map((p) => p.id));
  expect(ids.size).toBe(state.players.length);
  expect(state.players.filter((p) => p.status === 'active').length).toBeLessThanOrEqual(
    state.settings.maxPlayers,
  );

  for (const question of state.questions) {
    for (const answer of Object.values(state.answers[question.id] ?? {})) {
      expect(ids.has(answer.playerId)).toBe(true);
      if (answer.text !== null) {
        expect([...answer.text].length).toBeLessThanOrEqual(LIMITS.answerMaxLength);
        expect(answer.text.trim()).not.toBe('');
      }
    }
    for (const [voter, author] of Object.entries(state.votes[question.id] ?? {})) {
      expect(voter).not.toBe(author);
      expect(state.answers[question.id]?.[author]?.status).toBe('submitted');
    }
  }

  // Pontos sempre batem com a regra: 10 por voto válido + 3 por pergunta em que foi a mais votada.
  const ranking = computeRanking(state);
  const totalVotes = state.questions.reduce(
    (sum, q) => sum + Object.keys(state.votes[q.id] ?? {}).length,
    0,
  );
  for (const entry of ranking) {
    expect(entry.points).toBe(entry.votesReceived * 10 + entry.topAnswers * 3);
    expect(entry.topAnswers).toBeLessThanOrEqual(state.questions.length);
  }
  expect(ranking.reduce((sum, entry) => sum + entry.votesReceived, 0)).toBeLessThanOrEqual(
    totalVotes,
  );
}

describe('invariantes sob ações aleatórias', () => {
  const phasesSeen = new Set<string>();
  let votesCast = 0;

  // Garante que o teste aleatório realmente chega à votação e ao fim da partida.
  afterAll(() => {
    expect([...phasesSeen]).toEqual(expect.arrayContaining(['voting', 'podium', 'ranking']));
    expect(votesCast).toBeGreaterThan(0);
  });

  it.each([1, 7, 42, 1234, 99_999])('nenhuma sequência quebra as regras (semente %i)', (seed) => {
    const next = random(seed);
    let state = newGame(3, { maxPlayers: 4 });
    let version = state.version;

    for (let step = 0; step < 1_500; step += 1) {
      const { actor, command } = randomAction(next);
      const result = applyCommand(state, actor, command, { now: NOW + step });
      if (result.ok) {
        expect(result.value.version).toBe(version + 1);
        state = result.value;
        version = state.version;
        phasesSeen.add(state.phase);
        if (command.type === 'cast_vote') votesCast += 1;
        checkInvariants(state);
      }
    }
  });
});
