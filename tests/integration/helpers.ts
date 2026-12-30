import { spawn, type ChildProcess } from 'node:child_process';
import { io, type Socket } from 'socket.io-client';
import type { Stroke } from '../../shared/board';
import type { ThrowEvent } from '../../shared/game/types';
import type {
  Ack,
  ClientToServerEvents,
  RoomUpdate,
  ServerToClientEvents,
  SessionEndReason,
} from '../../shared/events';

export type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Sobe o servidor de verdade num processo separado, numa porta só para o teste. */
export async function startServer(port: number): Promise<ChildProcess> {
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', 'server/index.ts', '--no-open', '--port', String(port), '--intro-ms', '0'],
    { stdio: 'ignore' },
  );
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/api/info`)).ok) return child;
    } catch {
      // Ainda subindo.
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  child.kill();
  throw new Error('O servidor não respondeu a tempo.');
}

/** Um "aparelho" conectado, que guarda a última tela recebida. */
export class Device {
  readonly socket: TestSocket;
  last: RoomUpdate | null = null;
  ended: SessionEndReason | null = null;
  /** Maior mensagem de atualização recebida, em bytes de JSON. */
  maxUpdateBytes = 0;
  updates = 0;
  /** Quadro como este aparelho o vê, montado só com o que o servidor mandou. */
  strokes = new Map<string, Stroke>();
  snapshots = 0;
  /** Lançamentos no pódio recebidos por este aparelho. */
  throws: ThrowEvent[] = [];
  private waiters: Array<() => void> = [];

  constructor(port: number) {
    this.socket = io(`http://127.0.0.1:${port}`, { transports: ['websocket'], forceNew: true });
    this.socket.on('room:update', (update) => {
      this.last = update;
      this.updates += 1;
      this.maxUpdateBytes = Math.max(this.maxUpdateBytes, JSON.stringify(update).length);
      this.flush();
    });
    this.socket.on('board:snapshot', (strokes) => {
      this.snapshots += 1;
      this.strokes = new Map(strokes.map((stroke) => [stroke.id, stroke]));
      this.flush();
    });
    this.socket.on('board:stroke', (stroke) => {
      this.strokes.set(stroke.id, stroke);
      this.flush();
    });
    this.socket.on('board:points', ({ id, from, points }) => {
      const stroke = this.strokes.get(id);
      if (stroke && stroke.points.length / 2 === from) stroke.points.push(...points);
      this.flush();
    });
    this.socket.on('board:end', (id) => {
      const stroke = this.strokes.get(id);
      if (stroke) stroke.done = true;
      this.flush();
    });
    this.socket.on('board:erased', (ids) => {
      for (const id of ids) this.strokes.delete(id);
      this.flush();
    });
    this.socket.on('podium:throw', (event) => {
      this.throws.push(event);
      this.flush();
    });
    this.socket.on('session:ended', (reason) => {
      this.ended = reason;
      this.flush();
    });
  }

  private flush(): void {
    const waiters = this.waiters;
    this.waiters = [];
    waiters.forEach((resolve) => resolve());
  }

  /** Espera até a condição ser verdadeira (ou estoura o tempo). */
  async until(condition: (device: Device) => boolean, timeoutMs = 5_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (!condition(this)) {
      if (Date.now() > deadline) throw new Error('Tempo esgotado esperando a atualização.');
      await new Promise<void>((resolve) => {
        this.waiters.push(resolve);
        setTimeout(resolve, 100);
      });
    }
  }

  /** Emite um evento e espera a resposta do servidor. */
  call<T>(event: string, ...args: unknown[]): Promise<Ack<T>> {
    return new Promise((resolve) => {
      (this.socket.emit as (...a: unknown[]) => void)(event, ...args, resolve);
    });
  }

  close(): void {
    this.socket.disconnect();
  }
}
