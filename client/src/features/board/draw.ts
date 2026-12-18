import { BOARD_SIZE, colorHex, widthSize, type Stroke } from '../../../../shared/board';

/** Onde o quadro (quadrado) fica dentro da área: o maior quadrado que cabe, centralizado. */
export interface BoardRect {
  x: number;
  y: number;
  size: number;
}

export function fitBoard(width: number, height: number, padding = 0): BoardRect {
  const size = Math.max(0, Math.min(width, height) - padding * 2);
  return { x: (width - size) / 2, y: (height - size) / 2, size };
}

/** Desenha todos os traços, com curvas suaves entre os pontos e pontas arredondadas. */
export function drawStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: readonly Stroke[],
  rect: BoardRect,
): void {
  const scale = rect.size / BOARD_SIZE;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stroke of strokes) {
    const p = stroke.points;
    if (p.length < 2) continue;
    const x = (i: number) => rect.x + p[i]! * scale;
    const y = (i: number) => rect.y + p[i + 1]! * scale;
    const width = Math.max(1, widthSize(stroke.width) * scale);
    const color = colorHex(stroke.color);
    if (p.length === 2) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x(0), y(0), width / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x(0), y(0));
    for (let i = 2; i < p.length - 2; i += 2) {
      ctx.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 2)) / 2, (y(i) + y(i + 2)) / 2);
    }
    ctx.lineTo(x(p.length - 2), y(p.length - 2));
    ctx.stroke();
  }
}

/** Distância (no quadro) de um ponto até o traço mais próximo dele. */
export function nearStroke(stroke: Stroke, bx: number, by: number, radius: number): boolean {
  const p = stroke.points;
  const reach = radius + widthSize(stroke.width) / 2;
  const reach2 = reach * reach;
  for (let i = 0; i < p.length; i += 2) {
    const dx = p[i]! - bx;
    const dy = p[i + 1]! - by;
    if (dx * dx + dy * dy <= reach2) return true;
    if (i + 3 < p.length) {
      // Também no meio do segmento até o próximo ponto.
      const mx = (p[i]! + p[i + 2]!) / 2 - bx;
      const my = (p[i + 1]! + p[i + 3]!) / 2 - by;
      if (mx * mx + my * my <= reach2) return true;
    }
  }
  return false;
}
