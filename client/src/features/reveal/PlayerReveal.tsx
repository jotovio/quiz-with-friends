import { audio } from '../../audio/AudioManager';
import { MISSED_LABELS } from './MissingAnswers';
import { useState } from 'react';
import type { GameView } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';
import { api } from '../../session/api';
import { CrayonButton } from '../../ui/CrayonButton';
import { ErrorText } from '../../ui/Notice';
import { PaperCard } from '../../ui/PaperCard';
import { AnsweredRow } from '../answering/AnsweredRow';
import { ProgressSegments } from '../answering/ProgressSegments';

/** Celular durante a revelação: ler as respostas, votar na mais engraçada e esperar. */
export function PlayerReveal({ view }: { view: GameView }) {
  const reveal = view.reveal;
  const me = view.me;
  // A escolha fica guardada junto com a pergunta: muda a pergunta, some a escolha antiga.
  const [choice, setChoice] = useState<{ question: number; authorId: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!reveal || !me) return null;

  const byId = new Map(view.players.map((player) => [player.id, player]));
  const voting = view.phase === 'voting' && reveal.index === view.questionIndex;
  const canVote = voting && me.myVote === null && me.voteTargets.length > 0;
  const selected = choice?.question === reveal.index ? choice.authorId : null;
  const votedText = reveal.answers.find((answer) => answer.authorId === me.myVote)?.text;

  async function confirmVote() {
    if (!selected) return;
    setSending(true);
    setError(null);
    const result = await api.playerCommand({ type: 'cast_vote', authorId: selected });
    setSending(false);
    if (!result.ok) setError(result.error.message);
    else audio.play('voteConfirmed');
  }

  let heading = 'Respostas na TV';
  let note = 'Leia com calma: a votação abre já já!';
  if (canVote) {
    heading = 'Qual é a mais engraçada?';
    note = 'Toque na resposta e confirme. Depois de confirmar, não é possível trocar.';
  } else if (voting && me.myVote !== null) {
    heading = 'Voto registrado!';
    note = 'Aguardando os outros votarem...';
  } else if (voting) {
    heading = 'Aguarde os outros votarem';
    note = 'Nesta pergunta não há outra resposta em que você possa votar.';
  } else if (view.phase === 'vote_closed') {
    heading = 'Votação encerrada!';
    note = 'Os pontos só aparecem no final. Aguardando a próxima pergunta...';
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="font-hand text-[26px] leading-none">
          Pergunta {reveal.index + 1} de {view.totalQuestions}
        </span>
        <ProgressSegments current={reveal.index} total={view.totalQuestions} />
      </div>

      <p className="m-0 rounded-2xl border-2 border-ink bg-white px-4 py-3 text-xl leading-snug whitespace-pre-line">
        {reveal.question}
      </p>

      <div>
        <h1
          className={`m-0 text-[clamp(30px,8.5vw,40px)] leading-tight ${voting && me.myVote !== null ? 'anim-pop text-ink-green' : ''}`}
        >
          {heading}
        </h1>
        <p className="m-0 text-lg text-ink-soft">{note}</p>
      </div>

      {voting && me.myVote !== null && votedText && (
        <PaperCard color="white" tilt={1} tape="rgb(61 174 107 / 0.7)">
          <p className="m-0 text-xl">
            Você votou em: <span className="break-words">“{votedText}”</span>
          </p>
        </PaperCard>
      )}

      {reveal.missingIds.includes(me.playerId) && (
        <p className="m-0 rounded-2xl border-2 border-dashed border-ink-soft bg-white px-4 py-2 text-lg">
          {`Você ficou sem resposta nesta pergunta (${MISSED_LABELS[reveal.missingReasons[me.playerId] ?? 'closed'].toLowerCase()}).`}
        </p>
      )}

      {reveal.answers.length === 0 ? (
        <p className="m-0 text-xl text-ink-soft">Ninguém respondeu esta pergunta.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="Respostas">
          {reveal.answers.map((answer) => {
            const author = byId.get(answer.authorId);
            const mine = answer.authorId === me.playerId;
            const chosen = selected === answer.authorId;
            const votable = canVote && me.voteTargets.includes(answer.authorId);

            const content = (
              <>
                {author && <Avatar avatar={author.avatar} size="48px" />}
                <span className="flex min-w-0 flex-1 flex-col text-left">
                  <span className="text-base text-ink-soft">
                    {author?.name ?? 'Jogador'}
                    {mine && ' (você)'}
                  </span>
                  <span className="text-[22px] leading-tight break-words">{answer.text}</span>
                </span>
              </>
            );

            const base =
              'flex w-full items-center gap-3 rounded-[14px_18px_12px_16px] border-2 px-3 py-3';
            return (
              <li key={answer.authorId}>
                {votable ? (
                  <button
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => setChoice({ question: reveal.index, authorId: answer.authorId })}
                    className={`${base} min-h-16 border-ink transition-transform ${
                      chosen ? 'bg-postit shadow-sticker' : 'bg-white active:scale-[0.98]'
                    }`}
                  >
                    {content}
                    <span
                      aria-hidden="true"
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ink ${chosen ? 'bg-crayon-green' : 'bg-white'}`}
                    >
                      {chosen && (
                        <svg
                          viewBox="0 0 24 24"
                          className="size-5"
                          fill="none"
                          stroke="#fff"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M5 12l5 5 9-10" />
                        </svg>
                      )}
                    </span>
                  </button>
                ) : (
                  <div
                    className={`${base} ${mine ? 'border-dashed border-ink-soft bg-[#F1EEE6]' : 'border-ink bg-white'} ${
                      me.myVote === answer.authorId ? 'bg-postit shadow-sticker' : ''
                    }`}
                  >
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {error && <ErrorText>{error}</ErrorText>}

      {canVote && (
        <CrayonButton
          variant="red"
          className="w-full"
          disabled={!selected || sending}
          onClick={() => void confirmVote()}
        >
          {sending ? 'Enviando...' : 'Confirmar voto'}
        </CrayonButton>
      )}

      {voting && view.voteProgress && (
        <div className="rounded-2xl border-2 border-dashed border-ink-soft/60 bg-white/70 px-4 py-3">
          <p className="m-0 mb-2 text-xl">
            {view.voteProgress.doneIds.length} de {view.voteProgress.expectedIds.length} já votaram
          </p>
          <AnsweredRow
            players={view.players}
            progress={view.voteProgress}
            size="40px"
            doneLabel="já votou"
            pendingLabel="ainda não votou"
          />
        </div>
      )}
    </div>
  );
}
