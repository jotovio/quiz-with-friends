import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

/*
 * Cores com significado, iguais em todas as telas:
 * - green: confirmar, concluir, seguir em frente (a ação principal de cada tela);
 * - blue: navegar, configurar, ações neutras;
 * - purple: ações ligadas ao que usa essa identidade (o modo Cartas Sem Filtro);
 * - red: só o que apaga, encerra, sai ou não tem volta (e o modo Tradicional, na Home);
 * - white: ações secundárias, como Cancelar e Voltar.
 */
export type ButtonVariant = 'red' | 'blue' | 'green' | 'purple' | 'white';

const VARIANTS: Record<ButtonVariant, string> = {
  red: 'bg-crayon-red text-white hover:bg-crayon-red-hover',
  blue: 'bg-crayon-blue text-white hover:bg-crayon-blue-hover',
  green: 'bg-crayon-green-deep text-white hover:bg-crayon-green-hover',
  purple: 'bg-crayon-purple-deep text-white hover:bg-crayon-purple-hover',
  white: 'bg-white text-ink hover:bg-paper',
};

const BASE =
  'inline-flex min-h-14 items-center justify-center gap-2 rounded-sketch border-3 border-ink px-7 ' +
  'font-hand text-[clamp(24px,2.4vw,32px)] leading-none no-underline shadow-sticker ' +
  'transition-transform duration-150 hover:-rotate-1 hover:scale-[1.03] active:translate-x-0.5 ' +
  'active:translate-y-0.5 active:shadow-none focus-visible:outline-3 focus-visible:outline-offset-4 ' +
  'focus-visible:outline-crayon-blue disabled:cursor-not-allowed disabled:opacity-55 ' +
  'disabled:shadow-none disabled:hover:rotate-0 disabled:hover:scale-100 aria-busy:cursor-progress';

interface CommonProps {
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}

type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>;

/** Botão com cara de giz de cera: borda grossa, cantos irregulares e sombra de adesivo. */
export function CrayonButton({ variant = 'blue', className = '', children, ...rest }: ButtonProps) {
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
export function CrayonLink({ to, variant = 'blue', className = '', children }: LinkProps) {
  return (
    <Link to={to} className={`${BASE} ${VARIANTS[variant]} ${className}`}>
      {children}
    </Link>
  );
}
