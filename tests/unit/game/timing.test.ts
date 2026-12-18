import { describe, expect, it } from 'vitest';
import { buildView } from '../../../shared/game/views';
import { actAt, host, join, NOW, newGame, player } from './helpers';

describe('início de cada etapa no relógio do servidor', () => {
  it('marca a criação, cada mudança de fase e cada pergunta nova', () => {
    let state = newGame(2);
    expect(state.phaseStartedAt).toBe(NOW);
    state = join(join(state, 'ana'), 'bia');
    expect(state.phaseStartedAt).toBe(NOW);

    state = actAt(state, host, { type: 'start_game' }, NOW + 1_000);
    expect(state.phaseStartedAt).toBe(NOW + 1_000);

    // Uma resposta não muda a etapa.
    state = actAt(state, player('ana'), { type: 'submit_answer', text: 'Oi' }, NOW + 2_000);
    expect(state.phaseStartedAt).toBe(NOW + 1_000);

    // A última resposta fecha a pergunta 1 e abre a 2: etapa nova.
    state = actAt(state, player('bia'), { type: 'submit_answer', text: 'Olá' }, NOW + 3_000);
    expect(state.questionIndex).toBe(1);
    expect(state.phaseStartedAt).toBe(NOW + 3_000);

    state = actAt(state, host, { type: 'close_question' }, NOW + 4_000);
    expect(state.phase).toBe('answers_closed');
    expect(state.phaseStartedAt).toBe(NOW + 4_000);
    expect(buildView(state, 'display').phaseStartedAt).toBe(NOW + 4_000);
  });

  it('rever uma pergunta anterior na revelação não reinicia a etapa', () => {
    let state = newGame(2);
    state = join(join(state, 'ana'), 'bia');
    state = actAt(state, host, { type: 'start_game' }, NOW);
    state = actAt(state, host, { type: 'close_question' }, NOW);
    state = actAt(state, host, { type: 'close_question' }, NOW);
    state = actAt(state, host, { type: 'start_reveal' }, NOW);
    state = actAt(state, host, { type: 'open_voting' }, NOW + 10);
    state = actAt(state, host, { type: 'next_reveal' }, NOW + 20);
    expect(state.phaseStartedAt).toBe(NOW + 20);
    state = actAt(state, host, { type: 'view_question', index: 0 }, NOW + 30);
    expect(state.phaseStartedAt).toBe(NOW + 20);
  });
});
