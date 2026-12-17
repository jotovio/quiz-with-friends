import http from 'node:http';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sirv from 'sirv';
import { Server } from 'socket.io';
import { APP_NAME, DEV_SERVER_PORT, PUBLIC_PORT } from '../shared/config';
import type { ClientToServerEvents, ServerInfo, ServerToClientEvents } from '../shared/events';
import { printBanner } from './banner';
import { buildLanUrls } from './network';
import { openBrowser } from './open-browser';

const VERSION = '0.1.0';

const argv = process.argv.slice(2);
const args = new Set(argv);
const dev = args.has('--dev');
const shouldOpenBrowser = !dev && !args.has('--no-open');

/** Lê "--port 3100" da linha de comando (funciona igual no Windows e no Linux). */
function portFromArgs(): number | undefined {
  const index = argv.indexOf('--port');
  const value = index >= 0 ? Number(argv[index + 1]) : NaN;
  return Number.isInteger(value) && value > 0 && value < 65_536 ? value : undefined;
}

/** Porta em que este processo escuta. Em desenvolvimento, o Vite fica com a porta pública. */
const listenPort = dev
  ? DEV_SERVER_PORT
  : (portFromArgs() ?? Number(process.env.PORT ?? PUBLIC_PORT));
/** Porta que os jogadores usam no endereço. */
const publicPort = dev ? PUBLIC_PORT : listenPort;

const here = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(here, '../client');

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function serverInfo(): ServerInfo {
  return {
    appName: APP_NAME,
    version: VERSION,
    port: publicPort,
    lanUrls: buildLanUrls(publicPort),
  };
}

const serveClient =
  !dev && existsSync(clientDir) ? sirv(clientDir, { single: true, etag: true }) : null;

const httpServer = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');

  if (url.pathname === '/api/info' && req.method === 'GET') {
    sendJson(res, 200, serverInfo());
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'Rota não encontrada.' });
    return;
  }
  if (serveClient) {
    serveClient(req, res, () => sendJson(res, 404, { error: 'Página não encontrada.' }));
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(
    dev
      ? `Servidor do jogo rodando. Abra http://localhost:${publicPort} para ver o front-end.`
      : 'O front-end ainda não foi gerado. Rode "npm run build" antes de "npm start".',
  );
});

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  // Na rede local o celular pode ficar alguns segundos sem sinal; isso evita derrubar a conexão cedo demais.
  pingInterval: 10_000,
  pingTimeout: 20_000,
});

io.on('connection', (socket) => {
  socket.emit('server:hello', { serverTime: Date.now(), version: VERSION });

  socket.on('client:ping', (ack) => {
    if (typeof ack === 'function') ack(Date.now());
  });
});

httpServer.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `\n  A porta ${listenPort} já está em uso. Feche o outro programa que a usa ` +
        `ou rode com outra porta, por exemplo: npm start -- --port 3100\n`,
    );
  } else {
    console.error('\n  Não foi possível iniciar o servidor:', error.message, '\n');
  }
  process.exit(1);
});

// 0.0.0.0: aceita conexões de outros aparelhos da rede, e não só deste computador.
httpServer.listen(listenPort, '0.0.0.0', () => {
  const localUrl = `http://localhost:${publicPort}`;
  void printBanner({ localUrl, lanUrls: buildLanUrls(publicPort), dev });
  if (shouldOpenBrowser) openBrowser(localUrl);
});

let closing = false;
function shutdown(): void {
  if (closing) return;
  closing = true;
  console.log('\n  Servidor encerrado. Tudo da partida foi apagado. Até a próxima!\n');
  void io.close();
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2_000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
