import { kindForMode } from '../game/machine';
import type { GameMode, PackId, QuestionKind } from '../game/types';
import { bankQuestions, type BankQuestion, type RatingFilter } from './catalog';

/*
 * Partida rápida: as perguntas saem todas do banco, sem repetir, conforme o modo, a quantidade,
 * a classificação e os pacotes. No Personalizado, os três tipos se revezam (escrita, votação,
 * cartas...) enquanto houver perguntas de cada um.
 */

export type QuickPick =
  { ok: true; questions: BankQuestion[] } | { ok: false; available: number; message: string };

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other]!, copy[index]!];
  }
  return copy;
}

/** Quantas perguntas do banco servem para a partida rápida com estas escolhas. */
export function quickAvailable(
  mode: GameMode,
  filter: RatingFilter,
  packs: readonly PackId[] = [],
): number {
  const kinds: QuestionKind[] = kindForMode(mode)
    ? [kindForMode(mode)!]
    : ['write', 'vote', 'cards'];
  return kinds.reduce((sum, kind) => sum + bankQuestions(kind, filter, packs).length, 0);
}

export function pickQuickQuestions(
  mode: GameMode,
  count: number,
  filter: RatingFilter,
  packs: readonly PackId[] = [],
  random: () => number = Math.random,
): QuickPick {
  const fixed = kindForMode(mode);
  const kinds: QuestionKind[] = fixed ? [fixed] : ['write', 'vote', 'cards'];
  const pools = kinds.map((kind) => shuffled(bankQuestions(kind, filter, packs), random));
  const available = pools.reduce((sum, pool) => sum + pool.length, 0);
  if (available < count) {
    return {
      ok: false,
      available,
      message:
        available === 0
          ? 'Não há perguntas do banco com essas escolhas. Troque os pacotes ou a classificação.'
          : `O banco tem só ${available} ${available === 1 ? 'pergunta' : 'perguntas'} com essas escolhas. Diminua a quantidade ou escolha mais pacotes.`,
    };
  }
  // Revezamento entre os tipos (no Personalizado); num modo de um tipo só, é a lista sorteada.
  const questions: BankQuestion[] = [];
  let turn = 0;
  while (questions.length < count) {
    const pool = pools[turn % pools.length]!;
    const next = pool.shift();
    if (next) questions.push(next);
    turn += 1;
  }
  return { ok: true, questions };
}
