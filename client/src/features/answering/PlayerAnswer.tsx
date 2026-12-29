import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent } from 'react';
import { LIMITS } from '../../../../shared/game/limits';
import type { GameView } from '../../../../shared/game/views';
import { audio } from '../../audio/AudioManager';
import { useServerNow } from '../../realtime/clock';
import { api } from '../../session/api';
import { CrayonButton } from '../../ui/CrayonButton';
import { ErrorText } from '../../ui/Notice';
import { PaperCard } from '../../ui/PaperCard';
import { Countdown } from '../timer/Countdown';
import { morphClass, QuestionIntro } from '../transitions/QuestionIntro';
import { AnsweredRow } from './AnsweredRow';
import { CardHand } from './CardHand';
import { ChoicePicker } from './ChoicePicker';
import { QuestionCard } from './QuestionCard';
import { KindTag } from '../modes/modes';
import { TimeUpCard } from './TimeUpCard';

/*
 * O rascunho fica no sessionStorage: se o celular bloquear a tela ou a página
 * recarregar, o texto que a pessoa estava digitando não se perde.
 */
const draftKey = (roomCode: string, index: number) => `qwf:rascunho:${roomCode}:${index}`;

function loadDraft(roomCode: string, index: number): string {
  try {
    return sessionStorage.getItem(draftKey(roomCode, index)) ?? '';
  } catch {
    return '';
  }
}

function saveDraft(roomCode: string, index: number, text: string): void {
  try {
    if (text) sessionStorage.setItem(draftKey(roomCode, index), text);
    else sessionStorage.removeItem(draftKey(roomCode, index));
  } catch {
    // Sem armazenamento: o rascunho vive só na memória.
  }
}

const charCount = (text: string) => [...text].length;

type AnswerFieldProps = ComponentProps<'textarea'> & { opened: boolean };

/**
 * Campo da resposta. Fica bloqueado durante a abertura da pergunta e ganha o foco
 * assim que ela abre, para a pessoa já sair digitando.
 */
function AnswerField({ opened, ...props }: AnswerFieldProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (opened) ref.current?.focus({ preventScroll: true });
  }, [opened]);
  return <textarea ref={ref} rows={4} disabled={!opened} {...props} />;
}

/** Tela do celular durante as respostas: escrever, enviar e esperar os outros. */
export function PlayerAnswer({ view }: { view: GameView }) {
  const question = view.currentQuestion;
  const index = question?.index ?? 0;
  // O tipo de cada pergunta define a mecânica (no Personalizado, ele muda de uma para outra).
  const kind = question?.kind ?? 'write';
  // Só as perguntas de escrita têm texto livre; a escolha e a carta têm telas próprias.
  const sent = kind === 'write' ? (view.me?.myAnswer ?? null) : null;

  const fieldId = useId();
  const counterId = useId();
  const [text, setText] = useState(() => loadDraft(view.roomCode, index));
  const [editing, setEditing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missedPrevious, setMissedPrevious] = useState(false);
  const [shownIndex, setShownIndex] = useState(index);
  const [hadAnswer, setHadAnswer] = useState(sent !== null);
  // Pergunta para a qual um envio já saiu deste aparelho (mesmo antes da confirmação).
  const [sentIndex, setSentIndex] = useState<number | null>(null);

  // Mudou a pergunta (o administrador avançou): começa um rascunho novo e avisa
  // se havia texto que não chegou a ser enviado.
  if (index !== shownIndex) {
    setMissedPrevious(!hadAnswer && sentIndex !== shownIndex && text.trim().length > 0);
    setShownIndex(index);
    setText(loadDraft(view.roomCode, index));
    setEditing(false);
    setError(null);
  }
  if ((sent !== null) !== hadAnswer) setHadAnswer(sent !== null);

  const deadline = question?.deadline ?? null;
  const now = useServerNow(250, deadline !== null);
  const timeUp = deadline !== null && now >= deadline;

  const progress = view.answerProgress;
  if (!question || !progress) return null;

  const tooLong = charCount(text) > LIMITS.answerMaxLength;
  const showForm = sent === null || editing;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) return setError('Escreva alguma coisa antes de enviar.');
    if (tooLong)
      return setError(`A resposta pode ter no máximo ${LIMITS.answerMaxLength} caracteres.`);
    setSending(true);
    setSentIndex(index);
    setError(null);
    const result = await api.playerCommand({ type: 'submit_answer', text });
    setSending(false);
    if (!result.ok) {
      setSentIndex(null);
      setError(
        result.error.code === 'wrong_phase' && view.currentQuestion?.index !== index
          ? 'Essa pergunta já foi encerrada.'
          : result.error.message,
      );
      return;
    }
    audio.play('answerSent');
    saveDraft(view.roomCode, index, '');
    setEditing(false);
    setMissedPrevious(false);
  }

  return (
    <QuestionIntro
      key={index}
      startedAt={view.phaseStartedAt}
      opensAt={question.opensAt}
      numberScale={1.8}
      className="flex flex-col gap-5"
    >
      {(intro) => (
        <>
          <div className="flex flex-col gap-2">
            <span
              ref={intro.numberRef}
              className={`self-center font-hand text-[28px] leading-none ${morphClass(intro.playing)}`}
            >
              Pergunta {index + 1} de {view.totalQuestions}
            </span>
            {view.mode === 'custom' && (
              <KindTag kind={kind} className={`self-center text-lg ${intro.fadeClass}`} />
            )}
          </div>
          <div className={`flex flex-col gap-5 ${intro.fadeClass}`}>
            {deadline !== null && (
              <Countdown key={index} opensAt={question.opensAt} deadline={deadline} size="phone" />
            )}

            {missedPrevious && (
              <p
                role="status"
                className="m-0 rounded-2xl border-2 border-dashed border-ink-soft bg-white px-4 py-2 text-lg"
              >
                A pergunta anterior foi encerrada antes de você enviar. Vamos para a próxima!
              </p>
            )}

            <div className="mt-3">
              <QuestionCard text={question.text} animationKey={index} />
            </div>

            {kind === 'vote' ? (
              <ChoicePicker view={view} opened={intro.opened} timeUp={timeUp} />
            ) : kind === 'cards' ? (
              <CardHand view={view} opened={intro.opened} timeUp={timeUp} />
            ) : showForm && timeUp ? (
              <TimeUpCard sent={sent !== null} />
            ) : showForm ? (
              <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
                <label htmlFor={fieldId} className="text-xl">
                  Sua resposta
                </label>
                <AnswerField
                  id={fieldId}
                  value={text}
                  opened={intro.opened}
                  enterKeyHint="send"
                  aria-describedby={counterId}
                  aria-invalid={tooLong || error !== null}
                  onChange={(event) => {
                    setText(event.target.value);
                    saveDraft(view.roomCode, index, event.target.value);
                    setError(null);
                  }}
                  className="w-full resize-none rounded-[12px_16px_10px_14px] border-3 border-ink bg-white bg-[repeating-linear-gradient(#fff_0_31px,#E3ECF6_31px_32px)] bg-local px-4 py-1 text-2xl leading-8"
                />
                <span
                  id={counterId}
                  className={`self-center text-base ${tooLong ? 'text-crayon-red' : 'text-ink-soft'}`}
                >
                  {charCount(text)}/{LIMITS.answerMaxLength}
                </span>
                {error && <ErrorText>{error}</ErrorText>}
                <CrayonButton
                  type="submit"
                  variant="green"
                  className="w-full"
                  disabled={sending || !intro.opened}
                >
                  {sending ? 'Enviando...' : sent !== null ? 'Trocar resposta' : 'Enviar resposta'}
                </CrayonButton>
                {editing && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="min-h-11 text-xl underline decoration-dashed underline-offset-4"
                  >
                    Manter a resposta enviada
                  </button>
                )}
              </form>
            ) : (
              <PaperCard color="white" tilt={1} tape="rgb(61 174 107 / 0.7)">
                <div className="flex flex-col items-center gap-3">
                  <p className="anim-pop m-0 font-hand text-[34px] leading-tight text-ink-green">
                    Resposta enviada!
                  </p>
                  <p className="m-0 text-xl break-words">“{sent}”</p>
                  <p className="m-0 text-xl text-ink-soft">Aguardando os outros jogadores...</p>
                  {view.settings.allowEditAnswer && (
                    <button
                      type="button"
                      onClick={() => {
                        setText(sent ?? '');
                        setEditing(true);
                      }}
                      className="min-h-11 self-center text-xl underline decoration-dashed underline-offset-4"
                    >
                      Trocar minha resposta
                    </button>
                  )}
                </div>
              </PaperCard>
            )}

            <div className="rounded-2xl border-2 border-dashed border-ink-soft/60 bg-white/70 px-4 py-3">
              <p className="m-0 mb-2 text-xl">
                {progress.doneIds.length} de {progress.expectedIds.length}{' '}
                {kind === 'vote'
                  ? 'já escolheram'
                  : kind === 'cards'
                    ? 'já jogaram'
                    : 'já responderam'}
              </p>
              <AnsweredRow players={view.players} progress={progress} size="40px" />
            </div>
          </div>
        </>
      )}
    </QuestionIntro>
  );
}
