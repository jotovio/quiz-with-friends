import { describe, expect, it } from 'vitest';
import { LIMITS } from '../../shared/game/limits';
import { textLength } from '../../shared/game/text';
import {
  availableBankCount,
  bankQuestions,
  drawBankQuestions,
  findBankQuestion,
  QUESTION_BANK,
} from '../../shared/questions/catalog';
import { seeded } from './game/helpers';

const normalize = (text: string) =>
  text
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

describe('banco de perguntas', () => {
  it('tem uma quantidade expressiva de perguntas em cada tipo e classificação', () => {
    for (const kind of ['write', 'vote', 'cards'] as const) {
      for (const rating of ['normal', 'adult'] as const) {
        expect(bankQuestions(kind, rating).length).toBeGreaterThanOrEqual(70);
      }
      expect(bankQuestions(kind, 'all')).toHaveLength(
        bankQuestions(kind, 'normal').length + bankQuestions(kind, 'adult').length,
      );
    }
  });

  it('ids únicos e estáveis, no formato do tipo e da classificação', () => {
    const ids = QUESTION_BANK.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const question of QUESTION_BANK) {
      expect(question.id).toMatch(/^[wvc][na]\d{3}$/);
      expect(question.id[0]).toBe({ write: 'w', vote: 'v', cards: 'c' }[question.kind]);
      expect(question.id[1]).toBe({ normal: 'n', adult: 'a' }[question.rating]);
      expect(findBankQuestion(question.id)).toBe(question);
    }
    expect(findBankQuestion('wn001')?.text).toBe(
      'Qual seria o pior nome possível para um cachorro?',
    );
  });

  it('nenhuma pergunta repetida, nem com pequenas diferenças de escrita', () => {
    const seen = new Map<string, string>();
    for (const question of QUESTION_BANK) {
      const key = normalize(question.text);
      expect(seen.get(key), `"${question.text}" repete ${seen.get(key)}`).toBeUndefined();
      seen.set(key, question.id);
    }
  });

  it('cada pergunta cabe no limite do jogo e combina com a mecânica do tipo', () => {
    for (const question of QUESTION_BANK) {
      expect(textLength(question.text)).toBeLessThanOrEqual(LIMITS.questionMaxLength);
      expect(question.text.trim()).toBe(question.text);
      if (question.kind === 'cards') {
        // Enunciado de cartas: exatamente uma lacuna para a carta.
        expect(question.text.match(/______/g), question.text).toHaveLength(1);
      } else {
        expect(question.text).not.toContain('______');
        // Escrita: pergunta ou pedido ("Invente..."); votação: sempre pergunta.
        expect(question.text, question.text).toMatch(question.kind === 'vote' ? /\?$/ : /[?.]$/);
      }
      if (question.kind === 'vote') {
        // A resposta é alguém da roda.
        expect(question.text, question.text).toMatch(/^Quem /);
      }
    }
  });

  it('o sorteio não repete, respeita o filtro e não traz o que já está na sala', () => {
    const exclude = new Set(['wn001', 'wn002', 'va003']);
    const drawn = drawBankQuestions(['write', 'vote'], 'all', 30, exclude, seeded(5));
    expect(drawn).toHaveLength(30);
    expect(new Set(drawn.map((question) => question.id)).size).toBe(30);
    expect(drawn.some((question) => exclude.has(question.id))).toBe(false);
    expect(drawn.every((question) => question.kind !== 'cards')).toBe(true);
    const adult = drawBankQuestions(['cards'], 'adult', 10, new Set(), seeded(1));
    expect(
      adult.every((question) => question.rating === 'adult' && question.kind === 'cards'),
    ).toBe(true);
  });

  it('banco insuficiente: o sorteio devolve só o que existe, sem duplicar', () => {
    const total = bankQuestions('vote', 'normal').length;
    const exclude = new Set(
      bankQuestions('vote', 'normal')
        .slice(0, total - 4)
        .map((q) => q.id),
    );
    expect(availableBankCount(['vote'], 'normal', exclude)).toBe(4);
    const drawn = drawBankQuestions(['vote'], 'normal', 10, exclude, seeded(2));
    expect(drawn).toHaveLength(4);
    expect(new Set(drawn.map((question) => question.id)).size).toBe(4);
  });
});
