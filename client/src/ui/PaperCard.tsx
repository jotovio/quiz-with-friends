import type { ReactNode } from 'react';

type PaperColor = 'postit' | 'sky' | 'white';

const BACKGROUNDS: Record<PaperColor, string> = {
  postit: 'bg-postit',
  sky: 'bg-sky',
  white: 'bg-white',
};

interface PaperCardProps {
  children: ReactNode;
  color?: PaperColor;
  /** Inclinação em graus; pequenas variações deixam o visual de papel colado. */
  tilt?: number;
  /** Cor da fita adesiva no topo; null remove a fita. */
  tape?: string | null;
  className?: string;
}

/** Cartão que imita um post-it ou recorte de papel preso com fita adesiva. */
export function PaperCard({
  children,
  color = 'postit',
  tilt = 0,
  tape = 'rgb(236 111 169 / 0.75)',
  className = '',
}: PaperCardProps) {
  return (
    <section
      className={`relative shadow-paper ${BACKGROUNDS[color]} px-6 pt-9 pb-7 sm:px-9 ${className}`}
      style={{ rotate: `${tilt}deg` }}
    >
      {tape !== null && (
        <span
          aria-hidden="true"
          className="tape"
          style={{ ['--tape-color' as string]: tape, rotate: `${tilt * -2}deg` }}
        />
      )}
      {children}
    </section>
  );
}
