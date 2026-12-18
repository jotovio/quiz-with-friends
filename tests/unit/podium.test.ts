import { describe, expect, it } from 'vitest';
import { PODIUM_CUES, podiumStep, revealedPlaces } from '../../shared/game/podium';

describe('roteiro do pódio', () => {
  it('segue a ordem: 3º, 2º, rufar com os holofotes, campeão, fim', () => {
    const steps = [0, 2_500, 6_000, 9_000, 13_000, 18_000].map(podiumStep);
    expect(steps).toEqual(['waiting', 'third', 'second', 'drumRoll', 'champion', 'done']);
  });

  it('revela 3º, depois 2º, e o campeão só depois do rufar', () => {
    expect([...revealedPlaces(PODIUM_CUES.third - 1)]).toEqual([]);
    expect([...revealedPlaces(PODIUM_CUES.third)]).toEqual([3]);
    expect([...revealedPlaces(PODIUM_CUES.second)].sort()).toEqual([2, 3]);
    expect(revealedPlaces(PODIUM_CUES.champion - 1).has(1)).toBe(false);
    expect([...revealedPlaces(PODIUM_CUES.champion)].sort()).toEqual([1, 2, 3]);
  });

  it('os momentos estão em ordem e o rufar termina antes do campeão', () => {
    expect(PODIUM_CUES.third).toBeLessThan(PODIUM_CUES.second);
    expect(PODIUM_CUES.second).toBeLessThan(PODIUM_CUES.drumRoll);
    expect(PODIUM_CUES.drumRoll + 3_200).toBeLessThanOrEqual(PODIUM_CUES.champion);
    expect(PODIUM_CUES.drumRoll).toBeLessThan(PODIUM_CUES.converge);
    expect(PODIUM_CUES.converge).toBeLessThan(PODIUM_CUES.champion);
    expect(PODIUM_CUES.champion).toBeLessThan(PODIUM_CUES.lightsUp);
    expect(PODIUM_CUES.lightsUp).toBeLessThan(PODIUM_CUES.end);
  });
});
