import type { ContentRating, PackId, QuestionKind } from '../game/types';
import { EXTRA_PACK_TAGS, PACK_ID_BASE, PACK_QUESTIONS } from './pack-questions';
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
  /** Tipo da pergunta, que diz em que modo ela entra (o Personalizado aceita todos). */
  kind: QuestionKind;
  rating: ContentRating;
  /** Pacotes temáticos da pergunta (pelo menos um). */
  packs: PackId[];
  /** Origem do conteúdo: todas as perguntas do banco são originais do jogo. */
  source: 'quiz-with-friends';
}

const KIND_LETTER: Record<QuestionKind, string> = { write: 'w', vote: 'v', cards: 'c' };
const RATING_LETTER: Record<ContentRating, string> = { normal: 'n', adult: 'a' };

const pad = (position: number) => String(position).padStart(3, '0');

/** Uma lista do banco: o id é a letra do tipo, a da classificação e a posição (base + 1...). */
function section(
  kind: QuestionKind,
  rating: ContentRating,
  texts: readonly string[],
  pack: PackId = 'geral',
  base = 0,
): BankQuestion[] {
  return texts.map((text, index) => {
    const id = `${KIND_LETTER[kind]}${RATING_LETTER[rating]}${pad(base + index + 1)}`;
    const extra = EXTRA_PACK_TAGS[id] ?? [];
    return {
      id,
      text,
      kind,
      rating,
      packs: [pack, ...extra.filter((item) => item !== pack)],
      source: 'quiz-with-friends',
    };
  });
}

const KINDS: readonly QuestionKind[] = ['write', 'vote', 'cards'];
const RATINGS: readonly ContentRating[] = ['normal', 'adult'];

export const QUESTION_BANK: readonly BankQuestion[] = [
  ...section('write', 'normal', WRITE_NORMAL),
  ...section('write', 'adult', WRITE_ADULT),
  ...section('vote', 'normal', VOTE_NORMAL),
  ...section('vote', 'adult', VOTE_ADULT),
  ...section('cards', 'normal', CARDS_NORMAL),
  ...section('cards', 'adult', CARDS_ADULT),
  // Pacotes temáticos, cada um na sua faixa de ids.
  ...(Object.keys(PACK_QUESTIONS) as Array<keyof typeof PACK_QUESTIONS>).flatMap((pack) =>
    KINDS.flatMap((kind) =>
      RATINGS.flatMap((rating) =>
        section(kind, rating, PACK_QUESTIONS[pack][kind][rating], pack, PACK_ID_BASE[pack]),
      ),
    ),
  ),
];

const BY_ID = new Map(QUESTION_BANK.map((question) => [question.id, question]));

export function findBankQuestion(id: string): BankQuestion | undefined {
  return BY_ID.get(id);
}

/** Filtro de conteúdo do banco: só normais, só +18 ou todas. */
export type RatingFilter = 'normal' | 'adult' | 'all';

/** A pergunta está em algum dos pacotes escolhidos (nenhum escolhido: vale qualquer um). */
export function inPacks(question: BankQuestion, packs: readonly PackId[]): boolean {
  return packs.length === 0 || question.packs.some((pack) => packs.includes(pack));
}

/** Perguntas do banco de um tipo, com o filtro de conteúdo e os pacotes escolhidos. */
export function bankQuestions(
  kind: QuestionKind,
  filter: RatingFilter,
  packs: readonly PackId[] = [],
): BankQuestion[] {
  return QUESTION_BANK.filter(
    (question) =>
      question.kind === kind &&
      (filter === 'all' || question.rating === filter) &&
      inPacks(question, packs),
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
  packs: readonly PackId[] = [],
): BankQuestion[] {
  const pool = kinds
    .flatMap((kind) => bankQuestions(kind, filter, packs))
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
  packs: readonly PackId[] = [],
): number {
  return kinds
    .flatMap((kind) => bankQuestions(kind, filter, packs))
    .filter((question) => !exclude.has(question.id)).length;
}
