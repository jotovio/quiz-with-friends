import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { PODIUM_CUES, revealedPlaces } from '../../../../shared/game/podium';
import type { RankingEntry } from '../../../../shared/game/ranking';
import { Avatar } from '../../avatars/Avatar';
import { serverNow, useServerNow } from '../../realtime/clock';
import { Confetti } from './Confetti';
import { place, points } from './format';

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

type Place = 1 | 2 | 3;

/**
 * Avatares do pódio no celular e no tablet: crescem com a tela, para o alvo ser fácil de
 * acertar com o dedo.
 */
const COMPACT_AVATAR = {
  1: 'clamp(84px, 16vw, 132px)',
  2: 'clamp(68px, 13vw, 108px)',
  3: 'clamp(60px, 11.5vw, 96px)',
} as const;

/** O papel picado só cai no momento do campeão (não de novo para quem recarrega depois). */
const CONFETTI_WINDOW_MS = 4_000;

interface PodiumProps {
  ranking: RankingEntry[];
  /** Início da fase do pódio, pelo relógio do servidor. */
  startedAt: number;
  /**
   * true: a apresentação com luzes, holofotes e revelações em sequência.
   * false: o pódio completo e iluminado, sem apresentação (fase do ranking).
   */
  live?: boolean;
  /**
   * Com o tomate na mão (só jogadores, só no pódio montado), cada avatar vira um alvo:
   * tocar nele lança o tomate.
   */
  armed?: boolean;
  onThrow?: (playerId: string) => void;
  /** Tamanhos menores, para o celular. */
  compact?: boolean;
}

/**
 * Pódio dos três primeiros. Na apresentação, o 3º e o 2º lugar aparecem de forma simples.
 * Para o campeão, a tela escurece, dois círculos de luz passeiam durante o rufar e se
 * juntam no 1º lugar, que aparece com papel picado. Empatados sobem juntos no mesmo degrau.
 * Tudo segue o horário do servidor; com movimento reduzido, as revelações acontecem nos
 * mesmos momentos, mas sem luzes se mexendo.
 */
export function Podium({
  ranking,
  startedAt,
  live = true,
  armed = false,
  onThrow,
  compact = false,
}: PodiumProps) {
  // Medido ao montar: as animações CSS começam do ponto certo (atraso negativo).
  const [mountElapsed] = useState(() => (live ? serverNow() - startedAt : Infinity));
  const now = useServerNow(100, live && mountElapsed < PODIUM_CUES.end);
  const elapsed = live ? Math.max(mountElapsed, now - startedAt) : Infinity;
  const showing = live && elapsed < PODIUM_CUES.end;
  const revealed = revealedPlaces(elapsed);
  const sinceChampion = elapsed - PODIUM_CUES.champion;
  const burst =
    live &&
    sinceChampion >= 0 &&
    sinceChampion < CONFETTI_WINDOW_MS &&
    mountElapsed < PODIUM_CUES.champion + 1_000;

  const stageRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<Partial<Record<Place, HTMLLIElement | null>>>({});

  // Onde fica o 1º lugar, para os dois círculos de luz saberem onde se juntar.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!showing || !stage) return;
    const measure = () => {
      const area = stage.getBoundingClientRect();
      const centerX = area.left + area.width / 2;
      const centerY = area.top + area.height / 2;
      // Mira o avatar e o nome do campeão (a parte de cima do degrau).
      const spot = stepRefs.current[1]?.firstElementChild?.getBoundingClientRect();
      stage.style.setProperty('--x1', `${spot ? spot.left + spot.width / 2 - centerX : 0}px`);
      stage.style.setProperty('--y1', `${spot ? spot.top + spot.height * 0.55 - centerY : 0}px`);
      stage.style.setProperty('--sweep', `${area.width * 0.36}px`);
      stage.style.setProperty('--sweep-y', `${area.height * 0.28}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [showing]);

  const places = ([2, 1, 3] as const)
    .map((position) => ({ position, entries: ranking.filter((e) => e.position === position) }))
    .filter((item) => item.entries.length > 0);
  const champions = ranking.filter((entry) => entry.position === 1);
  const style = {
    '--show-ms': `${PODIUM_CUES.end}ms`,
    '--show-delay': `${-Math.max(0, mountElapsed)}ms`,
  } as CSSProperties;

  return (
    <div
      ref={stageRef}
      className="relative flex flex-1 flex-col items-center justify-end gap-6"
      style={showing ? style : undefined}
      data-podium={showing ? 'show' : 'done'}
    >
      {showing && (
        <>
          <div aria-hidden="true" className="podium-dim pointer-events-none fixed inset-0 z-10" />
          <div aria-hidden="true" className="podium-light podium-light-a z-[15]" />
          <div aria-hidden="true" className="podium-light podium-light-b z-[15]" />
        </>
      )}
      {burst && (
        <div className="pointer-events-none absolute inset-0 z-40">
          <Confetti pieces={60} />
        </div>
      )}

      <p role="status" className="sr-only">
        {places
          .filter((item) => revealed.has(item.position))
          .map((item) => `${place(item.position)}: ${item.entries.map((e) => e.name).join(' e ')}`)
          .join('. ')}
      </p>

      <ol className="relative z-20 m-0 flex w-full max-w-6xl list-none items-end justify-center gap-[clamp(10px,2vw,36px)] p-0">
        {places.map(({ position, entries }) => {
          const shown = revealed.has(position);
          const look = STYLES[position];
          return (
            <li
              key={position}
              ref={(element) => {
                stepRefs.current[position] = element;
              }}
              aria-hidden={!shown}
              data-place={position}
              data-revealed={shown}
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
                      {entries.map((entry) => {
                        const size = compact ? COMPACT_AVATAR[position] : look.avatar;
                        // O avatar é o alvo dos lançamentos (data-throw-target), em todas as telas.
                        return armed && onThrow ? (
                          <button
                            key={entry.playerId}
                            type="button"
                            data-throw-target={entry.playerId}
                            onClick={() => onThrow(entry.playerId)}
                            aria-label={`Lançar tomate em ${entry.name}`}
                            className="throw-target relative cursor-crosshair rounded-full bg-transparent p-0 transition-[scale]"
                          >
                            <Avatar avatar={entry.avatar} size={size} />
                          </button>
                        ) : (
                          <span
                            key={entry.playerId}
                            data-throw-target={entry.playerId}
                            className="relative inline-flex rounded-full"
                          >
                            <Avatar avatar={entry.avatar} size={size} />
                          </span>
                        );
                      })}
                    </div>
                    <span className="flex max-w-full flex-col items-center rounded-[14px_18px_12px_16px] border-2 border-ink bg-white px-4 py-1 text-center shadow-sticker">
                      <span className="text-[clamp(22px,2.4vw,48px)] leading-tight break-words">
                        {entries.map((entry) => entry.name).join(' e ')}
                      </span>
                      <span className="text-[clamp(18px,1.7vw,34px)] text-ink-soft">
                        {points(entries[0]?.points ?? 0)}
                      </span>
                    </span>
                  </>
                ) : (
                  <span className="rounded-full border-2 border-ink bg-white px-5 font-hand text-[clamp(60px,7vw,140px)] leading-none text-ink-soft">
                    ?
                  </span>
                )}
              </div>
              <div
                className={`flex w-full items-start justify-center rounded-t-[18px] border-3 border-b-0 border-ink pt-3 ${look.block}`}
                style={{ height: look.height }}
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
