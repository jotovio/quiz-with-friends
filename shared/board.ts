import { z } from 'zod';

/*
 * Quadro de desenho da sala de espera. Todos desenham no mesmo quadro quadrado, com
 * coordenadas inteiras de 0 a BOARD_SIZE, iguais em qualquer aparelho: o desenho sai
 * igual no celular em pé e na TV deitada. Cada traço tem um id criado no aparelho,
 * um autor e um número de ordem dado pelo servidor; todos desenham na mesma ordem.
 */

export const BOARD_SIZE = 10_000;

export const BOARD_COLORS = [
  { id: 'grafite', label: 'Grafite', hex: '#2B2A33' },
  { id: 'vermelho', label: 'Vermelho', hex: '#D93A2B' },
  { id: 'laranja', label: 'Laranja', hex: '#F59E2B' },
  { id: 'amarelo', label: 'Amarelo', hex: '#F7C631' },
  { id: 'verde', label: 'Verde', hex: '#2E8C55' },
  { id: 'azul', label: 'Azul', hex: '#2F6BC2' },
  { id: 'roxo', label: 'Roxo', hex: '#8A5CD1' },
  { id: 'rosa', label: 'Rosa', hex: '#EC6FA9' },
] as const;

export const BOARD_WIDTHS = [
  { id: 'fino', label: 'Fino', size: 30 },
  { id: 'medio', label: 'Médio', size: 70 },
  { id: 'grosso', label: 'Grosso', size: 150 },
] as const;

export type BoardColorId = (typeof BOARD_COLORS)[number]['id'];
export type BoardWidthId = (typeof BOARD_WIDTHS)[number]['id'];

export const BOARD_LIMITS = {
  /** Traços no quadro inteiro. */
  maxStrokes: 1_500,
  /** Pontos (pares x, y) num traço. */
  maxPointsPerStroke: 1_500,
  /** Pontos no quadro inteiro: limita o tamanho do quadro enviado a quem entra. */
  maxTotalPoints: 80_000,
  /** Pontos por mensagem: os aparelhos mandam pacotinhos, não o traço inteiro de uma vez. */
  maxPointsPerMessage: 120,
  /** Traços apagados por mensagem. */
  maxErasePerMessage: 300,
} as const;

export interface Stroke {
  id: string;
  /** Ordem de desenho, dada pelo servidor. */
  seq: number;
  authorId: string;
  color: BoardColorId;
  width: BoardWidthId;
  /** Pontos em sequência: x0, y0, x1, y1, ... */
  points: number[];
  /** O autor já levantou o dedo (ou o traço chegou ao limite). */
  done: boolean;
}

const strokeId = z.string().regex(/^[A-Za-z0-9_-]{6,40}$/);
const coordinate = z.number().int().min(0).max(BOARD_SIZE);
const points = z
  .array(coordinate)
  .min(2)
  .max(BOARD_LIMITS.maxPointsPerMessage * 2)
  .refine((list) => list.length % 2 === 0, 'Pontos precisam vir em pares.');

const colorIds = BOARD_COLORS.map((item) => item.id) as [BoardColorId, ...BoardColorId[]];
const widthIds = BOARD_WIDTHS.map((item) => item.id) as [BoardWidthId, ...BoardWidthId[]];

export const strokeStartSchema = z
  .object({ id: strokeId, color: z.enum(colorIds), width: z.enum(widthIds), points })
  .strict();
export const strokePointsSchema = z
  .object({ id: strokeId, from: z.number().int().min(0), points })
  .strict();
export const strokeEndSchema = z.object({ id: strokeId }).strict();
export const eraseSchema = z
  .object({ ids: z.array(strokeId).min(1).max(BOARD_LIMITS.maxErasePerMessage) })
  .strict();

export type StrokeStart = z.infer<typeof strokeStartSchema>;
export type StrokePoints = z.infer<typeof strokePointsSchema>;

export function colorHex(id: BoardColorId): string {
  return BOARD_COLORS.find((item) => item.id === id)?.hex ?? '#2B2A33';
}

export function widthSize(id: BoardWidthId): number {
  return BOARD_WIDTHS.find((item) => item.id === id)?.size ?? 70;
}
