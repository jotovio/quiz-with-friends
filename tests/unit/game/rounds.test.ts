import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../../shared/game/machine';
import { LIMITS } from '../../../shared/game/limits';
import { act, host, inReveal, NOW, player, reject, startedGame } from './helpers';

describe('fase de respostas', () => {
  it('guarda a resposta e não deixa responder duas vezes', () => {
    let state = startedGame(['a', 'b', 'c']);
    state = act(state, player('a'), { type: 'submit_answer', text: '  Wi-Fi   da vizinha ' });
    expect(state.answers.q1?.a).toMatchObject({ text: 'Wi-Fi da vizinha', status: 'submitted' });
    expect(reject(state, player('a'), { type: 'submit_answer', text: 'outra' })).toBe(
      'already_answered',
    );
  });

  it('permite trocar a resposta quando a configuração deixa', () => {
    let state = startedGame(['a', 'b', 'c'], 2, { allowEditAnswer: true });
    state = act(state, player('a'), { type: 'submit_answer', text: 'primeira' });
    state = act(state, player('a'), { type: 'submit_answer', text: 'segunda' });
    expect(state.answers.q1?.a?.text).toBe('segunda');
  });

  it('respeita o limite de 150 caracteres e recusa resposta vazia', () => {
    const state = startedGame();
    expect(
      reject(state, player('ana'), {
        type: 'submit_answer',
        text: 'x'.repeat(LIMITS.answerMaxLength + 1),
      }),
    ).toBe('invalid_input');
    expect(reject(state, player('ana'), { type: 'submit_answer', text: '   ' })).toBe(
      'invalid_input',
    );
    expect(() =>
      act(state, player('ana'), { type: 'submit_answer', text: '😀'.repeat(150) }),
    ).not.toThrow();
  });

  it('avança sozinho quando todos respondem', () => {
    let state = startedGame(['a', 'b']);
    state = act(state, player('a'), { type: 'submit_answer', text: 'um' });
    expect(state.questionIndex).toBe(0);
    state = act(state, player('b'), { type: 'submit_answer', text: 'dois' });
    expect(state.phase).toBe('answering');
    expect(state.questionIndex).toBe(1);
  });

  it('não avança sozinho quando o avanço automático está desligado', () => {
    let state = startedGame(['a', 'b'], 2, { autoAdvance: false });
    state = act(state, player('a'), { type: 'submit_answer', text: 'um' });
    state = act(state, player('b'), { type: 'submit_answer', text: 'dois' });
    expect(state.questionIndex).toBe(0);
  });

  it('o administrador pode encerrar a pergunta; quem faltou fica sem resposta', () => {
    let state = startedGame(['a', 'b', 'c']);
    state = act(state, player('a'), { type: 'submit_answer', text: 'um' });
    state = act(state, host, { type: 'close_question' });
    expect(state.questionIndex).toBe(1);
    expect(state.answers.q1?.b).toMatchObject({ status: 'missed', text: null });
    expect(state.answers.q1?.c).toMatchObject({ status: 'missed', text: null });
  });

  it('depois da última pergunta, as respostas ficam encerradas', () => {
    let state = startedGame(['a', 'b'], 1);
    state = act(state, host, { type: 'close_question' });
    expect(state.phase).toBe('answers_closed');
    expect(reject(state, player('a'), { type: 'submit_answer', text: 'atrasada' })).toBe(
      'wrong_phase',
    );
  });

  it('jogador expulso deixa de travar o avanço automático', () => {
    let state = startedGame(['a', 'b', 'c']);
    state = act(state, player('a'), { type: 'submit_answer', text: 'um' });
    state = act(state, player('b'), { type: 'submit_answer', text: 'dois' });
    state = act(state, host, { type: 'kick_player', playerId: 'c' });
    expect(state.questionIndex).toBe(1);
    expect(reject(state, player('c'), { type: 'submit_answer', text: 'oi' })).toBe('forbidden');
  });
});

describe('revelação e votação', () => {
  it('a votação abre junto com as respostas, sem etapa de só ler, e não antes delas', () => {
    const answering = startedGame(['a', 'b', 'c'], 1);
    expect(reject(answering, player('a'), { type: 'cast_vote', authorId: 'b' })).toBe(
      'wrong_phase',
    );
    let state = inReveal(['a', 'b', 'c']);
    expect(state.phase).toBe('voting');
    state = act(state, player('a'), { type: 'cast_vote', authorId: 'b' });
    expect(state.votes.q1?.a).toBe('b');
    // Um console antigo que ainda peça para abrir a votação não muda nada.
    const again = act(state, host, { type: 'open_voting' });
    expect(again.phase).toBe('voting');
    expect(again.votes).toEqual(state.votes);
  });

  it('impede voto na própria resposta, voto duplo e voto em resposta inexistente', () => {
    let state = act(inReveal(['a', 'b', 'c']), host, { type: 'open_voting' });
    expect(reject(state, player('a'), { type: 'cast_vote', authorId: 'a' })).toBe('cannot_vote');
    expect(reject(state, player('a'), { type: 'cast_vote', authorId: 'zé' })).toBe('cannot_vote');
    state = act(state, player('a'), { type: 'cast_vote', authorId: 'b' });
    expect(reject(state, player('a'), { type: 'cast_vote', authorId: 'c' })).toBe('already_voted');
  });

  it('quem não respondeu pode votar, mas não recebe votos', () => {
    let state = startedGame(['a', 'b', 'c'], 1);
    state = act(state, player('a'), { type: 'submit_answer', text: 'um' });
    state = act(state, player('b'), { type: 'submit_answer', text: 'dois' });
    state = act(state, host, { type: 'close_question' });
    state = act(state, host, { type: 'start_reveal' });
    state = act(state, host, { type: 'open_voting' });

    expect(reject(state, player('a'), { type: 'cast_vote', authorId: 'c' })).toBe('cannot_vote');
    state = act(state, player('c'), { type: 'cast_vote', authorId: 'a' });
    expect(state.votes.q1?.c).toBe('a');
  });

  it('encerra a votação sozinha quando todos votam', () => {
    let state = act(inReveal(['a', 'b', 'c']), host, { type: 'open_voting' });
    state = act(state, player('a'), { type: 'cast_vote', authorId: 'b' });
    state = act(state, player('b'), { type: 'cast_vote', authorId: 'c' });
    expect(state.phase).toBe('voting');
    state = act(state, player('c'), { type: 'cast_vote', authorId: 'a' });
    expect(state.phase).toBe('vote_closed');
    expect(reject(state, player('a'), { type: 'cast_vote', authorId: 'c' })).toBe('wrong_phase');
  });

  it('pula a votação quando ninguém respondeu', () => {
    let state = startedGame(['a', 'b'], 1);
    state = act(state, host, { type: 'close_question' });
    state = act(state, host, { type: 'start_reveal' });
    expect(state.phase).toBe('vote_closed');
  });

  it('percorre as perguntas e termina no pódio, depois ranking e fim', () => {
    let state = inReveal(['a', 'b'], 2);
    state = act(state, host, { type: 'open_voting' });
    state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });
    expect(state).toMatchObject({ phase: 'voting', questionIndex: 1, viewIndex: 1 });

    state = act(state, host, { type: 'open_voting' });
    state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });
    expect(state.phase).toBe('podium');
    state = act(state, host, { type: 'show_ranking' });
    state = act(state, host, { type: 'finish_game' });
    expect(state.phase).toBe('finished');
  });

  it('deixa rever perguntas anteriores, mas não as futuras', () => {
    let state = inReveal(['a', 'b'], 3);
    state = act(state, host, { type: 'open_voting' });
    state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });
    // Com a votação da pergunta 2 aberta, todos ficam nela.
    expect(reject(state, host, { type: 'view_question', index: 0 })).toBe('wrong_phase');
    state = act(state, host, { type: 'close_voting' });

    state = act(state, host, { type: 'view_question', index: 0 });
    expect(state).toMatchObject({ viewIndex: 0, questionIndex: 1 });
    expect(reject(state, host, { type: 'view_question', index: 2 })).toBe('invalid_input');

    state = act(state, host, { type: 'view_question', index: 1 });
    expect(state.viewIndex).toBe(1);
  });
});

describe('integridade', () => {
  it('recusa comando do administrador baseado numa versão antiga', () => {
    const state = startedGame();
    const stale = applyCommand(
      state,
      host,
      { type: 'close_question' },
      {
        now: NOW,
        expectedVersion: state.version - 1,
      },
    );
    expect(stale.ok || stale.error.code).toBe('stale_version');

    const fresh = applyCommand(
      state,
      host,
      { type: 'close_question' },
      {
        now: NOW,
        expectedVersion: state.version,
      },
    );
    expect(fresh.ok).toBe(true);
  });

  it('um clique duplo em "próxima pergunta" avança só uma vez', () => {
    const state = startedGame(['a', 'b'], 3);
    const options = { now: NOW, expectedVersion: state.version };
    const first = applyCommand(state, host, { type: 'close_question' }, options);
    if (!first.ok) throw new Error(first.error.message);
    const second = applyCommand(first.value, host, { type: 'close_question' }, options);
    expect(first.value.questionIndex).toBe(1);
    expect(second.ok).toBe(false);
  });

  it('nunca altera o estado recebido e incrementa a versão', () => {
    const state = startedGame();
    const snapshot = structuredClone(state);
    const next = act(state, player('ana'), { type: 'submit_answer', text: 'oi' });
    expect(state).toEqual(snapshot);
    expect(next.version).toBe(state.version + 1);
  });
});

describe('rever perguntas e jogar de novo', () => {
  it('durante a votação, ninguém muda a pergunta exibida', () => {
    let state = inReveal(['a', 'b'], 2);
    state = act(state, host, { type: 'open_voting' });
    expect(reject(state, host, { type: 'view_question', index: 0 })).toBe('wrong_phase');
  });

  it('jogar de novo volta ao lobby com as mesmas pessoas e perguntas, sem respostas nem votos', () => {
    let state = inReveal(['a', 'b', 'c'], 1);
    state = act(state, host, { type: 'kick_player', playerId: 'c' });
    state = act(state, host, { type: 'open_voting' });
    state = act(state, player('a'), { type: 'cast_vote', authorId: 'b' });
    state = act(state, player('b'), { type: 'cast_vote', authorId: 'a' });
    state = act(state, host, { type: 'next_reveal' });
    expect(state.phase).toBe('podium');
    expect(reject(state, player('a'), { type: 'restart_game' } as never)).toBe('forbidden');

    state = act(state, host, { type: 'restart_game' });
    expect(state).toMatchObject({ phase: 'lobby', questionIndex: 0, answers: {}, votes: {} });
    expect(state.players.map((p) => p.id)).toEqual(['a', 'b']);
    expect(state.questions).toHaveLength(1);

    state = act(state, host, { type: 'start_game' });
    expect(state.phase).toBe('answering');
  });

  it('não dá para reiniciar no meio da partida', () => {
    expect(reject(startedGame(), host, { type: 'restart_game' })).toBe('wrong_phase');
  });
});
