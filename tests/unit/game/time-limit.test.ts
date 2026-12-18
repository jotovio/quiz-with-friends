import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../../shared/game/machine';
import { ANSWER_GRACE_MS, QUESTION_INTRO_MS } from '../../../shared/game/timing';
import type { GameState } from '../../../shared/game/types';
import { buildView } from '../../../shared/game/views';
import { actAt, host, join, NOW, newGame, player, system } from './helpers';

const LIMIT = 30;
const OPENS = NOW + QUESTION_INTRO_MS;
const DEADLINE = OPENS + LIMIT * 1_000;

function timedGame(settings: { autoAdvance?: boolean } = {}): GameState {
  let state = newGame(2, { answerTimeLimitSec: LIMIT, ...settings }, QUESTION_INTRO_MS);
  for (const id of ['ana', 'bia', 'caio']) state = join(state, id);
  return actAt(state, host, { type: 'start_game' }, NOW);
}

function attempt(
  state: GameState,
  actor: Parameters<typeof applyCommand>[1],
  command: Parameters<typeof applyCommand>[2],
  now: number,
) {
  return applyCommand(state, actor, command, { now });
}

describe('tempo para responder', () => {
  it('o prazo começa depois da abertura da pergunta e aparece para todos', () => {
    const state = timedGame();
    expect(state.answerWindow).toEqual({ opensAt: OPENS, deadline: DEADLINE });
    expect(buildView(state, 'player', 'ana').currentQuestion).toMatchObject({
      opensAt: OPENS,
      deadline: DEADLINE,
    });
  });

  it('sem limite, não há prazo e a pergunta só fecha como antes', () => {
    let state = newGame(1, {}, QUESTION_INTRO_MS);
    state = join(join(state, 'ana'), 'bia');
    state = actAt(state, host, { type: 'start_game' }, NOW);
    expect(state.answerWindow).toEqual({ opensAt: OPENS, deadline: null });
    const result = attempt(state, system, { type: 'expire_question', questionIndex: 0 }, NOW + 9e9);
    expect(result.ok).toBe(false);
  });

  it('recusa respostas antes da abertura da pergunta terminar', () => {
    const state = timedGame();
    const early = attempt(state, player('ana'), { type: 'submit_answer', text: 'Oi' }, NOW + 100);
    expect(early.ok).toBe(false);
    if (!early.ok) expect(early.error.message).toMatch(/ainda não abriu/);
    const almost = attempt(
      state,
      player('ana'),
      { type: 'submit_answer', text: 'Oi' },
      OPENS - 200,
    );
    expect(almost.ok).toBe(true);
  });

  it('aceita respostas até o fim do prazo com a tolerância da rede, e recusa depois', () => {
    const state = timedGame();
    const late = attempt(
      state,
      player('ana'),
      { type: 'submit_answer', text: 'Oi' },
      DEADLINE + ANSWER_GRACE_MS,
    );
    expect(late.ok).toBe(true);
    const tooLate = attempt(
      state,
      player('ana'),
      { type: 'submit_answer', text: 'Oi' },
      DEADLINE + ANSWER_GRACE_MS + 1,
    );
    expect(tooLate.ok).toBe(false);
    if (!tooLate.ok) expect(tooLate.error.code).toBe('time_up');
  });

  it('o servidor fecha a pergunta quando o tempo acaba e anota o motivo de cada um', () => {
    let state = timedGame();
    state = actAt(state, player('ana'), { type: 'submit_answer', text: 'Oi' }, NOW + 5_000);
    // Caio caiu da rede antes do fim.
    state = actAt(
      state,
      system,
      { type: 'set_connection', playerId: 'caio', connected: false },
      NOW + 6_000,
    );

    // Antes do prazo (com tolerância), o alarme não tem efeito.
    expect(attempt(state, system, { type: 'expire_question', questionIndex: 0 }, DEADLINE).ok).toBe(
      false,
    );

    const at = DEADLINE + ANSWER_GRACE_MS;
    state = actAt(state, system, { type: 'expire_question', questionIndex: 0 }, at);
    expect(state.questionIndex).toBe(1);
    expect(state.phase).toBe('answering');
    expect(state.answers.q1?.bia).toMatchObject({ status: 'missed', missedReason: 'timeout' });
    expect(state.answers.q1?.caio).toMatchObject({
      status: 'missed',
      missedReason: 'disconnected',
    });
    expect(state.answers.q1?.ana).toMatchObject({ status: 'submitted' });
    // A pergunta seguinte ganha um prazo novo, contado a partir de agora.
    expect(state.answerWindow).toEqual({
      opensAt: at + QUESTION_INTRO_MS,
      deadline: at + QUESTION_INTRO_MS + LIMIT * 1_000,
    });
    expect(state.phaseStartedAt).toBe(at);
  });

  it('o alarme é idempotente: repetir ou chegar atrasado para outra pergunta não faz nada', () => {
    let state = timedGame();
    const at = DEADLINE + ANSWER_GRACE_MS;
    state = actAt(state, system, { type: 'expire_question', questionIndex: 0 }, at);
    const again = attempt(
      state,
      system,
      { type: 'expire_question', questionIndex: 0 },
      at + 10_000,
    );
    expect(again.ok).toBe(false);
  });

  it('fechar na mão continua valendo e marca quem não respondeu', () => {
    let state = timedGame();
    state = actAt(state, host, { type: 'close_question' }, NOW + 1_000);
    expect(state.answers.q1?.ana).toMatchObject({ status: 'missed', missedReason: 'closed' });
    expect(state.questionIndex).toBe(1);
  });

  it('a última pergunta fecha por tempo e a partida segue para a revelação', () => {
    let state = timedGame();
    state = actAt(state, host, { type: 'close_question' }, NOW);
    const deadline = state.answerWindow?.deadline ?? 0;
    state = actAt(
      state,
      system,
      { type: 'expire_question', questionIndex: 1 },
      deadline + ANSWER_GRACE_MS,
    );
    expect(state.phase).toBe('answers_closed');
    expect(state.answerWindow).toBeNull();
    state = actAt(state, host, { type: 'start_reveal' }, deadline + 2_000);
    const reveal = buildView(state, 'display').reveal;
    expect(reveal?.missingReasons).toEqual({ ana: 'closed', bia: 'closed', caio: 'closed' });
  });

  it('só o sistema pode encerrar por tempo', () => {
    const state = timedGame();
    const byHost = attempt(
      state,
      host,
      { type: 'expire_question', questionIndex: 0 } as never,
      DEADLINE + 9_000,
    );
    expect(byHost.ok).toBe(false);
    const byPlayer = attempt(
      state,
      player('ana'),
      { type: 'expire_question', questionIndex: 0 },
      DEADLINE + 9_000,
    );
    expect(byPlayer.ok).toBe(false);
  });

  it('valida o tempo nas configurações', () => {
    let state = newGame(1);
    for (const bad of [0, 9, 601, 12.5]) {
      const result = attempt(
        state,
        host,
        { type: 'update_settings', settings: { answerTimeLimitSec: bad } },
        NOW,
      );
      expect(result.ok).toBe(false);
    }
    state = actAt(
      state,
      host,
      { type: 'update_settings', settings: { answerTimeLimitSec: 10 } },
      NOW,
    );
    expect(state.settings.answerTimeLimitSec).toBe(10);
    state = actAt(
      state,
      host,
      { type: 'update_settings', settings: { answerTimeLimitSec: null } },
      NOW,
    );
    expect(state.settings.answerTimeLimitSec).toBeNull();
  });

  it('jogar de novo limpa a janela de respostas', () => {
    let state = timedGame();
    state = actAt(state, host, { type: 'close_question' }, NOW);
    state = actAt(state, host, { type: 'close_question' }, NOW);
    state = actAt(state, host, { type: 'start_reveal' }, NOW);
    for (let i = 0; i < 2; i += 1) {
      state = actAt(state, host, { type: 'open_voting' }, NOW);
      state = actAt(state, host, { type: 'next_reveal' }, NOW);
    }
    state = actAt(state, host, { type: 'restart_game' }, NOW);
    expect(state.answerWindow).toBeNull();
  });
});
