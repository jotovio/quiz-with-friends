import { BOARD_LIMITS, type Stroke, type StrokePoints, type StrokeStart } from '../../shared/board';

export type StartResult =
  { ok: true; stroke: Stroke; duplicate: boolean } | { ok: false; reason: 'full' | 'taken' };

/*
 * Quadro da sala de espera, guardado só na memória do servidor, fora do estado da
 * partida (para não pesar nas atualizações da sala). O servidor confere tudo:
 * só o autor pode continuar, terminar ou apagar um traço; um pacote repetido ou
 * fora de ordem é ignorado; e o quadro tem limite de traços e de pontos.
 */
export class Board {
  private strokes = new Map<string, Stroke>();
  private nextSeq = 1;
  private totalPoints = 0;

  /** Começa um traço. Repetir o mesmo início (reconexão) devolve o traço que já existe. */
  start(authorId: string, input: StrokeStart): StartResult {
    const existing = this.strokes.get(input.id);
    if (existing) {
      return existing.authorId === authorId
        ? { ok: true, stroke: existing, duplicate: true }
        : { ok: false, reason: 'taken' };
    }
    const pairs = input.points.length / 2;
    if (
      this.strokes.size >= BOARD_LIMITS.maxStrokes ||
      this.totalPoints + pairs > BOARD_LIMITS.maxTotalPoints
    ) {
      return { ok: false, reason: 'full' };
    }
    const stroke: Stroke = {
      id: input.id,
      seq: this.nextSeq++,
      authorId,
      color: input.color,
      width: input.width,
      points: [...input.points],
      done: false,
    };
    this.strokes.set(stroke.id, stroke);
    this.totalPoints += pairs;
    return { ok: true, stroke, duplicate: false };
  }

  /**
   * Continua um traço do próprio autor. `from` é quantos pontos o aparelho acha que o
   * traço já tem: se não bate (pacote repetido ou perdido), nada muda. Devolve os pontos
   * aceitos, já cortados pelos limites, ou null.
   */
  append(
    authorId: string,
    input: StrokePoints,
  ): { from: number; points: number[]; done: boolean } | null {
    const stroke = this.strokes.get(input.id);
    if (!stroke || stroke.authorId !== authorId || stroke.done) return null;
    const have = stroke.points.length / 2;
    if (input.from !== have) return null;

    const room = Math.min(
      BOARD_LIMITS.maxPointsPerStroke - have,
      BOARD_LIMITS.maxTotalPoints - this.totalPoints,
    );
    const accepted = input.points.slice(0, Math.max(0, room) * 2);
    if (accepted.length === 0) {
      stroke.done = true;
      return { from: have, points: [], done: true };
    }
    stroke.points.push(...accepted);
    this.totalPoints += accepted.length / 2;
    if (accepted.length < input.points.length) stroke.done = true;
    return { from: have, points: accepted, done: stroke.done };
  }

  /** Termina um traço do próprio autor. */
  end(authorId: string, id: string): boolean {
    const stroke = this.strokes.get(id);
    if (!stroke || stroke.authorId !== authorId || stroke.done) return false;
    stroke.done = true;
    return true;
  }

  /** Apaga traços. Só os do próprio autor saem; os de outras pessoas são ignorados. */
  erase(authorId: string, ids: readonly string[]): string[] {
    const erased: string[] = [];
    for (const id of new Set(ids)) {
      const stroke = this.strokes.get(id);
      if (!stroke || stroke.authorId !== authorId) continue;
      this.strokes.delete(id);
      this.totalPoints -= stroke.points.length / 2;
      erased.push(id);
    }
    return erased;
  }

  /** Quem caiu da rede não termina o traço: o servidor termina por ele. */
  finishAllBy(authorId: string): string[] {
    const finished: string[] = [];
    for (const stroke of this.strokes.values()) {
      if (stroke.authorId === authorId && !stroke.done) {
        stroke.done = true;
        finished.push(stroke.id);
      }
    }
    return finished;
  }

  clear(): void {
    this.strokes.clear();
    this.totalPoints = 0;
  }

  get isEmpty(): boolean {
    return this.strokes.size === 0;
  }

  /** O quadro inteiro, na ordem de desenho. */
  snapshot(): Stroke[] {
    return [...this.strokes.values()]
      .sort((a, b) => a.seq - b.seq)
      .map((stroke) => ({ ...stroke, points: [...stroke.points] }));
  }
}
