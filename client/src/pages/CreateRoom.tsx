import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HAND_RESET_OPTIONS } from '../../../shared/game/cards';
import { LIMITS } from '../../../shared/game/limits';
import { kindForMode } from '../../../shared/game/machine';
import type {
  ContentRating,
  GameMode,
  QuestionKind,
  PackId,
  ShuffleOrder,
  ThemeId,
} from '../../../shared/game/types';
import type { RoomConfig } from '../../../shared/quizpack/quizpack';
import type { BankQuestion } from '../../../shared/questions/catalog';
import { planTrim } from '../../../shared/questions/target';
import { CompleteDialog } from '../features/questions/CompleteDialog';
import { NewQuestionButton } from '../features/questions/NewQuestionButton';
import { QuestionBankDialog } from '../features/questions/QuestionBankDialog';
import { ImportRoomDialog } from '../features/quizpack/RoomConfigDialogs';
import {
  ChoiceSetting,
  DependentSetting,
  FieldSetting,
  SettingGroup,
  ToggleSetting,
} from '../features/settings/SettingParts';
import { TIPS } from '../features/settings/tips';
import { TimeLimitField } from '../features/timer/TimeLimitField';
import { api } from '../session/api';
import { hostStorage } from '../session/storage';
import { CrayonButton } from '../ui/CrayonButton';
import { InfoTip } from '../ui/InfoTip';
import { Logo } from '../ui/Logo';
import { ErrorText } from '../ui/Notice';
import { PaperCard } from '../ui/PaperCard';
import { PaperDialog } from '../ui/PaperDialog';
import {
  KINDS,
  KindTag,
  MODE_LIST,
  MODES,
  ModeArt,
  modeFromSlug,
  RatingTag,
  RulesButton,
} from '../features/modes/modes';
import { ThemePicker } from '../features/themes/ThemePicker';
import { PackChips } from '../features/questions/PackChips';
import { rememberHostName } from '../features/quick/QuickMatch';
import { lastTheme, useTheme } from '../features/themes/theme';

const SHUFFLE_LABELS: Array<[ShuffleOrder, string]> = [
  ['off', 'Na ordem da lista'],
  ['bank', 'Embaralhar só as do banco'],
  ['all', 'Embaralhar todas'],
];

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
  anonymousVotes: boolean;
  allowSelfVote: boolean;
  allowOwnAnswerVote: boolean;
  shuffleOrder: ShuffleOrder;
  questionTarget: number | null;
  theme: ThemeId;
  hostPlays: boolean;
  packs: PackId[];
  questions: DraftQuestion[];
}

/** Uma pergunta no editor; `key` só identifica a linha na tela. */
interface DraftQuestion {
  key: string;
  text: string;
  kind: QuestionKind;
  rating: ContentRating;
  /** Veio do banco: o texto, o tipo e a classificação ficam travados. */
  bankId?: string;
}

let nextKey = 0;
const newKey = () => `p${Date.now().toString(36)}${(nextKey += 1)}`;

/** Tipos de pergunta que o modo aceita: o do modo, ou os três no Personalizado. */
function kindsOf(mode: GameMode): QuestionKind[] {
  const fixed = kindForMode(mode);
  return fixed ? [fixed] : ['write', 'cards', 'vote'];
}

function blankQuestion(kind: QuestionKind): DraftQuestion {
  return { key: newKey(), text: '', kind, rating: 'normal' };
}

const isFilled = (question: DraftQuestion) => question.text.trim() !== '';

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
  anonymousVotes: false,
  allowSelfVote: true,
  allowOwnAnswerVote: false,
  shuffleOrder: 'off',
  questionTarget: null,
  theme: 'notebook',
  hostPlays: false,
  packs: [],
  questions: [],
};

/** O rascunho fica guardado no navegador, para não perder as perguntas ao recarregar. */
function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return { ...EMPTY_DRAFT, theme: lastTheme() };
    const saved = JSON.parse(raw) as Partial<Draft> & { questions?: unknown[] };
    const draft = { ...EMPTY_DRAFT, theme: lastTheme(), ...saved } as Draft;
    // Rascunhos de versões anteriores guardavam só os textos.
    const kind = kindForMode(draft.mode) ?? 'write';
    draft.questions = (saved.questions ?? []).map((item) =>
      typeof item === 'string'
        ? { key: newKey(), text: item, kind, rating: 'normal' }
        : { ...(item as DraftQuestion), key: newKey() },
    );
    return draft;
  } catch {
    return EMPTY_DRAFT;
  }
}

function fromConfig(config: RoomConfig): Draft {
  const questions = config.questions.map((question) => ({ ...question, key: newKey() }));
  return {
    mode: config.mode,
    roomName: config.name,
    hostName: config.hostName,
    ...config.settings,
    questions:
      questions.length > 0 ? questions : [blankQuestion(kindForMode(config.mode) ?? 'write')],
  };
}

/** Rascunho do modo novo: as configurações continuam, a lista de perguntas recomeça. */
function withMode(draft: Draft, mode: GameMode): Draft {
  return { ...draft, mode, questions: [blankQuestion(kindsOf(mode)[0]!)] };
}

const inputClass =
  'min-h-13 w-full rounded-[12px_16px_10px_14px] border-3 border-ink bg-white px-4 text-[22px] text-ink';

/** Pedido de diminuir a quantidade que tiraria perguntas escritas à mão (precisa confirmar). */
interface PendingTrim {
  target: number;
  removedBank: number;
  removedManual: string[];
}

export function CreateRoom() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const ids = {
    roomName: useId(),
    hostName: useId(),
    maxPlayers: useId(),
    resetLimit: useId(),
    target: useId(),
    shuffle: useId(),
  };
  // O modo vem do endereço (escolhido na tela inicial). Se o rascunho guardado é de outro
  // modo e já tem perguntas, nada é apagado sem perguntar: a troca fica pendente.
  const [initial] = useState(() => {
    const loaded = loadDraft();
    const chosen = modeFromSlug(params.get('modo')) ?? loaded.mode;
    const hasQuestions = loaded.questions.some(isFilled);
    if (chosen !== loaded.mode && hasQuestions) {
      return { draft: loaded, pending: chosen as GameMode | null };
    }
    const draft = chosen !== loaded.mode ? withMode(loaded, chosen) : loaded;
    return {
      draft:
        draft.questions.length > 0
          ? draft
          : { ...draft, questions: [blankQuestion(kindsOf(draft.mode)[0]!)] },
      pending: null,
    };
  });
  const [draft, setDraft] = useState<Draft>(initial.draft);
  // A página já mostra o tema escolhido, para ver como a partida vai ficar.
  useTheme(draft.theme);
  const [pendingMode, setPendingMode] = useState<GameMode | null>(initial.pending);
  const [pendingTrim, setPendingTrim] = useState<PendingTrim | null>(null);
  const mode = MODES[draft.mode];
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [sending, setSending] = useState(false);
  const [dialog, setDialog] = useState<'import' | 'bank' | 'complete' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [timeValid, setTimeValid] = useState(true);
  // Muda quando um arquivo é importado, para o campo de tempo recomeçar com o valor novo.
  const [importCount, setImportCount] = useState(0);
  // O campo da quantidade guarda o que está sendo digitado; a meta só muda ao confirmar
  // (Enter ou sair do campo), para "10" não virar "1" no meio da digitação.
  const [targetText, setTargetText] = useState(
    initial.draft.questionTarget === null ? '' : String(initial.draft.questionTarget),
  );

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Sem armazenamento: o rascunho só vive enquanto a página estiver aberta.
    }
  }, [draft]);

  const filled = draft.questions.filter(isFilled);
  const hasData = filled.length > 0 || draft.roomName.trim() !== '' || draft.hostName.trim() !== '';
  const kinds = kindsOf(draft.mode);
  const bankIds = new Set(
    draft.questions.flatMap((question) => (question.bankId ? [question.bankId] : [])),
  );
  // Opções de um tipo só aparecem quando a sala tem (ou pode ter, nos modos fixos) esse tipo.
  const hasKind = (kind: QuestionKind) =>
    kinds.includes(kind) &&
    (draft.mode !== 'custom' || draft.questions.some((question) => question.kind === kind));
  const target = draft.questionTarget;
  // A lista nunca passa do limite do jogo nem da quantidade desejada.
  const limit = Math.min(LIMITS.maxQuestions, target ?? LIMITS.maxQuestions);
  const full = draft.questions.length >= limit;
  const bankFull = filled.length >= limit;
  const update = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));

  /** Troca de modo: sem perguntas, na hora; com perguntas, só depois de confirmar. */
  const requestMode = (next: GameMode) => {
    if (next === draft.mode) return;
    if (filled.length === 0) applyMode(next);
    else setPendingMode(next);
  };
  const applyMode = (next: GameMode) => {
    setDraft((current) => withMode(current, next));
    setParams({ modo: MODES[next].slug }, { replace: true });
    setDialog(null);
    setPendingMode(null);
    setError(null);
    setNotice(null);
  };
  const cancelMode = () => {
    setPendingMode(null);
    // O endereço volta a mostrar o modo que continua valendo.
    setParams({ modo: MODES[draft.mode].slug }, { replace: true });
  };

  /** Confirma a quantidade digitada; diminuir pode tirar perguntas (com aviso). */
  const commitTarget = () => {
    const text = targetText.trim();
    const next =
      text === ''
        ? null
        : Math.min(LIMITS.maxQuestions, Math.max(1, Math.round(Number(text)) || 1));
    setTargetText(next === null ? '' : String(next));
    if (next === target) return;
    if (next === null || filled.length <= next) {
      // Linhas em branco além da meta também saem (as preenchidas ficam todas).
      let blanks = (next ?? Infinity) - filled.length;
      const questions = draft.questions.filter((question) => isFilled(question) || blanks-- > 0);
      update({ questionTarget: next, questions });
      return;
    }
    const plan = planTrim(filled, next);
    if (plan.removedManual.length > 0) {
      setPendingTrim({
        target: next,
        removedBank: plan.removedBank.length,
        removedManual: plan.removedManual.map((question) => question.text),
      });
      return;
    }
    applyTrim(next);
  };
  const applyTrim = (next: number) => {
    const plan = planTrim(filled, next);
    update({
      questionTarget: next,
      questions: plan.keep.length > 0 ? plan.keep : [blankQuestion(kinds[0]!)],
    });
    setPendingTrim(null);
    const removed = plan.removedBank.length + plan.removedManual.length;
    setNotice(
      `${removed} ${removed === 1 ? 'pergunta saiu' : 'perguntas saíram'} da lista para ficar com ${next}.`,
    );
  };
  const cancelTrim = () => {
    setPendingTrim(null);
    setTargetText(target === null ? '' : String(target));
  };

  const patchQuestion = (index: number, patch: Partial<DraftQuestion>) =>
    update({
      questions: draft.questions.map((item, i) =>
        // Perguntas do banco não mudam: só a ordem e a presença na lista.
        i !== index || item.bankId ? item : { ...item, ...patch },
      ),
    });
  const addFromBank = (list: BankQuestion[]) =>
    setDraft((current) => {
      const kept = current.questions.filter(isFilled);
      const added = list
        .filter((question) => !kept.some((item) => item.bankId === question.id))
        .map((question) => ({
          key: newKey(),
          text: question.text,
          kind: question.kind,
          rating: question.rating,
          bankId: question.id,
        }));
      const cap = Math.min(LIMITS.maxQuestions, current.questionTarget ?? LIMITS.maxQuestions);
      return { ...current, questions: [...kept, ...added].slice(0, cap) };
    });
  const moveQuestion = (index: number, offset: number) => {
    const to = index + offset;
    if (to < 0 || to >= draft.questions.length) return;
    const questions = [...draft.questions];
    [questions[index], questions[to]] = [questions[to]!, questions[index]!];
    update({ questions });
  };
  const removeQuestion = (index: number) =>
    update({
      questions:
        draft.questions.length === 1
          ? [blankQuestion(kinds[0]!)]
          : draft.questions.filter((_, i) => i !== index),
    });

  async function submit(replace: boolean) {
    setError(null);
    if (!draft.roomName.trim()) return setError('Dê um nome para a sala.');
    if (!draft.hostName.trim()) return setError('Diga o seu nome.');
    if (filled.length === 0) return setError('Escreva pelo menos uma pergunta.');
    if (!timeValid) return setError('Confira o tempo para responder.');
    if (target !== null && filled.length > target) {
      return setError(`A lista tem mais perguntas do que a quantidade desejada (${target}).`);
    }

    setSending(true);
    const result = await api.createRoom({
      mode: draft.mode,
      roomName: draft.roomName,
      hostName: draft.hostName,
      questions: filled.map(({ text, kind, rating, bankId }) => ({
        text,
        kind,
        rating,
        ...(bankId ? { bankId } : {}),
      })),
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
        anonymousVotes: draft.anonymousVotes,
        allowSelfVote: draft.allowSelfVote,
        allowOwnAnswerVote: draft.allowOwnAnswerVote,
        shuffleOrder: draft.shuffleOrder,
        questionTarget: draft.questionTarget,
        theme: draft.theme,
        hostPlays: draft.hostPlays,
        packs: draft.packs,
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
    rememberHostName(draft.hostName);
    localStorage.removeItem(DRAFT_KEY);
    navigate('/host');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(false);
  }

  const settingGroups: ReactNode[] = [
    <SettingGroup key="sala" title="Sala" color="postit" icon={<HouseIcon />} narrowTiles>
      <FieldSetting label="Nome da sala" tip={TIPS.roomName} htmlFor={ids.roomName} wide>
        <input
          id={ids.roomName}
          className={inputClass}
          value={draft.roomName}
          maxLength={LIMITS.roomNameMaxLength}
          placeholder="Churrasco do sábado"
          onChange={(event) => update({ roomName: event.target.value })}
        />
      </FieldSetting>
      <FieldSetting label="Seu nome" tip={TIPS.hostName} htmlFor={ids.hostName}>
        <input
          id={ids.hostName}
          className={inputClass}
          value={draft.hostName}
          maxLength={LIMITS.playerNameMaxLength}
          placeholder="João"
          autoComplete="given-name"
          onChange={(event) => update({ hostName: event.target.value })}
        />
      </FieldSetting>
      <ToggleSetting
        label="Eu também vou jogar"
        tip={TIPS.hostPlays}
        checked={draft.hostPlays}
        onChange={(hostPlays) => update({ hostPlays })}
      />
      <FieldSetting label="Máximo de jogadores" tip={TIPS.maxPlayers} htmlFor={ids.maxPlayers}>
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
      </FieldSetting>
    </SettingGroup>,

    <SettingGroup key="respostas" title="Respostas" icon={<PencilIcon />}>
      <div className="flex min-w-0 flex-col items-center gap-2 rounded-[12px_16px_10px_14px] border-2 border-ink/15 bg-white/75 px-4 py-3 text-[clamp(18px,1.7vw,20px)]">
        <TimeLimitField
          key={importCount}
          value={draft.answerTimeLimitSec}
          onChange={(answerTimeLimitSec) => update({ answerTimeLimitSec })}
          onValidityChange={setTimeValid}
          inputClass={inputClass}
          tip={<InfoTip label="Sobre a opção: tempo para responder" text={TIPS.timeLimit} />}
        />
      </div>
      <ToggleSetting
        label="Avançar sozinho quando todos responderem"
        tip={TIPS.autoAdvance}
        tipLabel="Sobre a opção: avançar sozinho"
        checked={draft.autoAdvance}
        onChange={(autoAdvance) => update({ autoAdvance })}
      />
      <ToggleSetting
        label={
          draft.mode === 'likely'
            ? 'Deixar trocar a escolha antes de fechar a pergunta'
            : draft.mode === 'cards'
              ? 'Deixar trocar a carta antes de fechar a pergunta'
              : 'Deixar trocar a resposta antes de fechar a pergunta'
        }
        tip={TIPS.allowEditAnswer}
        tipLabel="Sobre a opção: deixar trocar antes de fechar"
        checked={draft.allowEditAnswer}
        onChange={(allowEditAnswer) => update({ allowEditAnswer })}
      />
      {hasKind('write') && (
        <ToggleSetting
          label="Respostas anônimas"
          tip={TIPS.anonymousAnswers}
          tipLabel="Como funcionam as respostas anônimas"
          checked={draft.anonymousAnswers}
          onChange={(anonymousAnswers) => update({ anonymousAnswers })}
        />
      )}
    </SettingGroup>,

    <SettingGroup key="votacao" title="Votação" color="sky" icon={<BallotIcon />}>
      <ChoiceSetting
        label={draft.mode === 'likely' ? 'Quando mostrar o resultado' : 'Quando votar'}
        tip={TIPS.votingTiming[draft.votingTiming][draft.mode === 'likely' ? 'likely' : 'other']}
        tipLabel="Como funciona o momento da votação"
        name="votacao"
        value={draft.votingTiming}
        options={[
          ['end', 'Votação somente no final'],
          ['each', 'Votação a cada pergunta'],
        ]}
        onChange={(votingTiming) => update({ votingTiming })}
      />
      <ToggleSetting
        label="Votação anônima"
        tip={TIPS.anonymousVotes}
        tipLabel="Como funciona a votação anônima"
        checked={draft.anonymousVotes}
        onChange={(anonymousVotes) => update({ anonymousVotes })}
      />
      {hasKind('vote') && (
        <ToggleSetting
          label="Permitir votar em si mesmo"
          tip={TIPS.selfVote}
          tipLabel="Como funciona votar em si mesmo"
          checked={draft.allowSelfVote}
          onChange={(allowSelfVote) => update({ allowSelfVote })}
        />
      )}
      {(hasKind('write') || hasKind('cards')) && (
        <ToggleSetting
          label="Permitir votar na própria resposta"
          tip={TIPS.ownAnswer}
          tipLabel="Como funciona votar na própria resposta"
          checked={draft.allowOwnAnswerVote}
          onChange={(allowOwnAnswerVote) => update({ allowOwnAnswerVote })}
        />
      )}
    </SettingGroup>,
  ];
  if (hasKind('cards')) {
    settingGroups.push(
      <SettingGroup key="cartas" title="Cartas de resposta" color="purple" icon={<CardsIcon />}>
        <ChoiceSetting
          label="Modalidade das cartas"
          tip={TIPS.cardRating[draft.cardRating]}
          tipLabel="Como funciona a modalidade das cartas"
          name="modalidade"
          value={draft.cardRating}
          options={[
            ['normal', 'Normal'],
            ['adult', '+18'],
          ]}
          onChange={(cardRating) => update({ cardRating })}
        />
        <ToggleSetting
          label="Reiniciar cartas de resposta a cada pergunta"
          tip={TIPS.resetEach}
          tipLabel="Como funciona reiniciar as cartas a cada pergunta"
          checked={draft.resetHandEachQuestion}
          onChange={(resetHandEachQuestion) => update({ resetHandEachQuestion })}
        >
          {!draft.resetHandEachQuestion && (
            <DependentSetting>
              <span className="inline-flex items-center justify-center gap-2">
                <label htmlFor={ids.resetLimit}>
                  Quantas vezes cada jogador pode reiniciar a mão
                </label>
                <InfoTip label="Como funciona reiniciar a mão" text={TIPS.resetLimit} />
              </span>
              <select
                id={ids.resetLimit}
                className={`${inputClass} max-w-xs`}
                value={draft.handResetLimit === null ? 'ilimitado' : String(draft.handResetLimit)}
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
            </DependentSetting>
          )}
        </ToggleSetting>
      </SettingGroup>,
    );
  }
  // Com um número ímpar de grupos, o último ocupa a linha inteira.
  const groups = settingGroups.map((group, index) =>
    settingGroups.length % 2 === 1 && index === settingGroups.length - 1 ? (
      <div key="ultimo" className="flex flex-col lg:col-span-2">
        {group}
      </div>
    ) : (
      group
    ),
  );

  return (
    <main className="paper-margin mx-auto flex min-h-dvh max-w-6xl flex-col gap-8 px-[var(--margin-x)] pt-10 pb-16">
      <header className="flex flex-col items-center gap-4">
        <Link
          to="/"
          aria-label="Voltar ao início"
          className="inline-flex min-h-11 items-center no-underline"
        >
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
          setTargetText(
            config.settings.questionTarget === null ? '' : String(config.settings.questionTarget),
          );
          setParams({ modo: MODES[config.mode].slug }, { replace: true });
          setImportCount((count) => count + 1);
          setTimeValid(true);
          setError(null);
          setConflict(false);
          setDialog(null);
          setPendingMode(null);
          const count = config.questions.length;
          setNotice(
            `Configuração importada com ${count} ${count === 1 ? 'pergunta' : 'perguntas'}, no modo ${MODES[config.mode].name}. Revise e crie a sala quando quiser.`,
          );
        }}
      />

      <PaperDialog
        open={pendingMode !== null}
        title="Deseja realmente mudar o modo de jogo?"
        onClose={cancelMode}
        actions={
          <>
            <CrayonButton variant="white" onClick={cancelMode}>
              Cancelar
            </CrayonButton>
            <CrayonButton
              variant="red"
              onClick={() => pendingMode !== null && applyMode(pendingMode)}
            >
              Mudar de modo
            </CrayonButton>
          </>
        }
      >
        <p className="m-0">
          Você já possui perguntas cadastradas nesta partida. Ao mudar o modo de jogo, as perguntas
          atuais serão removidas da montagem da sala e a lista será reiniciada para o novo modo.
        </p>
        {pendingMode !== null && (
          <p className="m-0 text-ink-soft">
            De <strong className="font-normal text-ink">{MODES[draft.mode].name}</strong> para{' '}
            <strong className="font-normal text-ink">{MODES[pendingMode].name}</strong>:{' '}
            {filled.length}{' '}
            {filled.length === 1 ? 'pergunta será removida' : 'perguntas serão removidas'}. As
            outras configurações continuam como estão.
          </p>
        )}
      </PaperDialog>

      <PaperDialog
        open={pendingTrim !== null}
        title={`Diminuir para ${pendingTrim?.target ?? ''} ${pendingTrim?.target === 1 ? 'pergunta' : 'perguntas'}?`}
        onClose={cancelTrim}
        actions={
          <>
            <CrayonButton variant="white" onClick={cancelTrim}>
              Cancelar
            </CrayonButton>
            <CrayonButton
              variant="red"
              onClick={() => pendingTrim !== null && applyTrim(pendingTrim.target)}
            >
              Ajustar a lista
            </CrayonButton>
          </>
        }
      >
        {pendingTrim !== null && (
          <>
            <p className="m-0">
              A lista tem {filled.length} perguntas e a nova quantidade é {pendingTrim.target}.
              Primeiro saem as perguntas do banco
              {pendingTrim.removedBank > 0 ? ` (${pendingTrim.removedBank})` : ''}; como ainda
              sobram, também saem as últimas{' '}
              {pendingTrim.removedManual.length === 1
                ? 'pergunta escrita por você'
                : `${pendingTrim.removedManual.length} perguntas escritas por você`}
              :
            </p>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {pendingTrim.removedManual.map((text) => (
                <li
                  key={text}
                  className="rounded-[12px_16px_10px_14px] border-2 border-dashed border-crayon-red/60 bg-white px-4 py-2"
                >
                  “{text}”
                </li>
              ))}
            </ul>
          </>
        )}
      </PaperDialog>

      <form onSubmit={handleSubmit} className="flex flex-col gap-10" noValidate>
        <fieldset className="m-0 flex flex-col items-center gap-4 border-0 p-0">
          <legend className="mb-3 p-0 text-[clamp(24px,2.6vw,30px)]">Modo de jogo</legend>
          <div className="grid w-full max-w-4xl grid-cols-2 gap-3 md:grid-cols-4">
            {MODE_LIST.map((item) => {
              const checked = item.id === draft.mode;
              return (
                <label
                  key={item.id}
                  className={`flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-[14px_18px_12px_16px] border-3 px-3 py-2 text-xl leading-tight transition-transform has-focus-visible:outline-3 has-focus-visible:outline-crayon-blue ${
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
                    onChange={() => requestMode(item.id)}
                    className="sr-only"
                  />
                  <ModeArt mode={item.id} className="h-9 w-auto shrink-0" />
                  <span className="min-w-0 text-balance">{item.name}</span>
                </label>
              );
            })}
          </div>
          <RulesButton mode={draft.mode} className="text-lg" settings={draft} />
        </fieldset>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">{groups}</div>

        <SettingGroup title="Aparência" color="white" icon={<PaletteIcon />}>
          <ThemePicker
            value={draft.theme}
            onChange={(theme) => update({ theme })}
            tip={TIPS.theme}
          />
        </SettingGroup>

        <PaperCard color="white" tilt={0.3} tape="rgb(59 125 216 / 0.6)">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col items-center gap-1">
              <h2 className="m-0 text-[clamp(28px,3.4vw,40px)] leading-tight">
                {draft.mode === 'likely' ? 'Situações' : 'Perguntas'}
              </h2>
              <span role="status" className="text-xl text-ink-soft">
                {filled.length}{' '}
                {target !== null ? `de ${target} desejadas` : `de ${LIMITS.maxQuestions}`}
              </span>
            </div>

            <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldSetting
                label="Quantidade desejada"
                tip={TIPS.target}
                tipLabel="Como funciona a quantidade desejada"
                htmlFor={ids.target}
              >
                <input
                  id={ids.target}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={LIMITS.maxQuestions}
                  placeholder="Sem meta"
                  className={`${inputClass} max-w-[9em]`}
                  value={targetText}
                  onChange={(event) => setTargetText(event.target.value)}
                  onBlur={commitTarget}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      commitTarget();
                    }
                  }}
                />
              </FieldSetting>
              <FieldSetting
                label="Ordem das perguntas"
                tip={TIPS.shuffle}
                tipLabel="Como funciona embaralhar as perguntas"
                htmlFor={ids.shuffle}
              >
                <select
                  id={ids.shuffle}
                  className={inputClass}
                  value={draft.shuffleOrder}
                  onChange={(event) => update({ shuffleOrder: event.target.value as ShuffleOrder })}
                >
                  {SHUFFLE_LABELS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </FieldSetting>
            </div>

            <PackChips
              value={draft.packs}
              onChange={(packs) => update({ packs })}
              tip={TIPS.packs}
              className="text-[clamp(18px,1.7vw,20px)]"
            />
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setDialog('bank')}
                className="inline-flex min-h-13 items-center gap-2 rounded-[14px_18px_12px_16px] border-3 border-ink bg-postit px-5 text-[22px] shadow-sticker transition-transform hover:rotate-1"
              >
                <BookIcon />
                Banco de perguntas
              </button>
              <button
                type="button"
                onClick={() => setDialog('complete')}
                disabled={target === null || bankFull}
                title={
                  target === null
                    ? 'Defina a quantidade desejada para completar com o banco.'
                    : undefined
                }
                className="inline-flex min-h-13 items-center gap-2 rounded-[14px_18px_12px_16px] border-3 border-ink bg-sky px-5 text-[22px] shadow-sticker transition-transform hover:-rotate-1 disabled:opacity-40 disabled:shadow-none"
              >
                <DiceIcon />
                Completar com o banco
              </button>
            </div>
            {target !== null && filled.length < target && (
              <p className="m-0 text-lg text-ink-soft">
                Faltam {target - filled.length} para chegar a {target}. Se criar a sala agora, ela
                começa com {filled.length}.
              </p>
            )}
            {target !== null && filled.length >= target && (
              <p className="m-0 text-lg text-ink-soft">
                A lista chegou à quantidade desejada. Para adicionar mais, aumente a quantidade.
              </p>
            )}

            <ol className="m-0 flex list-none flex-col gap-4 p-0">
              {draft.questions.map((question, index) => (
                <QuestionRow
                  key={question.key}
                  question={question}
                  index={index}
                  count={draft.questions.length}
                  custom={draft.mode === 'custom'}
                  kinds={kinds}
                  onPatch={(patch) => patchQuestion(index, patch)}
                  onMove={(offset) => moveQuestion(index, offset)}
                  onRemove={() => removeQuestion(index)}
                />
              ))}
            </ol>

            <div className="flex justify-center">
              <NewQuestionButton
                kinds={kinds}
                disabled={full}
                onAdd={(kind) => update({ questions: [...draft.questions, blankQuestion(kind)] })}
              />
            </div>
          </div>
        </PaperCard>

        {dialog === 'bank' && (
          <QuestionBankDialog
            open
            onClose={() => setDialog(null)}
            kinds={kinds}
            selected={bankIds}
            full={bankFull}
            onAdd={(question) => addFromBank([question])}
            packs={draft.packs}
            onPacksChange={(packs) => update({ packs })}
            onRemove={(bankId) => {
              const questions = draft.questions.filter((question) => question.bankId !== bankId);
              // A lista nunca fica vazia: sobra um campo em branco para escrever.
              update({ questions: questions.length > 0 ? questions : [blankQuestion(kinds[0]!)] });
            }}
          />
        )}
        {dialog === 'complete' && (
          <CompleteDialog
            open
            onClose={() => setDialog(null)}
            kinds={kinds}
            current={filled.length}
            target={target ?? filled.length}
            selected={bankIds}
            packs={draft.packs}
            onPacksChange={(packs) => update({ packs })}
            onComplete={(list) => {
              addFromBank(list);
              setDialog(null);
              setNotice(
                `${list.length} ${list.length === 1 ? 'pergunta do banco adicionada' : 'perguntas do banco adicionadas'}. Confira a lista antes de criar a sala.`,
              );
            }}
          />
        )}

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

        <CrayonButton
          type="submit"
          variant="green"
          className="self-center"
          disabled={sending}
          aria-busy={sending}
        >
          {sending
            ? 'Criando...'
            : `Criar sala com ${filled.length} ${filled.length === 1 ? 'pergunta' : 'perguntas'}`}
        </CrayonButton>
      </form>
    </main>
  );
}

/**
 * Uma pergunta da lista. As escritas à mão podem ser editadas; as do banco ficam com o texto,
 * o tipo e a classificação travados, mas sobem, descem e saem da lista como as outras.
 */
function QuestionRow({
  question,
  index,
  count,
  custom,
  kinds,
  onPatch,
  onMove,
  onRemove,
}: {
  question: DraftQuestion;
  index: number;
  count: number;
  custom: boolean;
  kinds: QuestionKind[];
  onPatch: (patch: Partial<DraftQuestion>) => void;
  onMove: (offset: number) => void;
  onRemove: () => void;
}) {
  const fromBank = question.bankId !== undefined;
  const textId = `pergunta-${index}`;
  const noteId = `pergunta-${index}-banco`;
  return (
    <li
      data-testid="pergunta-do-editor"
      className={`flex flex-col gap-2 rounded-[14px_18px_12px_16px] border-2 px-3 py-3 sm:px-4 ${
        fromBank ? 'border-dashed border-ink-soft/60 bg-paper' : 'border-ink/15 bg-white'
      }`}
    >
      <div className="flex flex-wrap items-center justify-center gap-2">
        <label htmlFor={textId} className="text-xl">
          Pergunta {index + 1}
        </label>
        {custom && !fromBank ? (
          <select
            aria-label={`Tipo da pergunta ${index + 1}`}
            value={question.kind}
            onChange={(event) => onPatch({ kind: event.target.value as QuestionKind })}
            className="min-h-10 rounded-full border-2 border-ink bg-white px-3 text-lg"
          >
            {kinds.map((kind) => (
              <option key={kind} value={kind}>
                {KINDS[kind].name}
              </option>
            ))}
          </select>
        ) : (
          <KindTag kind={question.kind} className="text-base" />
        )}
        {fromBank ? (
          <RatingTag rating={question.rating} className="text-base" />
        ) : (
          <select
            aria-label={`Classificação da pergunta ${index + 1}`}
            value={question.rating}
            onChange={(event) => onPatch({ rating: event.target.value as ContentRating })}
            className={`min-h-10 rounded-full border-2 px-3 text-lg ${
              question.rating === 'adult'
                ? 'border-crayon-red bg-crayon-red text-white'
                : 'border-ink bg-white'
            }`}
          >
            <option value="normal">Normal</option>
            <option value="adult">+18</option>
          </select>
        )}
        {fromBank && (
          <span
            id={noteId}
            className="inline-flex items-center gap-1 rounded-full border-2 border-dashed border-ink-soft px-2 text-base text-ink-soft"
          >
            <LockIcon />
            Do banco · texto fixo
          </span>
        )}
      </div>
      <textarea
        id={textId}
        rows={2}
        maxLength={LIMITS.questionMaxLength}
        value={question.text}
        readOnly={fromBank}
        aria-readonly={fromBank || undefined}
        aria-describedby={fromBank ? noteId : undefined}
        placeholder={KINDS[question.kind].placeholder}
        onChange={(event) => onPatch({ text: event.target.value })}
        className={`${inputClass} resize-y py-2 leading-snug ${
          fromBank ? 'cursor-default resize-none border-dashed border-ink-soft/70 bg-paper' : ''
        }`}
      />
      <div className="flex items-center justify-center gap-2">
        {!fromBank && (
          <span className="min-w-[4.5em] text-base text-ink-soft">
            {[...question.text].length}/{LIMITS.questionMaxLength}
          </span>
        )}
        <IconButton
          label={`Subir a pergunta ${index + 1}`}
          disabled={index === 0}
          onClick={() => onMove(-1)}
          path="M12 19V5M5 12l7-7 7 7"
        />
        <IconButton
          label={`Descer a pergunta ${index + 1}`}
          disabled={index === count - 1}
          onClick={() => onMove(1)}
          path="M12 5v14M5 12l7 7 7-7"
        />
        <IconButton
          label={`Apagar a pergunta ${index + 1}`}
          onClick={onRemove}
          path="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
        />
      </div>
    </li>
  );
}

const ICON = {
  width: 26,
  height: 26,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

function HouseIcon() {
  return (
    <svg {...ICON}>
      <path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg {...ICON}>
      <path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.6-.9 1.2-1.8-.5-1.1.2-2.2 1.4-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z" />
      <circle cx="7.5" cy="11" r="1.2" />
      <circle cx="10" cy="7" r="1.2" />
      <circle cx="15" cy="7.5" r="1.2" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg {...ICON}>
      <path d="M4 20l1-4L16 5l3 3L8 19z" />
      <path d="M14 7l3 3" />
    </svg>
  );
}

function BallotIcon() {
  return (
    <svg {...ICON}>
      <path d="M4 12h16v8H4zM8 12V4h8v8M10 8l1.5 1.5L14 7" />
    </svg>
  );
}

function CardsIcon() {
  return (
    <svg {...ICON}>
      <rect x="7" y="3" width="12" height="17" rx="2" />
      <path d="M5 6v13a2 2 0 0 0 2 2h9" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg {...ICON} width={16} height={16}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7M8 11h5" />
    </svg>
  );
}

function DiceIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01M12 12h.01" strokeWidth="3.2" />
    </svg>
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
