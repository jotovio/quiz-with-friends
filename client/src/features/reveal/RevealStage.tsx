import { MissingAnswers } from './MissingAnswers';
import type { ReactNode } from 'react';
import { hidesAuthors, type GameView } from '../../../../shared/game/views';
import { AnsweredRow } from '../answering/AnsweredRow';
import { ProgressSegments } from '../answering/ProgressSegments';
import { PaperCard } from '../../ui/PaperCard';
import { KindTag } from '../modes/modes';
import { AnswerCard } from './AnswerCard';
import { CARD_GAP, cardBasis } from './layout';
import { highlightFor, LikelyResult, resultSentence, votesFor } from './result';

const pad = (value: number) => String(value).padStart(2, '0');

interface RevealStageProps {
  view: GameView;
  /** Botões do administrador; a TV não recebe nenhum. */
  controls?: ReactNode;
}

/** Tamanho dos cartões conforme a quantidade de respostas: com muitas, todos diminuem juntos. */
function cardSizing(count: number): { basis: string; font: string; avatar: string } {
  if (count <= 3) {
    return {
      basis: cardBasis(Math.max(count, 2), '600px'),
      font: 'clamp(22px, 2.2vw, 46px)',
      avatar: 'clamp(40px, 3.6vw, 72px)',
    };
  }
  if (count <= 6) {
    return {
      basis: cardBasis(3, '520px'),
      font: 'clamp(20px, 1.8vw, 38px)',
      avatar: 'clamp(36px, 3vw, 60px)',
    };
  }
  return {
    basis: cardBasis(4, '420px'),
    font: 'clamp(18px, 1.4vw, 30px)',
    avatar: 'clamp(32px, 2.4vw, 50px)',
  };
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
        As respostas vão aparecer com a votação aberta.
      </span>
    );
  } else if (!reviewing && view.phase === 'voting' && view.voteProgress) {
    status = (
      <div className="flex flex-wrap items-center gap-x-[clamp(16px,2.4vw,40px)] gap-y-3">
        <span role="status" className="font-hand text-[clamp(24px,2.4vw,48px)] whitespace-nowrap">
          Votação aberta! Qual foi a melhor {reveal.kind === 'cards' ? 'carta' : 'resposta'}?{' '}
          {view.voteProgress.doneCount} de {view.voteProgress.expectedIds.length} já votaram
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
        {resultSentence(result, view.players, reveal.kind)}
      </span>
    );
  }
  // Autores escondidos (cartas ou respostas anônimas): o aviso lembra que é segredo.
  const secret = hidesAuthors(reveal.kind, view.settings) && !result;
  const noun = reveal.kind === 'cards' ? 'cada carta' : 'cada resposta';
  if (!reviewing && view.phase === 'voting' && secret) {
    status = (
      <div className="flex flex-col items-center gap-1">
        {status}
        <span className="text-[clamp(18px,1.5vw,30px)] text-ink-soft">
          Ninguém sabe quem escreveu {noun}: os autores aparecem quando a votação terminar.
        </span>
      </div>
    );
  }
  if (!reviewing && view.phase === 'revealing' && secret) {
    status = (
      <span className="font-hand text-[clamp(24px,2.4vw,48px)]">
        Quem escreveu {noun} é segredo até o fim da votação!
      </span>
    );
  }
  const sizing = cardSizing(reveal.answers.length);

  return (
    <div className="flex flex-1 flex-col gap-[clamp(18px,3vh,44px)]">
      <div className="flex flex-col items-center gap-[clamp(10px,1.4vh,22px)]">
        <div className="flex flex-wrap items-center justify-center gap-x-[clamp(16px,2.4vw,44px)] gap-y-2">
          <span className="font-hand text-[clamp(30px,3vw,64px)] leading-none">
            Pergunta <span className="text-crayon-red">{pad(reveal.index + 1)}</span>/
            {pad(view.totalQuestions)}
          </span>
          {view.mode === 'custom' && (
            <KindTag kind={reveal.kind} className="text-[clamp(18px,1.5vw,30px)]" />
          )}
          {reviewing && (
            <span className="rotate-2 rounded-full border-2 border-ink bg-sky px-4 py-1 text-[clamp(18px,1.5vw,30px)]">
              Revendo uma pergunta anterior
            </span>
          )}
        </div>
        <div className="w-full max-w-[1200px]">
          <ProgressSegments
            current={reveal.index}
            total={view.totalQuestions}
            height="clamp(12px, 1.2vw, 24px)"
          />
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1500px]">
        <PaperCard color="postit" tilt={-0.8} tape="rgb(59 125 216 / 0.6)">
          <h2
            key={reveal.index}
            className="anim-write m-0 text-[clamp(28px,3.2vw,64px)] leading-tight whitespace-pre-line text-balance"
          >
            {reveal.question}
          </h2>
        </PaperCard>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-[clamp(14px,2vh,28px)]">
        {reveal.kind === 'vote' ? (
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
            className="m-0 flex list-none flex-wrap justify-center p-0 pt-3"
            style={{ gap: CARD_GAP }}
          >
            {reveal.answers.map((answer, index) => (
              <AnswerCard
                key={answer.key}
                author={answer.authorId ? byId.get(answer.authorId) : undefined}
                anonymous={answer.authorId === null}
                cardStyle={reveal.kind === 'cards'}
                text={answer.text}
                index={index}
                basis={sizing.basis}
                size={sizing.font}
                avatarSize={sizing.avatar}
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
      </div>

      <div className="flex flex-col items-center gap-[clamp(12px,1.6vh,24px)]">
        {status && <div className="min-w-0">{status}</div>}
        {controls && <div className="flex flex-wrap justify-center gap-4">{controls}</div>}
      </div>
    </div>
  );
}
