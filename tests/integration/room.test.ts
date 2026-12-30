import type { ChildProcess } from 'node:child_process';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { PlayerJoined, RoomCreated, RoomSummary } from '../../shared/events';
import { Device, startServer } from './helpers';

const PORT = 4_124;
const BASE = `http://127.0.0.1:${PORT}`;
const AVATAR = { base: 'redondo', color: 'azul', accessory: 'oculos' } as const;

let server: ChildProcess;
const devices: Device[] = [];

function device(): Device {
  const created = new Device(PORT);
  devices.push(created);
  return created;
}

async function createRoom(host: Device): Promise<RoomCreated> {
  const result = await host.call<RoomCreated>('host:create_room', {
    roomName: 'Churrasco do sábado',
    hostName: 'João',
    questions: ['Pior nome para um cachorro?', 'Pior presente de Natal?'],
    settings: { autoAdvance: true },
    replace: true,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result;
}

async function joinRoom(player: Device, roomCode: string, name: string): Promise<PlayerJoined> {
  const result = await player.call<PlayerJoined>('player:join', { roomCode, name, avatar: AVATAR });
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

describe('sala e lobby em tempo real', () => {
  it('o administrador cria a sala e os jogadores aparecem ao vivo para todos', async () => {
    const host = device();
    const room = await createRoom(host);
    await host.until((d) => d.last?.view.phase === 'lobby');
    expect(host.last?.view.questions).toHaveLength(2);
    expect(host.last?.displayToken).toBe(room.displayToken);

    const summary = (await (
      await fetch(`${BASE}/api/rooms/${room.roomCode}`)
    ).json()) as RoomSummary;
    expect(summary).toMatchObject({ roomName: 'Churrasco do sábado', acceptingPlayers: true });

    const ana = device();
    const bia = device();
    await joinRoom(ana, room.roomCode, 'Ana');
    await joinRoom(bia, room.roomCode.toLowerCase(), 'Bia');

    await host.until((d) => d.last?.view.players.length === 2);
    await ana.until((d) => d.last?.view.players.length === 2);
    expect(ana.last?.view.players.map((p) => p.name)).toEqual(['Ana', 'Bia']);
    expect(ana.last?.view.questions).toBeNull();
    expect(ana.last?.displayToken).toBeNull();

    const tv = device();
    const watch = await tv.call('session:resume', {
      role: 'display',
      roomCode: room.roomCode,
      token: room.displayToken,
    });
    expect(watch.ok).toBe(true);
    await tv.until((d) => d.last?.view.role === 'display' && d.last.view.players.length === 2);
    // O console fica sabendo que a TV abriu (para não tocar os sons duas vezes) e fechou.
    await host.until((d) => d.last?.displayOnline === true);
    expect(Math.abs((host.last?.serverTime ?? 0) - Date.now())).toBeLessThan(5_000);
    tv.close();
    await host.until((d) => d.last?.displayOnline === false);
  });

  it('o jogador recarrega a página e volta como o mesmo jogador', async () => {
    const host = device();
    const room = await createRoom(host);
    const phone = device();
    const joined = await joinRoom(phone, room.roomCode, 'Caio');

    phone.close();
    await host.until((d) => d.last?.view.players[0]?.connected === false);

    const reloaded = device();
    const resumed = await reloaded.call('session:resume', {
      role: 'player',
      roomCode: room.roomCode,
      token: joined.playerToken,
    });
    expect(resumed.ok).toBe(true);
    await host.until((d) => d.last?.view.players[0]?.connected === true);
    await reloaded.until((d) => d.last?.view.me?.playerId === joined.playerId);
    expect(host.last?.view.players).toHaveLength(1);
  });

  it('o administrador volta depois de fechar a aba e os jogadores veem quando ele sai', async () => {
    const host = device();
    const room = await createRoom(host);
    const phone = device();
    await joinRoom(phone, room.roomCode, 'Duda');
    await phone.until((d) => d.last?.hostOnline === true);

    host.close();
    await phone.until((d) => d.last?.hostOnline === false);

    const hostAgain = device();
    const resumed = await hostAgain.call('session:resume', { role: 'host', token: room.hostToken });
    expect(resumed.ok).toBe(true);
    await phone.until((d) => d.last?.hostOnline === true);
  });

  it('jogador não controla a partida nem se passa pelo administrador', async () => {
    const host = device();
    const room = await createRoom(host);
    const phone = device();
    await joinRoom(phone, room.roomCode, 'Eva');

    const start = await phone.call('host:command', { command: { type: 'start_game' } });
    expect(start.ok || start.error.code).toBe('forbidden');

    const fake = await phone.call('session:resume', { role: 'host', token: 'chute' });
    expect(fake.ok).toBe(false);

    const garbage = await phone.call('player:command', { type: 'dar_pontos', pontos: 1000 });
    expect(garbage.ok || garbage.error.code).toBe('invalid_input');
  });

  it('expulsar um jogador encerra a sessão dele e atualiza o lobby', async () => {
    const host = device();
    const room = await createRoom(host);
    const phone = device();
    const joined = await joinRoom(phone, room.roomCode, 'Fábio');

    const kick = await host.call('host:command', {
      command: { type: 'kick_player', playerId: joined.playerId },
    });
    expect(kick.ok).toBe(true);
    await phone.until((d) => d.ended === 'kicked');
    await host.until((d) => d.last?.view.players.length === 0);

    const reuse = await device().call('session:resume', {
      role: 'player',
      roomCode: room.roomCode,
      token: joined.playerToken,
    });
    expect(reuse.ok).toBe(false);
  });

  it('o início da partida chega a todos e quem chega depois espera a próxima pergunta', async () => {
    const host = device();
    const room = await createRoom(host);
    const ana = device();
    const bia = device();
    await joinRoom(ana, room.roomCode, 'Ana');
    await joinRoom(bia, room.roomCode, 'Bia');
    await host.until((d) => d.last?.view.players.length === 2);

    const version = host.last?.view.version;
    const start = await host.call('host:command', {
      expectedVersion: version,
      command: { type: 'start_game' },
    });
    expect(start.ok).toBe(true);

    const repeated = await host.call('host:command', {
      expectedVersion: version,
      command: { type: 'start_game' },
    });
    expect(repeated.ok || repeated.error.code).toBe('stale_version');

    await ana.until((d) => d.last?.view.phase === 'answering');
    await bia.until((d) => d.last?.view.currentQuestion?.text === 'Pior nome para um cachorro?');

    const lateDevice = device();
    const late = await lateDevice.call('player:join', {
      roomCode: room.roomCode,
      name: 'Atrasado',
      avatar: AVATAR,
    });
    expect(late.ok).toBe(true);
    // Entra esperando: não responde a pergunta em andamento nem conta como jogador dela.
    await lateDevice.until((d) => d.last?.view.me?.waiting === 'question');
    expect(lateDevice.last?.view.players.find((p) => p.name === 'Atrasado')?.status).toBe(
      'waiting',
    );
    const early = await lateDevice.call('player:command', { type: 'submit_answer', text: 'Oi' });
    expect(early.ok || early.error.code).toBe('forbidden');
  });

  it('criar uma sala nova encerra a anterior para todos', async () => {
    const host = device();
    const room = await createRoom(host);
    const phone = device();
    await joinRoom(phone, room.roomCode, 'Gil');

    const second = await createRoom(host);
    expect(second.roomCode).not.toBe(room.roomCode);
    await phone.until((d) => d.ended === 'room_closed');
    expect((await fetch(`${BASE}/api/rooms/${room.roomCode}`)).status).toBe(404);
  });
});
