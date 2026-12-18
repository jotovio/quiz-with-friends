import type { ReactNode } from 'react';
import type { GameView } from '../../../../shared/game/views';
import { AnsweredRow } from '../answering/AnsweredRow';
import { ProgressSegments } from '../answering/ProgressSegments';
import { PaperCard } from '../../ui/PaperCard';
import { AnswerCard } from './AnswerCard';

const pad = (value: number) => String(value).padStart(2, '0');

interface RevealStageProps {
  view: GameView;
  /** Botões do administrador; a TV não recebe nenhum. */
  controls?: ReactNode;
}

/** Revelação na tela grande: a pergunta, todas as respostas com o autor e o andamento da votação. */
export function RevealStage({ view, controls }: RevealStageProps) {
  const reveal = view.reveal;
  if (!reveal) return null;

  const byId = new Map(view.players.map((player) => [player.id, player]));
  const reviewing = reveal.index < view.questionIndex;
  const missing = reveal.missingIds
    .map((id) => byId.get(id)?.name)
    .filter((name): name is string => Boolean(name));

  let status: ReactNode = null;
  if (!reviewing && view.phase === 'revealing') {
    status = (
      <span className="font-hand text-[clamp(24px,2.4vw,48px)]">
        Leiam com calma: a votação abre já já!
      </span>
    );
  } else if (!reviewing && view.phase === 'voting' && view.voteProgress) {
    status = (
      <div className="flex flex-wrap items-center gap-x-[clamp(16px,2.4vw,40px)] gap-y-3">
        <span role="status" className="font-hand text-[clamp(24px,2.4vw,48px)] whitespace-nowrap">
          Votem pelo celular! {view.voteProgress.doneIds.length} de{' '}
          {view.voteProgress.expectedIds.length} já votaram
        </span>
        <AnsweredRow
          players={view.players}
          progress={view.voteProgress}
          size="clamp(44px, 4.2vw, 84px)"
          doneLabel="já votou"
          pendingLabel="ainda não votou"
        />
      </div>
    );
  } else if (!reviewing && view.phase === 'vote_closed') {
    status = (
      <span
        role="status"
        className="anim-slap font-hand text-[clamp(26px,2.6vw,52px)] text-ink-green"
      >
        Votação encerrada! Os pontos só aparecem no final.
      </span>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-[clamp(18px,3vh,44px)]">
      <div className="flex flex-wrap items-center gap-x-[clamp(16px,3vw,48px)] gap-y-3">
        <span className="font-hand text-[clamp(30px,3vw,64px)] leading-none">
          Pergunta <span className="text-crayon-red">{pad(reveal.index + 1)}</span>/
          {pad(view.totalQuestions)}
        </span>
        <div className="min-w-[200px] flex-1">
          <ProgressSegments
            current={reveal.index}
            total={view.totalQuestions}
            height="clamp(12px, 1.2vw, 24px)"
          />
        </div>
        {reviewing && (
          <span className="rotate-2 rounded-full border-2 border-ink bg-sky px-4 py-1 text-[clamp(18px,1.5vw,30px)]">
            Revendo uma pergunta anterior
          </span>
        )}
      </div>

      <PaperCard color="postit" tilt={-0.8} tape="rgb(59 125 216 / 0.6)">
        <h2
          key={reveal.index}
          className="anim-write m-0 text-[clamp(28px,3.2vw,64px)] leading-tight whitespace-pre-line text-balance"
        >
          {reveal.question}
        </h2>
      </PaperCard>

      {reveal.answers.length === 0 ? (
        <p className="m-0 text-[clamp(22px,2vw,40px)] text-ink-soft">
          Ninguém respondeu esta pergunta.
        </p>
      ) : (
        <ul
          key={reveal.index}
          className="m-0 grid grid-cols-[repeat(auto-fill,minmax(min(100%,clamp(240px,24vw,460px)),1fr))] gap-[clamp(14px,1.8vw,32px)] p-0"
        >
          {reveal.answers.map((answer, index) => (
            <AnswerCard
              key={answer.authorId}
              author={byId.get(answer.authorId)}
              text={answer.text}
              index={index}
            />
          ))}
        </ul>
      )}

      {missing.length > 0 && (
        <p className="m-0 text-[clamp(18px,1.5vw,30px)] text-ink-soft">
          Não responderam: {missing.join(', ')}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0 flex-1">{status}</div>
        {controls && <div className="flex flex-wrap gap-4">{controls}</div>}
      </div>
    </div>
  );
}
