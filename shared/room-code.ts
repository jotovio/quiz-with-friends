/**
 * Códigos de sala: 6 caracteres, sem os que se confundem ao ler na TV
 * (0/O, 1/I/L). São 31 símbolos, ou seja, quase 900 milhões de combinações.
 */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 6;

const ROOM_CODE_PATTERN = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);

/** Deixa o código como o jogador provavelmente quis digitar: maiúsculo e sem espaços. */
export function normalizeRoomCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '');
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_PATTERN.test(code);
}
