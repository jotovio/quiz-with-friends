interface ProgressSegmentsProps {
  /** Pergunta atual, contando do zero. */
  current: number;
  total: number;
  /** Altura de cada segmento em CSS. */
  height?: string;
}

/** Barra de progresso em segmentos de giz: verdes já feitos, amarelo o atual. */
export function ProgressSegments({ current, total, height = '10px' }: ProgressSegmentsProps) {
  return (
    <div
      role="progressbar"
      aria-label="Progresso da partida"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current + 1}
      aria-valuetext={`Pergunta ${current + 1} de ${total}`}
      className="flex w-full gap-[clamp(3px,0.5vw,10px)]"
    >
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={`flex-1 rounded-full border-2 border-ink ${
            index < current
              ? 'bg-crayon-green'
              : index === current
                ? 'bg-crayon-yellow'
                : 'bg-white'
          }`}
          style={{ height }}
        />
      ))}
    </div>
  );
}
