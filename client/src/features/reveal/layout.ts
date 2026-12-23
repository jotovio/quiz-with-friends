/** Espaço entre os cartões de resposta na tela grande. */
export const CARD_GAP = 'clamp(18px, 2vw, 36px)';

/**
 * Largura de cada cartão para caberem `perRow` por linha, sem passar de `max`. Quando cada
 * cartão ficaria com menos de 240px (telas estreitas), ele ocupa a linha inteira. As linhas
 * ficam centralizadas.
 */
export function cardBasis(perRow: number, max: string): string {
  const each = `((100% - ${perRow - 1} * ${CARD_GAP}) / ${perRow})`;
  return `clamp(min(${max}, ${each}), (240px - ${each}) * 9999, 100%)`;
}
