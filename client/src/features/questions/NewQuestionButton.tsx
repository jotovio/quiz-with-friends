import { useEffect, useId, useRef, useState } from 'react';
import type { QuestionKind } from '../../../../shared/game/types';
import { KindIcon, KINDS } from '../modes/modes';

interface NewQuestionButtonProps {
  /** Tipos possíveis: um só nos modos fixos (adiciona direto); três no Personalizado. */
  kinds: readonly QuestionKind[];
  onAdd: (kind: QuestionKind) => void;
  disabled?: boolean;
}

/**
 * Botão "+ Nova pergunta". No Personalizado, abre a escolha do tipo (escrita, cartas ou
 * votação); nos outros modos, o tipo é o do modo e a pergunta entra direto.
 */
export function NewQuestionButton({ kinds, onAdd, disabled = false }: NewQuestionButtonProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !ref.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const button =
    'inline-flex min-h-13 items-center justify-center gap-2 rounded-[14px_18px_12px_16px] border-3 border-ink bg-white px-5 text-[22px] shadow-sticker transition-transform hover:-rotate-1 disabled:opacity-40';

  if (kinds.length === 1) {
    return (
      <button type="button" className={button} disabled={disabled} onClick={() => onAdd(kinds[0]!)}>
        <span aria-hidden="true" className="text-[1.3em] leading-none">
          +
        </span>
        Nova pergunta
      </button>
    );
  }

  return (
    <div ref={ref} className="relative inline-flex flex-col items-center">
      <button
        type="button"
        className={button}
        disabled={disabled}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true" className="text-[1.3em] leading-none">
          +
        </span>
        Nova pergunta
      </button>
      {open && (
        <div
          id={menuId}
          role="group"
          aria-label="Tipo da nova pergunta"
          className="anim-pop absolute top-full z-30 mt-2 flex w-[min(20em,86vw)] flex-col gap-2 rounded-[16px_20px_14px_18px] border-3 border-ink bg-paper p-3 shadow-sticker"
        >
          <span className="text-lg text-ink-soft">Que tipo de pergunta?</span>
          {kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => {
                setOpen(false);
                onAdd(kind);
              }}
              className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-ink bg-white px-3 py-1 hover:bg-postit"
            >
              <KindIcon kind={kind} className="size-6" />
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="text-xl">{KINDS[kind].name}</span>
                <span className="text-base text-ink-soft">{KINDS[kind].short}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
