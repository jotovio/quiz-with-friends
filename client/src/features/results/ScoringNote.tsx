import { SCORING } from '../../../../shared/game/scoring';

/** Explica de onde vêm os pontos, para ninguém achar que a conta está errada. */
export function ScoringNote({ className = '' }: { className?: string }) {
  return (
    <p className={`m-0 text-ink-soft ${className}`}>
      Cada voto vale {SCORING.pointsPerVote} pontos, e a resposta mais votada de cada pergunta ganha
      mais {SCORING.topAnswerBonus} de bônus (em caso de empate, todos os empatados ganham).
    </p>
  );
}
