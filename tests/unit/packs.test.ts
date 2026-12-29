import { describe, expect, it } from 'vitest';
import { createGame } from '../../shared/game/machine';
import type { GameMode, PackId } from '../../shared/game/types';
import {
  availableBankCount,
  bankQuestions,
  drawBankQuestions,
  findBankQuestion,
  QUESTION_BANK,
} from '../../shared/questions/catalog';
import { PACK_IDS, PACKS } from '../../shared/questions/packs';
import { pickQuickQuestions, quickAvailable } from '../../shared/questions/quick';

const seeded = (seed: number) => () => {
  seed = (seed * 16_807) % 2_147_483_647;
  return (seed - 1) / 2_147_483_646;
};

describe('pacotes temáticos do banco', () => {
  it('cada pergunta tem id único, pacote válido, tipo, classificação e origem', () => {
    const ids = QUESTION_BANK.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const question of QUESTION_BANK) {
      expect(question.id).toMatch(/^[wcv][na]\d{3}$/);
      expect(question.packs.length).toBeGreaterThan(0);
      expect(question.packs.every((pack) => PACK_IDS.includes(pack))).toBe(true);
      expect(new Set(question.packs).size).toBe(question.packs.length);
      expect(question.source).toBe('quiz-with-friends');
      if (question.kind === 'cards') expect(question.text).toContain('______');
    }
    // Nenhum texto repetido: uma pergunta em dois pacotes é a mesma pergunta, com o mesmo id.
    const texts = QUESTION_BANK.map((question) => question.text);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('os ids do banco geral não mudaram', () => {
    expect(findBankQuestion('wn001')?.text).toBe(
      'Qual seria o pior nome possível para um cachorro?',
    );
    expect(findBankQuestion('wn001')?.packs).toEqual(['geral']);
    expect(findBankQuestion('wn009')?.packs).toEqual(['geral', 'amigos', 'trabalho']);
  });

  it('todo pacote tem perguntas dos três tipos, normais e +18', () => {
    expect(PACKS.map((pack) => pack.id)).toEqual([
      'geral',
      'amigos',
      'familia',
      'faculdade',
      'trabalho',
    ]);
    for (const pack of PACK_IDS) {
      for (const kind of ['write', 'vote', 'cards'] as const) {
        for (const rating of ['normal', 'adult'] as const) {
          expect(
            bankQuestions(kind, rating, [pack]).length,
            `${pack}/${kind}/${rating}`,
          ).toBeGreaterThanOrEqual(8);
        }
      }
    }
  });

  it('filtra pelos pacotes escolhidos, combinando mais de um, e sem nenhum vale tudo', () => {
    const amigos = bankQuestions('write', 'all', ['amigos']);
    const faculdade = bankQuestions('write', 'all', ['faculdade']);
    const both = bankQuestions('write', 'all', ['amigos', 'faculdade']);
    expect(amigos.every((question) => question.packs.includes('amigos'))).toBe(true);
    expect(both.length).toBe(
      new Set([...amigos, ...faculdade].map((question) => question.id)).size,
    );
    expect(bankQuestions('write', 'all', []).length).toBe(
      QUESTION_BANK.filter((question) => question.kind === 'write').length,
    );
    const drawn = drawBankQuestions(['vote'], 'normal', 50, new Set(), seeded(3), ['trabalho']);
    expect(
      drawn.every(
        (question) => question.packs.includes('trabalho') && question.rating === 'normal',
      ),
    ).toBe(true);
    expect(availableBankCount(['vote'], 'normal', new Set(), ['trabalho'])).toBe(drawn.length);
  });

  it('perguntas de pacotes entram na sala como perguntas do banco, com o texto conferido', () => {
    const question = bankQuestions('write', 'normal', ['familia'])[0]!;
    const created = createGame({
      roomCode: 'K7RX4P',
      roomName: 'Sala',
      hostName: 'João',
      questions: [{ id: 'q1', text: question.text, bankId: question.id }],
      now: 0,
    });
    expect(created.ok).toBe(true);
    const tampered = createGame({
      roomCode: 'K7RX4P',
      roomName: 'Sala',
      hostName: 'João',
      questions: [{ id: 'q1', text: `${question.text}!`, bankId: question.id }],
      now: 0,
    });
    expect(tampered.ok).toBe(false);
  });
});

describe('partida rápida', () => {
  it.each(['classic', 'likely', 'cards', 'custom'] as GameMode[])(
    'modo %s: a quantidade pedida, sem repetir, só normais',
    (mode) => {
      const pick = pickQuickQuestions(mode, 12, 'normal', [], seeded(7));
      if (!pick.ok) throw new Error(pick.message);
      expect(pick.questions).toHaveLength(12);
      expect(new Set(pick.questions.map((question) => question.id)).size).toBe(12);
      expect(pick.questions.every((question) => question.rating === 'normal')).toBe(true);
    },
  );

  it('no Personalizado, os três tipos se revezam', () => {
    const pick = pickQuickQuestions('custom', 9, 'normal', [], seeded(11));
    if (!pick.ok) throw new Error(pick.message);
    const counts = { write: 0, vote: 0, cards: 0 };
    for (const question of pick.questions) counts[question.kind] += 1;
    expect(counts).toEqual({ write: 3, vote: 3, cards: 3 });
  });

  it('respeita os pacotes e só usa +18 quando pedido', () => {
    const packs: PackId[] = ['faculdade'];
    const pick = pickQuickQuestions('classic', 10, 'all', packs, seeded(5));
    if (!pick.ok) throw new Error(pick.message);
    expect(pick.questions.every((question) => question.packs.includes('faculdade'))).toBe(true);
    const normal = pickQuickQuestions('classic', 8, 'normal', packs, seeded(5));
    expect(normal.ok && normal.questions.every((question) => question.rating === 'normal')).toBe(
      true,
    );
  });

  it('sem perguntas suficientes, diz quantas há', () => {
    const available = quickAvailable('likely', 'adult', ['familia']);
    const pick = pickQuickQuestions('likely', available + 1, 'adult', ['familia']);
    expect(pick.ok).toBe(false);
    if (!pick.ok) {
      expect(pick.available).toBe(available);
      expect(pick.message).toContain(String(available));
    }
  });
});
