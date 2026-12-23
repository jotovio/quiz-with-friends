import { useEffect, useId, useRef, type ReactNode } from 'react';

interface PaperDialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions: ReactNode;
  /** Janela mais larga, para conteúdo maior (como o editor de perguntas). */
  wide?: boolean;
}

/**
 * Janela modal com cara de folha de caderno, feita com o <dialog> nativo:
 * o navegador cuida do foco preso dentro dela, da tecla Esc e do fundo inerte.
 */
export function PaperDialog({
  open,
  title,
  onClose,
  children,
  actions,
  wide = false,
}: PaperDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`paper-dialog m-auto ${wide ? 'w-[min(980px,calc(100vw-24px))]' : 'w-[min(640px,calc(100vw-24px))]'} max-w-none rounded-[18px_24px_16px_22px] border-3 border-ink bg-paper p-0 text-ink shadow-sticker`}
    >
      <div className="flex max-h-[calc(100dvh-48px)] flex-col gap-5 overflow-y-auto p-[clamp(18px,4vw,32px)]">
        <h2 id={titleId} className="m-0 text-[clamp(28px,4.4vw,38px)] leading-tight">
          {title}
        </h2>
        <div className="corrido flex flex-col gap-4 text-[clamp(19px,2.4vw,22px)] leading-snug">
          {children}
        </div>
        <div className="flex flex-wrap justify-center gap-3">{actions}</div>
      </div>
    </dialog>
  );
}
