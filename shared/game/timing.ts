/*
 * Tempos da partida. Todos os horários são do relógio do servidor (ms desde 1970).
 */

/** Opções prontas de tempo para responder, em segundos. */
export const ANSWER_TIME_PRESETS = [15, 30, 45, 60, 90, 120] as const;
/** Limites do tempo personalizado, em segundos. */
export const ANSWER_TIME_MIN_SEC = 10;
export const ANSWER_TIME_MAX_SEC = 600;

/**
 * Abertura de cada pergunta: a transição que mostra o número da pergunta antes de liberar
 * as respostas. O tempo para responder só começa a contar depois dela. Os testes de
 * integração rodam o servidor com abertura zero, para não esperar a animação.
 */
export const QUESTION_INTRO_MS = 3_000;
export const QUESTION_INTRO_MAX_MS = 10_000;

/**
 * Tolerância depois do fim do tempo: uma resposta enviada no último instante pode chegar
 * um pouco depois, por causa da rede. Passada a tolerância, a pergunta fecha.
 */
export const ANSWER_GRACE_MS = 500;

/** Quanto antes da abertura uma resposta ainda é aceita (relógios nunca batem perfeitamente). */
export const EARLY_ANSWER_TOLERANCE_MS = 300;

export function isValidAnswerTimeLimit(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= ANSWER_TIME_MIN_SEC &&
      value <= ANSWER_TIME_MAX_SEC)
  );
}

/** Texto curto para um limite de tempo: "45 s", "2 min", "1 min 30 s" ou "Sem limite". */
export function formatTimeLimit(seconds: number | null): string {
  if (seconds === null) return 'Sem limite';
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
}

/**
 * Quanto tempo o vencedor de cada pergunta fica em destaque antes de o jogo seguir
 * sozinho para a próxima pergunta ou o próximo resultado.
 */
export const RESULT_HIGHLIGHT_MS = 4_500;
