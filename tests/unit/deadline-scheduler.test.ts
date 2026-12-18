import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeadlineScheduler } from '../../server/room/deadline-scheduler';
import { RoomManager } from '../../server/room/room-manager';
import { ANSWER_GRACE_MS } from '../../shared/game/timing';

const AVATAR = { base: 'redondo', color: 'verde', accessory: 'nenhum' } as const;

describe('alarme do fim do tempo no servidor', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  function setup(limit: number | null) {
    const manager = new RoomManager({ questionIntroMs: 0 });
    const created = manager.createRoom({
      roomName: 'Sala',
      hostName: 'João',
      questions: ['Q1?', 'Q2?'],
      settings: { answerTimeLimitSec: limit },
    });
    if (!created.ok) throw new Error(created.error.message);
    for (const name of ['Ana', 'Bia']) {
      const joined = manager.join({ roomCode: created.value.roomCode, name, avatar: AVATAR });
      if (!joined.ok) throw new Error(joined.error.message);
    }
    const expired = vi.fn();
    const scheduler = new DeadlineScheduler(manager, () => {
      expired();
      scheduler.update();
    });
    return { manager, scheduler, expired };
  }

  it('fecha a pergunta quando o prazo (com tolerância) passa, e arma o da próxima', () => {
    const { manager, scheduler, expired } = setup(15);
    manager.hostCommand({ type: 'start_game' });
    scheduler.update();

    vi.advanceTimersByTime(15_000 + ANSWER_GRACE_MS - 10);
    expect(expired).not.toHaveBeenCalled();
    expect(manager.state?.questionIndex).toBe(0);

    vi.advanceTimersByTime(20);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(manager.state?.questionIndex).toBe(1);

    vi.advanceTimersByTime(15_000 + ANSWER_GRACE_MS + 10);
    expect(expired).toHaveBeenCalledTimes(2);
    expect(manager.state?.phase).toBe('answers_closed');
  });

  it('se a pergunta fecha antes (todos responderam), o alarme antigo não fecha a próxima', () => {
    const { manager, scheduler, expired } = setup(15);
    manager.hostCommand({ type: 'start_game' });
    scheduler.update();
    vi.advanceTimersByTime(5_000);
    manager.hostCommand({ type: 'close_question' });
    scheduler.update();

    // O prazo da primeira pergunta passaria aqui; a segunda ainda tem tempo.
    vi.advanceTimersByTime(11_000);
    expect(expired).not.toHaveBeenCalled();
    expect(manager.state?.questionIndex).toBe(1);
  });

  it('sem limite de tempo, nenhum alarme é armado', () => {
    const { manager, scheduler, expired } = setup(null);
    manager.hostCommand({ type: 'start_game' });
    scheduler.update();
    vi.advanceTimersByTime(3_600_000);
    expect(expired).not.toHaveBeenCalled();
    expect(manager.state?.phase).toBe('answering');
  });
});
