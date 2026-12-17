/** Limites do jogo. Ficam num só lugar para o cliente e o servidor validarem igual. */
export const LIMITS = {
  minPlayers: 2,
  maxPlayersCap: 20,
  defaultMaxPlayers: 12,
  maxQuestions: 50,
  questionMaxLength: 200,
  answerMaxLength: 150,
  playerNameMaxLength: 20,
  roomNameMaxLength: 40,
} as const;
