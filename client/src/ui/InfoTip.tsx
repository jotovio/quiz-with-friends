import { useEffect, useId, useRef, useState } from 'react';

/**
 * Botão "i" com uma explicação. Abre ao passar o mouse, ao focar com o teclado e ao tocar
 * (no celular não existe "passar o mouse"); fecha com Esc, ao tocar fora ou ao tocar de novo.
 */
export function InfoTip({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  // Aberto por toque ou clique: fica aberto mesmo quando o mouse sai.
  const [pinned, setPinned] = useState(false);
  const tipId = useId();
  const wrapper = useRef<HTMLSpanElement>(null);
  const shown = open || pinned;

  useEffect(() => {
    if (!shown) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof PointerEvent && wrapper.current?.contains(event.target as Node)) return;
      setOpen(false);
      setPinned(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [shown]);

  return (
    <span
      ref={wrapper}
      className="relative inline-flex align-middle"
      onPointerEnter={(event) => event.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={shown}
        aria-describedby={shown ? tipId : undefined}
        onClick={(event) => {
          // O clique é a saída comum de mouse, toque e teclado (Enter ou espaço).
          event.preventDefault();
          setPinned((value) => !value);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white font-hand text-xl leading-none text-crayon-blue italic"
      >
        i
      </button>
      {shown && (
        <span
          id={tipId}
          role="tooltip"
          className="anim-pop absolute top-full left-1/2 z-40 mt-2 w-[min(22rem,calc(100vw-2.5rem))] -translate-x-1/2 rounded-[14px_18px_12px_16px] border-2 border-ink bg-white px-4 py-3 text-left text-lg leading-snug font-normal text-ink shadow-sticker max-sm:left-auto max-sm:right-[-0.5rem] max-sm:translate-x-0"
        >
          {text}
        </span>
      )}
    </span>
  );
}
