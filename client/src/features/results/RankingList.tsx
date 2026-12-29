import type { RankingEntry } from '../../../../shared/game/ranking';
import { Avatar } from '../../avatars/Avatar';
import { points, votes } from './format';

const BADGES: Record<number, string> = {
  1: 'bg-crayon-yellow',
  2: 'bg-[#DCE4EE]',
  3: 'bg-[#F3C9A0]',
};

interface RankingListProps {
  ranking: RankingEntry[];
  /** Destaca o próprio jogador (no celular). */
  highlightId?: string;
  /** Tamanho base da letra em CSS. */
  size?: string;
}

/** Ranking completo, do primeiro ao último. Empatados mostram a mesma posição. */
export function RankingList({
  ranking,
  highlightId,
  size = 'clamp(20px, 2vw, 40px)',
}: RankingListProps) {
  return (
    <ol
      className="m-0 flex list-none flex-col gap-[clamp(8px,1vw,16px)] p-0"
      style={{ fontSize: size }}
    >
      {ranking.map((entry, index) => (
        <li
          key={entry.playerId}
          className={`anim-slap flex items-center gap-[0.6em] rounded-[16px_20px_14px_18px] border-2 border-ink px-[0.6em] py-[0.35em] ${
            entry.playerId === highlightId ? 'bg-postit shadow-sticker' : 'bg-white'
          }`}
          style={{ animationDelay: `${index * 90}ms` }}
        >
          <span
            className={`flex size-[1.9em] shrink-0 items-center justify-center rounded-full border-2 border-ink font-hand ${BADGES[entry.position] ?? 'bg-white'}`}
          >
            {entry.position}º
          </span>
          <Avatar avatar={entry.avatar} size="1.9em" />
          <span className="min-w-0 flex-1 truncate">
            {entry.name}
            {entry.playerId === highlightId && <span className="text-ink-soft"> (você)</span>}
          </span>
          <span className="flex shrink-0 flex-col items-center leading-tight">
            <span>{points(entry.points)}</span>
            <span className="text-[max(14px,0.65em)] text-ink-soft">
              {votes(entry.votesReceived)}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
