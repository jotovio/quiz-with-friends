import { useState } from 'react';
import type { PackId, QuestionKind } from '../../../../shared/game/types';
import { PackChips } from './PackChips';
import {
  availableBankCount,
  drawBankQuestions,
  type BankQuestion,
  type RatingFilter,
} from '../../../../shared/questions/catalog';
import { CrayonButton } from '../../ui/CrayonButton';
import { PaperDialog } from '../../ui/PaperDialog';
import { KindIcon, KINDS } from '../modes/modes';

const CONTENT: Array<{ id: RatingFilter; label: string }> = [
  { id: 'normal', label: 'Somente perguntas normais' },
  { id: 'adult', label: 'Somente perguntas +18' },
  { id: 'all', label: 'Perguntas normais e +18' },
];

interface CompleteDialogProps {
  open: boolean;
  onClose: () => void;
  /** Tipos que podem entrar (um só nos modos fixos; no Personalizado, a escolha é sua). */
  kinds: readonly QuestionKind[];
  /** Quantas perguntas a sala já tem e quantas deveria ter. */
  current: number;
  target: number;
  /** Perguntas do banco que já estão na sala (não entram de novo). */
  selected: ReadonlySet<string>;
  /** Recebe as perguntas sorteadas, já sem repetição. */
  onComplete: (questions: BankQuestion[]) => void;
  /** Pacotes temáticos escolhidos para a sala (vazio: todos). */
  packs: readonly PackId[];
  onPacksChange: (packs: PackId[]) => void;
}

/**
 * "Completar perguntas com o banco": pergunta qual conteúdo usar e sorteia o que falta para
 * chegar à quantidade configurada, sem repetir. Fechar pelo X não adiciona nada. Se o banco
 * não tiver o suficiente, diz quantas há e deixa escolher entre adicionar essas ou mudar o
 * filtro.
 */
export function CompleteDialog({
  open,
  onClose,
  kinds,
  current,
  target,
  selected,
  onComplete,
  packs,
  onPacksChange,
}: CompleteDialogProps) {
  const [content, setContent] = useState<RatingFilter>('normal');
  const [chosenKinds, setChosenKinds] = useState<QuestionKind[]>([...kinds]);
  const useKinds = chosenKinds.filter((kind) => kinds.includes(kind));
  const missing = Math.max(0, target - current);
  const available = availableBankCount(useKinds, content, selected, packs);
  const short = available < missing;
  const count = Math.min(missing, available);

  return (
    <PaperDialog
      open={open}
      title="Completar perguntas com o banco"
      onClose={onClose}
      actions={
        <>
          <CrayonButton variant="white" onClick={onClose}>
            Cancelar
          </CrayonButton>
          <CrayonButton
            variant="green"
            disabled={count === 0}
            onClick={() =>
              onComplete(drawBankQuestions(useKinds, content, count, selected, Math.random, packs))
            }
          >
            {short ? `Adicionar as ${count} disponíveis` : `Completar com ${count}`}
          </CrayonButton>
        </>
      }
    >
      <p className="m-0">
        {current > 0
          ? `Você já adicionou ${current} ${current === 1 ? 'pergunta' : 'perguntas'}. `
          : ''}
        Escolha quais tipos de conteúdo deseja utilizar para completar a quantidade configurada de{' '}
        {target} perguntas. Faltam <strong>{missing}</strong>.
      </p>
      <PackChips value={packs} onChange={onPacksChange} />

      <fieldset className="m-0 flex flex-col items-center gap-2 border-0 p-0">
        <legend className="mb-2 p-0">Conteúdo</legend>
        {CONTENT.map((item) => (
          <label key={item.id} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="conteudo-completar"
              className="size-6 accent-crayon-green"
              checked={content === item.id}
              onChange={() => setContent(item.id)}
            />
            {item.label}
          </label>
        ))}
      </fieldset>

      {kinds.length > 1 && (
        <fieldset className="m-0 flex flex-col items-center gap-2 border-0 p-0">
          <legend className="mb-2 p-0">Tipos de pergunta</legend>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            {kinds.map((kind) => (
              <label key={kind} className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  className="size-6 accent-crayon-green"
                  checked={chosenKinds.includes(kind)}
                  onChange={(event) =>
                    setChosenKinds((list) =>
                      event.target.checked ? [...list, kind] : list.filter((item) => item !== kind),
                    )
                  }
                />
                <KindIcon kind={kind} className="size-5" />
                {KINDS[kind].name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <p
        role="status"
        className={`m-0 rounded-xl border-2 border-dashed px-4 py-2 ${
          short ? 'border-crayon-red text-crayon-red' : 'border-ink-soft/60 text-ink-soft'
        }`}
      >
        {useKinds.length === 0
          ? 'Escolha pelo menos um tipo de pergunta.'
          : short
            ? `Só há ${available} ${available === 1 ? 'pergunta disponível' : 'perguntas disponíveis'} com essa escolha. Adicione essas, troque o conteúdo ou diminua a quantidade desejada.`
            : `Há ${available} perguntas disponíveis. Nenhuma pergunta se repete.`}
      </p>
    </PaperDialog>
  );
}
