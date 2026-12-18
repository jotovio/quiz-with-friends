import type { ReactNode } from 'react';
import type { GameView } from '../../../../shared/game/views';
import { Countdown } from '../timer/Countdown';
import { AnsweredRow } from './AnsweredRow';
import { ProgressSegments } from './ProgressSegments';
import { QuestionCard } from './QuestionCard';

interface QuestionStageProps {
  view: GameView;
  /** Botões do administrador; a TV não recebe nenhum. */
  controls?: ReactNode;
}

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Pergunta em destaque para a tela grande (TV, projetor ou o próprio console).
 * Mostra só a pergunta e quem já respondeu: as respostas ficam em segredo.
 */
export function QuestionStage({ view, controls }: QuestionStageProps) {
  const question = view.currentQuestion;
  const progress = view.answerProgress;
  if (!question || !progress) return null;

  return (
    <div className="flex flex-1 flex-col gap-[clamp(20px,3.5vh,56px)]">
      <div className="flex flex-wrap items-center gap-x-[clamp(16px,3vw,48px)] gap-y-3">
        <span className="font-hand text-[clamp(32px,3.4vw,72px)] leading-none">
          Pergunta <span className="text-crayon-red">{pad(question.index + 1)}</span>/
          {pad(view.totalQuestions)}
        </span>
        <div className="min-w-[200px] flex-1">
          <ProgressSegments
            current={question.index}
            total={view.totalQuestions}
            height="clamp(12px, 1.2vw, 24px)"
          />
        </div>
        {question.deadline !== null && (
          <Countdown
            key={question.index}
            opensAt={question.opensAt}
            deadline={question.deadline}
            size="tv"
          />
        )}
        <span className="rotate-2 rounded-full border-2 border-ink bg-white px-4 py-1 text-[clamp(18px,1.6vw,30px)]">
          Sala {view.roomCode}
        </span>
      </div>

      <div className="mx-auto w-full max-w-[1400px] px-[clamp(0px,3vw,80px)]">
        <QuestionCard
          text={question.text}
          size="clamp(34px, 4.6vw, 96px)"
          hint="Respondam pelo celular!"
          animationKey={question.index}
        />
      </div>

      <div className="mt-auto flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-wrap items-center gap-x-[clamp(16px,2.4vw,40px)] gap-y-4">
          <span
            role="status"
            className="font-hand text-[clamp(26px,2.6vw,52px)] leading-none whitespace-nowrap"
          >
            {progress.doneIds.length} de {progress.expectedIds.length} já responderam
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
    </div>
  );
}
