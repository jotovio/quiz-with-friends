import { describe, expect, it } from 'vitest';
import {
  hostRequestSchema,
  joinSchema,
  playerCommandSchema,
  toHostCommand,
} from '../../../shared/game/schemas';

describe('validação do que chega pela rede', () => {
  it('aceita comandos bem formados do administrador', () => {
    const parsed = hostRequestSchema.parse({ expectedVersion: 4, command: { type: 'start_game' } });
    expect(parsed.command.type).toBe('start_game');
  });

  it('recusa tipos desconhecidos e campos com tipo errado', () => {
    expect(hostRequestSchema.safeParse({ command: { type: 'dar_pontos' } }).success).toBe(false);
    expect(
      hostRequestSchema.safeParse({ command: { type: 'view_question', index: '2' } }).success,
    ).toBe(false);
    expect(playerCommandSchema.safeParse({ type: 'cast_vote' }).success).toBe(false);
  });

  it('jogador não consegue mandar comando de administrador', () => {
    expect(playerCommandSchema.safeParse({ type: 'start_game' }).success).toBe(false);
  });

  it('recusa avatar fora do catálogo e textos gigantes', () => {
    const avatar = { base: 'redondo', color: 'azul', accessory: 'coroa' };
    expect(joinSchema.safeParse({ roomCode: 'K7RX4P', name: 'Ana', avatar }).success).toBe(true);
    expect(
      joinSchema.safeParse({
        roomCode: 'K7RX4P',
        name: 'Ana',
        avatar: { ...avatar, color: 'dourado' },
      }).success,
    ).toBe(false);
    expect(
      playerCommandSchema.safeParse({ type: 'submit_answer', text: 'x'.repeat(5_000) }).success,
    ).toBe(false);
  });

  it('o servidor gera o id das perguntas novas e ignora configurações ausentes', () => {
    expect(toHostCommand({ type: 'add_question', text: 'Nova?' }, () => 'q9')).toEqual({
      type: 'add_question',
      questionId: 'q9',
      text: 'Nova?',
    });
    expect(
      toHostCommand({ type: 'update_settings', settings: { autoAdvance: false } }, () => 'x'),
    ).toEqual({ type: 'update_settings', settings: { autoAdvance: false } });
  });
});
