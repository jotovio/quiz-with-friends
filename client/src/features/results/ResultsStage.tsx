import { PODIUM_CUES } from '../../../../shared/game/podium';
import type { GameView } from '../../../../shared/game/views';
import { useServerNow } from '../../realtime/clock';
import { Podium } from './Podium';
import { RankingList } from './RankingList';
import { ScoringNote } from './ScoringNote';

interface ResultsStageProps {
  view: GameView;
  /** Fase do pódio: começa pela apresentação. Na fase do ranking, vai direto ao final. */
  live: boolean;
  /** Tamanho do título e do ranking. */
  size?: 'tv' | 'console';
}

/**
 * Resultado na tela grande: a apresentação do pódio e, quando ela termina, o pódio
 * iluminado ao lado do ranking completo.
 */
export function ResultsStage({ view, live, size = 'tv' }: ResultsStageProps) {
  const ranking = view.ranking ?? [];
  const now = useServerNow(250, live);
  const done = !live || now - view.phaseStartedAt >= PODIUM_CUES.end;
  const big = size === 'tv';

  if (!done) {
    return (
      <>
        <h1 className="m-0 text-center text-[clamp(36px,4.6vw,96px)]">Pódio</h1>
        <Podium ranking={ranking} startedAt={view.phaseStartedAt} />
      </>
    );
  }

  return (
    <div className="grid flex-1 grid-cols-1 items-end gap-[clamp(24px,4vw,72px)] xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="flex min-h-[clamp(360px,60vh,760px)] flex-col">
        <h1 className="m-0 text-center text-[clamp(36px,4.2vw,88px)]">Pódio</h1>
        <Podium ranking={ranking} startedAt={view.phaseStartedAt} live={false} />
      </div>
      <section aria-labelledby="ranking-geral" className="flex flex-col gap-5 self-start">
        <h2 id="ranking-geral" className="m-0 text-[clamp(32px,3.6vw,72px)]">
          Ranking final
        </h2>
        <RankingList ranking={ranking} {...(big ? { size: 'clamp(20px, 2vw, 40px)' } : {})} />
        <ScoringNote
          mode={view.mode}
          className={big ? 'text-[clamp(18px,1.4vw,28px)]' : 'text-xl'}
        />
      </section>
    </div>
  );
}
