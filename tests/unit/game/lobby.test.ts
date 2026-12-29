import { describe, expect, it } from 'vitest';
import { createGame, DEFAULT_SETTINGS } from '../../../shared/game/machine';
import { LIMITS } from '../../../shared/game/limits';
import { act, guest, host, join, newGame, NOW, player, reject, system } from './helpers';

describe('criação da sala', () => {
  it('cria a partida no lobby, limpando os textos', () => {
    const result = createGame({
      roomCode: 'K7RX4P',
      roomName: '  Churrasco   do sábado ',
      hostName: 'João',
      questions: [{ id: 'q1', text: ' Qual o pior nome para um cachorro? ' }],
      now: NOW,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.phase).toBe('lobby');
    expect(result.value.roomName).toBe('Churrasco do sábado');
    expect(result.value.questions[0]?.text).toBe('Qual o pior nome para um cachorro?');
    expect(result.value.version).toBe(1);
  });

  it('exige ao menos uma pergunta e respeita os limites', () => {
    const base = { roomCode: 'K7RX4P', roomName: 'Sala', hostName: 'João', now: NOW };
    const empty = createGame({ ...base, questions: [] });
    const tooLong = createGame({
      ...base,
      questions: [{ id: 'q1', text: 'x'.repeat(LIMITS.questionMaxLength + 1) }],
    });
    const blank = createGame({ ...base, questions: [{ id: 'q1', text: '   ' }] });

    expect(empty.ok || empty.error.code).toBe('no_questions');
    expect(tooLong.ok || tooLong.error.code).toBe('invalid_input');
    expect(blank.ok || blank.error.code).toBe('invalid_input');
  });
});

describe('entrada de jogadores', () => {
  it('aceita jogadores com nome e avatar válidos', () => {
    const state = join(newGame(), 'ana', 'Ana');
    expect(state.players).toHaveLength(1);
    expect(state.players[0]).toMatchObject({ name: 'Ana', status: 'active', connected: true });
  });

  it('recusa apelido repetido, mesmo com acento e maiúsculas diferentes', () => {
    const state = join(newGame(), 'p1', 'João');
    const code = reject(state, guest, {
      type: 'join',
      playerId: 'p2',
      name: ' joao ',
      avatar: { base: 'redondo', color: 'azul', accessory: 'nenhum' },
    });
    expect(code).toBe('name_taken');
  });

  it('recusa quando a sala está cheia', () => {
    let state = newGame(1, { maxPlayers: 2 });
    state = join(join(state, 'a'), 'b');
    expect(
      reject(state, guest, {
        type: 'join',
        playerId: 'c',
        name: 'c',
        avatar: state.players[0]!.avatar,
      }),
    ).toBe('room_full');
  });

  it('recusa avatar fora do catálogo', () => {
    const code = reject(newGame(), guest, {
      type: 'join',
      playerId: 'a',
      name: 'Ana',
      // @ts-expect-error: cor inexistente, simulando uma mensagem adulterada
      avatar: { base: 'redondo', color: 'dourado', accessory: 'nenhum' },
    });
    expect(code).toBe('invalid_input');
  });

  it('depois que a partida começou, quem entra fica esperando a próxima pergunta', () => {
    let state = join(join(newGame(), 'a'), 'b');
    state = act(state, host, { type: 'start_game' });
    state = act(state, guest, {
      type: 'join',
      playerId: 'c',
      name: 'Caio',
      avatar: state.players[0]!.avatar,
    });
    expect(state.players.find((p) => p.id === 'c')?.status).toBe('waiting');
  });

  it('permite trocar o avatar no lobby e sair da sala', () => {
    let state = join(newGame(), 'a', 'Ana');
    state = act(state, player('a'), {
      type: 'update_avatar',
      avatar: { base: 'redondo', color: 'roxo', accessory: 'coroa' },
    });
    expect(state.players[0]?.avatar.accessory).toBe('coroa');

    state = act(state, player('a'), { type: 'leave' });
    expect(state.players).toHaveLength(0);
  });
});

describe('perguntas no lobby', () => {
  it('adiciona, edita, reordena e remove', () => {
    let state = newGame(2);
    state = act(state, host, { type: 'add_question', questionId: 'q3', text: 'Terceira?' });
    state = act(state, host, {
      type: 'edit_question',
      questionId: 'q1',
      text: 'Primeira editada?',
    });
    state = act(state, host, { type: 'move_question', questionId: 'q3', toIndex: 0 });
    expect(state.questions.map((q) => q.id)).toEqual(['q3', 'q1', 'q2']);

    state = act(state, host, { type: 'remove_question', questionId: 'q2' });
    expect(state.questions.map((q) => q.text)).toEqual(['Terceira?', 'Primeira editada?']);
  });

  it('não deixa mexer nas perguntas depois do início', () => {
    let state = join(join(newGame(), 'a'), 'b');
    state = act(state, host, { type: 'start_game' });
    expect(reject(state, host, { type: 'remove_question', questionId: 'q1' })).toBe('wrong_phase');
  });
});

describe('início da partida', () => {
  it('precisa de pelo menos 2 jogadores', () => {
    const state = join(newGame(), 'a');
    expect(reject(state, host, { type: 'start_game' })).toBe('not_enough_players');
  });

  it('precisa de pelo menos uma pergunta', () => {
    let state = join(join(newGame(1), 'a'), 'b');
    state = act(state, host, { type: 'remove_question', questionId: 'q1' });
    expect(reject(state, host, { type: 'start_game' })).toBe('no_questions');
  });

  it('começa na primeira pergunta', () => {
    let state = join(join(newGame(), 'a'), 'b');
    state = act(state, host, { type: 'start_game' });
    expect(state.phase).toBe('answering');
    expect(state.questionIndex).toBe(0);
  });
});

describe('permissões', () => {
  it('jogador não controla a partida', () => {
    const state = join(join(newGame(), 'a'), 'b');
    expect(reject(state, player('a'), { type: 'start_game' })).toBe('forbidden');
    expect(reject(state, player('a'), { type: 'kick_player', playerId: 'b' })).toBe('forbidden');
  });

  it('administrador não responde nem vota', () => {
    let state = join(join(newGame(), 'a'), 'b');
    state = act(state, host, { type: 'start_game' });
    expect(reject(state, host, { type: 'submit_answer', text: 'oi' })).toBe('forbidden');
  });

  it('jogador não age em nome de outro que não existe', () => {
    const state = join(newGame(), 'a');
    expect(reject(state, player('fantasma'), { type: 'leave' })).toBe('forbidden');
  });

  it('só o sistema muda o estado de conexão', () => {
    let state = join(newGame(), 'a');
    expect(
      reject(state, player('a'), { type: 'set_connection', playerId: 'a', connected: false }),
    ).toBe('forbidden');
    state = act(state, system, { type: 'set_connection', playerId: 'a', connected: false });
    expect(state.players[0]?.connected).toBe(false);
  });
});

describe('padrões da sala', () => {
  it('o avanço automático começa desligado: o administrador decide se liga', () => {
    expect(DEFAULT_SETTINGS.autoAdvance).toBe(false);
    const created = createGame({
      roomCode: 'K7RX4P',
      roomName: 'Sala',
      hostName: 'João',
      questions: [{ id: 'q1', text: 'Pergunta?' }],
      now: 0,
    });
    expect(created.ok && created.value.settings.autoAdvance).toBe(false);
  });
});
