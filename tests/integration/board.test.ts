import type { ChildProcess } from 'node:child_process';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { PlayerJoined, RoomCreated } from '../../shared/events';
import { Device, startServer } from './helpers';

const PORT = 4_131;
const AVATAR = { base: 'gatinho', color: 'turquesa', accessory: 'fone' } as const;

let server: ChildProcess;
const devices: Device[] = [];

function device(): Device {
  const created = new Device(PORT);
  devices.push(created);
  return created;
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

async function room(): Promise<{ host: Device; code: string }> {
  const host = device();
  const created = await host.call<RoomCreated>('host:create_room', {
    roomName: 'Quadro',
    hostName: 'João',
    questions: ['Pergunta?'],
    replace: true,
  });
  if (!created.ok) throw new Error(created.error.message);
  return { host, code: created.roomCode };
}

async function join(code: string, name: string): Promise<{ phone: Device; joined: PlayerJoined }> {
  const phone = device();
  const joined = await phone.call<PlayerJoined>('player:join', {
    roomCode: code,
    name,
    avatar: AVATAR,
  });
  if (!joined.ok) throw new Error(joined.error.message);
  return { phone, joined };
}

const stroke = (id: string, points = [100, 100, 200, 200]) => ({
  id,
  color: 'azul',
  width: 'medio',
  points,
});

describe('quadro colaborativo em tempo real', () => {
  it('dois jogadores desenham juntos, e todos veem os traços na mesma ordem', async () => {
    const { host, code } = await room();
    const { phone: ana } = await join(code, 'Ana');
    const { phone: bia } = await join(code, 'Bia');

    const a = await ana.call<{ seq: number }>('board:start', stroke('traco-ana-01'));
    const b = await bia.call<{ seq: number }>(
      'board:start',
      stroke('traco-bia-01', [150, 150, 160, 160]),
    );
    expect(a.ok && b.ok).toBe(true);
    ana.socket.emit('board:points', { id: 'traco-ana-01', from: 2, points: [300, 300, 400, 400] });
    // Pacote repetido: ignorado.
    ana.socket.emit('board:points', { id: 'traco-ana-01', from: 2, points: [300, 300, 400, 400] });
    ana.socket.emit('board:end', { id: 'traco-ana-01' });

    for (const viewer of [host, bia]) {
      await viewer.until((d) => d.strokes.get('traco-ana-01')?.done === true);
      expect(viewer.strokes.get('traco-ana-01')?.points).toEqual([
        100, 100, 200, 200, 300, 300, 400, 400,
      ]);
    }
    await ana.until((d) => d.strokes.has('traco-bia-01'));
    const order = (d: Device) =>
      [...d.strokes.values()].sort((x, y) => x.seq - y.seq).map((s) => s.id);
    expect(order(host)).toEqual(['traco-ana-01', 'traco-bia-01']);
    // A ordem que cada autor recebeu na confirmação é a mesma que os outros usam.
    if (!a.ok || !b.ok) throw new Error('traço recusado');
    expect(host.strokes.get('traco-ana-01')?.seq).toBe(a.seq);
    expect(ana.strokes.get('traco-bia-01')?.seq).toBe(b.seq);
  });

  it('quem entra depois recebe o quadro inteiro, e quem reconecta também', async () => {
    const { code } = await room();
    const { phone: ana, joined } = await join(code, 'Ana');
    await ana.call('board:start', stroke('traco-ana-02'));
    ana.socket.emit('board:end', { id: 'traco-ana-02' });

    const { phone: caio } = await join(code, 'Caio');
    await caio.until((d) => d.strokes.has('traco-ana-02'));

    // A Ana cai e volta: o quadro continua lá, com a autoria preservada.
    ana.close();
    const again = device();
    const resumed = await again.call('session:resume', {
      role: 'player',
      roomCode: code,
      token: joined.playerToken,
    });
    expect(resumed.ok).toBe(true);
    await again.until((d) => d.snapshots > 0 && d.strokes.has('traco-ana-02'));
    expect(again.strokes.get('traco-ana-02')?.authorId).toBe(joined.playerId);
  });

  it('cada um só apaga os próprios traços, conferido no servidor', async () => {
    const { host, code } = await room();
    const { phone: ana } = await join(code, 'Ana');
    const { phone: bia } = await join(code, 'Bia');
    await ana.call('board:start', stroke('traco-ana-03'));
    await bia.call('board:start', stroke('traco-bia-03'));
    await host.until((d) => d.strokes.size === 2);

    // A Bia tenta apagar o traço da Ana (como se burlasse o navegador): nada acontece.
    const attempt = await bia.call<{ erased: string[] }>('board:erase', {
      ids: ['traco-ana-03', 'traco-bia-03'],
    });
    expect(attempt.ok && attempt.erased).toEqual(['traco-bia-03']);
    await host.until((d) => !d.strokes.has('traco-bia-03'));
    expect(host.strokes.has('traco-ana-03')).toBe(true);

    // Também não dá para continuar o traço de outra pessoa.
    bia.socket.emit('board:points', { id: 'traco-ana-03', from: 2, points: [9, 9] });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(host.strokes.get('traco-ana-03')?.points).toEqual([100, 100, 200, 200]);
  });

  it('o administrador e a TV só olham; ninguém desenha depois que a partida começa', async () => {
    const { host, code } = await room();
    const { phone: ana } = await join(code, 'Ana');
    await join(code, 'Bia');
    const byHost = await host.call('board:start', stroke('traco-host-1'));
    expect(byHost.ok).toBe(false);

    await ana.call('board:start', stroke('traco-ana-04'));
    await host.until((d) => d.strokes.has('traco-ana-04'));
    const started = await host.call('host:command', { command: { type: 'start_game' } });
    expect(started.ok).toBe(true);
    // O quadro da espera é limpo para todos.
    await ana.until((d) => d.strokes.size === 0);
    await host.until((d) => d.strokes.size === 0);
    const late = await ana.call('board:start', stroke('traco-ana-05'));
    expect(late.ok).toBe(false);
  });

  it('desenhar rápido não esbarra no limite de mensagens do jogo', async () => {
    const { host, code } = await room();
    const { phone: ana } = await join(code, 'Ana');
    await ana.call('board:start', stroke('traco-rapido'));
    for (let i = 0; i < 60; i += 1) {
      ana.socket.emit('board:points', { id: 'traco-rapido', from: 2 + i, points: [i, i] });
    }
    await host.until((d) => (d.strokes.get('traco-rapido')?.points.length ?? 0) === 124);
  });
});
