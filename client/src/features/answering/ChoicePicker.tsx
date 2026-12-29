import { useState } from 'react';
import type { GameView } from '../../../../shared/game/views';
import { audio } from '../../audio/AudioManager';
import { Avatar } from '../../avatars/Avatar';
import { api } from '../../session/api';
import { CrayonButton } from '../../ui/CrayonButton';
import { ErrorText } from '../../ui/Notice';
import { PaperCard } from '../../ui/PaperCard';
import { TimeUpCard } from './TimeUpCard';

interface ChoicePickerProps {
  view: GameView;
  /** A pergunta já abriu (depois da animação de abertura). */
  opened: boolean;
  timeUp: boolean;
}

/**
 * "Quem é mais provável?" no celular: as opções são as pessoas da sala (inclusive você).
 * Não há campo de texto: escolher alguém já é o voto.
 */
export function ChoicePicker({ view, opened, timeUp }: ChoicePickerProps) {
  const me = view.me;
  const index = view.currentQuestion?.index ?? 0;
  const sent = me?.myChoiceId ?? null;
  const [choice, setChoice] = useState<{ question: number; id: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [editingIndex, setEditingIndex] = useState(index);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (editingIndex !== index) {
    setEditingIndex(index);
    setEditing(false);
    setError(null);
  }
  if (!me) return null;

  const players = view.players.filter((player) => player.status === 'active');
  const byId = new Map(players.map((player) => [player.id, player]));
  const selected = choice?.question === index ? choice.id : null;
  const showPicker = sent === null || editing;

  async function confirm() {
    if (!selected) return setError('Toque em alguém antes de confirmar.');
    setSending(true);
    setError(null);
    const result = await api.playerCommand({ type: 'submit_answer', choiceId: selected });
    setSending(false);
    if (!result.ok) return setError(result.error.message);
    audio.play('answerSent');
    setEditing(false);
  }

  if (showPicker && timeUp) return <TimeUpCard sent={sent !== null} noun="escolha" />;

  if (!showPicker) {
    const chosen = sent ? byId.get(sent) : undefined;
    return (
      <PaperCard color="white" tilt={1} tape="rgb(61 174 107 / 0.7)">
        <div className="flex flex-col items-center gap-3" data-testid="escolha-enviada">
          <p className="anim-pop m-0 font-hand text-[34px] leading-tight text-ink-green">
            Escolha enviada!
          </p>
          {chosen && (
            <p className="m-0 flex items-center justify-center gap-3 text-xl">
              <Avatar avatar={chosen.avatar} size="48px" />
              <span className="min-w-0 break-words">
                Você escolheu {chosen.id === me.playerId ? 'você mesmo' : chosen.name}.
              </span>
            </p>
          )}
          <p className="m-0 text-xl text-ink-soft">Aguardando os outros jogadores...</p>
          {view.settings.allowEditAnswer && (
            <button
              type="button"
              onClick={() => {
                setChoice({ question: index, id: sent ?? '' });
                setEditing(true);
              }}
              className="min-h-11 self-center text-xl underline decoration-dashed underline-offset-4"
            >
              Trocar minha escolha
            </button>
          )}
        </div>
      </PaperCard>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-xl">
        {view.settings.allowSelfVote
          ? 'Quem tem mais a ver com isso? Vale você mesmo.'
          : 'Quem tem mais a ver com isso? Nesta sala, não vale escolher você mesmo.'}
      </p>
      <ul
        className="m-0 grid list-none grid-cols-2 gap-3 p-0 min-[420px]:grid-cols-3"
        aria-label="Pessoas da sala"
      >
        {players.map((player) => {
          const chosen = selected === player.id;
          // A sala pode proibir escolher a si mesmo: o próprio nome fica visível, mas desabilitado.
          const blocked = player.id === me.playerId && !view.settings.allowSelfVote;
          return (
            <li key={player.id}>
              <button
                type="button"
                aria-pressed={chosen}
                disabled={!opened || blocked}
                title={blocked ? 'Nesta sala, não vale escolher você mesmo.' : undefined}
                onClick={() => {
                  setChoice({ question: index, id: player.id });
                  setError(null);
                }}
                className={`flex h-full min-h-28 w-full flex-col items-center justify-start gap-1.5 rounded-[14px_18px_12px_16px] border-2 border-ink px-2 py-3 transition-transform disabled:opacity-50 ${
                  chosen ? 'scale-[1.03] bg-postit shadow-sticker' : 'bg-white active:scale-[0.97]'
                }`}
              >
                <Avatar avatar={player.avatar} size="56px" />
                <span className="w-full text-lg leading-tight break-words">
                  {player.name}
                  {player.id === me.playerId && (
                    <span className="block text-base text-ink-soft">(você)</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {error && <ErrorText>{error}</ErrorText>}
      <CrayonButton
        variant="green"
        className="w-full"
        disabled={sending || !opened || !selected}
        onClick={() => void confirm()}
      >
        {sending ? 'Enviando...' : sent !== null ? 'Trocar escolha' : 'Confirmar escolha'}
      </CrayonButton>
      {editing && (
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="min-h-11 text-xl underline decoration-dashed underline-offset-4"
        >
          Manter a escolha enviada
        </button>
      )}
    </div>
  );
}
