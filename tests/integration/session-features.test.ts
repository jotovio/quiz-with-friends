import type { ChildProcess } from 'node:child_process';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { PlayerJoined, RoomCreated, RoomSummary } from '../../shared/events';
import { Device, startServer } from './helpers';

/*
 * Pelo servidor de verdade: o administrador que joga (link secreto), quem entra no meio da
 * partida, o placar da noite depois de recarregar e os tomates contados para o prêmio.
 */

const PORT = 4_163;
const BASE = `http://127.0.0.1:${PORT}`;
const AVATAR = { base: 'redondo', color: 'azul', accessory: 'oculos' } as const;

let server: ChildProcess;
const devices: Device[] = [];

function device(): Device {
  const created = new Device(PORT);
  devices.push(created);
  return created;
}

async function createRoom(host: Device, hostPlays: boolean): Promise<RoomCreated> {
  const result = await host.call<RoomCreated>('host:create_room', {
    roomName: 'Noite de jogos',
    hostName: 'João',
    questions: ['Pior nome para um cachorro?'],
    settings: { autoAdvance: true, hostPlays, theme: 'chalkboard' },
    replace: true,
  });
  if (!result.ok) throw new Error(result.error.message);
  await host.until((d) => d.last?.view.phase === 'lobby');
  return result;
}

async function join(
  phone: Device,
  roomCode: string,
  name: string,
  hostKey?: string,
): Promise<PlayerJoined> {
  const result = await phone.call<PlayerJoined>('player:join', {
    roomCode,
    name,
    avatar: AVATAR,
    ...(hostKey ? { hostKey } : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result;
}

beforeAll(async () => {
  server = await startServer(PORT);
}, 20_000);

afterEach(() => {
  devices.splice(0).forEach((item) => item.close());
});

afterAll(() => {
  server?.kill('SIGTERM');
});

describe('administrador que também joga', () => {
  it('só o console recebe o código do link; com ele, o administrador vira um jogador só', async () => {
    const host = device();
    const room = await createRoom(host, true);
    const key = host.last?.hostJoinKey;
    expect(key).toBeTruthy();

    const summary = (await (
      await fetch(`${BASE}/api/rooms/${room.roomCode}`)
    ).json()) as RoomSummary;
    expect(JSON.stringify(summary)).not.toContain(key!);
    expect(summary.theme).toBe('chalkboard');

    const ana = device();
    await join(ana, room.roomCode, 'Ana');
    await ana.until((d) => d.last !== null);
    expect(ana.last?.hostJoinKey).toBeNull();

    // Código errado: recusado.
    const forged = await device().call('player:join', {
      roomCode: room.roomCode,
      name: 'Falso',
      avatar: AVATAR,
      hostKey: 'codigo-inventado',
    });
    expect(forged.ok || forged.error.code).toBe('forbidden');

    const phone = device();
    const first = await join(phone, room.roomCode, 'João', key!);
    // Outro aparelho com o mesmo link assume o mesmo jogador, sem duplicar.
    const tablet = device();
    const second = await join(tablet, room.roomCode, 'João de novo', key!);
    expect(second.playerId).toBe(first.playerId);
    await host.until((d) => d.last?.view.players.length === 2);
    const me = host.last?.view.players.find((p) => p.id === first.playerId);
    expect(me).toMatchObject({ name: 'João', isHost: true });
  });

  it('sem a opção ligada, não há código e o link não vale', async () => {
    const host = device();
    const room = await createRoom(host, false);
    expect(host.last?.hostJoinKey).toBeNull();
    const attempt = await device().call('player:join', {
      roomCode: room.roomCode,
      name: 'João',
      avatar: AVATAR,
      hostKey: 'qualquer',
    });
    expect(attempt.ok || attempt.error.code).toBe('forbidden');
  });
});

describe('partida em andamento, placar da noite e tomates', () => {
  it('quem chega espera; o placar e os prêmios sobrevivem a recarregar a página', async () => {
    const host = device();
    const room = await createRoom(host, false);
    const ana = device();
    const bia = device();
    const anaJoin = await join(ana, room.roomCode, 'Ana');
    const biaJoin = await join(bia, room.roomCode, 'Bia');
    await host.until((d) => d.last?.view.players.length === 2);
    await host.call('host:command', { command: { type: 'start_game' } });

    const summary = (await (
      await fetch(`${BASE}/api/rooms/${room.roomCode}`)
    ).json()) as RoomSummary;
    expect(summary).toMatchObject({ inProgress: true, acceptingPlayers: true });
    const caio = device();
    await join(caio, room.roomCode, 'Caio');
    await caio.until((d) => d.last?.view.me?.waiting === 'game');

    await ana.call('player:command', { type: 'submit_answer', text: 'Totó' });
    await bia.call('player:command', { type: 'submit_answer', text: 'Rex' });
    await host.until((d) => d.last?.view.phase === 'answers_closed');
    await host.call('host:command', { command: { type: 'start_reveal' } });
    await host.until((d) => d.last?.view.phase === 'voting');
    await bia.call('player:command', { type: 'cast_vote', authorId: anaJoin.playerId });
    await ana.call('player:command', { type: 'cast_vote', authorId: biaJoin.playerId });
    await host.until((d) => d.last?.view.phase === 'vote_closed');
    await host.call('host:command', { command: { type: 'next_reveal' } });
    await host.until((d) => d.last?.view.phase === 'podium');

    // Volta ao pódio pela lista (já montado) e lança: o servidor conta para o prêmio.
    await host.call('host:command', { command: { type: 'show_ranking' } });
    await host.until((d) => d.last?.view.phase === 'ranking');
    await host.call('host:command', { command: { type: 'show_podium' } });
    await host.until((d) => d.last?.view.phase === 'podium');
    for (let i = 0; i < 3; i += 1) {
      const thrown = await bia.call('podium:throw', { targetId: anaJoin.playerId });
      expect(thrown.ok).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
    await host.call('host:command', { command: { type: 'show_ranking' } });
    await host.until((d) => d.last?.view.phase === 'ranking');
    const tomato = host.last?.view.awards?.find((award) => award.id === 'tomatoes');
    expect(tomato).toMatchObject({
      winnerIds: [anaJoin.playerId],
      detail: 'Recebeu 3 lançamentos no pódio',
    });

    // Recarregar a página (nova conexão com a mesma credencial) mantém o placar da noite.
    const reloaded = device();
    const resumed = await reloaded.call('session:resume', {
      role: 'player',
      roomCode: room.roomCode,
      token: anaJoin.playerToken,
    });
    expect(resumed.ok).toBe(true);
    await reloaded.until((d) => d.last?.view.night !== null && d.last?.view.night !== undefined);
    expect(reloaded.last?.view.night?.rows.map((row) => row.name).sort()).toEqual(['Ana', 'Bia']);

    // Jogar de novo: o Caio entra, e o placar continua.
    await host.call('host:command', { command: { type: 'restart_game' } });
    await caio.until((d) => d.last?.view.phase === 'lobby' && d.last.view.me?.waiting === null);
    expect(host.last?.view.night?.matches).toBe(1);
  }, 30_000);
});
