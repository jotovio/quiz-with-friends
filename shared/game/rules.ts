import type { GameState, Player, Question } from './types';

/** Consultas sobre o estado, usadas pela máquina, pela pontuação e pelas visões. */

export function activePlayers(state: GameState): Player[] {
  return state.players.filter((player) => player.status === 'active');
}

/** Quem ocupa um lugar na sala: jogando ou esperando para entrar na próxima pergunta. */
export function seatedPlayers(state: GameState): Player[] {
  return state.players.filter(
    (player) => player.status === 'active' || player.status === 'waiting',
  );
}

/** O jogador participa da pergunta indicada (quem entrou no meio só conta dali em diante). */
export function playsQuestion(player: Player, index: number): boolean {
  return (player.firstQuestion ?? 0) <= index;
}

/** Jogadores ativos que participam da pergunta indicada. */
export function playersOfQuestion(state: GameState, index: number): Player[] {
  return activePlayers(state).filter((player) => playsQuestion(player, index));
}

/**
 * Quando quem chega agora começa a jogar: na próxima pergunta (se ainda vai abrir alguma
 * pergunta nesta partida) ou só na próxima partida.
 */
export function nextEntryPoint(state: GameState): 'question' | 'game' {
  if (isLastQuestion(state)) return 'game';
  if (state.settings.votingTiming === 'each') {
    return ['answering', 'voting', 'vote_closed'].includes(state.phase) ? 'question' : 'game';
  }
  return state.phase === 'answering' ? 'question' : 'game';
}

export function findPlayer(state: GameState, playerId: string): Player | undefined {
  return state.players.find((player) => player.id === playerId);
}

export function questionAt(state: GameState, index: number): Question | undefined {
  return state.questions[index];
}

export function currentQuestion(state: GameState): Question | undefined {
  return questionAt(state, state.questionIndex);
}

export function isLastQuestion(state: GameState): boolean {
  return state.questionIndex >= state.questions.length - 1;
}

/**
 * Autores em quem este jogador pode votar: respostas enviadas por jogadores ativos (a própria
 * só se a sala permitir votar na própria resposta). Quem entrou no meio da partida não vota nas
 * perguntas anteriores à entrada.
 */
export function voteTargets(state: GameState, questionId: string, voterId: string): string[] {
  const voter = findPlayer(state, voterId);
  const index = state.questions.findIndex((question) => question.id === questionId);
  if (!voter || !playsQuestion(voter, index)) return [];
  const answers = state.answers[questionId] ?? {};
  const ownAllowed = state.settings.allowOwnAnswerVote;
  return activePlayers(state)
    .filter(
      (player) =>
        (ownAllowed || player.id !== voterId) && answers[player.id]?.status === 'submitted',
    )
    .map((player) => player.id);
}

/**
 * Quem pode votar nesta pergunta: jogadores ativos que participaram dela e têm pelo menos uma
 * resposta para escolher. Quem participou e não respondeu também vota.
 */
export function eligibleVoters(state: GameState, questionId: string): string[] {
  return activePlayers(state)
    .filter((player) => voteTargets(state, questionId, player.id).length > 0)
    .map((player) => player.id);
}

/** Jogadores ativos que já responderam a pergunta indicada. */
export function playersWhoAnswered(state: GameState, questionId: string): string[] {
  const answers = state.answers[questionId] ?? {};
  return activePlayers(state)
    .filter((player) => answers[player.id] !== undefined)
    .map((player) => player.id);
}

/** Votantes elegíveis que já votaram na pergunta indicada. */
export function playersWhoVoted(state: GameState, questionId: string): string[] {
  const votes = state.votes[questionId] ?? {};
  return eligibleVoters(state, questionId).filter((id) => votes[id] !== undefined);
}
