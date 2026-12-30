/**
 * Contrato dos eventos do Socket.IO, compartilhado entre cliente e servidor.
 * Toda mensagem nova do jogo deve ser declarada aqui, para que os dois lados
 * fiquem tipados e o compilador aponte qualquer divergência.
 */
import type { z } from 'zod';
import type { Stroke, StrokePoints, StrokeStart } from './board';
import type { GameError, Phase, ThemeId, ThrowEvent } from './game/types';
import type { GameView } from './game/views';
import type {
  createRoomSchema,
  hostRequestSchema,
  joinSchema,
  playerCommandSchema,
} from './game/schemas';

export interface ServerHello {
  serverTime: number;
  version: string;
}

/** Resposta padrão de toda ação: deu certo (com dados) ou o motivo da recusa. */
export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: GameError };

/** Credenciais guardadas no aparelho para retomar a sessão depois de recarregar a página. */
export type Credentials =
  | { role: 'host'; token: string }
  | { role: 'player'; roomCode: string; token: string }
  | { role: 'display'; roomCode: string; token: string };

export type SessionRole = Credentials['role'];

export interface RoomCreated {
  roomCode: string;
  hostToken: string;
  displayToken: string;
}

export interface PlayerJoined {
  roomCode: string;
  playerId: string;
  playerToken: string;
}

/** Tudo que um aparelho precisa para desenhar a tela. */
export interface RoomUpdate {
  view: GameView;
  hostOnline: boolean;
  /**
   * A tela separada da TV está aberta. Quando está, é ela que toca os sons da sala
   * (contagem, pódio), e o console do administrador fica em silêncio para não duplicar.
   */
  displayOnline: boolean;
  /** Horário do servidor no envio; ajuda a estimar a diferença de relógio do aparelho. */
  serverTime: number;
  /** Só para o administrador e a tela: token da tela separada da TV. */
  displayToken: string | null;
  /**
   * Só para o administrador, quando ele também joga: código do link para entrar como jogador
   * (no celular ou em outra aba).
   */
  hostJoinKey: string | null;
}

export type SessionEndReason = 'kicked' | 'left' | 'room_closed' | 'invalid';

export type CreateRoomInput = z.input<typeof createRoomSchema>;
export type JoinInput = z.input<typeof joinSchema>;
export type HostRequest = z.input<typeof hostRequestSchema>;
export type PlayerCommandRequest = z.input<typeof playerCommandSchema>;

export interface ServerToClientEvents {
  'server:hello': (payload: ServerHello) => void;
  'room:update': (update: RoomUpdate) => void;
  /** A sessão deste aparelho acabou: foi removido, a sala fechou ou a credencial não vale mais. */
  'session:ended': (reason: SessionEndReason) => void;
  /** Quadro inteiro da sala de espera (ao entrar, reconectar ou quando ele é limpo). */
  'board:snapshot': (strokes: Stroke[]) => void;
  /** Alguém começou um traço. */
  'board:stroke': (stroke: Stroke) => void;
  /** Mais pontos de um traço; `from` é a posição do primeiro ponto novo. */
  'board:points': (update: { id: string; from: number; points: number[] }) => void;
  /** Um traço terminou. */
  'board:end': (id: string) => void;
  /** Traços apagados pelo próprio autor. */
  'board:erased': (ids: string[]) => void;
  /** Alguém lançou um tomate (ou outra coisa) no pódio: todos animam o mesmo lançamento. */
  'podium:throw': (event: ThrowEvent) => void;
}

export interface ClientToServerEvents {
  /** Mede a latência: o servidor responde com o horário dele. */
  'client:ping': (ack: (serverTime: number) => void) => void;
  /** Cria a sala. Só é aceito a partir do computador que roda o servidor. */
  'host:create_room': (
    input: CreateRoomInput & { replace?: boolean },
    ack: (result: Ack<RoomCreated>) => void,
  ) => void;
  'host:close_room': (ack: (result: Ack) => void) => void;
  'host:command': (request: HostRequest, ack: (result: Ack<{ version: number }>) => void) => void;
  'player:join': (input: JoinInput, ack: (result: Ack<PlayerJoined>) => void) => void;
  'player:command': (
    command: PlayerCommandRequest,
    ack: (result: Ack<{ version: number }>) => void,
  ) => void;
  /** Quadro da sala de espera: começar, continuar, terminar e apagar traços. */
  'board:start': (input: StrokeStart, ack: (result: Ack<{ seq: number }>) => void) => void;
  'board:points': (input: StrokePoints) => void;
  'board:end': (input: { id: string }) => void;
  'board:erase': (
    input: { ids: string[] },
    ack: (result: Ack<{ erased: string[] }>) => void,
  ) => void;
  /** Pede o quadro inteiro de novo. */
  'board:sync': (ack: (strokes: Stroke[]) => void) => void;
  /** Lança um tomate em alguém do pódio (só jogadores; o objeto é sorteado pelo servidor). */
  'podium:throw': (
    input: { targetId: string },
    ack: (result: Ack<{ throw: ThrowEvent }>) => void,
  ) => void;
  /** Liga este aparelho a uma sessão existente (depois de conectar ou reconectar). */
  'session:resume': (
    credentials: Credentials,
    ack: (result: Ack<{ role: SessionRole }>) => void,
  ) => void;
}

/** Resposta de GET /api/info. */
export interface ServerInfo {
  appName: string;
  version: string;
  port: number;
  /** Endereços para os jogadores entrarem, do mais provável para o menos provável. */
  lanUrls: string[];
  /** Há uma sala aberta neste servidor? */
  roomCode: string | null;
}

/** Resposta de GET /api/rooms/:code, usada na tela de entrada antes de pedir o apelido. */
export interface RoomSummary {
  roomCode: string;
  roomName: string;
  phase: Phase;
  playerCount: number;
  maxPlayers: number;
  /** Ainda cabe gente (com a partida em andamento, quem entra espera a próxima pergunta). */
  acceptingPlayers: boolean;
  /** A partida já começou: quem entrar agora espera. */
  inProgress: boolean;
  /** Tema da sala, para a tela de entrada já aparecer com ele. */
  theme: ThemeId;
}
