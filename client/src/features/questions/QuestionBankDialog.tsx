import { useId, useMemo, useState } from 'react';
import type { PackId, QuestionKind } from '../../../../shared/game/types';
import { packName } from '../../../../shared/questions/packs';
import { PackChips } from './PackChips';
import {
  bankQuestions,
  type BankQuestion,
  type RatingFilter,
} from '../../../../shared/questions/catalog';
import { CrayonButton } from '../../ui/CrayonButton';
import { PaperDialog } from '../../ui/PaperDialog';
import { KindIcon, KINDS, RatingTag } from '../modes/modes';

const FILTERS: Array<{ id: RatingFilter; label: string }> = [
  { id: 'normal', label: 'Normais' },
  { id: 'adult', label: '+18' },
  { id: 'all', label: 'Todas' },
];

interface QuestionBankDialogProps {
  open: boolean;
  onClose: () => void;
  /** Bancos que podem ser usados: um só nos modos fixos, os três no Personalizado. */
  kinds: readonly QuestionKind[];
  /** Perguntas do banco que já estão na sala. */
  selected: ReadonlySet<string>;
  onAdd: (question: BankQuestion) => void;
  onRemove: (bankId: string) => void;
  /** A sala já chegou ao limite de perguntas. */
  full: boolean;
  /** Pacotes temáticos escolhidos para a sala (vazio: todos). */
  packs: readonly PackId[];
  onPacksChange: (packs: PackId[]) => void;
}

/**
 * Banco de perguntas: escolha o banco (no Personalizado), filtre por conteúdo e adicione
 * cada pergunta com o "+". Uma pergunta já adicionada fica marcada e pode ser tirada.
 */
export function QuestionBankDialog({
  open,
  onClose,
  kinds,
  selected,
  onAdd,
  onRemove,
  full,
  packs,
  onPacksChange,
}: QuestionBankDialogProps) {
  const [kind, setKind] = useState<QuestionKind>(kinds[0] ?? 'write');
  const [filter, setFilter] = useState<RatingFilter>('normal');
  const [search, setSearch] = useState('');
  const searchId = useId();
  const current = kinds.includes(kind) ? kind : (kinds[0] ?? 'write');
  const list = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    return bankQuestions(current, filter, packs).filter(
      (question) => !term || question.text.toLocaleLowerCase('pt-BR').includes(term),
    );
  }, [current, filter, search, packs]);
  const added = list.filter((question) => selected.has(question.id)).length;

  return (
    <PaperDialog
      open={open}
      title="Banco de perguntas"
      wide
      onClose={onClose}
      actions={
        <CrayonButton variant="green" onClick={onClose}>
          Pronto
        </CrayonButton>
      }
    >
      {kinds.length > 1 && (
        <div role="tablist" aria-label="Banco" className="flex flex-wrap justify-center gap-2">
          {kinds.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={item === current}
              onClick={() => setKind(item)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-lg ${
                item === current
                  ? 'border-ink bg-crayon-yellow shadow-sticker'
                  : 'border-ink-soft/50 bg-white hover:border-ink'
              }`}
            >
              <KindIcon kind={item} className="size-5" />
              {KINDS[item].name}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
        <div
          role="radiogroup"
          aria-label="Conteúdo"
          className="inline-flex overflow-hidden rounded-full border-2 border-ink bg-white"
        >
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`min-h-11 px-4 text-lg ${
                filter === item.id ? 'bg-ink text-white' : 'bg-white text-ink'
              }`}
            >
              {filter === item.id && <span aria-hidden="true">✓ </span>}
              {item.label}
            </button>
          ))}
        </div>
        <label htmlFor={searchId} className="sr-only">
          Buscar no banco
        </label>
        <input
          id={searchId}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar..."
          className="min-h-11 w-[min(100%,16em)] rounded-full border-2 border-ink bg-white px-4 text-lg"
        />
      </div>

      <PackChips value={packs} onChange={onPacksChange} className="text-lg" />

      <p role="status" className="m-0 text-lg text-ink-soft">
        {list.length} {list.length === 1 ? 'pergunta' : 'perguntas'}
        {added > 0 && ` · ${added} já na sala`}
        {full && ' · a sala chegou ao limite de perguntas'}
      </p>

      <ul
        aria-label={`Perguntas do banco: ${KINDS[current].name}`}
        className="m-0 flex list-none flex-col gap-2 p-0"
      >
        {list.map((question) => {
          const inRoom = selected.has(question.id);
          return (
            <li
              key={question.id}
              className={`flex items-center gap-3 rounded-[14px_18px_12px_16px] border-2 px-3 py-2 ${
                inRoom ? 'border-ink-green bg-mint' : 'border-ink-soft/40 bg-white'
              }`}
            >
              <span className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <span className="leading-snug">{question.text}</span>
                <span className="flex flex-wrap items-center justify-center gap-2">
                  <RatingTag rating={question.rating} className="text-sm" />
                  <span className="text-[max(14px,0.8em)] text-ink-soft">
                    {question.packs.map(packName).join(' · ')}
                  </span>
                </span>
              </span>
              {inRoom ? (
                <button
                  type="button"
                  onClick={() => onRemove(question.id)}
                  aria-label={`Tirar da sala: ${question.text}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-ink-green bg-white text-2xl text-ink-green"
                >
                  <span aria-hidden="true">✓</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onAdd(question)}
                  disabled={full}
                  aria-label={`Adicionar: ${question.text}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-crayon-yellow text-3xl leading-none disabled:opacity-40"
                >
                  <span aria-hidden="true">+</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {list.length === 0 && <p className="m-0 text-ink-soft">Nenhuma pergunta com esse filtro.</p>}
    </PaperDialog>
  );
}
