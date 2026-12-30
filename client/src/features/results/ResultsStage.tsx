import { useRef } from 'react';
import { PODIUM_CUES } from '../../../../shared/game/podium';
import type { GameView } from '../../../../shared/game/views';
import { useServerNow } from '../../realtime/clock';
import { AwardsShelf, NightBoard } from './Awards';
import { Podium } from './Podium';
import { RankingList } from './RankingList';
import { ScoringNote } from './ScoringNote';
import { ItemSprite, ThrowLayer, useThrows } from './throws';

interface ResultsStageProps {
  view: GameView;
  /** Fase do pódio: começa pela apresentação. Na lista completa, vai direto ao final. */
  live: boolean;
  /** Tamanho do título e do ranking. */
  size?: 'tv' | 'console';
}

/**
 * Resultado na tela grande (TV e console): a apresentação do pódio e, quando ela termina, o
 * pódio montado, onde aparecem os tomates que os jogadores lançam pelo celular. Na fase da
 * lista completa (o administrador escolhe), aparece a classificação de todos; ali os
 * lançamentos não são animados, só avisados.
 */
export function ResultsStage({ view, live, size = 'tv' }: ResultsStageProps) {
  const ranking = view.ranking ?? [];
  const now = useServerNow(250, live);
  const done = !live || now - view.phaseStartedAt >= PODIUM_CUES.end;
  const big = size === 'tv';
  const stage = useRef<HTMLDivElement>(null);
  const throws = useThrows(view.round).events;
  const podiumView = view.phase === 'podium';

  if (!done) {
    return (
      <>
        <h1 className="m-0 text-[clamp(36px,4.6vw,96px)]">Pódio</h1>
        <Podium ranking={ranking} startedAt={view.phaseStartedAt} />
      </>
    );
  }

  if (podiumView) {
    return (
      <div ref={stage} className="flex flex-1 flex-col items-center gap-[clamp(10px,1.6vh,24px)]">
        <h1 className="m-0 text-[clamp(36px,4.2vw,88px)]">Pódio</h1>
        <p className="m-0 inline-flex items-center gap-2 text-[clamp(18px,1.5vw,30px)] text-ink-soft">
          <ItemSprite item="tomato" className="size-[1.6em]" />
          Lancem tomates pelo celular em quem está no pódio!
        </p>
        <Podium ranking={ranking} startedAt={view.phaseStartedAt} live={false} />
        <ThrowLayer events={throws} players={view.players} stage={stage} animate />
      </div>
    );
  }

  return (
    <section
      aria-labelledby="ranking-geral"
      className="mx-auto flex w-full max-w-4xl flex-col gap-5"
    >
      <h1 id="ranking-geral" className="m-0 text-[clamp(32px,3.8vw,80px)]">
        Ranking final
      </h1>
      <RankingList ranking={ranking} {...(big ? { size: 'clamp(20px, 2vw, 40px)' } : {})} />
      <ScoringNote mode={view.mode} className={big ? 'text-[clamp(18px,1.4vw,28px)]' : 'text-xl'} />
      <AwardsShelf
        awards={view.awards}
        players={view.players}
        {...(big ? {} : { size: 'clamp(18px, 1.4vw, 24px)' })}
      />
      {(view.night?.matches ?? 0) >= 2 && (
        <NightBoard night={view.night} {...(big ? {} : { size: 'clamp(18px, 1.4vw, 24px)' })} />
      )}
      <ThrowLayer events={throws} players={view.players} stage={stage} animate={false} />
    </section>
  );
}
