import type { ChildProcess } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AVATAR_ACCESSORIES, AVATAR_COLORS } from '../../shared/avatars/catalog';
import type { PlayerJoined, RoomCreated } from '../../shared/events';
import { LIMITS } from '../../shared/game/limits';
import { Device, startServer } from './helpers';

const PORT = 4_125;
const PLAYERS = LIMITS.maxPlayersCap;
const QUESTIONS = ['Pior nome para um cachorro?', 'Pior presente de Natal?', 'Pior desculpa?'];

let server: ChildProcess;
const devices: Device[] = [];

beforeAll(async () => {
  server = await startServer(PORT);
}, 20_000);

afterAll(() => {
  devices.forEach((device) => device.close());
  server?.kill('SIGTERM');
});

/** Comando do administrador com a versão que ele está vendo, como faz o console. */
async function hostStep(host: Device, type: string): Promise<void> {
  const result = await host.call('host:command', {
    expectedVersion: host.last?.view.version,
    command: { type },
  });
  if (!result.ok) throw new Error(`${type}: ${result.error.message}`);
}

describe('sala cheia', () => {
  it(`${PLAYERS} jogadores jogam uma partida inteira sem perder nada`, async () => {
    const started = Date.now();
    const host = new Device(PORT);
    devices.push(host);
    const room = await host.call<RoomCreated>('host:create_room', {
      roomName: 'Festa grande',
      hostName: 'João',
      questions: QUESTIONS,
      settings: { maxPlayers: PLAYERS, autoAdvance: true },
      replace: true,
    });
    if (!room.ok) throw new Error(room.error.message);

    // Todos entram ao mesmo tempo.
    const players = Array.from({ length: PLAYERS }, () => new Device(PORT));
    devices.push(...players);
    const joined = await Promise.all(
      players.map((player, index) =>
        player.call<PlayerJoined>('player:join', {
          roomCode: room.roomCode,
          name: `Jogador ${index + 1}`,
          avatar: {
            base: 'redondo',
            color: AVATAR_COLORS[index % AVATAR_COLORS.length]!.id,
            accessory: AVATAR_ACCESSORIES[index % AVATAR_ACCESSORIES.length]!.id,
          },
        }),
      ),
    );
    expect(joined.every((result) => result.ok)).toBe(true);
    await host.until((d) => d.last?.view.players.length === PLAYERS);

    // O 21º é recusado: a sala está cheia.
    const extra = new Device(PORT);
    devices.push(extra);
    const full = await extra.call('player:join', {
      roomCode: room.roomCode,
      name: 'Sobrando',
      avatar: { base: 'redondo', color: 'azul', accessory: 'nenhum' },
    });
    expect(full.ok || full.error.code).toBe('room_full');

    await hostStep(host, 'start_game');

    // Respostas: todos respondem ao mesmo tempo; a pergunta avança sozinha.
    for (let round = 0; round < QUESTIONS.length; round += 1) {
      await Promise.all(
        players.map((p) => p.until((d) => d.last?.view.currentQuestion?.index === round)),
      );
      const sent = await Promise.all(
        players.map((player, index) =>
          player.call('player:command', {
            type: 'submit_answer',
            text: `Resposta ${index + 1}.${round}`,
          }),
        ),
      );
      expect(sent.every((result) => result.ok)).toBe(true);
    }
    await host.until((d) => d.last?.view.phase === 'answers_closed');
    await hostStep(host, 'start_reveal');

    // Votação: cada um vota numa resposta diferente da própria, todos ao mesmo tempo.
    for (let round = 0; round < QUESTIONS.length; round += 1) {
      await host.until(
        (d) => d.last?.view.phase === 'revealing' && d.last.view.questionIndex === round,
      );
      expect(host.last?.view.reveal?.answers).toHaveLength(PLAYERS);
      await hostStep(host, 'open_voting');
      await Promise.all(
        players.map((p) => p.until((d) => (d.last?.view.me?.voteTargets.length ?? 0) > 0)),
      );

      const votes = await Promise.all(
        players.map((player, index) => {
          const targets = player.last?.view.me?.voteTargets ?? [];
          return player.call('player:command', {
            type: 'cast_vote',
            authorId: targets[(index * 7 + round) % targets.length],
          });
        }),
      );
      expect(votes.every((result) => result.ok)).toBe(true);
      await host.until((d) => d.last?.view.phase === 'vote_closed');
      await hostStep(host, 'next_reveal');
    }

    await host.until((d) => d.last?.view.phase === 'podium');
    await hostStep(host, 'show_ranking');
    await Promise.all(players.map((p) => p.until((d) => d.last?.view.phase === 'ranking')));

    // Todos veem o mesmo ranking, e a conta fecha: 20 votos por pergunta, 10 pontos cada.
    const ranking = host.last?.view.ranking ?? [];
    expect(ranking).toHaveLength(PLAYERS);
    const totalVotes = ranking.reduce((sum, entry) => sum + entry.votesReceived, 0);
    expect(totalVotes).toBe(PLAYERS * QUESTIONS.length);
    for (const entry of ranking) {
      expect(entry.points).toBe(entry.votesReceived * 10 + entry.bonusPoints);
    }
    for (const [index, player] of players.entries()) {
      const mine = ranking.find(
        (entry) => entry.playerId === (joined[index] as PlayerJoined).playerId,
      );
      expect(player.last?.view.ranking).toEqual(ranking);
      expect(player.last?.view.me?.result?.position).toBe(mine?.position);
    }

    // Nenhuma mensagem fica grande demais para o Wi-Fi de casa, e tudo é rápido.
    const biggest = Math.max(host.maxUpdateBytes, ...players.map((p) => p.maxUpdateBytes));
    expect(biggest).toBeLessThan(32_000);
    expect(Date.now() - started).toBeLessThan(20_000);
    console.log(
      `Sala cheia: ${PLAYERS} jogadores, ${Date.now() - started} ms, maior atualização ${biggest} bytes.`,
    );
  }, 60_000);
});
