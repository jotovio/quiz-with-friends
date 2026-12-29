import { useRef, useState } from 'react';
import { PODIUM_CUES } from '../../../../shared/game/podium';
import type { GameView } from '../../../../shared/game/views';
import { useServerNow } from '../../realtime/clock';
import { api } from '../../session/api';
import { ErrorText } from '../../ui/Notice';
import { PlayerResult } from './PlayerResult';
import { Podium } from './Podium';
import { ItemSprite, ThrowLayer, useThrows } from './throws';

/**
 * Resultado no celular do jogador. Durante a apresentação, o pódio aparece junto com a TV.
 * Depois, dá para alternar entre o pódio (onde se lançam tomates) e a lista completa com o
 * resultado de cada um. Com a lista aberta, não há lançamento.
 */
export function PlayerResults({ view }: { view: GameView }) {
  const now = useServerNow(250, view.phase === 'podium');
  const showing = view.phase === 'podium' && now - view.phaseStartedAt < PODIUM_CUES.end;
  const [tab, setTab] = useState<'podium' | 'list'>(view.phase === 'ranking' ? 'list' : 'podium');
  const [armed, setArmed] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const throws = useThrows(view.round);
  const ranking = view.ranking ?? [];

  if (showing) {
    return (
      <div className="flex flex-col items-center gap-3">
        <h1 className="m-0 text-[clamp(32px,9vw,44px)] leading-tight">Pódio</h1>
        <Podium ranking={ranking} startedAt={view.phaseStartedAt} compact />
      </div>
    );
  }

  async function throwAt(targetId: string) {
    if (waiting) return;
    setWaiting(true);
    const result = await api.throwAt(targetId);
    setError(result.ok ? null : result.error.message);
    // Um intervalo curto entre lançamentos (o servidor confere o mesmo limite).
    window.setTimeout(() => setWaiting(false), 700);
  }

  const choose = (next: 'podium' | 'list') => {
    setTab(next);
    setArmed(false);
    setError(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Resultado"
        className="mx-auto inline-flex overflow-hidden rounded-full border-2 border-ink bg-white"
      >
        {(
          [
            ['podium', 'Pódio'],
            ['list', 'Lista completa'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => choose(id)}
            className={`min-h-11 px-5 text-lg ${tab === id ? 'bg-ink text-white' : 'bg-white'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'podium' ? (
        <div ref={stage} className="flex flex-col items-center gap-3">
          <h1 className="m-0 text-[clamp(32px,9vw,44px)] leading-tight">Pódio</h1>
          <Podium
            ranking={ranking}
            startedAt={view.phaseStartedAt}
            live={false}
            compact
            armed={armed}
            onThrow={(id) => void throwAt(id)}
          />
          <button
            type="button"
            aria-pressed={armed}
            onClick={() => setArmed((value) => !value)}
            className={`inline-flex min-h-13 items-center gap-2 rounded-full border-3 border-ink px-5 text-xl shadow-sticker transition-transform active:scale-95 ${
              armed ? 'bg-crayon-red text-white' : 'bg-white'
            }`}
          >
            <ItemSprite item="tomato" className="size-9" />
            {armed ? 'Guardar o tomate' : 'Lançar tomate'}
          </button>
          <p role="status" className="m-0 text-lg text-ink-soft">
            {armed
              ? waiting
                ? 'Pegando outro tomate...'
                : 'Toque em quem está no pódio!'
              : 'Pegue um tomate e toque em quem está no pódio.'}
          </p>
          {error && <ErrorText>{error}</ErrorText>}
          <ThrowLayer events={throws} players={view.players} stage={stage} animate />
        </div>
      ) : (
        <>
          <PlayerResult view={view} />
          <ThrowLayer events={throws} players={view.players} stage={stage} animate={false} />
        </>
      )}
    </div>
  );
}
