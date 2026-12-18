/*
 * Roteiro do pódio, em ms desde o início da fase (phaseStartedAt). Todos os aparelhos
 * seguem o mesmo roteiro pelo relógio do servidor, e quem recarrega a página entra no
 * ponto em que a apresentação está.
 *
 * O 3º e o 2º lugar aparecem de forma simples. Os holofotes (dois círculos de luz) são
 * só do campeão: acendem com o rufar, passeiam pela tela e se juntam no 1º lugar.
 */
export const PODIUM_CUES = {
  /** O 3º lugar aparece. */
  third: 2_000,
  /** Depois, o 2º lugar. */
  second: 5_000,
  /** A tela escurece, os dois círculos de luz acendem e o tambor rufa. */
  drumRoll: 8_500,
  /** Os círculos de luz se juntam no 1º lugar. */
  converge: 11_500,
  /** O campeão aparece: fanfarra, "êêê!" e chuva de papel picado. */
  champion: 12_000,
  /** As luzes voltam. */
  lightsUp: 15_500,
  /** Fim da apresentação: pódio completo, ranking e o resultado de cada um. */
  end: 17_000,
} as const;

export type PodiumStep = 'waiting' | 'third' | 'second' | 'drumRoll' | 'champion' | 'done';

/** Em que parte do roteiro estamos. */
export function podiumStep(elapsed: number): PodiumStep {
  if (elapsed >= PODIUM_CUES.end) return 'done';
  if (elapsed >= PODIUM_CUES.champion) return 'champion';
  if (elapsed >= PODIUM_CUES.drumRoll) return 'drumRoll';
  if (elapsed >= PODIUM_CUES.second) return 'second';
  if (elapsed >= PODIUM_CUES.third) return 'third';
  return 'waiting';
}

/** Quais lugares do pódio já foram revelados neste ponto do roteiro. */
export function revealedPlaces(elapsed: number): Set<1 | 2 | 3> {
  const places = new Set<1 | 2 | 3>();
  if (elapsed >= PODIUM_CUES.third) places.add(3);
  if (elapsed >= PODIUM_CUES.second) places.add(2);
  if (elapsed >= PODIUM_CUES.champion) places.add(1);
  return places;
}
