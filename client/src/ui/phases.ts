import type { Phase } from '../../../shared/game/types';

export const PHASE_LABELS: Record<Phase, string> = {
  lobby: 'esperando os jogadores',
  answering: 'respondendo às perguntas',
  answers_closed: 'respostas encerradas',
  revealing: 'revelando as respostas',
  voting: 'votação',
  vote_closed: 'votação encerrada',
  podium: 'pódio',
  ranking: 'ranking',
  finished: 'partida encerrada',
};
