interface AnswerPlayingCardProps {
  text: string;
  tilt?: number;
  /** Tamanho da letra em CSS. */
  size?: string;
  selected?: boolean;
  disabled?: boolean;
  /** Com onSelect, a carta vira um botão (na mão do jogador). */
  onSelect?: () => void;
  className?: string;
}

/** Carta de resposta do modo "Cartas Sem Filtro": cartão branco de cantos redondos. */
export function AnswerPlayingCard({
  text,
  tilt = 0,
  size = '22px',
  selected = false,
  disabled = false,
  onSelect,
  className = '',
}: AnswerPlayingCardProps) {
  const base = `relative flex min-h-24 w-full flex-col items-center justify-between gap-3 rounded-[16px] border-2 border-ink px-4 pt-3 pb-2 text-center transition-transform ${className}`;
  const content = (
    <>
      <span className="leading-tight break-words" style={{ fontSize: size }}>
        {text}
      </span>
      <span
        aria-hidden="true"
        className="self-center font-hand text-[0.95rem] tracking-wide text-ink-soft"
      >
        Cartas Sem Filtro
      </span>
    </>
  );
  if (!onSelect) {
    return (
      <div className={`${base} bg-white shadow-sticker`} style={{ rotate: `${tilt}deg` }}>
        {content}
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={`${base} h-full disabled:opacity-50 ${
        selected
          ? 'z-10 -translate-y-1 scale-[1.03] bg-postit shadow-sticker'
          : 'bg-white active:scale-[0.98]'
      }`}
      style={{ rotate: `${selected ? 0 : tilt}deg` }}
    >
      {content}
    </button>
  );
}
