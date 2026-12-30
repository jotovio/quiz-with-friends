import { CrayonLink } from '../ui/CrayonButton';
import { PaperCard } from '../ui/PaperCard';

export function NotFound() {
  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-[var(--margin-x)] py-12">
      <PaperCard color="white" tilt={1}>
        <div className="flex flex-col gap-4">
          <h1 className="m-0 text-[clamp(32px,4vw,48px)] leading-tight">Página não encontrada</h1>
          <p className="m-0 text-[clamp(19px,2vw,24px)] leading-snug">
            Esse endereço não existe. Confira o link ou volte para o início.
          </p>
          <CrayonLink to="/" variant="blue" className="mt-2 self-center">
            Voltar ao início
          </CrayonLink>
        </div>
      </PaperCard>
    </main>
  );
}
