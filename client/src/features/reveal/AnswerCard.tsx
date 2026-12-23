import type { PublicPlayer } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';

const TILTS = [-1.5, 1, -0.6, 1.4, -1.1, 0.7];
const BACKGROUNDS = ['bg-white', 'bg-postit', 'bg-sky', 'bg-white', 'bg-[#FDE2EC]', 'bg-[#E3F4E8]'];

export type Highlight = 'winner' | 'dim' | null;

interface AnswerCardProps {
  author: PublicPlayer | undefined;
  text: string;
  index: number;
  /** Tamanho da letra da resposta em CSS. */
  size?: string;
  avatarSize?: string;
  /** Largura de referência do cartão (os cartões ficam lado a lado, centralizados). */
  basis?: string;
  /** Marca a resposta do próprio jogador. */
  isMine?: boolean;
  /** Resposta anônima (antes do fim da votação): sem autor. */
  anonymous?: boolean;
  /** Cara de carta de baralho (modo Cartas Sem Filtro). */
  cardStyle?: boolean;
  /** Votos recebidos, depois que a votação termina. */
  votes?: number | undefined;
  highlight?: Highlight;
}

/** Uma resposta revelada, como um recorte de papel: o autor em cima e a resposta embaixo. */
export function AnswerCard({
  author,
  text,
  index,
  size = 'clamp(22px, 2.2vw, 44px)',
  avatarSize = 'clamp(44px, 4vw, 80px)',
  basis = 'clamp(260px, 28vw, 560px)',
  isMine = false,
  anonymous = false,
  cardStyle = false,
  votes,
  highlight = null,
}: AnswerCardProps) {
  const plain = anonymous || cardStyle;
  const background = plain ? 'bg-white' : BACKGROUNDS[index % BACKGROUNDS.length];
  const shape = cardStyle ? 'rounded-[18px]' : 'rounded-[20px_24px_18px_22px]';
  const state =
    highlight === 'winner'
      ? 'result-winner'
      : highlight === 'dim'
        ? 'result-dim'
        : 'shadow-sticker';
  return (
    <li
      data-highlight={highlight ?? undefined}
      className={`anim-slap relative flex min-w-0 list-none flex-col items-center justify-center gap-[clamp(6px,0.8vw,14px)] border-2 border-ink p-[clamp(14px,1.4vw,26px)] ${shape} ${background} ${state}`}
      style={{
        flex: `0 1 ${basis}`,
        rotate: `${TILTS[index % TILTS.length]}deg`,
        animationDelay: `${index * 110}ms`,
      }}
    >
      {!anonymous && (
        <span className="flex max-w-full items-center justify-center gap-[0.5em] text-[clamp(16px,1.3vw,26px)] text-ink-soft">
          {author && <Avatar avatar={author.avatar} size={avatarSize} />}
          <span className="min-w-0 break-words">
            {author?.name ?? 'Jogador'}
            {isMine && ' (você)'}
          </span>
        </span>
      )}
      <span className="w-full leading-tight break-words" style={{ fontSize: size }}>
        {text}
      </span>
      {cardStyle && (
        <span aria-hidden="true" className="font-hand text-[clamp(14px,1.1vw,22px)] text-ink-soft">
          Cartas Sem Filtro
        </span>
      )}
      {votes !== undefined && (
        <span
          className={`absolute -top-4 -right-3 rotate-6 rounded-full border-2 border-ink px-3 py-0.5 font-hand text-[clamp(18px,1.6vw,32px)] leading-tight whitespace-nowrap ${
            highlight === 'winner' ? 'bg-crayon-yellow' : 'bg-white'
          }`}
        >
          {votes} {votes === 1 ? 'voto' : 'votos'}
        </span>
      )}
    </li>
  );
}
