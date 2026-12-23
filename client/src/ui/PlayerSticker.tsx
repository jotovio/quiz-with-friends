import { useState, type ReactNode } from 'react';
import type { PublicPlayer } from '../../../shared/game/views';
import { Avatar } from '../avatars/Avatar';

interface PlayerStickerProps {
  player: PublicPlayer;
  tilt?: number;
  /** Destaca o próprio jogador. */
  isMe?: boolean;
  /** Quando informado, mostra o botão de remover (só no console do administrador). */
  onKick?: () => void;
  avatarSize?: string;
}

/** Cartão de um jogador: avatar, nome e se está conectado. */
export function PlayerSticker({
  player,
  tilt = 0,
  isMe = false,
  onKick,
  avatarSize = 'clamp(64px, 8vw, 140px)',
}: PlayerStickerProps) {
  return (
    <li
      className={`anim-slap flex w-[clamp(130px,11vw,210px)] list-none flex-col items-center gap-1 rounded-[20px_24px_18px_22px] border-2 border-ink px-2 pt-3 pb-3 text-center shadow-sticker ${
        isMe ? 'bg-postit' : 'bg-white'
      }`}
      style={{ rotate: `${tilt}deg` }}
    >
      <Avatar avatar={player.avatar} size={avatarSize} />
      <span className="max-w-full truncate text-[clamp(20px,1.8vw,32px)] leading-tight">
        {player.name}
        {isMe && <span className="sr-only"> (você)</span>}
      </span>
      <span
        className={`text-[clamp(15px,1.1vw,20px)] ${player.connected ? 'text-ink-green' : 'text-[#A35E00]'}`}
      >
        {player.connected ? 'conectado' : 'reconectando...'}
      </span>
      {onKick && <KickButton name={player.name} onKick={onKick} />}
    </li>
  );
}

/** Remover pede confirmação no próprio botão, para evitar expulsar alguém sem querer. */
function KickButton({ name, onKick }: { name: string; onKick: () => void }): ReactNode {
  const [confirming, setConfirming] = useState(false);
  return confirming ? (
    <span className="mt-1 flex gap-2">
      <button
        type="button"
        onClick={onKick}
        className="min-h-11 rounded-xl border-2 border-ink bg-crayon-red px-3 text-lg text-white"
      >
        Remover
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="min-h-11 rounded-xl border-2 border-ink bg-white px-3 text-lg"
      >
        Manter
      </button>
    </span>
  ) : (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      aria-label={`Remover ${name} da sala`}
      className="mt-1 min-h-11 rounded-xl px-3 text-lg text-ink-soft underline decoration-dashed underline-offset-4 hover:text-crayon-red"
    >
      remover
    </button>
  );
}
