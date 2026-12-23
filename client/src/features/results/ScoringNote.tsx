import { SCORING } from '../../../../shared/game/scoring';
import type { GameMode } from '../../../../shared/game/types';

/** Explica de onde vêm os pontos, para ninguém achar que a conta está errada. */
export function ScoringNote({
  className = '',
  mode = 'classic',
}: {
  className?: string;
  mode?: GameMode;
}) {
  if (mode === 'likely') {
    return (
      <p className={`corrido m-0 text-ink-soft ${className}`}>
        Cada vez que alguém escolhe você (inclusive você mesmo) vale {SCORING.pointsPerVote} pontos.
        A pessoa mais escolhida de cada pergunta ganha {SCORING.topAnswerBonus} pontos de bônus; se
        duas empatarem, cada uma ganha {SCORING.twoWayTieBonus}; com três ou mais empatadas, não há
        bônus.
      </p>
    );
  }
  return (
    <p className={`corrido m-0 text-ink-soft ${className}`}>
      Cada voto vale {SCORING.pointsPerVote} pontos. A {mode === 'cards' ? 'carta' : 'resposta'}{' '}
      mais votada de cada pergunta ganha {SCORING.topAnswerBonus} pontos de bônus; se duas
      empatarem, cada uma ganha {SCORING.twoWayTieBonus}; com três ou mais empatadas, não há bônus.
    </p>
  );
}
