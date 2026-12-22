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
  /** Marca a resposta do próprio jogador. */
  isMine?: boolean;
  /** Carta anônima (modo cards antes do fim da votação): sem autor e com cara de carta. */
  anonymous?: boolean;
  /** Votos recebidos, depois que a votação termina. */
  votes?: number | undefined;
  highlight?: Highlight;
}

/** Uma resposta revelada, como um recorte de papel com o autor. */
export function AnswerCard({
  author,
  text,
  index,
  size = 'clamp(22px, 2.2vw, 44px)',
  avatarSize = 'clamp(48px, 4.4vw, 84px)',
  isMine = false,
  anonymous = false,
  votes,
  highlight = null,
}: AnswerCardProps) {
  const background = anonymous ? 'bg-white' : BACKGROUNDS[index % BACKGROUNDS.length];
  const shape = anonymous ? 'rounded-[18px]' : 'rounded-[20px_24px_18px_22px]';
  const state =
    highlight === 'winner'
      ? 'result-winner'
      : highlight === 'dim'
        ? 'result-dim'
        : 'shadow-sticker';
  return (
    <li
      data-highlight={highlight ?? undefined}
      className={`anim-slap relative flex list-none items-start gap-[clamp(10px,1.2vw,20px)] border-2 border-ink p-[clamp(12px,1.4vw,24px)] ${shape} ${background} ${state}`}
      style={{ rotate: `${TILTS[index % TILTS.length]}deg`, animationDelay: `${index * 110}ms` }}
    >
      {author && !anonymous && <Avatar avatar={author.avatar} size={avatarSize} />}
      <div className="flex min-w-0 flex-1 flex-col">
        {!anonymous && (
          <span className="text-[clamp(16px,1.3vw,26px)] text-ink-soft">
            {author?.name ?? 'Jogador'}
            {isMine && ' (você)'}
          </span>
        )}
        <span className="leading-tight break-words" style={{ fontSize: size }}>
          {text}
        </span>
        {anonymous && (
          <span
            aria-hidden="true"
            className="mt-2 self-end font-hand text-[clamp(14px,1.1vw,22px)] text-ink-soft"
          >
            Cartas Sem Filtro
          </span>
        )}
      </div>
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
