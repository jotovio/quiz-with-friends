import type { GameView } from '../../../shared/game/views';

/* Regras puras dos sons, separadas para poderem ser testadas sem navegador. */

/** Este aparelho é o "alto-falante" da sala? */
export function isRoomSpeaker(role: GameView['role'], displayOnline: boolean): boolean {
  if (role === 'display') return true;
  if (role === 'host') return !displayOnline;
  return false;
}

/**
 * Ritmo da contagem: nos últimos 10 segundos, um "tic" por segundo; nos últimos 5,
 * dois por segundo e mais agudos. Devolve o trecho atual (cada trecho toca uma vez)
 * ou null fora da contagem.
 */
export function countdownSlot(remaining: number): { slot: string; urgent: boolean } | null {
  if (remaining <= 0 || remaining > 10_000) return null;
  const second = Math.ceil(remaining / 1_000);
  if (second > 5) return { slot: `s${second}`, urgent: false };
  return { slot: `h${Math.ceil(remaining / 500)}`, urgent: true };
}
