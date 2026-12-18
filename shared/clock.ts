/*
 * Estimativa da diferença entre o relógio do aparelho e o do servidor.
 *
 * O servidor é quem manda no tempo da partida (quando a pergunta abre, quando o
 * tempo acaba, quando o pódio começa). Cada aparelho mede essa diferença com o
 * mesmo truque do NTP: manda um ping, anota quando saiu e quando voltou, e supõe
 * que o servidor respondeu no meio do caminho. Das medidas feitas, vale a de ida
 * e volta mais rápida, que é a menos distorcida pela rede.
 */

export interface ClockSample {
  /** Quanto somar ao relógio do aparelho para chegar ao do servidor (ms). */
  offset: number;
  /** Tempo de ida e volta da medida (ms). */
  rtt: number;
}

export function clockSample(sentAt: number, serverTime: number, receivedAt: number): ClockSample {
  const rtt = Math.max(0, receivedAt - sentAt);
  return { offset: serverTime - (sentAt + rtt / 2), rtt };
}

/** Melhor estimativa entre as medidas: a de menor ida e volta. */
export function bestOffset(samples: readonly ClockSample[]): number | null {
  let best: ClockSample | null = null;
  for (const sample of samples) {
    if (!best || sample.rtt < best.rtt) best = sample;
  }
  return best ? best.offset : null;
}

/** Quanto falta (ms) até um horário do servidor, nunca negativo. */
export function remainingMs(deadline: number, serverNow: number): number {
  return Math.max(0, deadline - serverNow);
}
