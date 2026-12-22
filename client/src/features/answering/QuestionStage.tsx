import { useEffect, useState, type ReactNode } from 'react';
import type { GameView } from '../../../../shared/game/views';
import { Countdown } from '../timer/Countdown';
import { morphClass, QuestionIntro } from '../transitions/QuestionIntro';
import { AnsweredRow } from './AnsweredRow';
import { QuestionCard } from './QuestionCard';
import { MODES } from '../modes/modes';

interface QuestionStageProps {
  view: GameView;
  /** Botões do administrador; a TV não recebe nenhum. */
  controls?: ReactNode;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Parte da abertura em que a folha nova ainda está cobrindo a anterior. */
const COVER_FRACTION = 0.25;

/**
 * Pergunta em destaque para a tela grande (TV, projetor ou o próprio console).
 * Mostra só a pergunta e quem já respondeu: as respostas ficam em segredo.
 *
 * Ao trocar de pergunta, a anterior fica embaixo por um instante, para a folha
 * nova entrar cobrindo ela (a transição "Cobrir").
 */
export function QuestionStage({ view, controls }: QuestionStageProps) {
  const index = view.currentQuestion?.index ?? -1;
  const [shown, setShown] = useState({ index, view });
  const [under, setUnder] = useState<GameView | null>(null);

  if (index !== shown.index) {
    setUnder(shown.index >= 0 ? shown.view : null);
    setShown({ index, view });
  } else if (view !== shown.view) {
    setShown({ index, view });
  }

  const coverMs = view.currentQuestion
    ? (view.currentQuestion.opensAt - view.phaseStartedAt) * COVER_FRACTION
    : 0;
  useEffect(() => {
    if (!under) return;
    const timer = setTimeout(() => setUnder(null), coverMs + 100);
    return () => clearTimeout(timer);
  }, [under, coverMs]);

  return (
    <div className="relative flex flex-1 flex-col">
      {under && (
        <div
          aria-hidden="true"
          inert
          className="pointer-events-none absolute inset-0 flex flex-col"
        >
          <StageContent view={under} />
        </div>
      )}
      <StageContent view={view} controls={controls} />
    </div>
  );
}

function StageContent({ view, controls }: QuestionStageProps) {
  const question = view.currentQuestion;
  const progress = view.answerProgress;
  if (!question || !progress) return null;

  return (
    <QuestionIntro
      key={question.index}
      startedAt={view.phaseStartedAt}
      opensAt={question.opensAt}
      className="flex flex-1 flex-col gap-[clamp(20px,3.5vh,56px)]"
    >
      {(intro) => (
        <>
          <div className="flex flex-wrap items-center gap-x-[clamp(16px,3vw,48px)] gap-y-3">
            <span
              ref={intro.numberRef}
              data-testid="numero-da-pergunta"
              className={`inline-block font-hand text-[clamp(32px,3.4vw,72px)] leading-none ${morphClass(intro.playing)}`}
            >
              Pergunta <span className="text-crayon-red">{pad(question.index + 1)}</span>/
              {pad(view.totalQuestions)}
            </span>
            {question.deadline !== null && (
              <div className={`min-w-[220px] flex-1 ${intro.fadeClass}`}>
                <Countdown opensAt={question.opensAt} deadline={question.deadline} size="tv" />
              </div>
            )}
            <span
              className={`ml-auto rotate-2 rounded-full border-2 border-ink bg-white px-4 py-1 text-[clamp(18px,1.6vw,30px)] ${intro.fadeClass}`}
            >
              Sala {view.roomCode}
            </span>
          </div>

          <div
            className={`mx-auto w-full max-w-[1400px] px-[clamp(0px,3vw,80px)] ${intro.fadeClass}`}
          >
            <QuestionCard
              text={question.text}
              size="clamp(34px, 4.6vw, 96px)"
              hint={MODES[view.mode].answerHint}
              animationKey={question.index}
            />
          </div>

          <div
            className={`mt-auto flex flex-wrap items-end justify-between gap-6 ${intro.fadeClass}`}
          >
            <div className="flex flex-wrap items-center gap-x-[clamp(16px,2.4vw,40px)] gap-y-4">
              <span
                role="status"
                className="font-hand text-[clamp(26px,2.6vw,52px)] leading-none whitespace-nowrap"
              >
                {progress.doneIds.length} de {progress.expectedIds.length}{' '}
                {view.mode === 'likely'
                  ? 'já escolheram'
                  : view.mode === 'cards'
                    ? 'já jogaram'
                    : 'já responderam'}
              </span>
              <AnsweredRow
                players={view.players}
                progress={progress}
                size="clamp(52px, 5.4vw, 110px)"
                showNames
              />
            </div>
            {controls && <div className="flex flex-wrap gap-4">{controls}</div>}
          </div>
        </>
      )}
    </QuestionIntro>
  );
}
