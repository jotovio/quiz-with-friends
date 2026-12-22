import { ADULT_CARDS } from './adult';
import { NORMAL_CARDS } from './normal';

/*
 * Baralho de respostas do modo Cartas Sem Filtro. Cada carta tem um id estável
 * ("n001", "a001"...) derivado da posição na lista: é isso que circula entre servidor
 * e aparelhos, e o texto só é consultado aqui.
 */

export type CardRating = 'normal' | 'adult';

export interface AnswerCard {
  id: string;
  text: string;
  rating: CardRating;
}

const pad = (index: number) => String(index + 1).padStart(3, '0');

export const ANSWER_CARDS: readonly AnswerCard[] = [
  ...NORMAL_CARDS.map((text, index) => ({ id: `n${pad(index)}`, text, rating: 'normal' as const })),
  ...ADULT_CARDS.map((text, index) => ({ id: `a${pad(index)}`, text, rating: 'adult' as const })),
];

const BY_ID = new Map(ANSWER_CARDS.map((card) => [card.id, card]));

export function findCard(id: string): AnswerCard | undefined {
  return BY_ID.get(id);
}

/**
 * Cartas disponíveis na modalidade. A Normal só tem cartas leves; a +18 junta as
 * duas coleções, para um baralho maior e mais variado.
 */
export function cardsForRating(rating: CardRating): string[] {
  return ANSWER_CARDS.filter((card) => rating === 'adult' || card.rating === 'normal').map(
    (card) => card.id,
  );
}
