import { PaperCard } from '../../ui/PaperCard';

/** Aviso de tempo esgotado, igual em todos os modos. */
export function TimeUpCard({ sent, noun = 'resposta' }: { sent: boolean; noun?: string }) {
  return (
    <PaperCard color="white" tilt={-1} tape="rgb(217 58 43 / 0.6)">
      <div className="flex flex-col gap-2" role="status">
        <p className="anim-pop m-0 font-hand text-[34px] leading-tight text-crayon-red">
          Tempo esgotado!
        </p>
        <p className="m-0 text-xl text-ink-soft">
          {sent
            ? `Valeu a ${noun} que você já tinha enviado.`
            : `Esta pergunta ficou sem a sua ${noun}. Fique pronto para a próxima!`}
        </p>
      </div>
    </PaperCard>
  );
}
