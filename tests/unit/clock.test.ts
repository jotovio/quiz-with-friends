import { describe, expect, it } from 'vitest';
import { bestOffset, clockSample, remainingMs } from '../../shared/clock';

describe('relógio do servidor visto do aparelho', () => {
  it('supõe que o servidor respondeu no meio da ida e volta', () => {
    // Saiu em 1000, voltou em 1100; o servidor marcava 5050 ao responder.
    expect(clockSample(1_000, 5_050, 1_100)).toEqual({ offset: 4_000, rtt: 100 });
  });

  it('fica com a medida de ida e volta mais rápida', () => {
    const samples = [
      clockSample(0, 10_400, 600), // rede lenta: estimativa distorcida
      clockSample(1_000, 11_020, 1_040),
      clockSample(2_000, 12_100, 2_300),
    ];
    expect(bestOffset(samples)).toBe(10_000);
    expect(bestOffset([])).toBeNull();
  });

  it('tempo restante nunca fica negativo', () => {
    expect(remainingMs(10_000, 7_500)).toBe(2_500);
    expect(remainingMs(10_000, 12_000)).toBe(0);
  });
});
