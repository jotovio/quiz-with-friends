import { DEFAULT_AVATAR, type AvatarChoice } from '../../../shared/avatars/catalog';
import { applyCommand, createGame } from '../../../shared/game/machine';
import type {
  Actor,
  Command,
  GameErrorCode,
  GameMode,
  GameSettings,
  GameState,
} from '../../../shared/game/types';

export const NOW = 1_700_000_000_000;
export const host: Actor = { role: 'host' };
export const guest: Actor = { role: 'guest' };
export const system: Actor = { role: 'system' };
export const player = (playerId: string): Actor => ({ role: 'player', playerId });

export function newGame(
  questionCount = 2,
  settings: Partial<GameSettings> = {},
  questionIntroMs = 0,
  mode: GameMode = 'classic',
): GameState {
  const result = createGame({
    mode,
    roomCode: 'K7RX4P',
    roomName: 'Churrasco do sábado',
    hostName: 'João',
    questions: Array.from({ length: questionCount }, (_, index) => ({
      id: `q${index + 1}`,
      text: `Pergunta ${index + 1}?`,
    })),
    // Os testes partem do avanço automático ligado (o padrão da sala é desligado).
    settings: { autoAdvance: true, ...settings },
    questionIntroMs,
    now: NOW,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/** Aplica um comando que deve dar certo; falha o teste com a mensagem do jogo se não der. */
export function act(state: GameState, actor: Actor, command: Command): GameState {
  const result = applyCommand(state, actor, command, { now: NOW });
  if (!result.ok) throw new Error(`${command.type}: ${result.error.message}`);
  return result.value;
}

/** Como `act`, mas num horário escolhido (para testar tempos e prazos). */
export function actAt(state: GameState, actor: Actor, command: Command, now: number): GameState {
  const result = applyCommand(state, actor, command, { now });
  if (!result.ok) throw new Error(`${command.type}: ${result.error.message}`);
  return result.value;
}

/** Aplica um comando que deve ser recusado e devolve o código do erro. */
export function reject(state: GameState, actor: Actor, command: Command): GameErrorCode {
  const result = applyCommand(state, actor, command, { now: NOW });
  if (result.ok) throw new Error(`${command.type} deveria ter sido recusado.`);
  return result.error.code;
}

export function join(
  state: GameState,
  playerId: string,
  name = playerId,
  avatar: AvatarChoice = DEFAULT_AVATAR,
): GameState {
  return act(state, guest, { type: 'join', playerId, name, avatar });
}

/** Lobby com jogadores, já com a partida iniciada. */
export function startedGame(
  playerIds: string[] = ['ana', 'bia', 'caio'],
  questionCount = 2,
  settings: Partial<GameSettings> = {},
): GameState {
  let state = newGame(questionCount, settings);
  for (const id of playerIds) state = join(state, id);
  return act(state, host, { type: 'start_game' });
}

/** Todos respondem todas as perguntas e a revelação começa na primeira. */
export function inReveal(playerIds: string[] = ['ana', 'bia', 'caio'], questionCount = 2) {
  let state = startedGame(playerIds, questionCount);
  for (let round = 0; round < questionCount; round += 1) {
    for (const id of playerIds) {
      state = act(state, player(id), { type: 'submit_answer', text: `${id} na rodada ${round}` });
    }
  }
  return act(state, host, { type: 'start_reveal' });
}

/** Gerador previsível (para os testes de sorteio de cartas). */
export function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Como `actAt`, com um sorteio previsível. */
export function actWith(
  state: GameState,
  actor: Actor,
  command: Command,
  now: number,
  random: () => number,
): GameState {
  const result = applyCommand(state, actor, command, { now, random });
  if (!result.ok) throw new Error(`${command.type}: ${result.error.message}`);
  return result.value;
}
