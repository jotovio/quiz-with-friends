import { useSyncExternalStore } from 'react';
import type { Stroke } from '../../../../shared/board';
import { socket } from '../../realtime/socket';

/*
 * Quadro como este aparelho o vê. Os traços chegam do servidor (de todos, na ordem dada
 * por ele) e os do próprio jogador entram na hora, enquanto ele desenha; quando o servidor
 * confirma, o traço ganha o número de ordem oficial. Um pacote fora de ordem faz o aparelho
 * pedir o quadro inteiro de novo, para nunca ficar diferente dos outros.
 */

class BoardStore {
  private strokes = new Map<string, Stroke>();
  private version = 0;
  private listeners = new Set<() => void>();
  private cache: Stroke[] = [];
  private cacheVersion = -1;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = (): number => this.version;

  private changed(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  /** Traços na ordem de desenho: os confirmados pelo servidor e, por cima, os ainda sem ordem. */
  ordered(): Stroke[] {
    if (this.cacheVersion !== this.version) {
      this.cache = [...this.strokes.values()].sort((a, b) => a.seq - b.seq);
      this.cacheVersion = this.version;
    }
    return this.cache;
  }

  get(id: string): Stroke | undefined {
    return this.strokes.get(id);
  }

  reset(strokes: Stroke[]): void {
    // Os traços que o próprio aparelho está desenhando e o servidor ainda não confirmou ficam.
    const pending = [...this.strokes.values()].filter((stroke) => !Number.isFinite(stroke.seq));
    this.strokes = new Map(
      strokes.map((stroke) => [stroke.id, { ...stroke, points: [...stroke.points] }]),
    );
    for (const stroke of pending)
      if (!this.strokes.has(stroke.id)) this.strokes.set(stroke.id, stroke);
    this.changed();
  }

  add(stroke: Stroke): void {
    const existing = this.strokes.get(stroke.id);
    if (existing && Number.isFinite(existing.seq)) return;
    this.strokes.set(stroke.id, { ...stroke, points: [...stroke.points] });
    this.changed();
  }

  setSeq(id: string, seq: number): void {
    const stroke = this.strokes.get(id);
    if (!stroke) return;
    stroke.seq = seq;
    this.changed();
  }

  /** Pontos novos de outra pessoa. Devolve false se o pacote não encaixa (faltou algo). */
  append(id: string, from: number, points: number[]): boolean {
    const stroke = this.strokes.get(id);
    if (!stroke) return false;
    const have = stroke.points.length / 2;
    if (from < have) return true; // Já tinha esses pontos.
    if (from > have) return false;
    stroke.points.push(...points);
    this.changed();
    return true;
  }

  /** Pontos do próprio jogador, desenhados na hora. */
  extendLocal(id: string, points: number[]): void {
    const stroke = this.strokes.get(id);
    if (!stroke) return;
    stroke.points.push(...points);
    this.changed();
  }

  end(id: string): void {
    const stroke = this.strokes.get(id);
    if (!stroke || stroke.done) return;
    stroke.done = true;
    this.changed();
  }

  remove(ids: readonly string[]): void {
    let any = false;
    for (const id of ids) any = this.strokes.delete(id) || any;
    if (any) this.changed();
  }

  ownIds(authorId: string): string[] {
    return this.ordered()
      .filter((stroke) => stroke.authorId === authorId)
      .map((stroke) => stroke.id);
  }
}

export const boardStore = new BoardStore();

function resync(): void {
  socket.emit('board:sync', (strokes) => boardStore.reset(strokes));
}

socket.on('board:snapshot', (strokes) => boardStore.reset(strokes));
socket.on('board:stroke', (stroke) => boardStore.add(stroke));
socket.on('board:points', ({ id, from, points }) => {
  if (!boardStore.append(id, from, points)) resync();
});
socket.on('board:end', (id) => boardStore.end(id));
socket.on('board:erased', (ids) => boardStore.remove(ids));

/** Redesenha quando o quadro muda. */
export function useBoardVersion(): number {
  return useSyncExternalStore(boardStore.subscribe, boardStore.getVersion);
}
