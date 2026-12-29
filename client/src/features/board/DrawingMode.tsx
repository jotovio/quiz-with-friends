import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { lockScroll } from '../../ui/scrollLock';
import {
  BOARD_COLORS,
  BOARD_LIMITS,
  BOARD_SIZE,
  BOARD_WIDTHS,
  type BoardColorId,
  type BoardWidthId,
} from '../../../../shared/board';
import { socket } from '../../realtime/socket';
import { boardStore, useBoardVersion } from './boardStore';
import { drawStrokes, fitBoard, nearStroke, type BoardRect } from './draw';

/** Pacotes de pontos saem no máximo a cada 60 ms, nunca a cada movimento do dedo. */
const FLUSH_MS = 60;
/** Distância mínima entre pontos guardados (no quadro de 10.000): menos dados, mesma linha. */
const MIN_STEP = 14;
/** Alcance da borracha, no quadro. */
const ERASER_RADIUS = 160;

function newStrokeId(): string {
  const random = crypto.getRandomValues(new Uint32Array(3));
  return [...random].map((value) => value.toString(36)).join('-');
}

interface ActiveStroke {
  id: string;
  /** Pontos já enviados ao servidor (pares). */
  sent: number;
  buffer: number[];
  lastX: number;
  lastY: number;
}

interface DrawingModeProps {
  playerId: string;
  onClose: () => void;
}

const tool =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-ink px-3 text-lg leading-tight';

/**
 * Modo desenho da sala de espera: a folha de papel vira o quadro compartilhado. Todos os
 * traços aparecem para todo mundo ao vivo, e cada um só consegue apagar os próprios.
 */
export function DrawingMode({ playerId, onClose }: DrawingModeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rectRef = useRef<BoardRect>({ x: 0, y: 0, size: 0 });
  const activeRef = useRef<ActiveStroke | null>(null);
  const version = useBoardVersion();
  const [mode, setMode] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState<BoardColorId>('grafite');
  const [width, setWidth] = useState<BoardWidthId>('medio');
  const [message, setMessage] = useState<string | null>(null);
  const mine = boardStore.ownIds(playerId);

  // O quadro cobre a tela inteira: a página de trás não rola enquanto ele está aberto.
  useEffect(() => lockScroll(), []);

  // Redesenha quando o quadro muda (traços de qualquer pessoa).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const rect = fitBoard(w, h, 6);
      rectRef.current = rect;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // Borda tracejada: mostra onde fica o quadro que todos veem.
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = 'rgb(94 90 102 / 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(rect.x, rect.y, rect.size, rect.size);
      ctx.restore();
      drawStrokes(ctx, boardStore.ordered(), rect);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [version]);

  // Manda os pontos acumulados em pacotes pequenos.
  useEffect(() => {
    const timer = setInterval(flush, FLUSH_MS);
    return () => {
      clearInterval(timer);
      finishStroke();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Esc fecha o modo desenho.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function toBoard(event: { clientX: number; clientY: number }): [number, number] | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const box = canvas.getBoundingClientRect();
    const rect = rectRef.current;
    if (rect.size <= 0) return null;
    const bx = ((event.clientX - box.left - rect.x) / rect.size) * BOARD_SIZE;
    const by = ((event.clientY - box.top - rect.y) / rect.size) * BOARD_SIZE;
    const clamp = (value: number) => Math.round(Math.min(BOARD_SIZE, Math.max(0, value)));
    return [clamp(bx), clamp(by)];
  }

  function flush(): void {
    const active = activeRef.current;
    if (!active || active.buffer.length === 0) return;
    while (active.buffer.length > 0) {
      const points = active.buffer.splice(0, BOARD_LIMITS.maxPointsPerMessage * 2);
      socket.emit('board:points', { id: active.id, from: active.sent, points });
      active.sent += points.length / 2;
    }
  }

  function finishStroke(): void {
    const active = activeRef.current;
    if (!active) return;
    flush();
    socket.emit('board:end', { id: active.id });
    boardStore.end(active.id);
    activeRef.current = null;
  }

  function erase(ids: string[]): void {
    if (ids.length === 0) return;
    boardStore.remove(ids);
    for (let i = 0; i < ids.length; i += BOARD_LIMITS.maxErasePerMessage) {
      const chunk = ids.slice(i, i + BOARD_LIMITS.maxErasePerMessage);
      socket.emit('board:erase', { ids: chunk }, (result) => {
        if (!result.ok) setMessage(result.error.message);
      });
    }
  }

  function eraseAt(point: [number, number]): void {
    const hits = boardStore
      .ordered()
      .filter(
        (stroke) =>
          stroke.authorId === playerId && nearStroke(stroke, point[0], point[1], ERASER_RADIUS),
      )
      .map((stroke) => stroke.id);
    erase(hits);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLCanvasElement>): void {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const point = toBoard(event);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setMessage(null);
    if (mode === 'eraser') {
      eraseAt(point);
      return;
    }
    finishStroke();
    const id = newStrokeId();
    activeRef.current = { id, sent: 1, buffer: [], lastX: point[0], lastY: point[1] };
    boardStore.add({
      id,
      seq: Number.POSITIVE_INFINITY,
      authorId: playerId,
      color,
      width,
      points: [...point],
      done: false,
    });
    socket.emit('board:start', { id, color, width, points: [...point] }, (result) => {
      if (result.ok) {
        boardStore.setSeq(id, result.seq);
      } else {
        boardStore.remove([id]);
        if (activeRef.current?.id === id) activeRef.current = null;
        setMessage(result.error.message);
      }
    });
  }

  function onPointerMove(event: ReactPointerEvent<HTMLCanvasElement>): void {
    if (event.buttons === 0 && event.pointerType === 'mouse') return;
    const events = event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent];
    if (mode === 'eraser') {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const point = toBoard(event);
      if (point) eraseAt(point);
      return;
    }
    const active = activeRef.current;
    if (!active) return;
    const added: number[] = [];
    for (const item of events) {
      const point = toBoard(item);
      if (!point) continue;
      const dx = point[0] - active.lastX;
      const dy = point[1] - active.lastY;
      if (dx * dx + dy * dy < MIN_STEP * MIN_STEP) continue;
      active.lastX = point[0];
      active.lastY = point[1];
      added.push(point[0], point[1]);
    }
    if (added.length === 0) return;
    active.buffer.push(...added);
    boardStore.extendLocal(active.id, added);
  }

  function onPointerUp(): void {
    finishStroke();
  }

  const undo = () => {
    const last = mine.at(-1);
    if (last) erase([last]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quadro de desenho da sala"
      data-paper
      className="notebook-sheet fixed inset-0 z-[60] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-3">
        <p className="m-0 text-lg leading-snug text-ink-soft">
          Todos veem ao vivo. Você só apaga os seus traços.
        </p>
        <button
          type="button"
          onClick={onClose}
          className={`${tool} shrink-0 bg-crayon-blue text-white`}
        >
          Voltar à sala
        </button>
      </div>

      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Quadro de desenho compartilhado"
        data-testid="quadro-desenho"
        data-strokes={boardStore.ordered().length}
        className={`min-h-0 w-full flex-1 touch-none ${mode === 'eraser' ? 'cursor-cell' : 'cursor-crosshair'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />

      {message && (
        <p role="alert" className="m-0 px-4 text-center text-lg text-crayon-red">
          {message}
        </p>
      )}

      <div
        role="toolbar"
        aria-label="Ferramentas de desenho"
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t-2 border-dashed border-ink-soft/50 px-3 py-3"
      >
        <div className="flex gap-2">
          <button
            type="button"
            aria-pressed={mode === 'pen'}
            onClick={() => setMode('pen')}
            className={`${tool} ${mode === 'pen' ? 'bg-crayon-yellow' : 'bg-white'}`}
          >
            Caneta
          </button>
          <button
            type="button"
            aria-pressed={mode === 'eraser'}
            onClick={() => setMode('eraser')}
            className={`${tool} ${mode === 'eraser' ? 'bg-crayon-yellow' : 'bg-white'}`}
          >
            Borracha
          </button>
        </div>

        <div className="flex flex-wrap justify-center gap-1.5" aria-label="Cores">
          {BOARD_COLORS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-pressed={color === item.id && mode === 'pen'}
              onClick={() => {
                setColor(item.id);
                setMode('pen');
              }}
              className="size-9 rounded-full border-2 border-ink"
              style={{
                background: item.hex,
                boxShadow:
                  color === item.id
                    ? '0 0 0 3px var(--color-paper), 0 0 0 5px var(--color-ink)'
                    : 'none',
              }}
            />
          ))}
        </div>

        <div className="flex gap-1.5" aria-label="Espessura">
          {BOARD_WIDTHS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Traço ${item.label.toLowerCase()}`}
              aria-pressed={width === item.id}
              onClick={() => setWidth(item.id)}
              className={`${tool} w-11 px-0 ${width === item.id ? 'bg-crayon-yellow' : 'bg-white'}`}
            >
              <span
                aria-hidden="true"
                className="rounded-full bg-ink"
                style={{ width: item.size / 8 + 2, height: item.size / 8 + 2 }}
              />
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={mine.length === 0}
            className={`${tool} bg-white disabled:opacity-40`}
          >
            Desfazer
          </button>
          <button
            type="button"
            onClick={() => erase(mine)}
            disabled={mine.length === 0}
            className={`${tool} bg-white disabled:opacity-40`}
          >
            Apagar meus traços
          </button>
        </div>
      </div>
    </div>
  );
}
