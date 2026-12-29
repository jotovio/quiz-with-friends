import { useState } from 'react';
import type { GameView } from '../../../../shared/game/views';
import { CrayonButton } from '../../ui/CrayonButton';
import { PaperDialog } from '../../ui/PaperDialog';
import { AnswerCard } from '../reveal/AnswerCard';
import { highlightFor, LikelyResult, resultSentence, votesFor } from '../reveal/result';

interface ReviewDialogProps {
  view: GameView;
  open: boolean;
  onClose: () => void;
}

/**
 * "Rever votação": o administrador passa pelas perguntas, na ordem original, e vê as
 * respostas, os autores, os votos, o vencedor e os empates. Só consulta, não muda nada.
 */
export function ReviewDialog({ view, open, onClose }: ReviewDialogProps) {
  const entries = view.review ?? [];
  const [position, setPosition] = useState(0);
  const index = Math.min(position, Math.max(0, entries.length - 1));
  const entry = entries[index];
  const byId = new Map(view.players.map((player) => [player.id, player]));

  return (
    <PaperDialog
      open={open}
      title="Rever votação"
      wide
      onClose={onClose}
      actions={
        <>
          <CrayonButton
            variant="white"
            disabled={index === 0}
            onClick={() => setPosition(index - 1)}
          >
            ← Anterior
          </CrayonButton>
          <CrayonButton
            variant="white"
            disabled={index >= entries.length - 1}
            onClick={() => setPosition(index + 1)}
          >
            Seguinte →
          </CrayonButton>
          <CrayonButton variant="green" onClick={onClose}>
            Fechar
          </CrayonButton>
        </>
      }
    >
      {!entry ? (
        <p className="m-0">Ainda não há votações para rever.</p>
      ) : (
        <div className="flex flex-col gap-5" data-testid="revisao">
          <span className="font-hand text-[28px] leading-none">
            Pergunta <span className="text-crayon-red">{entry.index + 1}</span> de{' '}
            {view.totalQuestions}
          </span>
          <p className="m-0 rounded-2xl border-2 border-ink bg-postit px-4 py-3 text-[24px] leading-snug whitespace-pre-line">
            {entry.question}
          </p>
          <p
            className="m-0 font-hand text-[26px] leading-tight text-ink-green"
            data-testid="revisao-resultado"
          >
            {resultSentence(entry.result, view.players, entry.kind)}
          </p>
          {entry.kind === 'vote' ? (
            <LikelyResult result={entry.result} players={view.players} size="phone" />
          ) : entry.answers.length === 0 ? (
            <p className="m-0 text-ink-soft">Ninguém respondeu esta pergunta.</p>
          ) : (
            <ul className="m-0 flex flex-wrap justify-center gap-5 p-0 pt-3">
              {entry.answers.map((answer, position) => (
                <AnswerCard
                  key={answer.key}
                  author={answer.authorId ? byId.get(answer.authorId) : undefined}
                  text={answer.text}
                  index={position}
                  cardStyle={entry.kind === 'cards'}
                  basis="min(100%, 400px)"
                  size="22px"
                  avatarSize="40px"
                  votes={votesFor(entry.result, answer.authorId)}
                  highlight={highlightFor(entry.result, answer.authorId)}
                />
              ))}
            </ul>
          )}
          {entry.missingIds.length > 0 && (
            <p className="m-0 text-lg text-ink-soft">
              Sem resposta:{' '}
              {entry.missingIds.map((id) => byId.get(id)?.name ?? 'Jogador').join(', ')}
            </p>
          )}
        </div>
      )}
    </PaperDialog>
  );
}
