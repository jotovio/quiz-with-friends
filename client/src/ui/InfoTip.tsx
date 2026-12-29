import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

/** Distância mínima entre a explicação e a borda da tela. */
const EDGE = 10;

/**
 * Botão "i" com uma explicação. Abre ao passar o mouse, ao focar com o teclado e ao tocar
 * (no celular não existe "passar o mouse"); fecha com Esc, ao tocar fora ou ao tocar de novo.
 * A explicação se ajusta para nunca sair da tela: desliza para o lado perto das bordas e
 * abre para cima quando não cabe embaixo.
 */
export function InfoTip({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  // Aberto por toque ou clique: fica aberto mesmo quando o mouse sai.
  const [pinned, setPinned] = useState(false);
  const [place, setPlace] = useState({ shift: 0, above: false });
  const tipId = useId();
  const wrapper = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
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

  // Mede a explicação já aberta (centralizada sob o "i") e corrige a posição antes de pintar.
  useLayoutEffect(() => {
    const element = tip.current;
    const anchor = wrapper.current;
    if (!shown || !element || !anchor) return;
    // Tamanho do layout (sem a animação de entrada, que começa menor).
    const box = { width: element.offsetWidth, height: element.offsetHeight };
    const center = anchor.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const naturalLeft = center.left + center.width / 2 - box.width / 2;
    let shift = 0;
    if (naturalLeft < EDGE) shift = EDGE - naturalLeft;
    else if (naturalLeft + box.width > width - EDGE) shift = width - EDGE - box.width - naturalLeft;
    const roomBelow = window.innerHeight - center.bottom;
    const above = roomBelow < box.height + EDGE * 2 && center.top > box.height + EDGE * 2;
    setPlace({ shift, above });
  }, [shown]);

  return (
    <span
      ref={wrapper}
      className="relative inline-flex shrink-0 align-middle"
      onPointerEnter={(event) => event.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        data-info-tip=""
        aria-expanded={shown}
        aria-describedby={shown ? tipId : undefined}
        onClick={(event) => {
          // O clique é a saída comum de mouse, toque e teclado (Enter ou espaço).
          event.preventDefault();
          setPinned((value) => !value);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="relative flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ink-soft bg-white font-hand text-base leading-none text-crayon-blue italic transition-colors before:absolute before:-inset-2 before:content-[''] hover:border-crayon-blue hover:bg-sky aria-expanded:border-crayon-blue aria-expanded:bg-sky"
      >
        i
      </button>
      {shown && (
        <span
          ref={tip}
          id={tipId}
          role="tooltip"
          style={{ translate: `calc(-50% + ${place.shift}px) 0` }}
          className={`corrido anim-pop absolute left-1/2 z-40 w-[min(22rem,calc(100vw-20px))] rounded-[14px_18px_12px_16px] border-2 border-ink bg-white px-4 py-3 text-lg leading-snug font-normal text-ink shadow-sticker ${
            place.above ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {text}
        </span>
      )}
    </span>
  );
}
