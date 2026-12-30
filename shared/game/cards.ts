import { cardsForRating, type CardRating } from '../cards/catalog';
import type { CardState } from './types';

/*
 * Baralho do modo Cartas Sem Filtro. Tudo acontece no servidor, dentro da máquina da
 * partida: embaralhar, distribuir, descartar e repor. A regra central é que uma carta
 * está em um único lugar por vez (no monte, no descarte, numa mão ou jogada na mesa),
 * então duas pessoas nunca têm a mesma carta ao mesmo tempo.
 */

export const HAND_RULES = {
  /** Cartas no começo da partida e depois de reiniciar a mão. */
  start: 3,
  /** Cartas novas a cada pergunta, quando a mão acumula. */
  perQuestion: 2,
  /** Tamanho máximo da mão: além disso, ficaria impossível de usar no celular. */
  max: 15,
} as const;

/** Opções de limite de reinicialização da mão (null: sem limite). */
export const HAND_RESET_OPTIONS = [0, 1, 2, 3, null] as const;

export type Random = () => number;

/** Embaralha uma cópia da lista (Fisher-Yates). */
export function shuffle<T>(list: readonly T[], random: Random): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export function createCardState(rating: CardRating, random: Random): CardState {
  return { deck: shuffle(cardsForRating(rating), random), discard: [], hands: {}, resetsUsed: {} };
}

/**
 * Entrega até `count` cartas, sem passar do tamanho máximo da mão. Se o monte acaba, o
 * descarte volta embaralhado. Se mesmo assim faltar carta (todas estão em mãos), entrega
 * o que der: nunca duplica. Devolve quantas cartas foram entregues.
 */
export function drawCards(
  cards: CardState,
  playerId: string,
  count: number,
  random: Random,
): number {
  const hand = (cards.hands[playerId] ??= []);
  const wanted = Math.max(0, Math.min(count, HAND_RULES.max - hand.length));
  let given = 0;
  while (given < wanted) {
    if (cards.deck.length === 0) {
      if (cards.discard.length === 0) break;
      cards.deck = shuffle(cards.discard, random);
      cards.discard = [];
    }
    const card = cards.deck.pop();
    if (card === undefined) break;
    hand.push(card);
    given += 1;
  }
  return given;
}

/** Joga a mão inteira no descarte. */
export function discardHand(cards: CardState, playerId: string): void {
  cards.discard.push(...(cards.hands[playerId] ?? []));
  cards.hands[playerId] = [];
}

/** Tira uma carta da mão (para jogá-la na mesa). Devolve false se a carta não está lá. */
export function takeFromHand(cards: CardState, playerId: string, cardId: string): boolean {
  const hand = cards.hands[playerId] ?? [];
  const index = hand.indexOf(cardId);
  if (index < 0) return false;
  hand.splice(index, 1);
  return true;
}

/**
 * Mãos para a próxima pergunta: com reinício automático, cada um descarta a mão e recebe
 * três cartas novas; sem ele, recebe duas a mais. Quem descarta primeiro faz isso antes de
 * todos receberem, para o descarte já estar disponível se o monte acabar.
 */
export function dealForNextQuestion(
  cards: CardState,
  playerIds: readonly string[],
  resetEachQuestion: boolean,
  random: Random,
): void {
  if (resetEachQuestion) {
    for (const id of playerIds) discardHand(cards, id);
    for (const id of playerIds) drawCards(cards, id, HAND_RULES.start, random);
  } else {
    for (const id of playerIds) drawCards(cards, id, HAND_RULES.perQuestion, random);
  }
}
