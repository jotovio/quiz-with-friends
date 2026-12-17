import type { PublicPlayer } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';

const TILTS = [-1.5, 1, -0.6, 1.4, -1.1, 0.7];
const BACKGROUNDS = ['bg-white', 'bg-postit', 'bg-sky', 'bg-white', 'bg-[#FDE2EC]', 'bg-[#E3F4E8]'];

interface AnswerCardProps {
  author: PublicPlayer | undefined;
  text: string;
  index: number;
  /** Tamanho da letra da resposta em CSS. */
  size?: string;
  avatarSize?: string;
  /** Marca a resposta do próprio jogador. */
  isMine?: boolean;
}

/** Uma resposta revelada, como um recorte de papel com o autor. */
export function AnswerCard({
  author,
  text,
  index,
  size = 'clamp(22px, 2.2vw, 44px)',
  avatarSize = 'clamp(48px, 4.4vw, 84px)',
  isMine = false,
}: AnswerCardProps) {
  return (
    <li
      className={`anim-slap flex list-none items-start gap-[clamp(10px,1.2vw,20px)] rounded-[20px_24px_18px_22px] border-2 border-ink p-[clamp(12px,1.4vw,24px)] shadow-sticker ${BACKGROUNDS[index % BACKGROUNDS.length]}`}
      style={{ rotate: `${TILTS[index % TILTS.length]}deg`, animationDelay: `${index * 110}ms` }}
    >
      {author && <Avatar avatar={author.avatar} size={avatarSize} />}
      <div className="flex min-w-0 flex-col">
        <span className="text-[clamp(16px,1.3vw,26px)] text-ink-soft">
          {author?.name ?? 'Jogador'}
          {isMine && ' (você)'}
        </span>
        <span className="leading-tight break-words" style={{ fontSize: size }}>
          {text}
        </span>
      </div>
    </li>
  );
}
