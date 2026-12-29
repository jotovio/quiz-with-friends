import { describe, expect, it } from 'vitest';
import { TIPS } from '../../client/src/features/settings/tips';

/** Todas as frases das explicações, achatadas. */
function texts(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return Object.values(value as Record<string, unknown>).flatMap(texts);
}

describe('explicações do "i" das configurações', () => {
  it('são curtas e falam só do que a opção faz (sem explicar ligada e desligada)', () => {
    const all = texts(TIPS);
    expect(all.length).toBeGreaterThanOrEqual(18);
    for (const text of all) {
      expect(text.length, text).toBeLessThanOrEqual(100);
      expect(text, text).not.toMatch(/desligad|desativad|Ligada:|Quando ativad/i);
      expect(text, text).toMatch(/[.!?]$/);
    }
  });
});
