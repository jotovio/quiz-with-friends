import { useEffect, useRef } from 'react';
import { boardStore, useBoardVersion } from './boardStore';
import { drawStrokes, fitBoard } from './draw';

/**
 * O quadro como fundo da sala de espera: atrás de tudo, bem clarinho, e atualizado ao vivo.
 * Quem não está desenhando vê os desenhos como parte do papel, sem atrapalhar a leitura.
 */
export function BoardBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const version = useBoardVersion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr);
      if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      drawStrokes(ctx, boardStore.ordered(), fitBoard(width, height, 12));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    schedule();
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [version]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="quadro-fundo"
      data-strokes={boardStore.ordered().length}
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full opacity-30"
    />
  );
}
