import { nanoid } from 'nanoid';
import { APP_VERSION } from '../../shared/config';
import type { Server, Socket } from 'socket.io';
import type { ZodType } from 'zod';
import {
  createRoomRequestSchema,
  credentialsSchema,
  hostRequestSchema,
  joinSchema,
  playerCommandSchema,
  toHostCommand,
  toPlayerCommand,
} from '../../shared/game/schemas';
import type { GameError } from '../../shared/game/types';
import { buildView } from '../../shared/game/views';
import type {
  Ack,
  ClientToServerEvents,
  ServerToClientEvents,
  SessionEndReason,
} from '../../shared/events';
import { DeadlineScheduler } from '../room/deadline-scheduler';
import type { RoomManager, Session } from '../room/room-manager';
import { clientAddress, isLocalAddress } from './local-address';
import { RateLimiter } from './rate-limit';

interface SocketData {
  session: Session | null;
  limiter: RateLimiter;
}

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, object, SocketData>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, object, SocketData>;

export interface RealtimeOptions {
  manager: RoomManager;
  /** Em desenvolvimento, o endereço real do aparelho vem do proxy do Vite. */
  trustProxy: boolean;
  /** Permite criar a sala de qualquer aparelho (usado só nos testes). */
  allowRemoteHost?: boolean;
}

const INVALID: GameError = { code: 'invalid_input', message: 'Mensagem inválida.' };
const FORBIDDEN: GameError = {
  code: 'forbidden',
  message: 'Você não tem permissão para fazer isso.',
};
const TOO_FAST: GameError = { code: 'invalid_input', message: 'Calma! Muitas ações seguidas.' };
const NOT_LOCAL: GameError = {
  code: 'forbidden',
  message: 'A sala só pode ser criada no computador que está rodando o jogo.',
};

/** Garante que o callback de resposta existe e é uma função, venha o que vier do aparelho. */
function safeAck<T>(ack: unknown): (result: Ack<T>) => void {
  return typeof ack === 'function' ? (ack as (result: Ack<T>) => void) : () => undefined;
}

function parse<T>(schema: ZodType<T>, input: unknown): T | null {
  const result = schema.safeParse(input);
  return result.success ? result.data : null;
}

/** Liga os eventos do Socket.IO ao gerenciador da sala. */
export function attachRealtime(io: GameServer, options: RealtimeOptions) {
  const { manager } = options;

  function sendView(socket: GameSocket): void {
    const state = manager.state;
    const session = socket.data.session;
    if (!state || !session) return;
    const role = session.role === 'display' ? 'display' : session.role;
    socket.emit('room:update', {
      view: buildView(state, role, session.playerId ?? undefined),
      hostOnline: manager.hostOnline,
      displayOnline: manager.displayOnline,
      serverTime: Date.now(),
      displayToken: session.role === 'host' ? manager.displayToken : null,
    });
  }

  /** Manda a cada aparelho a visão do seu papel e confere o alarme do fim do tempo. */
  function broadcast(): void {
    for (const socket of io.of('/').sockets.values()) sendView(socket);
    deadlines.update();
  }

  const deadlines = new DeadlineScheduler(manager, broadcast);

  function endSession(socket: GameSocket, reason: SessionEndReason): void {
    socket.data.session = null;
    socket.emit('session:ended', reason);
  }

  /** Avisa e desliga os aparelhos de quem saiu ou foi expulso. */
  function endRemovedPlayers(reason: SessionEndReason): void {
    const removed = new Set(manager.pruneSessions());
    if (removed.size === 0) return;
    for (const socket of io.of('/').sockets.values()) {
      const playerId = socket.data.session?.playerId;
      if (playerId && removed.has(playerId)) endSession(socket, reason);
    }
  }

  function endEveryone(except?: GameSocket): void {
    for (const socket of io.of('/').sockets.values()) {
      if (socket !== except && socket.data.session) endSession(socket, 'room_closed');
    }
  }

  function startSession(socket: GameSocket, session: Session): void {
    if (socket.data.session) manager.detach(socket.id);
    socket.data.session = session;
    manager.attach(session, socket.id);
    broadcast();
  }

  io.on('connection', (socket: GameSocket) => {
    socket.data.session = null;
    socket.data.limiter = new RateLimiter();

    const address = clientAddress(
      socket.handshake.address,
      socket.handshake.headers,
      options.trustProxy,
    );
    const isLocal = options.allowRemoteHost === true || isLocalAddress(address);

    socket.use((_event, next) => {
      if (socket.data.limiter.tryTake()) next();
      else next(new Error(TOO_FAST.message));
    });

    socket.emit('server:hello', { serverTime: Date.now(), version: APP_VERSION });

    socket.on('client:ping', (ack) => {
      if (typeof ack === 'function') ack(Date.now());
    });

    socket.on('session:resume', (input, rawAck) => {
      const ack = safeAck<{ role: Session['role'] }>(rawAck);
      const credentials = parse(credentialsSchema, input);
      if (!credentials) return ack({ ok: false, error: INVALID });

      const session = manager.authenticate(credentials);
      // Credencial errada não derruba a sessão que este aparelho já tem.
      if (!session) {
        return ack({ ok: false, error: { code: 'not_found', message: 'Sessão não encontrada.' } });
      }
      startSession(socket, session);
      ack({ ok: true, role: session.role });
    });

    socket.on('host:create_room', (input, rawAck) => {
      const ack = safeAck<{ roomCode: string; hostToken: string; displayToken: string }>(rawAck);
      if (!isLocal) return ack({ ok: false, error: NOT_LOCAL });
      const data = parse(createRoomRequestSchema, input);
      if (!data) return ack({ ok: false, error: INVALID });

      const hadRoom = manager.state !== null;
      const result = manager.createRoom(data, data.replace === true);
      if (!result.ok) return ack(result);

      if (hadRoom) endEveryone(socket);
      startSession(socket, { role: 'host', playerId: null });
      ack({ ok: true, ...result.value });
    });

    socket.on('host:close_room', (rawAck) => {
      const ack = safeAck(rawAck);
      if (socket.data.session?.role !== 'host') return ack({ ok: false, error: FORBIDDEN });
      endEveryone();
      manager.closeRoom();
      deadlines.disarm();
      ack({ ok: true });
    });

    socket.on('host:command', (input, rawAck) => {
      const ack = safeAck<{ version: number }>(rawAck);
      if (socket.data.session?.role !== 'host') return ack({ ok: false, error: FORBIDDEN });
      const request = parse(hostRequestSchema, input);
      if (!request) return ack({ ok: false, error: INVALID });

      const result = manager.hostCommand(
        toHostCommand(request.command, () => nanoid(12)),
        request.expectedVersion,
      );
      if (!result.ok) return ack(result);
      endRemovedPlayers('kicked');
      broadcast();
      ack({ ok: true, version: result.value.version });
    });

    socket.on('player:join', (input, rawAck) => {
      const ack = safeAck<{ roomCode: string; playerId: string; playerToken: string }>(rawAck);
      const data = parse(joinSchema, input);
      if (!data) return ack({ ok: false, error: INVALID });

      const result = manager.join(data);
      if (!result.ok) return ack(result);
      startSession(socket, { role: 'player', playerId: result.value.playerId });
      ack({ ok: true, ...result.value });
    });

    socket.on('player:command', (input, rawAck) => {
      const ack = safeAck<{ version: number }>(rawAck);
      const session = socket.data.session;
      if (session?.role !== 'player' || !session.playerId) {
        return ack({ ok: false, error: FORBIDDEN });
      }
      const command = parse(playerCommandSchema, input);
      if (!command) return ack({ ok: false, error: INVALID });

      const result = manager.playerCommand(session.playerId, toPlayerCommand(command));
      if (!result.ok) return ack(result);
      ack({ ok: true, version: result.value.version });
      endRemovedPlayers(command.type === 'leave' ? 'left' : 'kicked');
      broadcast();
    });

    socket.on('disconnect', () => {
      if (manager.detach(socket.id)) broadcast();
    });
  });

  return {
    broadcast,
    /** Fecha a sala abandonada ou terminada há muito tempo e avisa todos. */
    sweep(): void {
      const hadRoom = manager.state !== null;
      if (manager.sweep() && hadRoom) {
        endEveryone();
        deadlines.disarm();
      }
    },
  };
}
