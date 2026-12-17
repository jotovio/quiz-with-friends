import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

type Variant = 'red' | 'blue' | 'green' | 'white';

const VARIANTS: Record<Variant, string> = {
  red: 'bg-crayon-red text-white',
  blue: 'bg-crayon-blue text-white',
  green: 'bg-crayon-green text-white',
  white: 'bg-white text-ink',
};

const BASE =
  'inline-flex min-h-14 items-center justify-center gap-2 rounded-sketch border-3 border-ink px-7 ' +
  'font-hand text-[clamp(24px,2.4vw,32px)] leading-none no-underline shadow-sticker ' +
  'transition-transform duration-150 hover:-rotate-1 hover:scale-[1.03] active:translate-x-0.5 ' +
  'active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60 ' +
  'disabled:hover:rotate-0 disabled:hover:scale-100';

interface CommonProps {
  variant?: Variant;
  className?: string;
  children: ReactNode;
}

type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>;

/** Botão com cara de giz de cera: borda grossa, cantos irregulares e sombra de adesivo. */
export function CrayonButton({ variant = 'red', className = '', children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

interface LinkProps extends CommonProps {
  to: string;
}

/** Mesma aparência do botão, para navegar entre telas. */
export function CrayonLink({ to, variant = 'red', className = '', children }: LinkProps) {
  return (
    <Link to={to} className={`${BASE} ${VARIANTS[variant]} ${className}`}>
      {children}
    </Link>
  );
}
