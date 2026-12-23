import type { ReactNode } from 'react';
import { Logo } from './Logo';
import { PaperCard } from './PaperCard';

interface NoticeProps {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}

/** Página simples de aviso: sala encerrada, sessão perdida, sala não encontrada. */
export function Notice({ title, children, actions }: NoticeProps) {
  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-3xl flex-col gap-10 px-[var(--margin-x)] py-12">
      <Logo size="clamp(30px, 6vw, 56px)" className="justify-center" />
      <PaperCard color="postit" tilt={-1}>
        <div className="flex flex-col items-center gap-4">
          <h1 className="m-0 text-[clamp(30px,4vw,46px)] leading-tight">{title}</h1>
          {children && (
            <div className="corrido text-[clamp(19px,2vw,24px)] leading-snug">{children}</div>
          )}
          {actions && <div className="mt-2 flex flex-wrap justify-center gap-4">{actions}</div>}
        </div>
      </PaperCard>
    </main>
  );
}

export function ErrorText({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} role="alert" className="m-0 text-lg text-crayon-red">
      {children}
    </p>
  );
}
