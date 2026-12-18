import { useEffect, useRef } from 'react';
import { remainingMs } from '../../../shared/clock';
import { PODIUM_CUES } from '../../../shared/game/podium';
import type { GameView } from '../../../shared/game/views';
import { serverNow } from '../realtime/clock';
import { audio } from './AudioManager';
import { countdownSlot } from './rules';
import type { SoundName } from './sounds';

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
  const podiumStart = view?.phase === 'podium' ? view.phaseStartedAt : null;
  const hasSecond = view?.ranking?.some((entry) => entry.position === 2) ?? false;
  const hasThird = view?.ranking?.some((entry) => entry.position === 3) ?? false;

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

  // Trilha do pódio, no mesmo roteiro da animação. Cada momento toca uma vez; quem entra
  // depois (recarregou a página) só ouve o que ainda falta.
  useEffect(() => {
    if (!speaker || podiumStart === null) return;
    const cues: Array<[number, SoundName, string]> = [
      ...(hasThird
        ? [[PODIUM_CUES.third, 'placeReveal', 'terceiro'] as [number, SoundName, string]]
        : []),
      ...(hasSecond
        ? [[PODIUM_CUES.second, 'placeReveal', 'segundo'] as [number, SoundName, string]]
        : []),
      [PODIUM_CUES.drumRoll, 'spotlight', 'holofotes'],
      [PODIUM_CUES.drumRoll, 'drumRoll', 'rufar'],
      [PODIUM_CUES.champion, 'victory', 'campeao'],
    ];
    const since = speakerSince.current ?? Infinity;
    const timers = cues.map(([offset, sound, name]) => {
      const at = podiumStart + offset;
      const key = `podio:${roomCode}:${podiumStart}:${name}`;
      const wait = at - serverNow();
      if (wait < -300 || at < since) {
        audio.markPlayed(key, true);
        return null;
      }
      return setTimeout(
        () => audio.play(sound, { key, persistKey: true, channel: `podio-${name}` }),
        Math.max(0, wait),
      );
    });
    return () => {
      for (const timer of timers) if (timer) clearTimeout(timer);
      for (const [, , name] of cues) audio.stop(`podio-${name}`);
    };
  }, [speaker, podiumStart, roomCode, hasSecond, hasThird]);
}
