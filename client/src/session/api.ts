import type {
  Ack,
  CreateRoomInput,
  Credentials,
  HostRequest,
  JoinInput,
  PlayerCommandRequest,
  PlayerJoined,
  RoomCreated,
  SessionRole,
} from '../../../shared/events';
import type { ThrowEvent } from '../../../shared/game/types';
import { socket } from '../realtime/socket';

const TIMEOUT_MS = 8_000;

const NO_ANSWER = {
  ok: false as const,
  error: {
    code: 'invalid_input' as const,
    message: 'O servidor não respondeu. Confira se o computador do jogo ainda está ligado.',
  },
};

const OFFLINE = {
  ok: false as const,
  error: {
    code: 'invalid_input' as const,
    message: 'Sem conexão com o servidor. Espere reconectar e tente de novo.',
  },
};

/** Quando a conexão voltou pela última vez (a sessão é retomada logo em seguida). */
let connectedAt = 0;
socket.on('connect', () => {
  connectedAt = Date.now();
});

async function send<T>(event: string, args: unknown[]): Promise<Ack<T>> {
  try {
    const timed = socket.timeout(TIMEOUT_MS) as unknown as {
      emitWithAck: (event: string, ...args: unknown[]) => Promise<Ack<T>>;
    };
    return await timed.emitWithAck(event, ...args);
  } catch {
    return NO_ANSWER;
  }
}

/**
 * Envia uma ação ao servidor e espera a resposta, com limite de tempo.
 * Sem conexão, avisa na hora (em vez de guardar a ação para mandar depois, quando ela poderia
 * chegar antes de a sessão ser retomada). Logo depois de reconectar, uma recusa por falta de
 * sessão é tentada de novo uma vez, quando a sessão já voltou.
 */
async function call<T>(event: string, ...args: unknown[]): Promise<Ack<T>> {
  if (!socket.connected) return OFFLINE;
  const result = await send<T>(event, args);
  const justReconnected = Date.now() - connectedAt < 3_000;
  if (!result.ok && result.error.code === 'forbidden' && justReconnected) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (socket.connected) return send<T>(event, args);
  }
  return result;
}

/** Ações disponíveis para as telas, todas com resposta tipada. */
export const api = {
  createRoom: (input: CreateRoomInput & { replace?: boolean }) =>
    call<RoomCreated>('host:create_room', input),
  closeRoom: () => call('host:close_room'),
  hostCommand: (request: HostRequest) => call<{ version: number }>('host:command', request),
  join: (input: JoinInput) => call<PlayerJoined>('player:join', input),
  playerCommand: (command: PlayerCommandRequest) =>
    call<{ version: number }>('player:command', command),
  resume: (credentials: Credentials) => call<{ role: SessionRole }>('session:resume', credentials),
  /** Lança um tomate em alguém do pódio (o objeto é sorteado pelo servidor). */
  throwAt: (targetId: string, ref: string) =>
    call<{ throw: ThrowEvent }>('podium:throw', { targetId, ref }),
};
