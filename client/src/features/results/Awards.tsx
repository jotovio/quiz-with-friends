import type { Award, AwardId } from '../../../../shared/game/awards';
import type { NightView, PublicPlayer } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';
import { points } from './format';

/** Cor do selo de cada prêmio: papéis diferentes, como certificados colados na parede. */
const PAPER: Record<AwardId, string> = {
  tomatoes: 'bg-rose',
  unanimous: 'bg-postit',
  fastest: 'bg-sky',
  almost: 'bg-lilac',
  famous: 'bg-mint',
  unnoticed: 'bg-stone',
  missing: 'bg-silver',
};

const TILTS = [-1.8, 1.2, -0.8];

/** Medalha desenhada a traço, com a fita. */
function Medal() {
  return (
    <svg viewBox="0 0 48 56" className="h-[2.2em] w-auto shrink-0" aria-hidden="true">
      <path
        d="M14 2l8 18M34 2l-8 18"
        stroke="var(--color-crayon-red)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <circle
        cx="24"
        cy="36"
        r="16"
        fill="var(--color-crayon-yellow)"
        stroke="#2b2a33"
        strokeWidth="3"
      />
      <path
        d="M24 27l2.8 5.6 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2-4.5-4.4 6.2-.9z"
        fill="#fff"
        stroke="#2b2a33"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Prêmios da partida: dois ou três selos com quem levou e o critério de cada um (os números
 * vêm da partida, nada é sorteado). Sem prêmios, a seção nem aparece.
 */
export function AwardsShelf({
  awards,
  players,
  size = 'clamp(18px, 1.6vw, 32px)',
}: {
  awards: Award[] | null;
  players: PublicPlayer[];
  size?: string;
}) {
  if (!awards || awards.length === 0) return null;
  const byId = new Map(players.map((player) => [player.id, player]));
  return (
    <section
      aria-labelledby="premios"
      className="flex flex-col gap-[0.6em]"
      style={{ fontSize: size }}
    >
      <h2 id="premios" className="m-0 text-[1.5em] leading-tight">
        Prêmios da partida
      </h2>
      <ul
        data-testid="premios"
        className="m-0 grid list-none grid-cols-1 gap-[0.8em] p-0 sm:grid-cols-[repeat(auto-fit,minmax(14em,1fr))]"
      >
        {awards.map((award, index) => (
          <li
            key={award.id}
            className={`anim-slap flex flex-col items-center gap-[0.35em] rounded-[16px_20px_14px_18px] border-2 border-ink px-[0.8em] py-[0.7em] shadow-[3px_3px_0_var(--color-ink)] ${PAPER[award.id]}`}
            style={{
              rotate: `${TILTS[index % TILTS.length]}deg`,
              animationDelay: `${index * 160}ms`,
            }}
          >
            <div className="flex items-center gap-[0.4em]">
              <Medal />
              <h3 className="m-0 text-[1.15em] leading-tight">{award.title}</h3>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-[0.8em] gap-y-[0.3em]">
              {award.winnerIds.map((id) => {
                const player = byId.get(id);
                if (!player) return null;
                return (
                  <span key={id} className="inline-flex items-center gap-[0.35em]">
                    <Avatar avatar={player.avatar} size="1.8em" />
                    {player.name}
                  </span>
                );
              })}
            </div>
            <p className="m-0 text-[max(14px,0.8em)] leading-snug text-ink-soft">
              {award.winnerIds.length > 1 ? `Empate: ${award.detail.toLowerCase()}` : award.detail}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Placar da noite: os pontos de todas as partidas seguidas desta sala, somados. */
export function NightBoard({
  night,
  highlightId,
  size = 'clamp(18px, 1.6vw, 32px)',
}: {
  night: NightView | null;
  highlightId?: string;
  size?: string;
}) {
  if (!night) return null;
  return (
    <section
      aria-labelledby="placar-da-noite"
      data-testid="placar-da-noite"
      className="flex flex-col gap-[0.5em] rounded-[18px_22px_16px_20px] border-2 border-ink bg-white px-[0.8em] py-[0.7em]"
      style={{ fontSize: size }}
    >
      <h2 id="placar-da-noite" className="m-0 text-[1.4em] leading-tight">
        Placar da noite
      </h2>
      <p className="m-0 text-[max(14px,0.8em)] text-ink-soft">
        {night.matches} {night.matches === 1 ? 'partida somada' : 'partidas somadas'}
      </p>
      <ol className="m-0 flex list-none flex-col gap-[0.35em] p-0">
        {night.rows.map((row) => (
          <li
            key={row.key}
            className={`flex items-center gap-[0.5em] rounded-[12px_16px_10px_14px] border-2 border-ink/60 px-[0.5em] py-[0.2em] ${
              row.playerId === highlightId ? 'bg-postit' : 'bg-white'
            }`}
          >
            <span className="w-[2.2em] shrink-0 font-hand">{row.position}º</span>
            <Avatar avatar={row.avatar} size="1.7em" />
            <span className="min-w-0 flex-1 truncate">
              {row.name}
              {row.playerId === highlightId && <span className="text-ink-soft"> (você)</span>}
            </span>
            <span className="flex shrink-0 flex-col items-center leading-tight">
              <span>{points(row.points)}</span>
              <span className="text-[max(14px,0.65em)] text-ink-soft">
                {row.matches} {row.matches === 1 ? 'partida' : 'partidas'}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Placar da noite em uma linha (lobby entre partidas): os primeiros colocados até agora. */
export function NightStrip({
  night,
  className = '',
}: {
  night: NightView | null;
  className?: string;
}) {
  if (!night) return null;
  const top = night.rows.slice(0, 5);
  return (
    <section
      aria-labelledby="placar-da-noite-resumo"
      data-testid="placar-da-noite-resumo"
      className={`flex flex-wrap items-center justify-center gap-x-[0.6em] gap-y-[0.3em] ${className}`}
    >
      <h2 id="placar-da-noite-resumo" className="m-0 text-[1.2em] leading-tight">
        Placar da noite ({night.matches} {night.matches === 1 ? 'partida' : 'partidas'}):
      </h2>
      <ol className="m-0 flex list-none flex-wrap justify-center gap-[0.4em] p-0">
        {top.map((row) => (
          <li
            key={row.key}
            className="inline-flex items-center gap-[0.3em] rounded-full border-2 border-ink bg-white py-[0.1em] pr-[0.7em] pl-[0.15em]"
          >
            <Avatar avatar={row.avatar} size="1.5em" />
            {row.position}º {row.name} · {points(row.points)}
          </li>
        ))}
      </ol>
    </section>
  );
}
