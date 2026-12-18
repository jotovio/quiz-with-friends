/*
 * Roteiro do pódio, em ms desde o início da fase (phaseStartedAt). Todos os aparelhos
 * seguem o mesmo roteiro pelo relógio do servidor, e quem recarrega a página entra no
 * ponto em que a apresentação está.
 */
export const PODIUM_CUES = {
  /** As luzes baixam (a tela escurece, sem ficar preta). */
  dimmed: 1_500,
  /** Os holofotes começam a passear pelo palco. */
  sweep: 1_500,
  /** Holofotes param no 3º lugar e ele é revelado. */
  third: 5_500,
  /** Depois, o 2º lugar. */
  second: 8_500,
  /** Rufar de tambor, com os holofotes agitados. */
  drumRoll: 11_000,
  /** Os holofotes se juntam no 1º lugar. */
  converge: 14_000,
  /** O campeão aparece: fanfarra, "êêê!" e chuva de papel picado. */
  champion: 14_500,
  /** As luzes voltam. */
  lightsUp: 18_000,
  /** Fim da apresentação: pódio completo, ranking e o resultado de cada um. */
  end: 19_500,
} as const;

export type PodiumStep =
  'dimming' | 'sweep' | 'third' | 'second' | 'drumRoll' | 'champion' | 'done';

/** Em que parte do roteiro estamos. */
export function podiumStep(elapsed: number): PodiumStep {
  if (elapsed >= PODIUM_CUES.end) return 'done';
  if (elapsed >= PODIUM_CUES.champion) return 'champion';
  if (elapsed >= PODIUM_CUES.drumRoll) return 'drumRoll';
  if (elapsed >= PODIUM_CUES.second) return 'second';
  if (elapsed >= PODIUM_CUES.third) return 'third';
  if (elapsed >= PODIUM_CUES.sweep) return 'sweep';
  return 'dimming';
}

/** Quais lugares do pódio já foram revelados neste ponto do roteiro. */
export function revealedPlaces(elapsed: number): Set<1 | 2 | 3> {
  const places = new Set<1 | 2 | 3>();
  if (elapsed >= PODIUM_CUES.third) places.add(3);
  if (elapsed >= PODIUM_CUES.second) places.add(2);
  if (elapsed >= PODIUM_CUES.champion) places.add(1);
  return places;
}
