import { useState, type FormEvent } from 'react';
import { LIMITS } from '../../../../shared/game/limits';
import type { Question } from '../../../../shared/game/types';
import type { HostRequest } from '../../../../shared/events';

interface LobbyQuestionsProps {
  questions: Question[];
  /** Envia um comando ao servidor; o resultado chega pela atualização da sala. */
  onCommand: (request: HostRequest) => void;
}

const inputClass =
  'min-h-12 w-full min-w-0 flex-1 rounded-[12px_16px_10px_14px] border-3 border-ink bg-white px-3 text-xl';
const smallButton =
  'min-h-11 rounded-xl border-2 border-ink bg-white px-3 text-lg disabled:opacity-40';

/** Editor das perguntas da partida, usado enquanto todos esperam no lobby. */
export function LobbyQuestions({ questions, onCommand }: LobbyQuestionsProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [newText, setNewText] = useState('');

  function saveEdit(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (!draft.trim()) return;
    onCommand({ command: { type: 'edit_question', questionId: id, text: draft } });
    setEditingId(null);
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newText.trim()) return;
    onCommand({ command: { type: 'add_question', text: newText } });
    setNewText('');
  }

  return (
    <div className="flex flex-col gap-3 text-xl">
      <p className="m-0 text-ink-soft">
        {questions.length} {questions.length === 1 ? 'pergunta' : 'perguntas'}. As mudanças valem na
        hora para a partida.
      </p>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {questions.map((question, index) => (
          <li
            key={question.id}
            className="flex flex-col gap-2 rounded-2xl border-2 border-ink bg-white p-3"
          >
            {editingId === question.id ? (
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(event) => saveEdit(event, question.id)}
              >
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
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 whitespace-pre-line">
                  {index + 1}. {question.text}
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
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={add}>
          <label className="sr-only" htmlFor="nova-pergunta">
            Nova pergunta
          </label>
          <textarea
            id="nova-pergunta"
            rows={2}
            className={`${inputClass} py-2 leading-snug`}
            placeholder="Escreva uma pergunta nova"
            value={newText}
            maxLength={LIMITS.questionMaxLength}
            onChange={(event) => setNewText(event.target.value)}
          />
          <button type="submit" className={smallButton}>
            Adicionar
          </button>
        </form>
      )}
    </div>
  );
}
