import { spawn, type ChildProcess } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ServerHello,
  ServerInfo,
  ServerToClientEvents,
} from '../../shared/events';

const PORT = 4_123;
const BASE_URL = `http://127.0.0.1:${PORT}`;

let server: ChildProcess;

async function waitForServer(timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE_URL}/api/info`);
      if (response.ok) return;
    } catch {
      // Ainda subindo.
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error('O servidor não respondeu a tempo.');
}

beforeAll(async () => {
  server = spawn(
    process.execPath,
    ['--import', 'tsx', 'server/index.ts', '--no-open', '--port', String(PORT)],
    { stdio: 'ignore' },
  );
  await waitForServer();
}, 20_000);

afterAll(() => {
  server?.kill('SIGTERM');
});

describe('servidor do jogo', () => {
  it('informa versão e porta em /api/info', async () => {
    const response = await fetch(`${BASE_URL}/api/info`);
    const info = (await response.json()) as ServerInfo;

    expect(info.appName).toBe('QuizWithFriends');
    expect(info.port).toBe(PORT);
    expect(Array.isArray(info.lanUrls)).toBe(true);
  });

  it('envia cabeçalhos de segurança', async () => {
    const response = await fetch(`${BASE_URL}/api/info`);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(response.headers.get('x-frame-options')).toBe('DENY');
  });

  it('responde 404 em rotas de API desconhecidas', async () => {
    const response = await fetch(`${BASE_URL}/api/nada`);
    expect(response.status).toBe(404);
  });

  it('aceita conexões em tempo real, cumprimenta e responde ao ping', async () => {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(BASE_URL, {
      transports: ['websocket'],
    });

    try {
      const hello = await new Promise<ServerHello>((resolve) =>
        socket.once('server:hello', resolve),
      );
      expect(hello.version).toMatch(/^\d+\.\d+\.\d+$/);

      const serverTime = await new Promise<number>((resolve) =>
        socket.emit('client:ping', resolve),
      );
      expect(Math.abs(serverTime - Date.now())).toBeLessThan(5_000);
    } finally {
      socket.disconnect();
    }
  });
});
