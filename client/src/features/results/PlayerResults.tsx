import { useRef, useState } from 'react';
import { PODIUM_CUES } from '../../../../shared/game/podium';
import { allowThrow, throwId } from '../../../../shared/game/throws';
import type { GameView } from '../../../../shared/game/views';
import { serverNow, useServerNow } from '../../realtime/clock';
import { api } from '../../session/api';
import { PlayerResult } from './PlayerResult';
import { Podium } from './Podium';
import { ItemSprite, ThrowLayer, useThrows } from './throws';

const REF_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** Referência sorteada de um lançamento (vira o id dele, junto com o id do jogador). */
function newRef(): string {
  let ref = '';
  for (let i = 0; i < 12; i += 1) {
    ref += REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)] ?? 'a';
  }
  return ref;
}

/**
 * Resultado no celular do jogador. Durante a apresentação, o pódio aparece junto com a TV.
 * Depois, dá para alternar entre o pódio (onde se lançam tomates) e a lista completa com o
 * resultado de cada um. Com a lista aberta, não há lançamento.
 *
 * Lançar é só tocar em alguém do pódio: o tomate sai na hora, sem esperar o anterior nem a
 * resposta do servidor. Se o servidor recusar, aquele tomate some e aparece um aviso curto.
 */
export function PlayerResults({ view }: { view: GameView }) {
  const now = useServerNow(250, view.phase === 'podium');
  const showing = view.phase === 'podium' && now - view.phaseStartedAt < PODIUM_CUES.end;
  const [tab, setTab] = useState<'podium' | 'list'>(view.phase === 'ranking' ? 'list' : 'podium');
  const [error, setErrorText] = useState<string | null>(null);
  const errorTimer = useRef<number | undefined>(undefined);
  // O aviso some sozinho: lançar é uma brincadeira, não um formulário.
  const setError = (message: string | null) => {
    window.clearTimeout(errorTimer.current);
    setErrorText(message);
    if (message) errorTimer.current = window.setTimeout(() => setErrorText(null), 2_500);
  };
  const stage = useRef<HTMLDivElement>(null);
  const recent = useRef<number[]>([]);
  const feed = useThrows(view.round);
  const ranking = view.ranking ?? [];
  const me = view.me?.playerId ?? null;
  // Os tomates valem só com o pódio aberto na TV (o servidor confere a mesma coisa).
  const open = view.phase === 'podium';
  // O administrador que também joga não lança tomates (a regra de sempre do pódio).
  const hostPlayer = view.players.some((player) => player.id === me && player.isHost);

  if (showing) {
    return (
      <div className="flex flex-col items-center gap-3">
        <h1 className="m-0 text-[clamp(32px,9vw,44px)] leading-tight">Pódio</h1>
        <Podium ranking={ranking} startedAt={view.phaseStartedAt} compact />
      </div>
    );
  }

  function throwAt(targetId: string) {
    if (!me) return;
    // O mesmo limite do servidor, conferido aqui: o excesso nem sai do celular.
    const at = serverNow();
    const allowed = allowThrow(recent.current, at);
    if (!allowed.ok) {
      setError('Calma! Espere um instante para lançar de novo.');
      return;
    }
    recent.current = allowed.recent;
    setError(null);
    const ref = newRef();
    const id = throwId(me, ref);
    feed.addLocal({ id, byId: me, targetId, item: 'tomato', round: view.round, at });
    void api.throwAt(targetId, ref).then((result) => {
      if (result.ok) return;
      feed.dropLocal(id);
      setError(result.error.message);
    });
  }

  const choose = (next: 'podium' | 'list') => {
    setTab(next);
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
            armed={open && !hostPlayer}
            onThrow={throwAt}
          />
          <p className="m-0 inline-flex items-center gap-2 text-lg text-ink-soft">
            <ItemSprite item="tomato" className="size-8 shrink-0" />
            {hostPlayer
              ? 'Como administrador, você só assiste aos tomates voando.'
              : open
                ? 'Toque em quem está no pódio para jogar um tomate!'
                : 'A TV está mostrando a lista completa: os tomates voltam junto com o pódio.'}
          </p>
          <p role="alert" className="m-0 min-h-[1.5em] text-lg text-crayon-red">
            {error}
          </p>
          <ThrowLayer events={feed.events} players={view.players} stage={stage} animate />
        </div>
      ) : (
        <>
          <PlayerResult view={view} />
          <ThrowLayer events={feed.events} players={view.players} stage={stage} animate={false} />
        </>
      )}
    </div>
  );
}
