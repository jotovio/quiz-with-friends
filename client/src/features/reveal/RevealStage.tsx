import { MissingAnswers } from './MissingAnswers';
import type { ReactNode } from 'react';
import type { GameView } from '../../../../shared/game/views';
import { AnsweredRow } from '../answering/AnsweredRow';
import { ProgressSegments } from '../answering/ProgressSegments';
import { PaperCard } from '../../ui/PaperCard';
import { AnswerCard } from './AnswerCard';
import { highlightFor, LikelyResult, resultSentence, votesFor } from './result';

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
  }
  const result = reveal.result;
  if (result) {
    status = (
      <span
        role="status"
        data-testid="resultado-da-pergunta"
        className="anim-slap font-hand text-[clamp(26px,2.6vw,52px)] leading-tight text-ink-green"
      >
        {resultSentence(result, view.players, view.mode)}
      </span>
    );
  }
  if (!reviewing && view.phase === 'voting' && view.mode === 'cards') {
    status = (
      <div className="flex flex-col gap-1">
        {status}
        <span className="text-[clamp(18px,1.5vw,30px)] text-ink-soft">
          Ninguém sabe quem jogou cada carta: os autores aparecem quando a votação terminar.
        </span>
      </div>
    );
  }
  if (!reviewing && view.phase === 'revealing' && view.mode === 'cards') {
    status = (
      <span className="font-hand text-[clamp(24px,2.4vw,48px)]">
        Leiam as cartas: quem jogou cada uma é segredo até o fim da votação!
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

      {view.mode === 'likely' ? (
        result && (
          <LikelyResult key={reveal.index} result={result} players={view.players} size="tv" />
        )
      ) : reveal.answers.length === 0 ? (
        <p className="m-0 text-[clamp(22px,2vw,40px)] text-ink-soft">
          Ninguém respondeu esta pergunta.
        </p>
      ) : (
        <ul
          key={reveal.index}
          className="m-0 grid grid-cols-[repeat(auto-fill,minmax(min(100%,clamp(240px,24vw,460px)),1fr))] gap-[clamp(18px,2vw,36px)] p-0 pt-3"
        >
          {reveal.answers.map((answer, index) => (
            <AnswerCard
              key={answer.key}
              author={answer.authorId ? byId.get(answer.authorId) : undefined}
              anonymous={answer.authorId === null}
              text={answer.text}
              index={index}
              votes={result ? votesFor(result, answer.authorId) : undefined}
              highlight={highlightFor(result, answer.authorId)}
            />
          ))}
        </ul>
      )}

      <MissingAnswers
        reveal={reveal}
        players={view.players}
        className="text-[clamp(18px,1.5vw,30px)]"
      />

      <div className="mt-auto flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0 flex-1">{status}</div>
        {controls && <div className="flex flex-wrap gap-4">{controls}</div>}
      </div>
    </div>
  );
}
