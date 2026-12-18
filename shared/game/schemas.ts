import { z } from 'zod';
import { AVATAR_ACCESSORIES, AVATAR_BASES, AVATAR_COLORS } from '../avatars/catalog';
import { LIMITS } from './limits';
import type { GameSettings, HostCommand, PlayerCommand } from './types';

/*
 * Esquemas do que chega pela rede. Tudo que vem de um aparelho é tratado como
 * não confiável: o formato é conferido aqui e as regras, na máquina de estados.
 * Os limites de tamanho daqui são só uma proteção contra mensagens gigantes;
 * os limites do jogo de verdade ficam em LIMITS.
 */

const id = z.string().min(1).max(64);
const shortText = z.string().max(1_000);
const ids = <T extends readonly { id: string }[]>(items: T) =>
  z.enum(items.map((item) => item.id) as [T[number]['id'], ...T[number]['id'][]]);

export const avatarSchema = z.object({
  base: ids(AVATAR_BASES),
  color: ids(AVATAR_COLORS),
  accessory: ids(AVATAR_ACCESSORIES),
});

const settingsSchema = z
  .object({
    maxPlayers: z.number().int(),
    autoAdvance: z.boolean(),
    allowEditAnswer: z.boolean(),
    answerTimeLimitSec: z.number().int().nullable(),
  })
  .partial();

export const createRoomSchema = z.object({
  roomName: shortText,
  hostName: shortText,
  questions: z.array(shortText).max(LIMITS.maxQuestions),
  settings: settingsSchema.optional(),
});

/** Pedido de criação de sala; `replace` fecha a sala atual e abre outra. */
export const createRoomRequestSchema = createRoomSchema.extend({
  replace: z.boolean().optional(),
});

const token = z.string().min(1).max(128);
const roomCode = z.string().max(16);

/** Credenciais que o aparelho guarda para retomar a sessão. */
export const credentialsSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('host'), token }),
  z.object({ role: z.literal('player'), roomCode, token }),
  z.object({ role: z.literal('display'), roomCode, token }),
]);

export const joinSchema = z.object({
  roomCode,
  name: shortText,
  avatar: avatarSchema,
});

export const hostCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('add_question'), text: shortText }),
  z.object({ type: z.literal('edit_question'), questionId: id, text: shortText }),
  z.object({ type: z.literal('remove_question'), questionId: id }),
  z.object({ type: z.literal('move_question'), questionId: id, toIndex: z.number().int() }),
  z.object({ type: z.literal('update_settings'), settings: settingsSchema }),
  z.object({ type: z.literal('kick_player'), playerId: id }),
  z.object({ type: z.literal('start_game') }),
  z.object({ type: z.literal('close_question') }),
  z.object({ type: z.literal('start_reveal') }),
  z.object({ type: z.literal('open_voting') }),
  z.object({ type: z.literal('close_voting') }),
  z.object({ type: z.literal('next_reveal') }),
  z.object({ type: z.literal('view_question'), index: z.number().int() }),
  z.object({ type: z.literal('show_ranking') }),
  z.object({ type: z.literal('finish_game') }),
  z.object({ type: z.literal('restart_game') }),
]);

/** Comando do administrador com a versão da partida que ele estava vendo. */
export const hostRequestSchema = z.object({
  expectedVersion: z.number().int().optional(),
  command: hostCommandSchema,
});

export const playerCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('update_avatar'), avatar: avatarSchema }),
  z.object({ type: z.literal('leave') }),
  z.object({ type: z.literal('submit_answer'), text: shortText }),
  z.object({ type: z.literal('cast_vote'), authorId: id }),
]);

export type HostCommandInput = z.infer<typeof hostCommandSchema>;
export type PlayerCommandInput = z.infer<typeof playerCommandSchema>;

/** Remove chaves ausentes, para combinar com o tipo exato das configurações. */
function definedSettings(input: z.infer<typeof settingsSchema>): Partial<GameSettings> {
  const settings: Partial<GameSettings> = {};
  if (input.maxPlayers !== undefined) settings.maxPlayers = input.maxPlayers;
  if (input.autoAdvance !== undefined) settings.autoAdvance = input.autoAdvance;
  if (input.allowEditAnswer !== undefined) settings.allowEditAnswer = input.allowEditAnswer;
  if (input.answerTimeLimitSec !== undefined) {
    settings.answerTimeLimitSec = input.answerTimeLimitSec;
  }
  return settings;
}

/** Converte o pedido do administrador num comando do jogo; o servidor gera os ids novos. */
export function toHostCommand(input: HostCommandInput, newId: () => string): HostCommand {
  switch (input.type) {
    case 'add_question':
      return { type: 'add_question', questionId: newId(), text: input.text };
    case 'update_settings':
      return { type: 'update_settings', settings: definedSettings(input.settings) };
    default:
      return input;
  }
}

export function toPlayerCommand(input: PlayerCommandInput): PlayerCommand {
  return input;
}

export { definedSettings };
