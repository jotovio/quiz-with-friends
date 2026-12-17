import { CrayonLink } from '../ui/CrayonButton';
import { Logo } from '../ui/Logo';
import { PaperCard } from '../ui/PaperCard';

interface ComingSoonProps {
  title: string;
  stage: number;
}

/**
 * Página provisória para as rotas que já existem mas ainda não foram construídas.
 * Deixa claro em qual etapa do plano a tela chega, para não parecer um botão quebrado.
 */
export function ComingSoon({ title, stage }: ComingSoonProps) {
  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-3xl flex-col gap-10 px-[var(--margin-x)] py-12">
      <Logo size="clamp(30px, 6vw, 56px)" />
      <PaperCard color="postit" tilt={-1}>
        <div className="flex flex-col gap-4">
          <h1 className="m-0 text-[clamp(32px,4vw,48px)] leading-tight">{title}</h1>
          <p className="m-0 text-[clamp(19px,2vw,24px)] leading-snug">
            Esta tela ainda está em construção e chega na Etapa {stage} do desenvolvimento.
          </p>
          <CrayonLink to="/" variant="white" className="mt-2 self-start">
            Voltar ao início
          </CrayonLink>
        </div>
      </PaperCard>
    </main>
  );
}
