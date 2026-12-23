import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HAND_RESET_OPTIONS } from '../../../shared/game/cards';
import { LIMITS } from '../../../shared/game/limits';
import type { GameMode } from '../../../shared/game/types';
import type { RoomConfig } from '../../../shared/quizpack/quizpack';
import { ImportRoomDialog } from '../features/quizpack/RoomConfigDialogs';
import { TimeLimitField } from '../features/timer/TimeLimitField';
import { api } from '../session/api';
import { hostStorage } from '../session/storage';
import { CrayonButton } from '../ui/CrayonButton';
import { Logo } from '../ui/Logo';
import { ErrorText } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';
import { InfoTip } from '../ui/InfoTip';
import { MODE_LIST, MODES, ModeArt, modeFromSlug, RulesButton } from '../features/modes/modes';
import type { ReactNode } from 'react';

export const RESET_EACH_TOOLTIP =
  'Quando ativada, esta opção faz com que as cartas utilizadas ou mantidas na mão sejam descartadas ao final de cada pergunta e os jogadores recebam três novas cartas aleatórias. Quando desativada, as cartas permanecem na mão e novas cartas são adicionadas ao longo da partida.';

export const ANONYMOUS_TOOLTIP =
  'Durante a revelação e a votação, as respostas aparecem sem o nome de quem escreveu. Os autores só aparecem no resultado de cada pergunta, quando a votação dela termina.';

const VOTING_TIPS = {
  each: {
    likely: 'O resultado de cada situação aparece logo depois que todos escolherem.',
    other: 'Depois de cada pergunta, as respostas aparecem e todos votam antes da próxima.',
  },
  end: {
    likely: 'Todas as situações primeiro; os resultados aparecem no final, na ordem das perguntas.',
    other: 'Todas as perguntas primeiro; as votações acontecem no final, na ordem das perguntas.',
  },
} as const;

const RATING_TIPS = {
  normal: 'Cartas leves, para jogar com qualquer turma. Nenhuma carta +18 entra nesta modalidade.',
  adult:
    'Só para adultos: humor pesado, sexo, palavrões e assuntos sombrios, misturados com as cartas normais.',
} as const;

const RESET_LIMIT_TOOLTIP =
  'Reiniciar a mão troca todas as cartas por três novas. As cartas também acumulam: duas novas a cada pergunta.';

const RESET_LIMIT_LABELS = new Map<number | null, string>([
  [0, 'Nenhuma'],
  [1, '1 vez'],
  [2, '2 vezes'],
  [3, '3 vezes'],
  [null, 'Ilimitado'],
]);

interface Draft {
  mode: GameMode;
  roomName: string;
  hostName: string;
  maxPlayers: number;
  autoAdvance: boolean;
  allowEditAnswer: boolean;
  /** Segundos para responder; null é sem limite. */
  answerTimeLimitSec: number | null;
  votingTiming: 'end' | 'each';
  cardRating: 'normal' | 'adult';
  resetHandEachQuestion: boolean;
  handResetLimit: number | null;
  anonymousAnswers: boolean;
  questions: string[];
}

const DRAFT_KEY = 'qwf:draft';
const EMPTY_DRAFT: Draft = {
  mode: 'classic',
  roomName: '',
  hostName: '',
  maxPlayers: LIMITS.defaultMaxPlayers,
  autoAdvance: false,
  allowEditAnswer: false,
  answerTimeLimitSec: null,
  votingTiming: 'end',
  cardRating: 'normal',
  resetHandEachQuestion: false,
  handResetLimit: 1,
  anonymousAnswers: false,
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

function fromConfig(config: RoomConfig): Draft {
  return {
    mode: config.mode,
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
  const [params, setParams] = useSearchParams();
  const ids = {
    roomName: useId(),
    hostName: useId(),
    maxPlayers: useId(),
    resetLimit: useId(),
    resetEach: useId(),
  };
  // O modo vem do endereço (escolhido na tela inicial); sem ele, vale o do rascunho.
  const [draft, setDraft] = useState<Draft>(() => {
    const loaded = loadDraft();
    return { ...loaded, mode: modeFromSlug(params.get('modo')) ?? loaded.mode };
  });
  const mode = MODES[draft.mode];
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [sending, setSending] = useState(false);
  const [dialog, setDialog] = useState<'import' | null>(null);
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
  const chooseMode = (next: GameMode) => {
    update({ mode: next });
    setParams({ modo: MODES[next].slug }, { replace: true });
  };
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
      mode: draft.mode,
      roomName: draft.roomName,
      hostName: draft.hostName,
      questions: filled,
      settings: {
        maxPlayers: draft.maxPlayers,
        autoAdvance: draft.autoAdvance,
        allowEditAnswer: draft.allowEditAnswer,
        answerTimeLimitSec: draft.answerTimeLimitSec,
        votingTiming: draft.votingTiming,
        cardRating: draft.cardRating,
        resetHandEachQuestion: draft.resetHandEachQuestion,
        handResetLimit: draft.handResetLimit,
        anonymousAnswers: draft.anonymousAnswers,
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
      <header className="flex flex-col items-center gap-4">
        <Link to="/" aria-label="Voltar ao início" className="no-underline">
          <Logo size="clamp(30px, 6vw, 52px)" />
        </Link>
        <h1 className="m-0 text-[clamp(36px,5vw,56px)] leading-tight">
          Criar uma sala{' '}
          <span className="block text-[0.6em]" style={{ color: mode.accent }}>
            {mode.name}
          </span>
        </h1>
        <button
          type="button"
          onClick={() => {
            setNotice(null);
            setDialog('import');
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 text-lg text-ink transition-transform hover:-rotate-1"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 15V3m0 0L7 8m5-5 5 5M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
          </svg>
          Importar sala
        </button>
      </header>
      <p role="status" className="m-0 text-xl text-ink-green empty:hidden">
        {notice}
      </p>

      <ImportRoomDialog
        open={dialog === 'import'}
        hasData={hasData}
        onClose={() => setDialog(null)}
        onImport={(config) => {
          // Troca tudo de uma vez: ou o editor recebe a configuração inteira, ou nada muda.
          setDraft(fromConfig(config));
          setParams({ modo: MODES[config.mode].slug }, { replace: true });
          setImportCount((count) => count + 1);
          setTimeValid(true);
          setError(null);
          setConflict(false);
          setDialog(null);
          const count = config.questions.length;
          setNotice(
            `Configuração importada com ${count} ${count === 1 ? 'pergunta' : 'perguntas'}, no modo ${MODES[config.mode].name}. Revise e crie a sala quando quiser.`,
          );
        }}
      />

      <form onSubmit={handleSubmit} className="flex flex-col gap-10" noValidate>
        <fieldset className="m-0 flex flex-col items-center gap-4 border-0 p-0">
          <legend className="mb-3 p-0 text-[clamp(24px,2.6vw,30px)]">Modo de jogo</legend>
          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
            {MODE_LIST.map((item) => {
              const checked = item.id === draft.mode;
              return (
                <label
                  key={item.id}
                  className={`flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-[14px_18px_12px_16px] border-3 px-3 py-2 text-xl leading-tight transition-transform ${
                    checked
                      ? `border-ink ${item.paper} -rotate-1 shadow-sticker`
                      : 'border-ink-soft/50 bg-white/80 hover:border-ink'
                  }`}
                >
                  <input
                    type="radio"
                    name="modo"
                    value={item.id}
                    checked={checked}
                    onChange={() => chooseMode(item.id)}
                    className="sr-only"
                  />
                  <ModeArt mode={item.id} className="h-10 w-auto shrink-0" />
                  <span className="min-w-0">{item.name}</span>
                </label>
              );
            })}
          </div>
          <RulesButton mode={draft.mode} className="text-lg" />
        </fieldset>

        <PaperCard color="postit" tilt={-0.8}>
          <div className="flex flex-col gap-7">
            <h2 className="m-0 text-[clamp(28px,3.4vw,40px)] leading-tight">Sala</h2>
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
                        Math.max(
                          LIMITS.minPlayers,
                          Number(event.target.value) || LIMITS.minPlayers,
                        ),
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
            </div>

            <div className="flex flex-col items-center gap-2 text-xl">
              <Check
                checked={draft.autoAdvance}
                onChange={(autoAdvance) => update({ autoAdvance })}
              >
                Avançar sozinho quando todos responderem
              </Check>
              <Check
                checked={draft.allowEditAnswer}
                onChange={(allowEditAnswer) => update({ allowEditAnswer })}
              >
                {draft.mode === 'likely'
                  ? 'Deixar trocar a escolha antes de fechar a pergunta'
                  : draft.mode === 'cards'
                    ? 'Deixar trocar a carta antes de fechar a pergunta'
                    : 'Deixar trocar a resposta antes de fechar a pergunta'}
              </Check>
              {draft.mode === 'classic' && (
                <Check
                  checked={draft.anonymousAnswers}
                  onChange={(anonymousAnswers) => update({ anonymousAnswers })}
                  tip={
                    <InfoTip
                      label="Como funcionam as respostas anônimas"
                      text={ANONYMOUS_TOOLTIP}
                    />
                  }
                >
                  Respostas anônimas
                </Check>
              )}
            </div>

            <fieldset className="m-0 flex flex-col items-center gap-2 border-0 p-0 text-xl">
              <legend className="mb-2 p-0">
                <span className="inline-flex items-center gap-2">
                  {draft.mode === 'likely' ? 'Quando mostrar o resultado' : 'Quando votar'}
                  <InfoTip
                    label="Como funciona o momento da votação"
                    text={
                      VOTING_TIPS[draft.votingTiming][draft.mode === 'likely' ? 'likely' : 'other']
                    }
                  />
                </span>
              </legend>
              <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
                {(
                  [
                    ['end', 'Votação somente no final'],
                    ['each', 'Votação a cada pergunta'],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex min-h-11 items-center gap-3">
                    <input
                      type="radio"
                      name="votacao"
                      className="size-6 accent-crayon-green"
                      checked={draft.votingTiming === value}
                      onChange={() => update({ votingTiming: value })}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </PaperCard>

        {draft.mode === 'cards' && (
          <PaperCard color="white" tilt={0.4} tape={mode.tape}>
            <div className="flex flex-col items-center gap-6">
              <h2 className="m-0 text-[clamp(28px,3.4vw,40px)]">Cartas de resposta</h2>

              <fieldset className="m-0 flex flex-col items-center gap-2 border-0 p-0 text-xl">
                <legend className="mb-2 p-0">
                  <span className="inline-flex items-center gap-2">
                    Modalidade das cartas
                    <InfoTip
                      label="Como funciona a modalidade das cartas"
                      text={RATING_TIPS[draft.cardRating]}
                    />
                  </span>
                </legend>
                <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
                  {(
                    [
                      ['normal', 'Normal'],
                      ['adult', '+18'],
                    ] as const
                  ).map(([value, label]) => (
                    <label key={value} className="flex min-h-11 items-center gap-3">
                      <input
                        type="radio"
                        name="modalidade"
                        className="size-6 accent-crayon-green"
                        checked={draft.cardRating === value}
                        onChange={() => update({ cardRating: value })}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="text-xl">
                <Check
                  id={ids.resetEach}
                  checked={draft.resetHandEachQuestion}
                  onChange={(resetHandEachQuestion) => update({ resetHandEachQuestion })}
                  tip={
                    <InfoTip
                      label="Como funciona reiniciar as cartas a cada pergunta"
                      text={RESET_EACH_TOOLTIP}
                    />
                  }
                >
                  Reiniciar cartas de resposta a cada pergunta
                </Check>
              </div>

              {!draft.resetHandEachQuestion && (
                <div className="flex w-full max-w-sm flex-col items-center gap-2 text-xl">
                  <span className="inline-flex items-center gap-2">
                    <label htmlFor={ids.resetLimit}>
                      Quantas vezes cada jogador pode reiniciar a mão
                    </label>
                    <InfoTip label="Como funciona reiniciar a mão" text={RESET_LIMIT_TOOLTIP} />
                  </span>
                  <select
                    id={ids.resetLimit}
                    className={inputClass}
                    value={
                      draft.handResetLimit === null ? 'ilimitado' : String(draft.handResetLimit)
                    }
                    onChange={(event) =>
                      update({
                        handResetLimit:
                          event.target.value === 'ilimitado' ? null : Number(event.target.value),
                      })
                    }
                  >
                    {HAND_RESET_OPTIONS.map((option) => (
                      <option
                        key={String(option)}
                        value={option === null ? 'ilimitado' : String(option)}
                      >
                        {RESET_LIMIT_LABELS.get(option)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </PaperCard>
        )}

        <PaperCard color="white" tilt={0.6} tape="rgb(59 125 216 / 0.6)">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col items-center gap-1">
              <h2 className="m-0 text-[clamp(28px,3.4vw,40px)] leading-tight">
                {draft.mode === 'likely' ? 'Situações' : 'Perguntas'}
              </h2>
              <span className="text-xl text-ink-soft">
                {filled.length} de {LIMITS.maxQuestions}
              </span>
            </div>

            <ol className="m-0 flex list-none flex-col gap-5 p-0">
              {draft.questions.map((text, index) => (
                <li key={index} className="flex flex-col gap-2">
                  <label htmlFor={`pergunta-${index}`} className="text-xl">
                    Pergunta {index + 1}
                  </label>
                  <textarea
                    id={`pergunta-${index}`}
                    rows={2}
                    maxLength={LIMITS.questionMaxLength}
                    value={text}
                    placeholder={mode.placeholder}
                    onChange={(event) => setQuestion(index, event.target.value)}
                    className={`${inputClass} resize-y py-2 leading-snug`}
                  />
                  <div className="flex items-center justify-center gap-2">
                    <span className="min-w-[4.5em] text-base text-ink-soft">
                      {[...text].length}/{LIMITS.questionMaxLength}
                    </span>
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
                </li>
              ))}
            </ol>

            <CrayonButton
              variant="white"
              className="self-center"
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
            <div className="flex flex-col items-center gap-4">
              <p className="m-0 text-[22px] leading-snug">
                Já existe uma sala aberta neste computador. Você pode voltar para ela ou encerrá-la
                e criar esta no lugar.
              </p>
              <div className="flex flex-wrap justify-center gap-4">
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

        <CrayonButton type="submit" variant="red" className="self-center" disabled={sending}>
          {sending
            ? 'Criando...'
            : `Criar sala com ${filled.length} ${filled.length === 1 ? 'pergunta' : 'perguntas'}`}
        </CrayonButton>
      </form>
    </main>
  );
}

/** Caixa de marcar com o texto ao lado e, se houver, a dica "i". */
function Check({
  checked,
  onChange,
  children,
  tip,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  tip?: ReactNode;
  id?: string;
}) {
  return (
    <span className="inline-flex items-center justify-center gap-2">
      <label htmlFor={id} className="flex min-h-11 items-center gap-3">
        <input
          id={id}
          type="checkbox"
          className="size-6 shrink-0 accent-crayon-green"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        {children}
      </label>
      {tip}
    </span>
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
