import { describe, expect, it } from 'vitest';
import { RoomManager } from '../../server/room/room-manager';
import { isLocalAddress, clientAddress } from '../../server/realtime/local-address';
import { RateLimiter } from '../../server/realtime/rate-limit';

const AVATAR = { base: 'redondo', color: 'verde', accessory: 'nenhum' } as const;

function setup() {
  let clock = 1_000;
  let counter = 0;
  const manager = new RoomManager({
    now: () => clock,
    newId: () => `id${++counter}`,
    newToken: () => `tok${++counter}`,
    newRoomCode: () => 'K7RX4P',
    hostAbsentTimeoutMs: 1_000,
    finishedTimeoutMs: 500,
  });
  const created = manager.createRoom({ roomName: 'Sala', hostName: 'João', questions: ['Q?'] });
  if (!created.ok) throw new Error(created.error.message);
  return {
    manager,
    room: created.value,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

describe('gerenciador da sala', () => {
  it('sabe quando a tela separada da TV está aberta', () => {
    const { manager } = setup();
    expect(manager.displayOnline).toBe(false);
    expect(manager.attach({ role: 'display', playerId: null }, 'tv1')).toBe(true);
    expect(manager.attach({ role: 'display', playerId: null }, 'tv2')).toBe(false);
    expect(manager.displayOnline).toBe(true);
    expect(manager.detach('tv1')).toBe(false);
    expect(manager.displayOnline).toBe(true);
    expect(manager.detach('tv2')).toBe(true);
    expect(manager.displayOnline).toBe(false);
  });

  it('recusa uma segunda sala, a não ser que seja para substituir', () => {
    const { manager } = setup();
    const again = manager.createRoom({ roomName: 'Outra', hostName: 'João', questions: ['Q?'] });
    expect(again.ok).toBe(false);
    const replaced = manager.createRoom(
      { roomName: 'Outra', hostName: 'João', questions: ['Q?'] },
      true,
    );
    expect(replaced.ok).toBe(true);
  });

  it('cada credencial só vale para o papel dela', () => {
    const { manager, room } = setup();
    const joined = manager.join({ roomCode: 'k7rx4p', name: 'Ana', avatar: AVATAR });
    if (!joined.ok) throw new Error(joined.error.message);

    expect(manager.authenticate({ role: 'host', token: room.hostToken })?.role).toBe('host');
    expect(manager.authenticate({ role: 'host', token: room.displayToken })).toBeNull();
    expect(
      manager.authenticate({ role: 'player', roomCode: 'K7RX4P', token: joined.value.playerToken }),
    ).toEqual({ role: 'player', playerId: joined.value.playerId });
    expect(
      manager.authenticate({ role: 'player', roomCode: 'OUTRA1', token: joined.value.playerToken }),
    ).toBeNull();
  });

  it('marca o jogador como desconectado só quando a última aba fecha', () => {
    const { manager } = setup();
    const joined = manager.join({ roomCode: 'K7RX4P', name: 'Ana', avatar: AVATAR });
    if (!joined.ok) throw new Error(joined.error.message);
    const session = { role: 'player' as const, playerId: joined.value.playerId };

    manager.attach(session, 's1');
    manager.attach(session, 's2');
    expect(manager.detach('s1')).toBe(false);
    expect(manager.state?.players[0]?.connected).toBe(true);
    expect(manager.detach('s2')).toBe(true);
    expect(manager.state?.players[0]?.connected).toBe(false);
  });

  it('fecha a sala quando o administrador some por tempo demais', () => {
    const { manager, advance } = setup();
    manager.attach({ role: 'host', playerId: null }, 'h1');
    advance(5_000);
    expect(manager.sweep()).toBe(false);

    manager.detach('h1');
    advance(500);
    expect(manager.sweep()).toBe(false);
    advance(600);
    expect(manager.sweep()).toBe(true);
    expect(manager.state).toBeNull();
  });
});

describe('endereço local', () => {
  it('reconhece o próprio computador', () => {
    const own = new Set(['192.168.0.15']);
    expect(isLocalAddress('127.0.0.1', own)).toBe(true);
    expect(isLocalAddress('::1', own)).toBe(true);
    expect(isLocalAddress('::ffff:192.168.0.15', own)).toBe(true);
    expect(isLocalAddress('192.168.0.33', own)).toBe(false);
  });

  it('só confia no cabeçalho do proxy quando mandado', () => {
    const headers = { 'x-forwarded-for': '192.168.0.33, 127.0.0.1' };
    expect(clientAddress('127.0.0.1', headers, true)).toBe('192.168.0.33');
    expect(clientAddress('127.0.0.1', headers, false)).toBe('127.0.0.1');
  });
});

describe('limite de mensagens', () => {
  it('segura rajadas e libera com o tempo', () => {
    let now = 0;
    const limiter = new RateLimiter(3, 1, () => now);
    expect([limiter.tryTake(), limiter.tryTake(), limiter.tryTake(), limiter.tryTake()]).toEqual([
      true,
      true,
      true,
      false,
    ]);
    now += 1_000;
    expect(limiter.tryTake()).toBe(true);
  });
});
