import { activePlayers, playsQuestion } from './rules';
import { validVotesByQuestion } from './scoring';
import type { GameState } from './types';

/*
 * Prêmios do fim da partida, mostrados junto com a lista completa. Todos saem de dados reais
 * da partida e cada um traz o critério que o decidiu. Regras:
 * - sem dados suficientes, o prêmio não aparece (nada é inventado para preencher espaço);
 * - empate entre duas pessoas: as duas levam; três ou mais empatadas: o prêmio não aparece;
 * - no máximo três prêmios por partida; fora o dos tomates, a ordem muda a cada partida.
 */

export type AwardId =
  'tomatoes' | 'unanimous' | 'fastest' | 'almost' | 'famous' | 'unnoticed' | 'missing';

export interface Award {
  id: AwardId;
  title: string;
  /** Quem levou (duas pessoas quando há empate entre duas). */
  winnerIds: string[];
  /** O critério, com o número que decidiu: "Recebeu 7 tomates". */
  detail: string;
}

export const MAX_AWARDS = 3;

/** Ordem base dos prêmios; cada partida começa num ponto diferente dela. */
const ORDER: readonly AwardId[] = [
  'tomatoes',
  'unanimous',
  'fastest',
  'almost',
  'famous',
  'unnoticed',
  'missing',
];

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Quem tem o maior valor (pelo menos `min`); empate entre três ou mais não premia. */
function leaders(values: Map<string, number>, min: number, lowest = false): string[] {
  const valid = [...values.entries()].filter(([, value]) => (lowest ? true : value >= min));
  if (valid.length === 0) return [];
  const best = lowest
    ? Math.min(...valid.map(([, value]) => value))
    : Math.max(...valid.map(([, value]) => value));
  const winners = valid.filter(([, value]) => value === best).map(([id]) => id);
  return winners.length <= 2 ? winners : [];
}

function candidates(state: GameState): Map<AwardId, Award> {
  const players = activePlayers(state);
  const ids = new Set(players.map((player) => player.id));
  const received = validVotesByQuestion(state);
  const found = new Map<AwardId, Award>();
  const add = (id: AwardId, title: string, winnerIds: string[], detail: string) => {
    if (winnerIds.length > 0) found.set(id, { id, title, winnerIds, detail });
  };

  // Alvo favorito dos tomates: quem mais recebeu lançamentos no pódio (pelo menos 3).
  const tomatoes = new Map(Object.entries(state.throwTally).filter(([id]) => ids.has(id)));
  const tomatoWinners = leaders(tomatoes, 3);
  if (tomatoWinners.length > 0) {
    const count = tomatoes.get(tomatoWinners[0]!) ?? 0;
    add(
      'tomatoes',
      'Alvo favorito dos tomates',
      tomatoWinners,
      `Recebeu ${plural(count, 'lançamento', 'lançamentos')} no pódio`,
    );
  }

  // Perguntas de escrita e de cartas com votos: base de vários prêmios.
  const answered = state.questions.filter((question) => question.kind !== 'vote');
  const unanimous = new Map<string, number>();
  const zeroVotes = new Map<string, number>();
  const wins = new Set<string>();
  const votesTotal = new Map<string, number>();
  for (const question of answered) {
    const votes = received.get(question.id) ?? new Map<string, number>();
    const cast = [...votes.values()].reduce((sum, count) => sum + count, 0);
    const top = Math.max(0, ...votes.values());
    for (const [authorId, count] of votes) {
      votesTotal.set(authorId, (votesTotal.get(authorId) ?? 0) + count);
      if (count === top && top > 0) wins.add(authorId);
    }
    // Unanimidade: uma resposta levou todos os votos dados (pelo menos dois).
    if (cast >= 2) {
      for (const [authorId, count] of votes) {
        if (count === cast) unanimous.set(authorId, (unanimous.get(authorId) ?? 0) + 1);
      }
      // Ninguém notou: resposta enviada que não recebeu nenhum voto numa pergunta votada.
      const answers = state.answers[question.id] ?? {};
      for (const player of players) {
        if (answers[player.id]?.status === 'submitted' && !votes.get(player.id)) {
          zeroVotes.set(player.id, (zeroVotes.get(player.id) ?? 0) + 1);
        }
      }
    }
  }
  const unanimousWinners = leaders(unanimous, 1);
  if (unanimousWinners.length > 0) {
    const count = unanimous.get(unanimousWinners[0]!) ?? 0;
    add(
      'unanimous',
      'Unanimidade',
      unanimousWinners,
      `Levou todos os votos em ${plural(count, 'pergunta', 'perguntas')}`,
    );
  }
  const unnoticedWinners = leaders(zeroVotes, 2);
  if (unnoticedWinners.length > 0) {
    const count = zeroVotes.get(unnoticedWinners[0]!) ?? 0;
    add(
      'unnoticed',
      'Ninguém entendeu',
      unnoticedWinners,
      `${plural(count, 'resposta ficou', 'respostas ficaram')} sem nenhum voto`,
    );
  }

  // Quase lá: muitos votos (pelo menos 2) sem vencer nenhuma pergunta.
  const almost = new Map([...votesTotal].filter(([id]) => !wins.has(id)));
  const almostWinners = leaders(almost, 2);
  if (almostWinners.length > 0) {
    const count = almost.get(almostWinners[0]!) ?? 0;
    add(
      'almost',
      'Quase lá',
      almostWinners,
      `${plural(count, 'voto', 'votos')} e nenhuma pergunta vencida`,
    );
  }

  // Celebridade da roda: o mais escolhido nas perguntas de votação (pelo menos 2 delas).
  const voteQuestions = state.questions.filter((question) => question.kind === 'vote');
  if (voteQuestions.length >= 2) {
    const chosen = new Map<string, number>();
    for (const question of voteQuestions) {
      for (const [id, count] of received.get(question.id) ?? []) {
        chosen.set(id, (chosen.get(id) ?? 0) + count);
      }
    }
    const famous = leaders(chosen, 3);
    if (famous.length > 0) {
      const count = chosen.get(famous[0]!) ?? 0;
      add(
        'famous',
        'Celebridade da roda',
        famous,
        `${plural(count, 'escolha', 'escolhas')} nas perguntas de votação`,
      );
    }
  }

  // Dedo mais rápido: menor tempo médio de resposta (quem respondeu ao menos duas
  // perguntas; precisa de pelo menos duas pessoas na disputa).
  const times = new Map<string, number>();
  for (const player of players) {
    const delays: number[] = [];
    for (const [index, question] of state.questions.entries()) {
      if (!playsQuestion(player, index)) continue;
      const answer = state.answers[question.id]?.[player.id];
      const opened = state.openedAt[question.id];
      if (answer?.status !== 'submitted' || opened === undefined) continue;
      delays.push(Math.max(0, answer.at - opened));
    }
    if (delays.length >= 2) {
      times.set(player.id, delays.reduce((sum, value) => sum + value, 0) / delays.length);
    }
  }
  if (times.size >= 2) {
    const rounded = new Map([...times].map(([id, ms]) => [id, Math.round(ms / 100) / 10]));
    const fastest = leaders(rounded, 0, true);
    if (fastest.length > 0) {
      const seconds = rounded.get(fastest[0]!) ?? 0;
      add(
        'fastest',
        'Dedo mais rápido',
        fastest,
        `Respondeu em ${seconds.toLocaleString('pt-BR')} s, em média`,
      );
    }
  }

  // Sumiu no mapa: mais perguntas sem resposta (pelo menos 2).
  const missed = new Map<string, number>();
  for (const player of players) {
    let count = 0;
    for (const [index, question] of state.questions.entries()) {
      if (!playsQuestion(player, index)) continue;
      if (state.answers[question.id]?.[player.id]?.status === 'missed') count += 1;
    }
    if (count > 0) missed.set(player.id, count);
  }
  const missingWinners = leaders(missed, 2);
  if (missingWinners.length > 0) {
    const count = missed.get(missingWinners[0]!) ?? 0;
    add(
      'missing',
      'Sumiu no mapa',
      missingWinners,
      `Ficou sem responder ${plural(count, 'pergunta', 'perguntas')}`,
    );
  }

  return found;
}

/**
 * Até três prêmios da partida. O dos tomates, quando existe, vem sempre (é o que a sala acabou
 * de fazer junta); os outros seguem uma ordem que começa num ponto diferente a cada partida.
 */
export function computeAwards(state: GameState): Award[] {
  const found = candidates(state);
  const rest = ORDER.filter((id) => id !== 'tomatoes');
  const start = state.round % rest.length;
  const order: AwardId[] = ['tomatoes', ...rest.slice(start), ...rest.slice(0, start)];
  return order.flatMap((id) => found.get(id) ?? []).slice(0, MAX_AWARDS);
}
