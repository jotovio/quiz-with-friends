import { useEffect, useRef } from 'react';
import { remainingMs } from '../../../shared/clock';
import type { GameView } from '../../../shared/game/views';
import { serverNow } from '../realtime/clock';
import { audio } from './AudioManager';
import { countdownSlot } from './rules';

export { isRoomSpeaker } from './rules';

/*
 * Sons da sala: os que todo mundo ouve junto, saindo da TV. Tocam num aparelho só:
 * na tela separada da TV, quando ela está aberta; senão, no console do administrador,
 * que faz o papel de TV. Celulares só tocam os próprios sons (resposta enviada, voto).
 */

/** Um som de evento só toca se o evento acabou de acontecer (não ao recarregar depois). */
const FRESH_MS = 1_500;

export function useRoomSounds(view: GameView | null, speaker: boolean): void {
  const answering = view?.phase === 'answering' ? view.currentQuestion : null;
  const roomCode = view?.roomCode ?? '';
  const startedAt = view?.phaseStartedAt ?? 0;
  const deadline = answering?.deadline ?? null;

  // Desde quando este aparelho é o alto-falante. Se a TV fecha (ou recarrega), o console
  // assume dali em diante, sem repetir o que a TV já tinha tocado.
  const speakerSince = useRef<number | null>(null);
  useEffect(() => {
    speakerSince.current = speaker ? serverNow() : null;
  }, [speaker]);

  // Abertura de cada pergunta.
  useEffect(() => {
    if (!speaker || !answering) return;
    const key = `inicio:${roomCode}:${startedAt}`;
    const since = speakerSince.current ?? Infinity;
    if (serverNow() - startedAt < FRESH_MS && startedAt > since) {
      audio.play('questionStart', { key, persistKey: true });
    } else {
      audio.markPlayed(key, true);
    }
  }, [speaker, answering, roomCode, startedAt]);

  // Contagem dos últimos segundos. Só na TV, e só quando há limite de tempo.
  useEffect(() => {
    if (!speaker || deadline === null) return;
    let last: string | null | undefined;
    const check = () => {
      const remaining = remainingMs(deadline, serverNow());
      const current = countdownSlot(remaining);
      const slot = current?.slot ?? null;
      // Na primeira conferência só anota o trecho: entrar no meio de um segundo não toca.
      if (last !== undefined && slot !== null && slot !== last && current) {
        audio.play(current.urgent ? 'tickUrgent' : 'tick', {
          key: `tic:${deadline}:${slot}`,
          channel: 'contagem',
        });
      }
      if (remaining <= 0) audio.stop('contagem');
      last = slot;
    };
    check();
    const timer = setInterval(check, 40);
    return () => {
      clearInterval(timer);
      audio.stop('contagem');
    };
  }, [speaker, deadline]);
}
