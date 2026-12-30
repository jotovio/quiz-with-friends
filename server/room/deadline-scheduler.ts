import { ANSWER_GRACE_MS, RESULT_HIGHLIGHT_MS } from '../../shared/game/timing';
import type { RoomManager } from './room-manager';

/*
 * Alarmes da partida, sempre pelo relógio do servidor (a tela dos aparelhos só desenha):
 * - fim do tempo para responder: fecha a pergunta;
 * - fim do destaque do vencedor: segue para a próxima pergunta ou o próximo resultado.
 * Há no máximo um alarme armado, sempre para o momento atual da partida; se a partida
 * muda antes (todos responderam, o administrador avançou), o alarme é trocado ou desarmado.
 */
export class DeadlineScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private armedFor: string | null = null;

  constructor(
    private readonly manager: RoomManager,
    /** Chamado depois que um alarme mudou a partida, para avisar os aparelhos. */
    private readonly onExpired: () => void,
    private readonly now: () => number = Date.now,
  ) {}

  /** O próximo alarme necessário agora, ou null. */
  private nextAlarm(): { key: string; at: number; fire: () => boolean } | null {
    const state = this.manager.state;
    if (!state) return null;
    const index = state.questionIndex;

    if (state.phase === 'answering' && state.answerWindow?.deadline != null) {
      const deadline = state.answerWindow.deadline;
      return {
        key: `prazo:${index}@${deadline}`,
        // Um milissegundo a mais garante que o servidor já está depois do prazo com tolerância.
        at: deadline + ANSWER_GRACE_MS + 1,
        fire: () => this.manager.expireQuestion(index).ok,
      };
    }

    const isLast = index >= state.questions.length - 1;
    // Revendo uma pergunta anterior, não há alarme: a partida espera o administrador voltar.
    const reviewing = state.viewIndex < index;
    if (state.phase === 'vote_closed' && !isLast && !reviewing) {
      const at = state.phaseStartedAt + RESULT_HIGHLIGHT_MS;
      return {
        key: `destaque:${index}@${state.phaseStartedAt}`,
        at: at + 1,
        fire: () => this.manager.advanceAfterResult(index, state.viewIndex).ok,
      };
    }
    return null;
  }

  /** Confere o estado atual e arma, troca ou desarma o alarme. Chame depois de cada mudança. */
  update(): void {
    const alarm = this.nextAlarm();
    if ((alarm?.key ?? null) === this.armedFor) return;

    this.disarm();
    if (!alarm) return;

    this.armedFor = alarm.key;
    this.timer = setTimeout(
      () => {
        this.timer = null;
        this.armedFor = null;
        if (alarm.fire()) this.onExpired();
        else this.update();
      },
      Math.max(0, alarm.at - this.now()),
    );
  }

  disarm(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.armedFor = null;
  }
}
