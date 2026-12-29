import type { ContentRating, QuestionKind } from '../game/types';
import { CARDS_ADULT } from './cards-adult';
import { CARDS_NORMAL } from './cards-normal';
import { VOTE_ADULT } from './vote-adult';
import { VOTE_NORMAL } from './vote-normal';
import { WRITE_ADULT } from './write-adult';
import { WRITE_NORMAL } from './write-normal';

/*
 * Banco de perguntas prontas, um para cada tipo de pergunta (e modo de jogo):
 * escrita (Tradicional), votação (Quem é Mais Provável?) e cartas (Cartas Sem Filtro),
 * cada um com perguntas normais e +18.
 *
 * Cada pergunta tem um id estável: a letra do tipo (w, v, c), a da classificação (n, a)
 * e a posição na lista ("wn001", "va012"). O id vai junto da pergunta na sala e no arquivo
 * .quizpack, para não repetir a mesma pergunta do banco. Por isso, acrescente perguntas
 * novas sempre no fim de cada lista, e nunca reaproveite a posição de uma pergunta removida.
 *
 * Não confundir com o baralho de cartas de resposta (shared/cards): aqui ficam os
 * enunciados; as cartas continuam sendo as respostas.
 */

export interface BankQuestion {
  id: string;
  text: string;
  kind: QuestionKind;
  rating: ContentRating;
}

const KIND_LETTER: Record<QuestionKind, string> = { write: 'w', vote: 'v', cards: 'c' };
const RATING_LETTER: Record<ContentRating, string> = { normal: 'n', adult: 'a' };

const pad = (index: number) => String(index + 1).padStart(3, '0');

function section(kind: QuestionKind, rating: ContentRating, texts: readonly string[]) {
  return texts.map((text, index) => ({
    id: `${KIND_LETTER[kind]}${RATING_LETTER[rating]}${pad(index)}`,
    text,
    kind,
    rating,
  }));
}

export const QUESTION_BANK: readonly BankQuestion[] = [
  ...section('write', 'normal', WRITE_NORMAL),
  ...section('write', 'adult', WRITE_ADULT),
  ...section('vote', 'normal', VOTE_NORMAL),
  ...section('vote', 'adult', VOTE_ADULT),
  ...section('cards', 'normal', CARDS_NORMAL),
  ...section('cards', 'adult', CARDS_ADULT),
];

const BY_ID = new Map(QUESTION_BANK.map((question) => [question.id, question]));

export function findBankQuestion(id: string): BankQuestion | undefined {
  return BY_ID.get(id);
}

/** Filtro de conteúdo do banco: só normais, só +18 ou todas. */
export type RatingFilter = 'normal' | 'adult' | 'all';

/** Perguntas do banco de um tipo, com o filtro de conteúdo. */
export function bankQuestions(kind: QuestionKind, filter: RatingFilter): BankQuestion[] {
  return QUESTION_BANK.filter(
    (question) => question.kind === kind && (filter === 'all' || question.rating === filter),
  );
}

/**
 * Sorteia perguntas do banco que ainda não estão na sala, sem repetir. Devolve no máximo
 * `count` (menos, se o banco não tiver o suficiente com esse filtro).
 */
export function drawBankQuestions(
  kinds: readonly QuestionKind[],
  filter: RatingFilter,
  count: number,
  exclude: ReadonlySet<string>,
  random: () => number = Math.random,
): BankQuestion[] {
  const pool = kinds
    .flatMap((kind) => bankQuestions(kind, filter))
    .filter((question) => !exclude.has(question.id));
  // Embaralhamento de Fisher-Yates sobre uma cópia.
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [pool[index], pool[other]] = [pool[other]!, pool[index]!];
  }
  return pool.slice(0, Math.max(0, count));
}

/** Quantas perguntas do banco estão disponíveis para sortear (sem as que já estão na sala). */
export function availableBankCount(
  kinds: readonly QuestionKind[],
  filter: RatingFilter,
  exclude: ReadonlySet<string>,
): number {
  return kinds
    .flatMap((kind) => bankQuestions(kind, filter))
    .filter((question) => !exclude.has(question.id)).length;
}
