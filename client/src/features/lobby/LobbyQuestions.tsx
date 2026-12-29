import { useId, useState, type FormEvent } from 'react';
import { LIMITS } from '../../../../shared/game/limits';
import { kindForMode } from '../../../../shared/game/machine';
import type {
  ContentRating,
  GameMode,
  GameSettings,
  Question,
  QuestionKind,
} from '../../../../shared/game/types';
import type { BankQuestion } from '../../../../shared/questions/catalog';
import type { HostRequest } from '../../../../shared/events';
import { KINDS, KindTag, RatingTag } from '../modes/modes';
import { CompleteDialog } from '../questions/CompleteDialog';
import { QuestionBankDialog } from '../questions/QuestionBankDialog';

interface LobbyQuestionsProps {
  mode: GameMode;
  settings: GameSettings;
  questions: Question[];
  /** Envia um comando ao servidor; o resultado chega pela atualização da sala. */
  onCommand: (request: HostRequest) => void;
}

const inputClass =
  'min-h-12 w-full min-w-0 flex-1 rounded-[12px_16px_10px_14px] border-3 border-ink bg-white px-3 text-xl';
const smallButton =
  'min-h-11 rounded-xl border-2 border-ink bg-white px-3 text-lg disabled:opacity-40';

/** Editor das perguntas da partida, usado enquanto todos esperam no lobby. */
export function LobbyQuestions({ mode, settings, questions, onCommand }: LobbyQuestionsProps) {
  const kinds: QuestionKind[] = kindForMode(mode)
    ? [kindForMode(mode)!]
    : ['write', 'cards', 'vote'];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [draftKind, setDraftKind] = useState<QuestionKind>(kinds[0]!);
  const [draftRating, setDraftRating] = useState<ContentRating>('normal');
  const [newText, setNewText] = useState('');
  const [newKind, setNewKind] = useState<QuestionKind>(kinds[0]!);
  const [newRating, setNewRating] = useState<ContentRating>('normal');
  const [dialog, setDialog] = useState<'bank' | 'complete' | null>(null);
  const targetId = useId();
  const target = settings.questionTarget;
  const full = questions.length >= LIMITS.maxQuestions;
  const bankIds = new Set(
    questions.flatMap((question) => (question.bankId ? [question.bankId] : [])),
  );

  function saveEdit(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (!draft.trim()) return;
    onCommand({
      command: {
        type: 'edit_question',
        questionId: id,
        text: draft,
        kind: draftKind,
        rating: draftRating,
      },
    });
    setEditingId(null);
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newText.trim()) return;
    onCommand({
      command: { type: 'add_question', text: newText, kind: newKind, rating: newRating },
    });
    setNewText('');
  }

  function addFromBank(list: BankQuestion[]) {
    for (const question of list) {
      onCommand({
        command: {
          type: 'add_question',
          text: question.text,
          kind: question.kind,
          rating: question.rating,
          bankId: question.id,
        },
      });
    }
  }

  return (
    <div className="flex flex-col gap-3 text-xl">
      <p className="m-0 text-ink-soft">
        {questions.length} {questions.length === 1 ? 'pergunta' : 'perguntas'}
        {target !== null ? ` de ${target} desejadas` : ''}. As mudanças valem na hora para a
        partida.
      </p>
      <div className="flex flex-wrap items-end justify-center gap-3">
        <label htmlFor={targetId} className="flex flex-col items-center gap-1 text-lg">
          Quantidade desejada
          <input
            id={targetId}
            type="number"
            min={1}
            max={LIMITS.maxQuestions}
            placeholder="Sem meta"
            defaultValue={target ?? ''}
            onBlur={(event) => {
              const value = event.target.value;
              const next =
                value === ''
                  ? null
                  : Math.min(LIMITS.maxQuestions, Math.max(1, Math.round(Number(value)) || 1));
              if (next !== target) {
                onCommand({
                  command: { type: 'update_settings', settings: { questionTarget: next } },
                });
              }
            }}
            className="min-h-11 w-[7em] rounded-xl border-2 border-ink bg-white px-2 text-lg"
          />
        </label>
        <button type="button" className={smallButton} onClick={() => setDialog('bank')}>
          Banco de perguntas
        </button>
        <button
          type="button"
          className={smallButton}
          disabled={target === null || questions.length >= target || full}
          onClick={() => setDialog('complete')}
        >
          Completar com o banco
        </button>
      </div>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {questions.map((question, index) => (
          <li
            key={question.id}
            className="flex flex-col gap-2 rounded-2xl border-2 border-ink bg-white p-3"
          >
            {editingId === question.id ? (
              <form
                className="flex flex-wrap justify-center gap-2"
                onSubmit={(event) => saveEdit(event, question.id)}
              >
                {kinds.length > 1 && (
                  <select
                    aria-label={`Tipo da pergunta ${index + 1}`}
                    value={draftKind}
                    onChange={(event) => setDraftKind(event.target.value as QuestionKind)}
                    className={smallButton}
                  >
                    {kinds.map((kind) => (
                      <option key={kind} value={kind}>
                        {KINDS[kind].name}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  aria-label={`Classificação da pergunta ${index + 1}`}
                  value={draftRating}
                  onChange={(event) => setDraftRating(event.target.value as ContentRating)}
                  className={smallButton}
                >
                  <option value="normal">Normal</option>
                  <option value="adult">+18</option>
                </select>
                <label className="sr-only" htmlFor={`editar-${question.id}`}>
                  Texto da pergunta {index + 1}
                </label>
                <textarea
                  id={`editar-${question.id}`}
                  className={`${inputClass} py-2 leading-snug`}
                  rows={2}
                  value={draft}
                  maxLength={LIMITS.questionMaxLength}
                  onChange={(event) => setDraft(event.target.value)}
                  autoFocus
                />
                <button type="submit" className={smallButton}>
                  Salvar
                </button>
                <button type="button" className={smallButton} onClick={() => setEditingId(null)}>
                  Cancelar
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <span className="whitespace-pre-line">
                    {index + 1}. {question.text}
                  </span>
                  <span className="flex flex-wrap justify-center gap-1 text-sm">
                    {mode === 'custom' && <KindTag kind={question.kind} />}
                    <RatingTag rating={question.rating} />
                    {question.bankId && (
                      <span className="rounded-full border-2 border-dashed border-ink-soft px-2 text-ink-soft">
                        Do banco
                      </span>
                    )}
                  </span>
                </span>
                <button
                  type="button"
                  className={smallButton}
                  disabled={index === 0}
                  aria-label={`Subir a pergunta ${index + 1}`}
                  onClick={() =>
                    onCommand({
                      command: {
                        type: 'move_question',
                        questionId: question.id,
                        toIndex: index - 1,
                      },
                    })
                  }
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={index === questions.length - 1}
                  aria-label={`Descer a pergunta ${index + 1}`}
                  onClick={() =>
                    onCommand({
                      command: {
                        type: 'move_question',
                        questionId: question.id,
                        toIndex: index + 1,
                      },
                    })
                  }
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => {
                    setEditingId(question.id);
                    setDraft(question.text);
                    setDraftKind(question.kind);
                    setDraftRating(question.rating);
                  }}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={questions.length === 1}
                  aria-label={`Apagar a pergunta ${index + 1}`}
                  onClick={() =>
                    onCommand({ command: { type: 'remove_question', questionId: question.id } })
                  }
                >
                  Apagar
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {questions.length < LIMITS.maxQuestions && (
        <form className="mt-3 flex flex-wrap justify-center gap-2" onSubmit={add}>
          {kinds.length > 1 && (
            <select
              aria-label="Tipo da nova pergunta"
              value={newKind}
              onChange={(event) => setNewKind(event.target.value as QuestionKind)}
              className={smallButton}
            >
              {kinds.map((kind) => (
                <option key={kind} value={kind}>
                  {KINDS[kind].name}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Classificação da nova pergunta"
            value={newRating}
            onChange={(event) => setNewRating(event.target.value as ContentRating)}
            className={smallButton}
          >
            <option value="normal">Normal</option>
            <option value="adult">+18</option>
          </select>
          <label className="sr-only" htmlFor="nova-pergunta">
            Nova pergunta
          </label>
          <textarea
            id="nova-pergunta"
            rows={2}
            className={`${inputClass} py-2 leading-snug`}
            placeholder={KINDS[newKind].placeholder}
            value={newText}
            maxLength={LIMITS.questionMaxLength}
            onChange={(event) => setNewText(event.target.value)}
          />
          <button type="submit" className={smallButton}>
            Adicionar
          </button>
        </form>
      )}
      {dialog === 'bank' && (
        <QuestionBankDialog
          open
          onClose={() => setDialog(null)}
          kinds={kinds}
          selected={bankIds}
          full={full}
          onAdd={(question) => addFromBank([question])}
          onRemove={(bankId) => {
            const question = questions.find((item) => item.bankId === bankId);
            if (question && questions.length > 1) {
              onCommand({ command: { type: 'remove_question', questionId: question.id } });
            }
          }}
        />
      )}
      {dialog === 'complete' && (
        <CompleteDialog
          open
          onClose={() => setDialog(null)}
          kinds={kinds}
          current={questions.length}
          target={target ?? questions.length}
          selected={bankIds}
          onComplete={(list) => {
            addFromBank(list);
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
