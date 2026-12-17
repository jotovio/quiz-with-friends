import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../../../shared/events';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/**
 * Uma única conexão por aba. O endereço é o mesmo de onde a página veio,
 * então funciona igual em localhost e no IP da rede local.
 */
export const socket: GameSocket = io({
  reconnectionDelay: 500,
  reconnectionDelayMax: 3_000,
});
