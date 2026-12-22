import { useState } from 'react';
import type { GameView } from '../../../../shared/game/views';
import { audio } from '../../audio/AudioManager';
import { api } from '../../session/api';
import { CrayonButton } from '../../ui/CrayonButton';
import { ErrorText } from '../../ui/Notice';
import { AnswerPlayingCard } from './AnswerPlayingCard';
import { TimeUpCard } from './TimeUpCard';

interface CardHandProps {
  view: GameView;
  opened: boolean;
  timeUp: boolean;
}

/**
 * "Cartas Sem Filtro" no celular: a mão de cartas (só este aparelho recebe), a carta jogada
 * e o botão de reiniciar a mão, que o servidor limita conforme a configuração da sala.
 */
export function CardHand({ view, opened, timeUp }: CardHandProps) {
  const me = view.me;
  const index = view.currentQuestion?.index ?? 0;
  const sent = me?.myCardId ?? null;
  const [choice, setChoice] = useState<{ question: number; id: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [editingIndex, setEditingIndex] = useState(index);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (editingIndex !== index) {
    setEditingIndex(index);
    setEditing(false);
    setConfirmReset(false);
    setError(null);
  }
  if (!me) return null;

  const hand = me.hand ?? [];
  const selected = choice?.question === index ? choice.id : null;
  const showHand = sent === null || editing;

  async function play() {
    if (!selected) return setError('Toque numa carta antes de jogar.');
    setBusy(true);
    setError(null);
    const result = await api.playerCommand({ type: 'submit_answer', cardId: selected });
    setBusy(false);
    if (!result.ok) return setError(result.error.message);
    audio.play('answerSent');
    setChoice(null);
    setEditing(false);
  }

  async function resetHand() {
    setBusy(true);
    setError(null);
    const result = await api.playerCommand({ type: 'reset_hand' });
    setBusy(false);
    setConfirmReset(false);
    setChoice(null);
    if (!result.ok) setError(result.error.message);
  }

  const resetControl = !view.settings.resetHandEachQuestion && (
    <ResetHandControl
      left={me.handResetsLeft}
      enabled={me.canResetHand && !busy}
      confirming={confirmReset}
      onAsk={() => setConfirmReset(true)}
      onCancel={() => setConfirmReset(false)}
      onConfirm={() => void resetHand()}
    />
  );

  if (showHand && timeUp) return <TimeUpCard sent={sent !== null} noun="carta" />;

  if (!showHand) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3" data-testid="carta-jogada">
          <p className="anim-pop m-0 font-hand text-[34px] leading-tight text-ink-green">
            Carta jogada!
          </p>
          <AnswerPlayingCard text={me.myAnswer ?? ''} tilt={-1.5} />
          <p className="m-0 text-xl text-ink-soft">
            Aguardando os outros jogadores... Ninguém vê quem jogou cada carta até o fim da votação.
          </p>
          {view.settings.allowEditAnswer && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-11 self-start text-xl underline decoration-dashed underline-offset-4"
            >
              Trocar de carta
            </button>
          )}
        </div>
        <p className="m-0 text-lg text-ink-soft">
          Na sua mão: {hand.length} {hand.length === 1 ? 'carta' : 'cartas'}.
        </p>
        {resetControl}
        {error && <ErrorText>{error}</ErrorText>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-[26px] leading-tight">Sua mão</h2>
        <span className="text-lg text-ink-soft">
          {hand.length} {hand.length === 1 ? 'carta' : 'cartas'}
        </span>
      </div>
      {hand.length === 0 ? (
        <p className="m-0 rounded-2xl border-2 border-dashed border-ink-soft bg-white px-4 py-3 text-xl">
          Você está sem cartas: o baralho acabou. Novas cartas voltam para o baralho a cada
          pergunta.
        </p>
      ) : (
        <ul
          className="m-0 grid list-none grid-cols-1 gap-3 p-0 min-[460px]:grid-cols-2"
          aria-label="Cartas na sua mão"
        >
          {hand.map((card, position) => (
            <li key={card.id}>
              <AnswerPlayingCard
                text={card.text}
                tilt={position % 2 === 0 ? -0.8 : 0.8}
                selected={selected === card.id}
                disabled={!opened}
                onSelect={() => {
                  setChoice({ question: index, id: card.id });
                  setError(null);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <CrayonButton
        variant="green"
        className="w-full"
        disabled={busy || !opened || !selected}
        onClick={() => void play()}
      >
        {busy ? 'Enviando...' : sent !== null ? 'Trocar pela carta escolhida' : 'Jogar esta carta'}
      </CrayonButton>
      {editing && (
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="min-h-11 text-xl underline decoration-dashed underline-offset-4"
        >
          Manter a carta jogada
        </button>
      )}
      {resetControl}
    </div>
  );
}

interface ResetHandControlProps {
  /** Reinicializações restantes; null é ilimitado. */
  left: number | null;
  enabled: boolean;
  confirming: boolean;
  onAsk: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}

function ResetHandControl({
  left,
  enabled,
  confirming,
  onAsk,
  onCancel,
  onConfirm,
}: ResetHandControlProps) {
  const remaining =
    left === null
      ? 'Reinicializações ilimitadas'
      : left === 0
        ? 'Nenhuma reinicialização restante'
        : `${left} ${left === 1 ? 'reinicialização restante' : 'reinicializações restantes'}`;

  return (
    <div className="flex flex-col gap-2 rounded-2xl border-2 border-dashed border-ink-soft/60 bg-white/70 px-4 py-3">
      {confirming ? (
        <>
          <p className="m-0 text-xl">Trocar todas as cartas da mão por três novas?</p>
          <div className="flex flex-wrap gap-3">
            <CrayonButton variant="red" className="min-h-12 px-5 text-2xl" onClick={onConfirm}>
              Trocar
            </CrayonButton>
            <CrayonButton variant="white" className="min-h-12 px-5 text-2xl" onClick={onCancel}>
              Cancelar
            </CrayonButton>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-lg text-ink-soft" data-testid="reinicializacoes">
            {remaining}
          </span>
          <CrayonButton
            variant="white"
            className="min-h-12 px-5 text-2xl"
            disabled={!enabled}
            onClick={onAsk}
          >
            Reiniciar mão
          </CrayonButton>
        </div>
      )}
    </div>
  );
}
