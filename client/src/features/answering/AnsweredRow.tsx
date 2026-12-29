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
 * Mostra só quem respondeu, nunca o que respondeu. Com a votação anônima, nos votos, mostra
 * só quem está na partida, sem marcar ninguém: a contagem fica no texto ao lado.
 */
export function AnsweredRow({
  players,
  progress,
  size = '44px',
  showNames = false,
  doneLabel = 'já respondeu',
  pendingLabel = 'ainda não respondeu',
}: AnsweredRowProps) {
  // Votação anônima: ninguém fica sabendo quem já votou; todos aparecem iguais, sem visto.
  const done = new Set(progress.anonymous ? [] : progress.doneIds);
  const byId = new Map(players.map((player) => [player.id, player]));
  const expected = progress.expectedIds
    .map((id) => byId.get(id))
    .filter((player): player is PublicPlayer => player !== undefined)
    // Quem já respondeu aparece primeiro.
    .sort((a, b) => Number(done.has(b.id)) - Number(done.has(a.id)));

  return (
    <div className="flex flex-col items-center gap-2">
      {progress.anonymous && (
        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-dashed border-ink-soft/70 bg-white/80 px-3 py-0.5 text-[clamp(16px,1.3vw,26px)] text-ink-soft">
          <svg
            viewBox="0 0 24 24"
            className="size-[1em]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          Votação anônima: só a contagem aparece
        </span>
      )}
      <ul className="m-0 flex list-none flex-wrap justify-center gap-[clamp(6px,1.2vw,26px)] p-0">
        {expected.map((player) => {
          const answered = done.has(player.id);
          return (
            <li
              key={player.id}
              className="flex flex-col items-center gap-1"
              style={{ opacity: answered || progress.anonymous ? 1 : 0.55 }}
            >
              <span className="relative">
                <Avatar
                  avatar={player.avatar}
                  size={size}
                  label={`${player.name}${progress.anonymous ? '' : `: ${answered ? doneLabel : pendingLabel}`}${player.connected ? '' : ', sem conexão'}`}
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
                <span className="text-[clamp(14px,1.1vw,22px)] text-warn-deep">sem conexão</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
