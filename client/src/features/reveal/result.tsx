import type { QuestionKind } from '../../../../shared/game/types';
import type { PublicPlayer, QuestionResult } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';
import type { Highlight } from './AnswerCard';
import { CARD_GAP, cardBasis } from './layout';

/** Votos recebidos por uma opção (autor ou jogador). */
export function votesFor(result: QuestionResult, id: string | null): number {
  if (id === null) return 0;
  return result.counts.find((count) => count.targetId === id)?.votes ?? 0;
}

/** Vencedor(es) brilham, os outros ficam apagados; sem nenhum voto, ninguém se destaca. */
export function highlightFor(result: QuestionResult | null, id: string | null): Highlight {
  if (!result || result.winnerIds.length === 0 || id === null) return null;
  return result.winnerIds.includes(id) ? 'winner' : 'dim';
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
}

/** Frase do resultado: o vencedor, o empate (sem sortear ninguém) ou nenhum voto. */
export function resultSentence(
  result: QuestionResult,
  players: PublicPlayer[],
  kind: QuestionKind,
): string {
  const vote = kind === 'vote';
  const item = kind === 'cards' ? 'carta' : 'resposta';
  const names = result.winnerIds.map(
    (id) => players.find((player) => player.id === id)?.name ?? 'Jogador',
  );
  if (names.length === 0) {
    return vote
      ? 'Ninguém foi escolhido nesta pergunta.'
      : `Nenhuma ${item} recebeu votos nesta pergunta.`;
  }
  const top = votesFor(result, result.winnerIds[0] ?? null);
  const count = `${top} ${top === 1 ? 'voto' : 'votos'}`;
  if (result.tie) {
    return vote
      ? `Empate! ${joinNames(names)} ficaram com ${count} cada.`
      : `Empate! As ${item}s de ${joinNames(names)} ficaram com ${count} cada.`;
  }
  return vote
    ? `${names[0]} foi a pessoa mais escolhida, com ${count}!`
    : `A mais votada é de ${names[0]}, com ${count}!`;
}

interface LikelyResultProps {
  result: QuestionResult;
  players: PublicPlayer[];
  /** Marca o próprio jogador (no celular). */
  meId?: string;
  size: 'tv' | 'phone';
}

/** Resultado do "Quem é mais provável?": as pessoas da roda, da mais escolhida para a menos. */
export function LikelyResult({ result, players, meId, size }: LikelyResultProps) {
  const byId = new Map(players.map((player) => [player.id, player]));
  const top = result.counts[0]?.votes ?? 0;
  const tv = size === 'tv';
  return (
    <ol
      aria-label="Resultado da pergunta"
      style={tv ? { gap: CARD_GAP } : undefined}
      className={`m-0 list-none p-0 ${
        tv ? 'flex flex-wrap justify-center' : 'grid grid-cols-1 gap-3'
      }`}
    >
      {result.counts.map((count, index) => {
        const player = byId.get(count.targetId);
        if (!player) return null;
        const highlight = highlightFor(result, count.targetId);
        const state =
          highlight === 'winner'
            ? `result-winner bg-postit ${tv ? '' : 'result-soft'}`
            : highlight === 'dim'
              ? 'result-dim bg-white'
              : 'bg-white shadow-sticker';
        return (
          <li
            key={count.targetId}
            data-highlight={highlight ?? undefined}
            className={`anim-slap flex min-w-0 items-center gap-[clamp(10px,1.2vw,20px)] rounded-[20px_24px_18px_22px] border-2 border-ink p-[clamp(10px,1.2vw,22px)] ${state}`}
            style={{
              animationDelay: `${index * 90}ms`,
              ...(tv
                ? { flex: `0 1 ${cardBasis(result.counts.length > 4 ? 4 : 3, '520px')}` }
                : {}),
            }}
          >
            <Avatar avatar={player.avatar} size={tv ? 'clamp(56px,5vw,104px)' : '52px'} />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span
                className={`leading-tight break-words ${tv ? 'text-[clamp(22px,2.2vw,44px)]' : 'text-[22px]'}`}
              >
                {player.name}
                {player.id === meId && ' (você)'}
              </span>
              <span className="flex items-center gap-[0.6em]">
                <span
                  aria-hidden="true"
                  className="block h-[clamp(10px,0.9vw,18px)] min-w-0 flex-1 rounded-full border-2 border-ink bg-white"
                >
                  <span
                    className="block h-full rounded-full bg-crayon-blue"
                    style={{ width: top > 0 ? `${(count.votes / top) * 100}%` : '0%' }}
                  />
                </span>
                <span
                  className={`shrink-0 font-hand leading-none whitespace-nowrap ${tv ? 'text-[clamp(22px,2vw,44px)]' : 'text-[24px]'}`}
                >
                  {count.votes} {count.votes === 1 ? 'voto' : 'votos'}
                </span>
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
