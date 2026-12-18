const COLORS = ['#D93A2B', '#C26A0A', '#2E8C55', '#2F6BC2', '#7448BE', '#C2457F'];
const TILTS = [-3, 2, -2, 3, -3, 2];

interface CodeTilesProps {
  code: string;
  /** Tamanho da letra em CSS. */
  size?: string;
  /** Deixa as peças quebrarem de linha (padrão) ou mantém o código numa linha só. */
  wrap?: boolean;
}

/** Código da sala em "peças" de papel coloridas, fácil de ler de longe. */
export function CodeTiles({
  code,
  size = 'clamp(32px, 4.2vw, 64px)',
  wrap = true,
}: CodeTilesProps) {
  return (
    <div
      className={`flex ${wrap ? 'flex-wrap' : 'flex-nowrap'} gap-[0.15em]`}
      style={{ fontSize: size }}
      aria-label={`Código da sala: ${code.split('').join(' ')}`}
      role="img"
    >
      {[...code].map((char, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="flex h-[1.4em] w-[1.05em] items-center justify-center rounded-[0.18em] border-3 border-ink bg-white font-hand leading-none"
          style={{
            color: COLORS[index % COLORS.length],
            rotate: `${TILTS[index % TILTS.length]}deg`,
          }}
        >
          {char}
        </span>
      ))}
    </div>
  );
}
