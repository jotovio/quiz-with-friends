import { describe, expect, it } from 'vitest';
import { Board } from '../../server/room/board';
import { BOARD_LIMITS, strokePointsSchema, strokeStartSchema } from '../../shared/board';

const start = (id: string, points = [10, 10, 20, 20]) =>
  ({ id, color: 'azul', width: 'medio', points }) as const;

describe('quadro da sala de espera', () => {
  it('cada traço guarda o autor e recebe a ordem de desenho do servidor', () => {
    const board = new Board();
    const a = board.start('ana', start('traco-ana-1'));
    const b = board.start('bia', start('traco-bia-1'));
    expect(a.ok && a.stroke.seq).toBe(1);
    expect(b.ok && b.stroke.seq).toBe(2);
    expect(board.snapshot().map((stroke) => [stroke.id, stroke.authorId])).toEqual([
      ['traco-ana-1', 'ana'],
      ['traco-bia-1', 'bia'],
    ]);
  });

  it('pacotes repetidos ou fora de ordem não duplicam pontos', () => {
    const board = new Board();
    board.start('ana', start('traco-ana-1'));
    expect(board.append('ana', { id: 'traco-ana-1', from: 2, points: [30, 30] })).toEqual({
      from: 2,
      points: [30, 30],
      done: false,
    });
    // O mesmo pacote de novo (por exemplo, reenviado depois de reconectar) é ignorado.
    expect(board.append('ana', { id: 'traco-ana-1', from: 2, points: [30, 30] })).toBeNull();
    // Um pacote que pula pontos também.
    expect(board.append('ana', { id: 'traco-ana-1', from: 9, points: [40, 40] })).toBeNull();
    expect(board.snapshot()[0]?.points).toEqual([10, 10, 20, 20, 30, 30]);
    // Repetir o início do traço devolve o mesmo traço, sem criar outro.
    const again = board.start('ana', start('traco-ana-1'));
    expect(again.ok && again.duplicate).toBe(true);
    expect(board.snapshot()).toHaveLength(1);
  });

  it('ninguém continua, termina ou toma o traço de outra pessoa', () => {
    const board = new Board();
    board.start('ana', start('traco-ana-1'));
    expect(board.append('bia', { id: 'traco-ana-1', from: 2, points: [1, 1] })).toBeNull();
    expect(board.end('bia', 'traco-ana-1')).toBe(false);
    const steal = board.start('bia', start('traco-ana-1'));
    expect(steal.ok).toBe(false);
  });

  it('cada um só apaga os próprios traços', () => {
    const board = new Board();
    board.start('ana', start('traco-ana-1'));
    board.start('ana', start('traco-ana-2'));
    board.start('bia', start('traco-bia-1'));
    expect(board.erase('bia', ['traco-ana-1', 'traco-bia-1', 'nao-existe'])).toEqual([
      'traco-bia-1',
    ]);
    expect(board.snapshot().map((stroke) => stroke.id)).toEqual(['traco-ana-1', 'traco-ana-2']);
    expect(board.erase('ana', ['traco-ana-2'])).toEqual(['traco-ana-2']);
  });

  it('respeita os limites de pontos por traço e do quadro', () => {
    const board = new Board();
    board.start('ana', start('traco-longo'));
    let from = 2;
    let last: ReturnType<Board['append']> = null;
    while (from < BOARD_LIMITS.maxPointsPerStroke + 50) {
      last = board.append('ana', {
        id: 'traco-longo',
        from,
        points: Array.from({ length: 200 }, (_, i) => i),
      });
      if (!last || last.done) break;
      from += 100;
    }
    expect(last?.done).toBe(true);
    expect(board.snapshot()[0]!.points.length / 2).toBe(BOARD_LIMITS.maxPointsPerStroke);
  });

  it('quem cai da rede tem os traços em andamento terminados pelo servidor', () => {
    const board = new Board();
    board.start('ana', start('traco-ana-1'));
    expect(board.finishAllBy('ana')).toEqual(['traco-ana-1']);
    expect(board.append('ana', { id: 'traco-ana-1', from: 2, points: [1, 1] })).toBeNull();
  });

  it('as mensagens do aparelho são conferidas: cor, espessura, coordenadas e pares', () => {
    expect(strokeStartSchema.safeParse(start('traco-ok-1')).success).toBe(true);
    expect(strokeStartSchema.safeParse({ ...start('traco-ok-1'), color: 'dourado' }).success).toBe(
      false,
    );
    expect(strokeStartSchema.safeParse(start('traco-ok-1', [10, 10, 20])).success).toBe(false);
    expect(strokeStartSchema.safeParse(start('traco-ok-1', [10, -1])).success).toBe(false);
    expect(strokeStartSchema.safeParse(start('<script>', [1, 1])).success).toBe(false);
    expect(strokeStartSchema.safeParse({ ...start('traco-ok-1'), extra: 1 }).success).toBe(false);
    expect(
      strokePointsSchema.safeParse({
        id: 'traco-ok-1',
        from: 2,
        points: Array.from({ length: BOARD_LIMITS.maxPointsPerMessage * 2 + 2 }, () => 1),
      }).success,
    ).toBe(false);
  });
});
