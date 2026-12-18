import { PaperCard } from '../../ui/PaperCard';

interface QuestionCardProps {
  text: string;
  /** Tamanho da letra da pergunta em CSS. */
  size?: string;
  /** Linha pequena embaixo da pergunta (por exemplo, "Respondam pelo celular!"). */
  hint?: string;
  /** Muda a cada pergunta, para a animação de escrita recomeçar. */
  animationKey?: string | number;
}

/** A pergunta num post-it preso com fita, como se tivesse sido escrita à mão. */
export function QuestionCard({
  text,
  size = 'clamp(28px, 7.5vw, 34px)',
  hint,
  animationKey,
}: QuestionCardProps) {
  return (
    <PaperCard color="postit" tilt={-1.2} tape="rgb(59 125 216 / 0.6)">
      <div className="flex flex-col gap-4">
        <h2
          key={animationKey}
          className="anim-write m-0 leading-[1.15] whitespace-pre-line text-balance"
          style={{ fontSize: size }}
        >
          {text}
        </h2>
        {hint && <p className="m-0 text-[clamp(18px,1.8vw,36px)] text-ink-soft">{hint}</p>}
      </div>
    </PaperCard>
  );
}
