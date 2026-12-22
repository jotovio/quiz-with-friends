import { afterAll, describe, expect, it } from 'vitest';
import { AVATAR_COLORS } from '../../../shared/avatars/catalog';
import { LIMITS } from '../../../shared/game/limits';
import { applyCommand } from '../../../shared/game/machine';
import { computeRanking } from '../../../shared/game/ranking';
import { ANSWER_GRACE_MS } from '../../../shared/game/timing';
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

  // Pontos sempre batem com a regra: 10 por voto válido + bônus (no máximo 3 por pergunta).
  const ranking = computeRanking(state);
  const totalVotes = state.questions.reduce(
    (sum, q) => sum + Object.keys(state.votes[q.id] ?? {}).length,
    0,
  );
  for (const entry of ranking) {
    expect(entry.points).toBe(entry.votesReceived * 10 + entry.bonusPoints);
    expect(entry.bonusPoints).toBeLessThanOrEqual(state.questions.length * 3);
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

/** Mesmas regras, agora com tempo para responder, abertura das perguntas e o alarme do servidor. */
function checkTiming(state: GameState, now: number): void {
  expect(state.phaseStartedAt).toBeLessThanOrEqual(now);
  if (state.phase !== 'answering') {
    expect(state.answerWindow).toBeNull();
    return;
  }
  const window = state.answerWindow;
  expect(window).not.toBeNull();
  if (!window) return;
  expect(window.opensAt - state.phaseStartedAt).toBe(state.questionIntroMs);
  const limit = state.settings.answerTimeLimitSec;
  expect(window.deadline).toBe(limit === null ? null : window.opensAt + limit * 1_000);
  // Nenhuma resposta da pergunta aberta chegou depois do prazo com tolerância.
  const question = state.questions[state.questionIndex];
  for (const answer of Object.values(state.answers[question?.id ?? ''] ?? {})) {
    if (answer.status === 'submitted' && window.deadline !== null) {
      expect(answer.at).toBeLessThanOrEqual(window.deadline + ANSWER_GRACE_MS);
    }
  }
}

describe('invariantes com tempo para responder', () => {
  const reasons = new Set<string>();

  afterAll(() => {
    // O teste aleatório passa por todos os motivos de ficar sem resposta.
    expect([...reasons]).toEqual(expect.arrayContaining(['timeout', 'closed', 'disconnected']));
  });

  it.each([3, 11, 2024])(
    'prazos, abertura e alarme nunca quebram as regras (semente %i)',
    (seed) => {
      const next = random(seed);
      let state = newGame(3, { maxPlayers: 4, answerTimeLimitSec: 10 }, 3_000);
      let now = NOW;

      for (let step = 0; step < 1_500; step += 1) {
        now += Math.floor(next() * 2_500);
        const roll = next();
        let actor: Actor;
        let command: Command;
        if (roll < 0.06) {
          actor = { role: 'system' };
          command = { type: 'expire_question', questionIndex: Math.floor(next() * 3) };
        } else if (roll < 0.1) {
          actor = { role: 'system' };
          command = {
            type: 'set_connection',
            playerId: PLAYERS[Math.floor(next() * PLAYERS.length)]!,
            connected: next() < 0.5,
          };
        } else {
          ({ actor, command } = randomAction(next));
        }

        const result = applyCommand(state, actor, command, { now });
        if (!result.ok) continue;
        state = result.value;
        checkInvariants(state);
        checkTiming(state, now);
        for (const answers of Object.values(state.answers)) {
          for (const answer of Object.values(answers)) {
            if (answer.status === 'missed') {
              expect(answer.missedReason).toBeDefined();
              reasons.add(answer.missedReason ?? '');
            } else {
              expect(answer.missedReason).toBeUndefined();
            }
          }
        }
      }
    },
  );
});

describe('invariantes do baralho (Cartas Sem Filtro)', () => {
  it.each([1, 42, 777])(
    'nenhuma carta em dois lugares ao mesmo tempo (semente %i)',
    async (seed) => {
      const { seeded, join } = await import('./helpers');
      const next = random(seed);
      const rng = seeded(seed);
      let state = newGame(
        4,
        { maxPlayers: 4, resetHandEachQuestion: seed === 42, handResetLimit: null },
        0,
        'cards',
      );
      for (const id of PLAYERS.slice(0, 4)) state = join(state, id);
      let now = NOW;
      for (let step = 0; step < 1_200; step += 1) {
        now += 50;
        const who = PLAYERS[Math.floor(next() * PLAYERS.length)]!;
        const hand = state.cards?.hands[who] ?? [];
        const roll = next();
        const attempt: { actor: Actor; command: Command } =
          roll < 0.5 && hand.length > 0
            ? {
                actor: { role: 'player', playerId: who },
                command: { type: 'submit_answer', cardId: hand[Math.floor(next() * hand.length)]! },
              }
            : roll < 0.6
              ? { actor: { role: 'player', playerId: who }, command: { type: 'reset_hand' } }
              : roll < 0.62
                ? { actor: { role: 'player', playerId: who }, command: { type: 'leave' } }
                : randomAction(next);
        const result = applyCommand(state, attempt.actor, attempt.command, { now, random: rng });
        if (!result.ok) continue;
        state = result.value;
        if (!state.cards) continue;
        const played = Object.values(
          state.answers[state.questions[state.questionIndex]?.id ?? ''] ?? {},
        )
          .filter((answer) => state.phase === 'answering' && answer.cardId)
          .map((answer) => answer.cardId!);
        const everywhere = [
          ...state.cards.deck,
          ...state.cards.discard,
          ...Object.values(state.cards.hands).flat(),
          ...played,
        ];
        expect(new Set(everywhere).size).toBe(everywhere.length);
        for (const hand of Object.values(state.cards.hands))
          expect(hand.length).toBeLessThanOrEqual(15);
      }
    },
  );
});
