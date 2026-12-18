import { ANSWER_GRACE_MS } from '../../shared/game/timing';
import type { RoomManager } from './room-manager';

/*
 * Fecha a pergunta quando o tempo acaba. Quem decide é o servidor, com o relógio dele:
 * a contagem na tela dos aparelhos é só um desenho. Há no máximo um alarme armado,
 * sempre para a pergunta aberta agora; se a partida mudar antes (todos responderam,
 * o administrador fechou), o alarme é trocado ou desarmado.
 */
export class DeadlineScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private armedFor: string | null = null;

  constructor(
    private readonly manager: RoomManager,
    /** Chamado depois que a pergunta foi fechada por tempo, para avisar os aparelhos. */
    private readonly onExpired: () => void,
    private readonly now: () => number = Date.now,
  ) {}

  /** Confere o estado atual e arma, troca ou desarma o alarme. Chame depois de cada mudança. */
  update(): void {
    const state = this.manager.state;
    const deadline = state?.phase === 'answering' ? (state.answerWindow?.deadline ?? null) : null;
    const key = state && deadline !== null ? `${state.questionIndex}@${deadline}` : null;
    if (key === this.armedFor) return;

    this.disarm();
    if (!state || deadline === null || key === null) return;

    const questionIndex = state.questionIndex;
    this.armedFor = key;
    // Um milissegundo a mais garante que o servidor já está depois do prazo com tolerância.
    const delay = Math.max(0, deadline + ANSWER_GRACE_MS + 1 - this.now());
    this.timer = setTimeout(() => {
      this.timer = null;
      this.armedFor = null;
      if (this.manager.expireQuestion(questionIndex).ok) this.onExpired();
      else this.update();
    }, delay);
  }

  disarm(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.armedFor = null;
  }
}
