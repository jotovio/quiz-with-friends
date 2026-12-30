import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeadlineScheduler } from '../../server/room/deadline-scheduler';
import { RoomManager } from '../../server/room/room-manager';
import { ANSWER_GRACE_MS, RESULT_HIGHLIGHT_MS } from '../../shared/game/timing';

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

describe('alarme do destaque do vencedor', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('no modo "Quem é mais provável" com votação a cada pergunta, segue sozinho depois do destaque', () => {
    const manager = new RoomManager({ questionIntroMs: 0 });
    const created = manager.createRoom({
      mode: 'likely',
      roomName: 'Sala',
      hostName: 'João',
      questions: ['Q1?', 'Q2?'],
      settings: { votingTiming: 'each', autoAdvance: true },
    });
    if (!created.ok) throw new Error(created.error.message);
    const ids: string[] = [];
    for (const name of ['Ana', 'Bia']) {
      const joined = manager.join({ roomCode: created.value.roomCode, name, avatar: AVATAR });
      if (!joined.ok) throw new Error(joined.error.message);
      ids.push(joined.value.playerId);
    }
    const expired = vi.fn();
    const scheduler = new DeadlineScheduler(manager, () => {
      expired();
      scheduler.update();
    });
    manager.hostCommand({ type: 'start_game' });
    for (const id of ids) {
      manager.playerCommand(id, { type: 'submit_answer', choiceId: ids[0]! });
    }
    scheduler.update();
    expect(manager.state?.phase).toBe('vote_closed');

    vi.advanceTimersByTime(RESULT_HIGHLIGHT_MS - 10);
    expect(manager.state?.phase).toBe('vote_closed');
    vi.advanceTimersByTime(20);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(manager.state?.phase).toBe('answering');
    expect(manager.state?.questionIndex).toBe(1);

    // Na última pergunta, o pódio fica com o administrador: nenhum alarme.
    for (const id of ids) {
      manager.playerCommand(id, { type: 'submit_answer', choiceId: ids[1]! });
    }
    scheduler.update();
    vi.advanceTimersByTime(60_000);
    expect(manager.state?.phase).toBe('vote_closed');
  });

  it('espera enquanto o administrador revê uma pergunta anterior e recomeça quando ele volta', () => {
    const manager = new RoomManager({ questionIntroMs: 0 });
    const created = manager.createRoom({
      mode: 'likely',
      roomName: 'Sala',
      hostName: 'João',
      questions: ['Q1?', 'Q2?', 'Q3?'],
      settings: { votingTiming: 'end', autoAdvance: true },
    });
    if (!created.ok) throw new Error(created.error.message);
    const ids: string[] = [];
    for (const name of ['Ana', 'Bia']) {
      const joined = manager.join({ roomCode: created.value.roomCode, name, avatar: AVATAR });
      if (!joined.ok) throw new Error(joined.error.message);
      ids.push(joined.value.playerId);
    }
    const scheduler = new DeadlineScheduler(manager, () => scheduler.update());
    const command = (value: Parameters<typeof manager.hostCommand>[0]) => {
      expect(manager.hostCommand(value).ok).toBe(true);
      scheduler.update();
    };
    command({ type: 'start_game' });
    for (let question = 0; question < 3; question += 1) {
      for (const id of ids) {
        manager.playerCommand(id, { type: 'submit_answer', choiceId: ids[0]! });
      }
    }
    command({ type: 'start_reveal' });
    command({ type: 'next_reveal' });
    expect(manager.state).toMatchObject({ phase: 'vote_closed', questionIndex: 1 });

    // Revendo a pergunta 1: o tempo do destaque passa e nada sai do lugar.
    vi.advanceTimersByTime(3_000);
    command({ type: 'view_question', index: 0 });
    vi.advanceTimersByTime(60_000);
    expect(manager.state).toMatchObject({ questionIndex: 1, viewIndex: 0 });

    // De volta ao resultado atual, o destaque conta de novo, inteiro.
    command({ type: 'view_question', index: 1 });
    vi.advanceTimersByTime(RESULT_HIGHLIGHT_MS - 10);
    expect(manager.state).toMatchObject({ questionIndex: 1, viewIndex: 1 });
    vi.advanceTimersByTime(20);
    expect(manager.state).toMatchObject({ questionIndex: 2, viewIndex: 2 });
  });
});
