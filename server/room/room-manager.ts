import { randomBytes, randomInt } from 'node:crypto';
import { nanoid } from 'nanoid';
import type { z } from 'zod';
import { applyCommand, createGame } from '../../shared/game/machine';
import { allowThrow, checkThrow, drawThrowItem, throwId } from '../../shared/game/throws';
import {
  definedQuestion,
  definedSettings,
  type createRoomSchema,
  type joinSchema,
} from '../../shared/game/schemas';
import type {
  Actor,
  Command,
  GameError,
  GameState,
  HostCommand,
  PlayerCommand,
  Result,
  ThrowEvent,
} from '../../shared/game/types';
import type { Credentials, PlayerJoined, RoomCreated, RoomSummary } from '../../shared/events';
import { Board } from './board';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, normalizeRoomCode } from '../../shared/room-code';

/*
 * Guarda a sala deste servidor na memória. Cada servidor hospeda uma sala por vez:
 * quem roda o jogo é o administrador. Aqui ficam também os segredos que nunca saem
 * do servidor: os tokens que provam quem é o administrador, a tela e cada jogador.
 */

export type CreateRoomData = z.output<typeof createRoomSchema>;
export type JoinData = z.output<typeof joinSchema>;

export interface Session {
  role: Credentials['role'];
  playerId: string | null;
}

interface Room {
  state: GameState;
  hostToken: string;
  displayToken: string;
  /** token do jogador → id do jogador */
  playerTokens: Map<string, string>;
  /** Conexões abertas do administrador (pode haver mais de uma aba). */
  hostSockets: Set<string>;
  /** Conexões abertas da tela separada da TV. */
  displaySockets: Set<string>;
  /** id do jogador → conexões abertas dele */
  playerSockets: Map<string, Set<string>>;
  /** Última vez em que o administrador estava conectado. */
  hostSeenAt: number;
  finishedAt: number | null;
  /** Quadro de desenho da sala de espera. */
  board: Board;
  /** Horários dos últimos lançamentos de cada jogador (para o limite). */
  recentThrows: Map<string, number[]>;
  /** Ids de lançamentos já aceitos, para não repetir o mesmo duas vezes. */
  throwIds: Set<string>;
}

export interface RoomManagerOptions {
  now?: () => number;
  newId?: () => string;
  newToken?: () => string;
  newRoomCode?: () => string;
  /** Sorteio das cartas (número em [0, 1)); o padrão usa o gerador seguro do Node. */
  random?: () => number;
  /** Fecha a sala se o administrador ficar desconectado por esse tempo. */
  hostAbsentTimeoutMs?: number;
  /** Fecha a sala esse tempo depois do fim da partida. */
  finishedTimeoutMs?: number;
  /** Duração da abertura de cada pergunta (os testes usam zero). */
  questionIntroMs?: number;
}

const MINUTE = 60_000;

function randomRoomCode(): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

function fail<T>(code: GameError['code'], message: string): Result<T> {
  return { ok: false, error: { code, message } };
}

const ROOM_NOT_FOUND = 'Sala não encontrada. Confira o código na TV.';

export class RoomManager {
  private room: Room | null = null;
  private readonly now: () => number;
  private readonly newId: () => string;
  private readonly newToken: () => string;
  private readonly newRoomCode: () => string;
  private readonly random: () => number;
  private readonly hostAbsentTimeoutMs: number;
  private readonly finishedTimeoutMs: number;
  private readonly questionIntroMs: number | undefined;

  constructor(options: RoomManagerOptions = {}) {
    this.now = options.now ?? Date.now;
    this.newId = options.newId ?? (() => nanoid(12));
    this.newToken = options.newToken ?? (() => randomBytes(24).toString('base64url'));
    this.newRoomCode = options.newRoomCode ?? randomRoomCode;
    this.random = options.random ?? (() => randomInt(0, 2 ** 32) / 2 ** 32);
    this.hostAbsentTimeoutMs = options.hostAbsentTimeoutMs ?? 30 * MINUTE;
    this.finishedTimeoutMs = options.finishedTimeoutMs ?? 15 * MINUTE;
    this.questionIntroMs = options.questionIntroMs;
  }

  get state(): GameState | null {
    return this.room?.state ?? null;
  }

  get hostOnline(): boolean {
    return (this.room?.hostSockets.size ?? 0) > 0;
  }

  /** A tela separada da TV está aberta em algum aparelho. */
  get displayOnline(): boolean {
    return (this.room?.displaySockets.size ?? 0) > 0;
  }

  /** Quadro da sala de espera (null sem sala). */
  get board(): Board | null {
    return this.room?.board ?? null;
  }

  get displayToken(): string | null {
    return this.room?.displayToken ?? null;
  }

  createRoom(input: CreateRoomData, replace = false): Result<RoomCreated> {
    if (this.room && this.room.state.phase !== 'finished' && !replace) {
      return fail('game_started', 'Já existe uma sala aberta neste computador.');
    }

    const now = this.now();
    const created = createGame({
      roomCode: this.newRoomCode(),
      roomName: input.roomName,
      hostName: input.hostName,
      ...(input.mode ? { mode: input.mode } : {}),
      questions: input.questions.map((item) => ({ id: this.newId(), ...definedQuestion(item) })),
      ...(input.settings ? { settings: definedSettings(input.settings) } : {}),
      ...(this.questionIntroMs !== undefined ? { questionIntroMs: this.questionIntroMs } : {}),
      now,
    });
    if (!created.ok) return created;

    this.room = {
      state: created.value,
      hostToken: this.newToken(),
      displayToken: this.newToken(),
      playerTokens: new Map(),
      hostSockets: new Set(),
      displaySockets: new Set(),
      playerSockets: new Map(),
      hostSeenAt: now,
      finishedAt: null,
      board: new Board(),
      recentThrows: new Map(),
      throwIds: new Set(),
    };

    return {
      ok: true,
      value: {
        roomCode: created.value.roomCode,
        hostToken: this.room.hostToken,
        displayToken: this.room.displayToken,
      },
    };
  }

  closeRoom(): void {
    this.room = null;
  }

  private roomByCode(code: string): Room | null {
    return this.room && this.room.state.roomCode === normalizeRoomCode(code) ? this.room : null;
  }

  summary(code: string): RoomSummary | null {
    const room = this.roomByCode(code);
    if (!room) return null;
    const { state } = room;
    const playerCount = state.players.filter((p) => p.status === 'active').length;
    return {
      roomCode: state.roomCode,
      roomName: state.roomName,
      phase: state.phase,
      playerCount,
      maxPlayers: state.settings.maxPlayers,
      acceptingPlayers: state.phase === 'lobby' && playerCount < state.settings.maxPlayers,
    };
  }

  /** Confere uma credencial guardada no aparelho. */
  authenticate(credentials: Credentials): Session | null {
    const room = this.room;
    if (!room) return null;

    if (credentials.role === 'host') {
      return credentials.token === room.hostToken ? { role: 'host', playerId: null } : null;
    }
    if (normalizeRoomCode(credentials.roomCode) !== room.state.roomCode) return null;
    if (credentials.role === 'display') {
      return credentials.token === room.displayToken ? { role: 'display', playerId: null } : null;
    }
    const playerId = room.playerTokens.get(credentials.token);
    return playerId ? { role: 'player', playerId } : null;
  }

  join(input: JoinData): Result<PlayerJoined> {
    const room = this.roomByCode(input.roomCode);
    if (!room) return fail('not_found', ROOM_NOT_FOUND);

    const playerId = this.newId();
    const result = this.apply(
      room,
      { role: 'guest' },
      {
        type: 'join',
        playerId,
        name: input.name,
        avatar: input.avatar,
      },
    );
    if (!result.ok) return result;

    const playerToken = this.newToken();
    room.playerTokens.set(playerToken, playerId);
    return { ok: true, value: { roomCode: room.state.roomCode, playerId, playerToken } };
  }

  hostCommand(command: HostCommand, expectedVersion?: number): Result<GameState> {
    const room = this.room;
    if (!room) return fail('not_found', ROOM_NOT_FOUND);
    return this.apply(room, { role: 'host' }, command, expectedVersion);
  }

  /**
   * Lançamento no pódio: confere as regras e o intervalo mínimo do jogador e sorteia o
   * objeto. Não muda a partida; quem chama envia o evento para todos os aparelhos.
   */
  throwAt(playerId: string, targetId: string, ref?: string): Result<ThrowEvent> {
    const room = this.room;
    if (!room) return fail('not_found', ROOM_NOT_FOUND);
    const now = this.now();
    const refused = checkThrow(room.state, playerId, targetId, now);
    if (refused) return { ok: false, error: refused };
    const allowed = allowThrow(room.recentThrows.get(playerId) ?? [], now);
    if (!allowed.ok) {
      return fail('rate_limited', 'Calma! Espere um instante para lançar de novo.');
    }
    const id = ref === undefined ? this.newId() : throwId(playerId, ref);
    if (room.throwIds.has(id)) return fail('invalid_input', 'Esse lançamento já foi feito.');
    room.recentThrows.set(playerId, allowed.recent);
    // Só os ids recentes importam (para não repetir um lançamento reenviado).
    if (room.throwIds.size > 2_000) room.throwIds.clear();
    room.throwIds.add(id);
    return {
      ok: true,
      value: {
        id,
        byId: playerId,
        targetId,
        item: drawThrowItem(this.random),
        round: room.state.round,
        at: now,
      },
    };
  }

  playerCommand(playerId: string, command: PlayerCommand): Result<GameState> {
    const room = this.room;
    if (!room) return fail('not_found', ROOM_NOT_FOUND);
    return this.apply(room, { role: 'player', playerId }, command);
  }

  private apply(
    room: Room,
    actor: Actor,
    command: Command,
    expectedVersion?: number,
  ): Result<GameState> {
    const now = this.now();
    const result = applyCommand(room.state, actor, command, {
      now,
      random: this.random,
      ...(expectedVersion !== undefined ? { expectedVersion } : {}),
    });
    if (result.ok) {
      room.state = result.value;
      if (room.state.phase === 'finished') room.finishedAt ??= now;
      else room.finishedAt = null;
    }
    return result;
  }

  /** Fecha a pergunta indicada se o tempo dela acabou. Repetir não tem efeito. */
  expireQuestion(questionIndex: number): Result<GameState> {
    const room = this.room;
    if (!room) return fail('not_found', ROOM_NOT_FOUND);
    return this.apply(room, { role: 'system' }, { type: 'expire_question', questionIndex });
  }

  /** Termina o destaque do resultado da pergunta indicada e segue a partida. */
  advanceAfterResult(questionIndex: number, viewIndex: number): Result<GameState> {
    const room = this.room;
    if (!room) return fail('not_found', ROOM_NOT_FOUND);
    return this.apply(
      room,
      { role: 'system' },
      { type: 'advance_after_result', questionIndex, viewIndex },
    );
  }

  /**
   * Remove os tokens de quem não está mais na partida (expulso ou saiu).
   * Devolve os ids desses jogadores, para o servidor avisar os aparelhos deles.
   */
  pruneSessions(): string[] {
    const room = this.room;
    if (!room) return [];
    const active = new Set(
      room.state.players.filter((p) => p.status === 'active').map((p) => p.id),
    );
    const removed: string[] = [];
    for (const [token, playerId] of room.playerTokens) {
      if (!active.has(playerId)) {
        room.playerTokens.delete(token);
        room.playerSockets.delete(playerId);
        removed.push(playerId);
      }
    }
    return removed;
  }

  /** Registra uma conexão aberta. Devolve true se o estado da partida mudou. */
  attach(session: Session, socketId: string): boolean {
    const room = this.room;
    if (!room) return false;

    if (session.role === 'host') {
      room.hostSockets.add(socketId);
      room.hostSeenAt = this.now();
      return true;
    }
    if (session.role === 'display') {
      const before = room.displaySockets.size;
      room.displaySockets.add(socketId);
      return before === 0;
    }
    if (session.role === 'player' && session.playerId) {
      const sockets = room.playerSockets.get(session.playerId) ?? new Set<string>();
      sockets.add(socketId);
      room.playerSockets.set(session.playerId, sockets);
      return this.setConnected(room, session.playerId, true);
    }
    return false;
  }

  /** Registra que uma conexão caiu. Devolve true se o estado da partida mudou. */
  detach(socketId: string): boolean {
    const room = this.room;
    if (!room) return false;

    if (room.hostSockets.delete(socketId)) {
      room.hostSeenAt = this.now();
      return true;
    }
    if (room.displaySockets.delete(socketId)) return room.displaySockets.size === 0;
    for (const [playerId, sockets] of room.playerSockets) {
      if (sockets.delete(socketId) && sockets.size === 0) {
        return this.setConnected(room, playerId, false);
      }
    }
    return false;
  }

  private setConnected(room: Room, playerId: string, connected: boolean): boolean {
    const player = room.state.players.find((p) => p.id === playerId);
    if (!player || player.status !== 'active' || player.connected === connected) return false;
    return this.apply(room, { role: 'system' }, { type: 'set_connection', playerId, connected }).ok;
  }

  /** Fecha a sala abandonada ou terminada há muito tempo. Devolve true se fechou. */
  sweep(): boolean {
    const room = this.room;
    if (!room) return false;
    const now = this.now();
    const hostAway =
      room.hostSockets.size === 0 && now - room.hostSeenAt > this.hostAbsentTimeoutMs;
    const finishedLongAgo =
      room.finishedAt !== null && now - room.finishedAt > this.finishedTimeoutMs;
    if (hostAway || finishedLongAgo) {
      this.room = null;
      return true;
    }
    return false;
  }
}
