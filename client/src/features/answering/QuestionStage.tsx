import { useEffect, useState, type ReactNode } from 'react';
import type { GameView } from '../../../../shared/game/views';
import { Countdown } from '../timer/Countdown';
import { morphClass, QuestionIntro } from '../transitions/QuestionIntro';
import { AnsweredRow } from './AnsweredRow';
import { QuestionCard } from './QuestionCard';
import { KINDS, KindTag } from '../modes/modes';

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
          <div className="flex flex-col items-center gap-[clamp(10px,1.6vh,24px)]">
            <div className="flex flex-wrap items-center justify-center gap-x-[clamp(16px,2.4vw,44px)] gap-y-2">
              <span
                ref={intro.numberRef}
                data-testid="numero-da-pergunta"
                className={`inline-block font-hand text-[clamp(32px,3.4vw,72px)] leading-none ${morphClass(intro.playing)}`}
              >
                Pergunta <span className="text-crayon-red">{pad(question.index + 1)}</span>/
                {pad(view.totalQuestions)}
              </span>
              <span
                className={`rotate-2 rounded-full border-2 border-ink bg-white px-4 py-1 text-[clamp(18px,1.6vw,30px)] ${intro.fadeClass}`}
              >
                Sala {view.roomCode}
              </span>
              {view.mode === 'custom' && (
                <KindTag
                  kind={question.kind}
                  className={`text-[clamp(18px,1.6vw,30px)] ${intro.fadeClass}`}
                />
              )}
            </div>
            {question.deadline !== null && (
              <div className={`w-full max-w-[1200px] ${intro.fadeClass}`}>
                <Countdown opensAt={question.opensAt} deadline={question.deadline} size="tv" />
              </div>
            )}
          </div>

          <div className={`flex flex-1 items-center justify-center ${intro.fadeClass}`}>
            <div className="w-full max-w-[1400px] px-[clamp(0px,3vw,80px)]">
              <QuestionCard
                text={question.text}
                size="clamp(34px, 4.6vw, 96px)"
                hint={KINDS[question.kind].answerHint}
                animationKey={question.index}
              />
            </div>
          </div>

          <div
            className={`flex flex-col items-center gap-[clamp(12px,1.6vh,26px)] ${intro.fadeClass}`}
          >
            <span
              role="status"
              className="font-hand text-[clamp(26px,2.6vw,52px)] leading-none whitespace-nowrap"
            >
              {progress.doneIds.length} de {progress.expectedIds.length}{' '}
              {question.kind === 'vote'
                ? 'já escolheram'
                : question.kind === 'cards'
                  ? 'já jogaram'
                  : 'já responderam'}
            </span>
            <AnsweredRow
              players={view.players}
              progress={progress}
              size="clamp(52px, 5.4vw, 110px)"
              showNames
            />
            {controls && <div className="flex flex-wrap justify-center gap-4">{controls}</div>}
          </div>
        </>
      )}
    </QuestionIntro>
  );
}
