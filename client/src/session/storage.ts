import type { Credentials } from '../../../shared/events';

/*
 * Credenciais guardadas no aparelho, para voltar à sala depois de recarregar a
 * página ou de o celular bloquear a tela. Ficam no localStorage, que pode
 * falhar em modo privado; por isso tudo aqui tolera erros.
 */

const HOST_KEY = 'qwf:host';
const playerKey = (roomCode: string) => `qwf:player:${roomCode.toUpperCase()}`;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sem armazenamento: a sessão vale só enquanto a página estiver aberta.
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignorado.
  }
}

export interface HostSession {
  token: string;
  roomCode: string;
  displayToken: string;
}

export const hostStorage = {
  get: () => read<HostSession>(HOST_KEY),
  save: (session: HostSession) => write(HOST_KEY, session),
  clear: () => remove(HOST_KEY),
  credentials(): Credentials | null {
    const session = read<HostSession>(HOST_KEY);
    return session ? { role: 'host', token: session.token } : null;
  },
};

export interface PlayerSession {
  roomCode: string;
  playerId: string;
  token: string;
}

export const playerStorage = {
  get: (roomCode: string) => read<PlayerSession>(playerKey(roomCode)),
  save: (session: PlayerSession) => write(playerKey(session.roomCode), session),
  clear: (roomCode: string) => remove(playerKey(roomCode)),
  credentials(roomCode: string): Credentials | null {
    const session = read<PlayerSession>(playerKey(roomCode));
    return session ? { role: 'player', roomCode: session.roomCode, token: session.token } : null;
  },
};
