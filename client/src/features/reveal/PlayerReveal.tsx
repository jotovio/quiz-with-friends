import { audio } from '../../audio/AudioManager';
import { MISSED_LABELS } from './MissingAnswers';
import { useState } from 'react';
import { hidesAuthors, type GameView } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';
import { api } from '../../session/api';
import { CrayonButton } from '../../ui/CrayonButton';
import { ErrorText } from '../../ui/Notice';
import { PaperCard } from '../../ui/PaperCard';
import { AnsweredRow } from '../answering/AnsweredRow';
import { ProgressSegments } from '../answering/ProgressSegments';
import { highlightFor, LikelyResult, resultSentence, votesFor } from './result';

/** Celular com as respostas na TV: votar na melhor (a votação já abre com elas) e esperar. */
export function PlayerReveal({ view }: { view: GameView }) {
  const reveal = view.reveal;
  const me = view.me;
  // A escolha fica guardada junto com a pergunta: muda a pergunta, some a escolha antiga.
  const [choice, setChoice] = useState<{ question: number; key: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!reveal || !me) return null;

  const byId = new Map(view.players.map((player) => [player.id, player]));
  const voting = view.phase === 'voting' && reveal.index === view.questionIndex;
  const canVote = voting && me.myVote === null && me.voteTargets.length > 0;
  const selected = choice?.question === reveal.index ? choice.key : null;
  const votedText = reveal.answers.find((answer) => answer.key === me.myVote)?.text;
  const result = reveal.result;
  const kind = reveal.kind;

  async function confirmVote() {
    if (!selected) return;
    setSending(true);
    setError(null);
    // Com autores escondidos, o voto vai pela carta ou pela chave sorteada da resposta:
    // o celular nem sabe quem a escreveu.
    const result = await api.playerCommand(
      kind === 'cards'
        ? { type: 'cast_vote', cardId: selected }
        : hidesAuthors(kind, view.settings)
          ? { type: 'cast_vote', answerId: selected }
          : { type: 'cast_vote', authorId: selected },
    );
    setSending(false);
    if (!result.ok) setError(result.error.message);
    else audio.play('voteConfirmed');
  }

  let heading = reveal.kind === 'cards' ? 'Cartas na TV' : 'Respostas na TV';
  const anonymousRound = hidesAuthors(reveal.kind, view.settings) && !result;
  let note =
    reveal.kind === 'cards'
      ? 'Ninguém sabe quem jogou cada carta.'
      : anonymousRound
        ? 'Ninguém sabe quem escreveu cada resposta.'
        : 'Veja as respostas na TV.';
  if (canVote) {
    heading = reveal.kind === 'cards' ? 'Qual foi a melhor carta?' : 'Qual foi a melhor resposta?';
    note = 'Escolha sua favorita, toque nela e confirme. Depois de confirmar, não dá para trocar.';
  } else if (voting && me.myVote !== null) {
    heading = 'Voto registrado!';
    note = 'Aguardando os outros votarem...';
  } else if (voting && reveal.index < me.firstQuestion) {
    heading = 'Aguarde os outros votarem';
    note = `Você entrou depois desta pergunta. Seu voto vale a partir da pergunta ${me.firstQuestion + 1}.`;
  } else if (voting) {
    heading = 'Aguarde os outros votarem';
    note = 'Nesta pergunta não há outra resposta em que você possa votar.';
  } else if (view.phase === 'vote_closed' && result) {
    heading = reveal.kind === 'vote' ? 'Resultado' : 'Votação encerrada!';
    note = resultSentence(result, view.players, reveal.kind);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-2">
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
        <p className="m-0 text-lg text-ink-soft" data-testid="nota-da-revelacao">
          {note}
        </p>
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

      {reveal.kind === 'vote' ? (
        result && (
          <LikelyResult result={result} players={view.players} meId={me.playerId} size="phone" />
        )
      ) : reveal.answers.length === 0 ? (
        <p className="m-0 text-xl text-ink-soft">Ninguém respondeu esta pergunta.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="Respostas">
          {reveal.answers.map((answer) => {
            const author = answer.authorId ? byId.get(answer.authorId) : undefined;
            const anonymous = answer.authorId === null;
            const mine = answer.key === me.myRevealKey;
            const chosen = selected === answer.key;
            const votable = canVote && me.voteTargets.includes(answer.key);
            const highlight = highlightFor(result, answer.authorId);

            const content = (
              <>
                {author && <Avatar avatar={author.avatar} size="48px" />}
                <span className="flex min-w-0 flex-1 flex-col">
                  {(!anonymous || mine) && (
                    <span className="text-base text-ink-soft">
                      {anonymous
                        ? reveal.kind === 'cards'
                          ? 'Sua carta'
                          : 'Sua resposta'
                        : (author?.name ?? 'Jogador')}
                      {mine && !anonymous && ' (você)'}
                    </span>
                  )}
                  <span className="text-[22px] leading-tight break-words">{answer.text}</span>
                </span>
                {result && (
                  <span className="shrink-0 font-hand text-2xl whitespace-nowrap">
                    {votesFor(result, answer.authorId)}{' '}
                    {votesFor(result, answer.authorId) === 1 ? 'voto' : 'votos'}
                  </span>
                )}
              </>
            );

            const base =
              'flex w-full items-center gap-3 rounded-[14px_18px_12px_16px] border-2 px-3 py-3';
            return (
              <li key={answer.key}>
                {votable ? (
                  <button
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => setChoice({ question: reveal.index, key: answer.key })}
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
                    data-highlight={highlight ?? undefined}
                    className={`${base} ${mine ? 'border-dashed border-ink-soft bg-stone' : 'border-ink bg-white'} ${
                      me.myVote === answer.key ? 'bg-postit shadow-sticker' : ''
                    } ${highlight === 'winner' ? 'result-winner result-soft bg-postit' : highlight === 'dim' ? 'result-dim' : ''} ${
                      anonymous ? 'rounded-[16px]' : ''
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
          variant="green"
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
            {view.voteProgress.doneCount} de {view.voteProgress.expectedIds.length} já votaram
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
