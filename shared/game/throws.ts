import type { Random } from './cards';
import { PODIUM_CUES } from './podium';
import { computeRanking } from './ranking';
import { findPlayer } from './rules';
import type { GameError, GameState, ThrowItem } from './types';

/*
 * Lançamentos no pódio (tomates e, raramente, outras coisas). Não mudam o estado da partida:
 * o servidor confere as regras daqui, sorteia o objeto e envia o mesmo evento para todos.
 */

export const THROW_RULES = {
  /**
   * Limite por jogador: dá para lançar vários seguidos, bem rápido, mas não sem parar.
   * No máximo `burst` lançamentos a cada `windowMs`, com pelo menos `minGapMs` entre dois.
   */
  burst: 8,
  windowMs: 2_000,
  minGapMs: 80,
  /** Chance de sair um objeto especial no lugar do tomate (dividida entre eles). */
  specialChance: 0.04,
  /** Objetos especiais, todos com a mesma chance entre si. */
  specials: ['egg', 'slipper', 'poop'] as const satisfies readonly ThrowItem[],
} as const;

/** Quem está no pódio (1º, 2º e 3º lugares, com os empatados) e pode receber lançamentos. */
export function podiumTargets(state: GameState): string[] {
  return computeRanking(state)
    .filter((entry) => entry.position <= 3)
    .map((entry) => entry.playerId);
}

/**
 * Confere se o jogador pode lançar agora: a partida terminou, a apresentação do pódio já
 * acabou, ele está na partida e o alvo está no pódio. O intervalo entre lançamentos fica com
 * o servidor, que sabe quando cada um lançou pela última vez.
 */
export function checkThrow(
  state: GameState,
  playerId: string,
  targetId: string,
  now: number,
): GameError | null {
  // Só com o pódio aberto na TV: com a lista completa aberta (ranking ou partida encerrada),
  // ninguém lança, mesmo que um celular insista.
  if (state.phase !== 'podium') {
    return { code: 'wrong_phase', message: 'Só dá para lançar tomates com o pódio aberto.' };
  }
  if (now < state.phaseStartedAt + PODIUM_CUES.end) {
    return { code: 'wrong_phase', message: 'Espere o pódio terminar de aparecer.' };
  }
  const player = findPlayer(state, playerId);
  if (!player || player.status !== 'active') {
    return { code: 'forbidden', message: 'Você não está nesta partida.' };
  }
  // O administrador, mesmo jogando, continua sem lançar (a regra de sempre do pódio).
  if (player.isHost) {
    return { code: 'forbidden', message: 'O administrador não lança tomates.' };
  }
  if (!podiumTargets(state).includes(targetId)) {
    return { code: 'invalid_input', message: 'Escolha alguém que está no pódio.' };
  }
  return null;
}

/**
 * Confere o limite de lançamentos de um jogador. `recent` são os horários dos últimos
 * lançamentos aceitos; a resposta traz a lista atualizada quando o lançamento vale.
 * O servidor decide com esta função, e o celular usa a mesma para nem enviar o excesso.
 */
export function allowThrow(
  recent: readonly number[],
  now: number,
): { ok: true; recent: number[] } | { ok: false } {
  const inWindow = recent.filter((at) => now - at < THROW_RULES.windowMs);
  const last = inWindow[inWindow.length - 1];
  if (last !== undefined && now - last < THROW_RULES.minGapMs) return { ok: false };
  if (inWindow.length >= THROW_RULES.burst) return { ok: false };
  return { ok: true, recent: [...inWindow, now] };
}

/** Id de um lançamento: o celular cria a referência para animar antes da resposta. */
export function throwId(playerId: string, ref: string): string {
  return `${playerId}.${ref}`;
}

/** Sorteia o objeto do lançamento: quase sempre um tomate. */
export function drawThrowItem(random: Random): ThrowItem {
  if (random() >= THROW_RULES.specialChance) return 'tomato';
  const { specials } = THROW_RULES;
  return specials[Math.floor(random() * specials.length)] ?? 'tomato';
}
