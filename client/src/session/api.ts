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

/** Envia uma ação ao servidor e espera a resposta, com limite de tempo. */
async function call<T>(event: string, ...args: unknown[]): Promise<Ack<T>> {
  try {
    const timed = socket.timeout(TIMEOUT_MS) as unknown as {
      emitWithAck: (event: string, ...args: unknown[]) => Promise<Ack<T>>;
    };
    return await timed.emitWithAck(event, ...args);
  } catch {
    return NO_ANSWER;
  }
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
