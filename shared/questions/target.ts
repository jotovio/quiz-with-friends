/**
 * Quantidade desejada de perguntas: quando a meta diminui, a lista é ajustada sempre do mesmo
 * jeito, no navegador (para mostrar o aviso antes) e no servidor (que é quem decide).
 *
 * Regra: saem primeiro as perguntas do banco, a partir do fim da lista; só se ainda sobrar,
 * saem as perguntas escritas à mão, também a partir do fim. A ordem das que ficam não muda.
 */
export interface TrimPlan<T> {
  keep: T[];
  removedBank: T[];
  removedManual: T[];
}

export function planTrim<T extends { bankId?: string | undefined }>(
  questions: readonly T[],
  target: number,
): TrimPlan<T> {
  let excess = Math.max(0, questions.length - target);
  const remove = new Set<number>();
  for (let index = questions.length - 1; index >= 0 && excess > 0; index -= 1) {
    if (questions[index]!.bankId !== undefined) {
      remove.add(index);
      excess -= 1;
    }
  }
  for (let index = questions.length - 1; index >= 0 && excess > 0; index -= 1) {
    if (!remove.has(index)) {
      remove.add(index);
      excess -= 1;
    }
  }
  const plan: TrimPlan<T> = { keep: [], removedBank: [], removedManual: [] };
  questions.forEach((question, index) => {
    if (!remove.has(index)) plan.keep.push(question);
    else if (question.bankId !== undefined) plan.removedBank.push(question);
    else plan.removedManual.push(question);
  });
  return plan;
}
