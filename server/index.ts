import http from 'node:http';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sirv from 'sirv';
import { Server } from 'socket.io';
import { APP_NAME, APP_VERSION, DEV_SERVER_PORT, PUBLIC_PORT } from '../shared/config';
import type { ServerInfo } from '../shared/events';
import { printBanner } from './banner';
import { buildLanUrls } from './network';
import { openBrowser } from './open-browser';
import { attachRealtime, type GameServer } from './realtime/handlers';
import { RoomManager } from './room/room-manager';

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

/**
 * "--intro-ms 0" encurta a abertura de cada pergunta. Só os testes automáticos usam,
 * para não esperar a animação a cada rodada.
 */
function introFromArgs(): number | undefined {
  const index = argv.indexOf('--intro-ms');
  const value = index >= 0 ? Number(argv[index + 1]) : NaN;
  return Number.isInteger(value) && value >= 0 ? value : undefined;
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

const questionIntroMs = introFromArgs();
const manager = new RoomManager(questionIntroMs !== undefined ? { questionIntroMs } : {});

function serverInfo(): ServerInfo {
  return {
    appName: APP_NAME,
    version: APP_VERSION,
    port: publicPort,
    lanUrls: buildLanUrls(publicPort),
    roomCode: manager.state?.roomCode ?? null,
  };
}

const serveClient =
  !dev && existsSync(clientDir) ? sirv(clientDir, { single: true, etag: true }) : null;

/*
 * Cabeçalhos de segurança em todas as respostas. A política de conteúdo só
 * permite o que vem do próprio servidor: nada de scripts, fontes ou conexões
 * de fora. Estilos inline são necessários para as inclinações e cores do visual.
 */
const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self' ws: wss:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '),
};

const httpServer = http.createServer((req, res) => {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
  const url = new URL(req.url ?? '/', 'http://localhost');

  if (url.pathname === '/api/info' && req.method === 'GET') {
    sendJson(res, 200, serverInfo());
    return;
  }
  const roomMatch = /^\/api\/rooms\/([A-Za-z0-9]{1,16})$/.exec(url.pathname);
  if (roomMatch?.[1] && req.method === 'GET') {
    const summary = manager.summary(roomMatch[1]);
    if (summary) sendJson(res, 200, summary);
    else sendJson(res, 404, { error: 'Sala não encontrada.' });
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

const io: GameServer = new Server(httpServer, {
  // Na rede local o celular pode ficar alguns segundos sem sinal; isso evita derrubar a conexão cedo demais.
  pingInterval: 10_000,
  pingTimeout: 20_000,
  maxHttpBufferSize: 64_000,
});

const realtime = attachRealtime(io, { manager, trustProxy: dev });
setInterval(() => realtime.sweep(), 60_000).unref();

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
