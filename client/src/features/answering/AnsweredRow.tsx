import type { Progress, PublicPlayer } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';

interface AnsweredRowProps {
  players: PublicPlayer[];
  progress: Progress;
  /** Tamanho de cada avatar em CSS. */
  size?: string;
  showNames?: boolean;
  /** Textos para leitores de tela: o que significa estar marcado ou não. */
  doneLabel?: string;
  pendingLabel?: string;
}

/**
 * Quem já respondeu (colorido, com um visto) e quem ainda falta (apagado).
 * Mostra só quem respondeu, nunca o que respondeu.
 */
export function AnsweredRow({
  players,
  progress,
  size = '44px',
  showNames = false,
  doneLabel = 'já respondeu',
  pendingLabel = 'ainda não respondeu',
}: AnsweredRowProps) {
  const done = new Set(progress.doneIds);
  const byId = new Map(players.map((player) => [player.id, player]));
  const expected = progress.expectedIds
    .map((id) => byId.get(id))
    .filter((player): player is PublicPlayer => player !== undefined)
    // Quem já respondeu aparece primeiro.
    .sort((a, b) => Number(done.has(b.id)) - Number(done.has(a.id)));

  return (
    <ul className="m-0 flex list-none flex-wrap justify-center gap-[clamp(6px,1.2vw,26px)] p-0">
      {expected.map((player) => {
        const answered = done.has(player.id);
        return (
          <li
            key={player.id}
            className="flex flex-col items-center gap-1"
            style={{ opacity: answered ? 1 : 0.55 }}
          >
            <span className="relative">
              <Avatar
                avatar={player.avatar}
                size={size}
                label={`${player.name}: ${answered ? doneLabel : pendingLabel}${player.connected ? '' : ', sem conexão'}`}
              />
              {answered && (
                <span
                  aria-hidden="true"
                  className="anim-pop absolute -right-1 bottom-0 flex size-[38%] items-center justify-center rounded-full border-2 border-ink bg-crayon-green"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="size-[65%]"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                </span>
              )}
            </span>
            {showNames && (
              <span className="max-w-[8em] truncate text-[clamp(16px,1.4vw,28px)]">
                {player.name}
              </span>
            )}
            {/* Quem está sem conexão aparece marcado: o administrador sabe por que a rodada não avança. */}
            {showNames && !answered && !player.connected && (
              <span className="text-[clamp(14px,1.1vw,22px)] text-[#8A4F00]">sem conexão</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
