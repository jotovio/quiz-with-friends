import type { MissedReason } from '../../../../shared/game/types';
import type { PublicPlayer, RevealView } from '../../../../shared/game/views';

/** Como cada motivo aparece na tela. */
export const MISSED_LABELS: Record<MissedReason, string> = {
  timeout: 'Tempo esgotado',
  disconnected: 'Sem conexão',
  closed: 'Não respondeu',
};

const ORDER: MissedReason[] = ['timeout', 'disconnected', 'closed'];

/** Quem ficou sem resposta, separado pelo motivo. */
export function MissingAnswers({
  reveal,
  players,
  className = '',
}: {
  reveal: RevealView;
  players: PublicPlayer[];
  className?: string;
}) {
  const byId = new Map(players.map((player) => [player.id, player.name]));
  const groups = ORDER.map((reason) => ({
    reason,
    names: reveal.missingIds
      .filter((id) => (reveal.missingReasons[id] ?? 'closed') === reason)
      .map((id) => byId.get(id))
      .filter((name): name is string => Boolean(name)),
  })).filter((group) => group.names.length > 0);

  if (groups.length === 0) return null;
  return (
    <ul
      aria-label="Sem resposta"
      className={`m-0 flex list-none flex-wrap justify-center gap-x-6 gap-y-1 p-0 text-ink-soft ${className}`}
    >
      {groups.map((group) => (
        <li key={group.reason}>
          <span className="font-bold">{MISSED_LABELS[group.reason]}:</span> {group.names.join(', ')}
        </li>
      ))}
    </ul>
  );
}
