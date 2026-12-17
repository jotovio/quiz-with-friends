import { describe, expect, it } from 'vitest';
import { isValidRoomCode, normalizeRoomCode, ROOM_CODE_ALPHABET } from '../../shared/room-code';

describe('códigos de sala', () => {
  it('não usa caracteres que se confundem na leitura', () => {
    for (const ambiguous of ['0', 'O', '1', 'I', 'L']) {
      expect(ROOM_CODE_ALPHABET).not.toContain(ambiguous);
    }
  });

  it('normaliza o que o jogador digitou', () => {
    expect(normalizeRoomCode(' k7r x4p ')).toBe('K7RX4P');
    expect(normalizeRoomCode('k7r-x4p')).toBe('K7RX4P');
  });

  it('valida tamanho e caracteres', () => {
    expect(isValidRoomCode('K7RX4P')).toBe(true);
    expect(isValidRoomCode('K7RX4')).toBe(false);
    expect(isValidRoomCode('K7RX4PP')).toBe(false);
    expect(isValidRoomCode('K0RX4P')).toBe(false);
    expect(isValidRoomCode('k7rx4p')).toBe(false);
  });
});
