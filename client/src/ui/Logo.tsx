import { APP_NAME } from '../../../shared/config';

const LETTER_COLORS = [
  'var(--color-crayon-red)',
  'var(--color-crayon-orange)',
  'var(--color-crayon-green)',
  'var(--color-crayon-blue)',
  'var(--color-crayon-purple)',
  'var(--color-crayon-pink)',
];
const LETTER_TILTS = [-6, 4, -3, 5, -4, 3, -5];

interface LogoProps {
  /** Tamanho da fonte em CSS; aceita clamp() para acompanhar a tela. */
  size?: string;
  as?: 'h1' | 'div';
}

/** Logo com uma cor e uma inclinação por letra, como se fosse escrito com canetinhas. */
export function Logo({ size = 'clamp(34px, 10vw, 112px)', as: Tag = 'div' }: LogoProps) {
  return (
    <Tag
      className="m-0 font-hand leading-none tracking-wide whitespace-nowrap"
      style={{ fontSize: size }}
    >
      <span className="sr-only">{APP_NAME}</span>
      {[...APP_NAME].map((letter, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="sticker-letter"
          style={{
            color: LETTER_COLORS[index % LETTER_COLORS.length],
            rotate: `${LETTER_TILTS[index % LETTER_TILTS.length]}deg`,
          }}
        >
          {letter}
        </span>
      ))}
    </Tag>
  );
}
