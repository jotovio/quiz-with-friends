import { useEffect, useId, useRef, type ReactNode } from 'react';
import { lockScroll } from './scrollLock';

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
  // Fechamentos pedidos pela própria tela (open passou a false): o aviso "close" que o navegador
  // manda depois, numa tarefa separada, não deve fechar mais nada.
  const closingByProp = useRef(0);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) {
      closingByProp.current += 1;
      dialog.close();
    }
  }, [open]);

  // Com a janela aberta, a página de trás não rola; ao fechar (ou sumir), volta ao lugar.
  useEffect(() => (open ? lockScroll() : undefined), [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        if (closingByProp.current > 0) {
          closingByProp.current -= 1;
          return;
        }
        // Aviso atrasado de um fechamento anterior, com a janela já aberta de novo: ignora.
        if (ref.current?.open) return;
        onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`paper-dialog m-auto ${wide ? 'w-[min(980px,calc(100vw-24px))]' : 'w-[min(640px,calc(100vw-24px))]'} max-w-none rounded-[18px_24px_16px_22px] border-3 border-ink bg-paper p-0 text-ink shadow-sticker`}
    >
      <div className="relative flex max-h-[calc(100dvh-48px)] flex-col gap-5 overflow-y-auto overscroll-contain p-[clamp(18px,4vw,32px)]">
        {/* X no canto: fecha sem fazer nada, como a tecla Esc. */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar janela"
          className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full border-2 border-ink bg-white transition-transform hover:rotate-6"
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <h2 id={titleId} className="m-0 px-12 text-[clamp(28px,4.4vw,38px)] leading-tight">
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
