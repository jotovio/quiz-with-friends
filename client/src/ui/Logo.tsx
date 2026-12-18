import { APP_TITLE } from '../../../shared/config';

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
  className?: string;
}

/**
 * Logo com uma cor e uma inclinação por letra, como se fosse escrito com canetinhas.
 * As três palavras ficam separadas por um espaço de verdade e, em telas estreitas,
 * podem quebrar a linha entre elas (nunca no meio de uma palavra).
 */
export function Logo({
  size = 'clamp(34px, 10vw, 112px)',
  as: Tag = 'div',
  className = '',
}: LogoProps) {
  let index = 0;
  return (
    <Tag
      className={`m-0 flex flex-wrap items-baseline gap-x-[0.32em] gap-y-[0.1em] font-hand leading-[1.15] tracking-[0.06em] ${className}`}
      style={{ fontSize: size }}
    >
      <span className="sr-only">{APP_TITLE}</span>
      {APP_TITLE.split(' ').map((word) => (
        <span key={word} aria-hidden="true" className="whitespace-nowrap">
          {[...word].map((letter) => {
            const i = index++;
            return (
              <span
                key={i}
                className="sticker-letter"
                style={{
                  color: LETTER_COLORS[i % LETTER_COLORS.length],
                  rotate: `${LETTER_TILTS[i % LETTER_TILTS.length]}deg`,
                }}
              >
                {letter}
              </span>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}
