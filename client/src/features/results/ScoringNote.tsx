import { SCORING } from '../../../../shared/game/scoring';

/** Explica de onde vêm os pontos, para ninguém achar que a conta está errada. */
export function ScoringNote({ className = '' }: { className?: string }) {
  return (
    <p className={`m-0 text-ink-soft ${className}`}>
      Cada voto vale {SCORING.pointsPerVote} pontos. A resposta mais votada de cada pergunta ganha{' '}
      {SCORING.topAnswerBonus} pontos de bônus; se duas empatarem, cada uma ganha{' '}
      {SCORING.twoWayTieBonus}; com três ou mais empatadas, não há bônus.
    </p>
  );
}
