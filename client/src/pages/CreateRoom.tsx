import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LIMITS } from '../../../shared/game/limits';
import type { RoomConfig } from '../../../shared/quizpack/quizpack';
import { ExportRoomDialog, ImportRoomDialog } from '../features/quizpack/RoomConfigDialogs';
import { TimeLimitField } from '../features/timer/TimeLimitField';
import { api } from '../session/api';
import { hostStorage } from '../session/storage';
import { CrayonButton } from '../ui/CrayonButton';
import { Logo } from '../ui/Logo';
import { ErrorText } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';

interface Draft {
  roomName: string;
  hostName: string;
  maxPlayers: number;
  autoAdvance: boolean;
  allowEditAnswer: boolean;
  /** Segundos para responder; null é sem limite. */
  answerTimeLimitSec: number | null;
  questions: string[];
}

const DRAFT_KEY = 'qwf:draft';
const EMPTY_DRAFT: Draft = {
  roomName: '',
  hostName: '',
  maxPlayers: LIMITS.defaultMaxPlayers,
  autoAdvance: false,
  allowEditAnswer: false,
  answerTimeLimitSec: null,
  questions: [''],
};

/** O rascunho fica guardado no navegador, para não perder as perguntas ao recarregar. */
function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? { ...EMPTY_DRAFT, ...(JSON.parse(raw) as Partial<Draft>) } : EMPTY_DRAFT;
  } catch {
    return EMPTY_DRAFT;
  }
}

function toConfig(draft: Draft): RoomConfig {
  return {
    name: draft.roomName,
    hostName: draft.hostName,
    settings: {
      maxPlayers: draft.maxPlayers,
      autoAdvance: draft.autoAdvance,
      allowEditAnswer: draft.allowEditAnswer,
      answerTimeLimitSec: draft.answerTimeLimitSec,
    },
    questions: draft.questions,
  };
}

function fromConfig(config: RoomConfig): Draft {
  return {
    roomName: config.name,
    hostName: config.hostName,
    ...config.settings,
    questions: config.questions.length > 0 ? [...config.questions] : [''],
  };
}

const inputClass =
  'min-h-13 w-full rounded-[12px_16px_10px_14px] border-3 border-ink bg-white px-4 text-[22px] text-ink';

export function CreateRoom() {
  const navigate = useNavigate();
  const ids = { roomName: useId(), hostName: useId(), maxPlayers: useId() };
  const [draft, setDraft] = useState<Draft>(loadDraft);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [sending, setSending] = useState(false);
  const [dialog, setDialog] = useState<'export' | 'import' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [timeValid, setTimeValid] = useState(true);
  // Muda quando um arquivo é importado, para o campo de tempo recomeçar com o valor novo.
  const [importCount, setImportCount] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Sem armazenamento: o rascunho só vive enquanto a página estiver aberta.
    }
  }, [draft]);

  const filled = draft.questions.map((text) => text.trim()).filter(Boolean);
  const hasData = filled.length > 0 || draft.roomName.trim() !== '' || draft.hostName.trim() !== '';
  const update = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const setQuestion = (index: number, text: string) =>
    update({ questions: draft.questions.map((item, i) => (i === index ? text : item)) });
  const moveQuestion = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= draft.questions.length) return;
    const questions = [...draft.questions];
    [questions[index], questions[target]] = [questions[target]!, questions[index]!];
    update({ questions });
  };
  const removeQuestion = (index: number) =>
    update({
      questions:
        draft.questions.length === 1 ? [''] : draft.questions.filter((_, i) => i !== index),
    });

  async function submit(replace: boolean) {
    setError(null);
    if (!draft.roomName.trim()) return setError('Dê um nome para a sala.');
    if (!draft.hostName.trim()) return setError('Diga o seu nome.');
    if (filled.length === 0) return setError('Escreva pelo menos uma pergunta.');
    if (!timeValid) return setError('Confira o tempo para responder.');

    setSending(true);
    const result = await api.createRoom({
      roomName: draft.roomName,
      hostName: draft.hostName,
      questions: filled,
      settings: {
        maxPlayers: draft.maxPlayers,
        autoAdvance: draft.autoAdvance,
        allowEditAnswer: draft.allowEditAnswer,
        answerTimeLimitSec: draft.answerTimeLimitSec,
      },
      replace,
    });
    setSending(false);

    if (!result.ok) {
      if (result.error.code === 'game_started') setConflict(true);
      else setError(result.error.message);
      return;
    }
    hostStorage.save({
      token: result.hostToken,
      roomCode: result.roomCode,
      displayToken: result.displayToken,
    });
    localStorage.removeItem(DRAFT_KEY);
    navigate('/host');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(false);
  }

  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-4xl flex-col gap-8 px-[var(--margin-x)] pt-10 pb-16">
      <Link to="/" aria-label="Voltar ao início" className="self-start no-underline">
        <Logo size="clamp(30px, 6vw, 52px)" />
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="m-0 text-[clamp(36px,5vw,56px)] leading-tight">Criar uma sala</h1>
        <div className="flex flex-wrap gap-3">
          <CrayonButton
            variant="white"
            onClick={() => {
              setNotice(null);
              setDialog('import');
            }}
          >
            Importar sala
          </CrayonButton>
          <CrayonButton
            variant="white"
            onClick={() => {
              setNotice(null);
              setDialog('export');
            }}
          >
            Exportar sala
          </CrayonButton>
        </div>
      </div>
      <p role="status" className="m-0 text-xl text-ink-green empty:hidden">
        {notice}
      </p>

      <ExportRoomDialog
        open={dialog === 'export'}
        config={toConfig(draft)}
        onClose={() => setDialog(null)}
        onExported={(fileName) => {
          setDialog(null);
          setNotice(
            `Configuração exportada no arquivo “${fileName}”. Procure na pasta de downloads.`,
          );
        }}
      />
      <ImportRoomDialog
        open={dialog === 'import'}
        hasData={hasData}
        onClose={() => setDialog(null)}
        onImport={(config) => {
          // Troca tudo de uma vez: ou o editor recebe a configuração inteira, ou nada muda.
          setDraft(fromConfig(config));
          setImportCount((count) => count + 1);
          setTimeValid(true);
          setError(null);
          setConflict(false);
          setDialog(null);
          const count = config.questions.length;
          setNotice(
            `Configuração importada com ${count} ${count === 1 ? 'pergunta' : 'perguntas'}. Revise e crie a sala quando quiser.`,
          );
        }}
      />

      <form onSubmit={handleSubmit} className="flex flex-col gap-10" noValidate>
        <PaperCard color="postit" tilt={-0.8}>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <label htmlFor={ids.roomName} className="flex flex-col gap-2 text-xl">
              Nome da sala
              <input
                id={ids.roomName}
                className={inputClass}
                value={draft.roomName}
                maxLength={LIMITS.roomNameMaxLength}
                placeholder="Churrasco do sábado"
                onChange={(event) => update({ roomName: event.target.value })}
              />
            </label>
            <label htmlFor={ids.hostName} className="flex flex-col gap-2 text-xl">
              Seu nome
              <input
                id={ids.hostName}
                className={inputClass}
                value={draft.hostName}
                maxLength={LIMITS.playerNameMaxLength}
                placeholder="João"
                autoComplete="given-name"
                onChange={(event) => update({ hostName: event.target.value })}
              />
            </label>
            <label htmlFor={ids.maxPlayers} className="flex flex-col gap-2 text-xl">
              Máximo de jogadores
              <input
                id={ids.maxPlayers}
                type="number"
                inputMode="numeric"
                min={LIMITS.minPlayers}
                max={LIMITS.maxPlayersCap}
                className={inputClass}
                value={draft.maxPlayers}
                onChange={(event) =>
                  update({
                    maxPlayers: Math.min(
                      LIMITS.maxPlayersCap,
                      Math.max(LIMITS.minPlayers, Number(event.target.value) || LIMITS.minPlayers),
                    ),
                  })
                }
              />
            </label>
            <TimeLimitField
              key={importCount}
              value={draft.answerTimeLimitSec}
              onChange={(answerTimeLimitSec) => update({ answerTimeLimitSec })}
              onValidityChange={setTimeValid}
              inputClass={inputClass}
            />
            <div className="flex flex-col justify-end gap-3 text-xl sm:col-span-2">
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-6 accent-crayon-green"
                  checked={draft.autoAdvance}
                  onChange={(event) => update({ autoAdvance: event.target.checked })}
                />
                Avançar sozinho quando todos responderem
              </label>
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-6 accent-crayon-green"
                  checked={draft.allowEditAnswer}
                  onChange={(event) => update({ allowEditAnswer: event.target.checked })}
                />
                Deixar trocar a resposta antes de fechar a pergunta
              </label>
            </div>
          </div>
        </PaperCard>

        <PaperCard color="white" tilt={0.6} tape="rgb(59 125 216 / 0.6)">
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="m-0 text-[clamp(28px,3.4vw,40px)]">Perguntas</h2>
              <span className="text-xl text-ink-soft">
                {filled.length} de {LIMITS.maxQuestions}
              </span>
            </div>

            <ol className="m-0 flex list-none flex-col gap-4 p-0">
              {draft.questions.map((text, index) => (
                <li key={index} className="flex flex-col gap-2">
                  <label htmlFor={`pergunta-${index}`} className="text-xl">
                    Pergunta {index + 1}
                  </label>
                  <div className="flex flex-wrap items-start gap-2">
                    <textarea
                      id={`pergunta-${index}`}
                      rows={2}
                      maxLength={LIMITS.questionMaxLength}
                      value={text}
                      placeholder="Qual seria o pior nome possível para um cachorro?"
                      onChange={(event) => setQuestion(index, event.target.value)}
                      className={`${inputClass} min-w-0 flex-1 basis-64 resize-y py-2 leading-snug`}
                    />
                    <div className="flex gap-2">
                      <IconButton
                        label={`Subir a pergunta ${index + 1}`}
                        disabled={index === 0}
                        onClick={() => moveQuestion(index, -1)}
                        path="M12 19V5M5 12l7-7 7 7"
                      />
                      <IconButton
                        label={`Descer a pergunta ${index + 1}`}
                        disabled={index === draft.questions.length - 1}
                        onClick={() => moveQuestion(index, 1)}
                        path="M12 5v14M5 12l7 7 7-7"
                      />
                      <IconButton
                        label={`Apagar a pergunta ${index + 1}`}
                        onClick={() => removeQuestion(index)}
                        path="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
                      />
                    </div>
                  </div>
                  <span className="self-end text-base text-ink-soft">
                    {[...text].length}/{LIMITS.questionMaxLength}
                  </span>
                </li>
              ))}
            </ol>

            <CrayonButton
              variant="white"
              className="self-start"
              disabled={draft.questions.length >= LIMITS.maxQuestions}
              onClick={() => update({ questions: [...draft.questions, ''] })}
            >
              + Adicionar pergunta
            </CrayonButton>
          </div>
        </PaperCard>

        {error && <ErrorText>{error}</ErrorText>}

        {conflict && (
          <PaperCard color="sky" tilt={0} tape={null}>
            <div className="flex flex-col gap-4">
              <p className="m-0 text-[22px] leading-snug">
                Já existe uma sala aberta neste computador. Você pode voltar para ela ou encerrá-la
                e criar esta no lugar.
              </p>
              <div className="flex flex-wrap gap-4">
                {hostStorage.get() && (
                  <CrayonButton variant="white" onClick={() => navigate('/host')}>
                    Voltar para a sala aberta
                  </CrayonButton>
                )}
                <CrayonButton variant="red" disabled={sending} onClick={() => void submit(true)}>
                  Encerrar e criar esta
                </CrayonButton>
              </div>
            </div>
          </PaperCard>
        )}

        <CrayonButton type="submit" variant="red" className="self-start" disabled={sending}>
          {sending
            ? 'Criando...'
            : `Criar sala com ${filled.length} ${filled.length === 1 ? 'pergunta' : 'perguntas'}`}
        </CrayonButton>
      </form>
    </main>
  );
}

function IconButton({
  label,
  path,
  onClick,
  disabled = false,
}: {
  label: string;
  path: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-12 items-center justify-center rounded-xl border-2 border-ink bg-white disabled:opacity-35"
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </button>
  );
}
