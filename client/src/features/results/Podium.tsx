import { useEffect, useState } from 'react';
import type { RankingEntry } from '../../../../shared/game/ranking';
import { Avatar } from '../../avatars/Avatar';
import { Confetti } from './Confetti';
import { place, points } from './format';

const STEP_MS = 1_600;

const STYLES = {
  1: {
    block: 'bg-crayon-yellow',
    height: 'clamp(150px, 30vh, 330px)',
    avatar: 'clamp(90px, 9vw, 180px)',
  },
  2: {
    block: 'bg-[#DCE4EE]',
    height: 'clamp(110px, 21vh, 230px)',
    avatar: 'clamp(72px, 7vw, 140px)',
  },
  3: {
    block: 'bg-[#F3C9A0]',
    height: 'clamp(80px, 15vh, 170px)',
    avatar: 'clamp(64px, 6vw, 124px)',
  },
} as const;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Pódio dos três primeiros. Revela o 3º, depois o 2º e por último o campeão.
 * Empatados sobem juntos no mesmo degrau. Com "reduzir movimento", aparece tudo de uma vez.
 */
export function Podium({ ranking }: { ranking: RankingEntry[] }) {
  const [revealed, setRevealed] = useState(() => (prefersReducedMotion() ? 3 : 0));

  useEffect(() => {
    if (revealed >= 3) return;
    const timer = setTimeout(() => setRevealed((step) => step + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [revealed]);

  const places = ([2, 1, 3] as const)
    .map((position) => ({ position, entries: ranking.filter((e) => e.position === position) }))
    .filter((item) => item.entries.length > 0);

  // Ordem da revelação: 3º lugar no passo 1, 2º no passo 2, 1º no passo 3.
  const isShown = (position: 1 | 2 | 3) => revealed >= 4 - position;
  const champions = ranking.filter((entry) => entry.position === 1);

  return (
    <div className="relative flex flex-1 flex-col items-center justify-end gap-6">
      {isShown(1) && <Confetti />}
      <p role="status" className="sr-only">
        {places
          .filter((item) => isShown(item.position))
          .map((item) => `${place(item.position)}: ${item.entries.map((e) => e.name).join(' e ')}`)
          .join('. ')}
      </p>

      <ol className="m-0 flex w-full max-w-6xl list-none items-end justify-center gap-[clamp(10px,2vw,36px)] p-0">
        {places.map(({ position, entries }) => {
          const shown = isShown(position);
          const style = STYLES[position];
          return (
            <li
              key={position}
              aria-hidden={!shown}
              className="flex max-w-[clamp(220px,26vw,460px)] min-w-0 flex-1 basis-0 flex-col items-center"
              style={{ order: position === 1 ? 2 : position === 2 ? 1 : 3 }}
            >
              <div className="flex min-h-[clamp(140px,22vh,300px)] flex-col items-center justify-end gap-2 pb-3">
                {shown ? (
                  <>
                    {position === 1 && (
                      <span className="anim-pop rotate-[-4deg] rounded-full border-3 border-ink bg-crayon-red px-5 py-1 font-hand text-[clamp(22px,2.4vw,44px)] text-white">
                        {champions.length > 1 ? 'Campeões!' : 'Campeão!'}
                      </span>
                    )}
                    <div className="anim-slap flex flex-wrap justify-center gap-2">
                      {entries.map((entry) => (
                        <Avatar key={entry.playerId} avatar={entry.avatar} size={style.avatar} />
                      ))}
                    </div>
                    <span className="text-center text-[clamp(22px,2.4vw,48px)] leading-tight break-words">
                      {entries.map((entry) => entry.name).join(' e ')}
                    </span>
                    <span className="text-[clamp(18px,1.7vw,34px)] text-ink-soft">
                      {points(entries[0]?.points ?? 0)}
                    </span>
                  </>
                ) : (
                  <span className="font-hand text-[clamp(60px,7vw,140px)] leading-none text-ink-soft/50">
                    ?
                  </span>
                )}
              </div>
              <div
                className={`flex w-full items-start justify-center rounded-t-[18px] border-3 border-b-0 border-ink pt-3 ${style.block}`}
                style={{ height: style.height }}
              >
                <span className="font-hand text-[clamp(40px,5vw,110px)] leading-none">
                  {position}º
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
