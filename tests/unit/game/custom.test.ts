import { describe, expect, it } from 'vitest';
import { HAND_RULES } from '../../../shared/game/cards';
import { applyCommand, createGame } from '../../../shared/game/machine';
import { PODIUM_CUES } from '../../../shared/game/podium';
import { computeRanking } from '../../../shared/game/ranking';
import { checkThrow, drawThrowItem, podiumTargets, THROW_RULES } from '../../../shared/game/throws';
import type {
  Actor,
  Command,
  GameSettings,
  GameState,
  QuestionInput,
  QuestionKind,
} from '../../../shared/game/types';
import { buildView } from '../../../shared/game/views';
import { actWith, guest, host, NOW, player, seeded } from './helpers';

const PEOPLE = ['ana', 'bia', 'caio'];

/** Sala Personalizada (ou de outro modo) com as perguntas indicadas e três jogadores. */
function room(
  questions: Array<QuestionKind | QuestionInput>,
  settings: Partial<GameSettings> = {},
  mode: GameState['mode'] = 'custom',
): GameState {
  const created = createGame({
    mode,
    roomCode: 'K7RX4P',
    roomName: 'Sala',
    hostName: 'João',
    questions: questions.map((item, index) => ({
      id: `q${index + 1}`,
      ...(typeof item === 'string' ? { text: `Pergunta ${index + 1}?`, kind: item } : item),
    })),
    settings: { autoAdvance: true, votingTiming: 'each', ...settings },
    questionIntroMs: 0,
    now: NOW,
  });
  if (!created.ok) throw new Error(created.error.message);
  let state = created.value;
  for (const id of PEOPLE) {
    state = run(state, guest, {
      type: 'join',
      playerId: id,
      name: id,
      avatar: { base: 'redondo', color: 'roxo', accessory: 'nenhum' },
    });
  }
  return state;
}

let clock = NOW;
const random = seeded(7);

function run(state: GameState, actor: Actor, command: Command): GameState {
  clock += 10;
  return actWith(state, actor, command, clock, random);
}

function refuse(state: GameState, actor: Actor, command: Command) {
  const result = applyCommand(state, actor, command, { now: clock, random: seeded(3) });
  if (result.ok) throw new Error(`${command.type} deveria ter sido recusado`);
  return result.error;
}

/** Cada jogador responde a pergunta atual conforme o tipo dela. */
function answerAll(state: GameState, choose: (id: string) => string = () => 'bia'): GameState {
  const question = state.questions[state.questionIndex]!;
  for (const id of PEOPLE) {
    if (state.phase !== 'answering') break;
    if (question.kind === 'write') {
      state = run(state, player(id), { type: 'submit_answer', text: `${id}: resposta` });
    } else if (question.kind === 'vote') {
      state = run(state, player(id), { type: 'submit_answer', choiceId: choose(id) });
    } else {
      const card = state.cards!.hands[id]![0]!;
      state = run(state, player(id), { type: 'submit_answer', cardId: card });
    }
  }
  return state;
}

/** Na votação aberta, cada um vota na primeira opção que pode. */
function voteAll(state: GameState): GameState {
  for (const id of PEOPLE) {
    const target = buildView(state, 'player', id).me!.voteTargets[0]!;
    const kind = state.questions[state.questionIndex]!.kind;
    state = run(
      state,
      player(id),
      kind === 'cards'
        ? { type: 'cast_vote', cardId: target }
        : { type: 'cast_vote', authorId: target },
    );
  }
  return state;
}

describe('Personalizado: cada pergunta com a sua mecânica', () => {
  it('escrita, votação e cartas na mesma partida, com votação a cada pergunta', () => {
    let state = room(['write', 'vote', 'cards', 'write'], { votingTiming: 'each' });
    state = run(state, host, { type: 'start_game' });
    // Há pergunta de cartas: todos recebem a mão inicial logo no começo.
    for (const id of PEOPLE) expect(state.cards!.hands[id]).toHaveLength(HAND_RULES.start);

    // 1: escrita. Carta ou pessoa não valem como resposta.
    expect(buildView(state, 'player', 'ana').currentQuestion?.kind).toBe('write');
    expect(refuse(state, player('ana'), { type: 'submit_answer', choiceId: 'bia' }).code).toBe(
      'invalid_input',
    );
    state = answerAll(state);
    expect(state.phase).toBe('revealing');
    state = run(state, host, { type: 'open_voting' });
    state = voteAll(state);
    expect(state.phase).toBe('vote_closed');
    state = run(state, host, { type: 'next_reveal' });

    // 2: votação. Sem campo de texto: o texto é recusado, e o resultado sai direto.
    expect(buildView(state, 'display').currentQuestion?.kind).toBe('vote');
    expect(refuse(state, player('ana'), { type: 'submit_answer', text: 'oi' }).code).toBe(
      'invalid_input',
    );
    state = answerAll(state, () => 'caio');
    expect(state.phase).toBe('vote_closed');
    expect(buildView(state, 'display').reveal?.kind).toBe('vote');
    expect(buildView(state, 'display').reveal?.result?.winnerIds).toEqual(['caio']);
    expect(buildView(state, 'display').voteProgress).toBeNull();
    state = run(state, host, { type: 'next_reveal' });

    // 3: cartas. A mão não mudou nas perguntas de outros tipos; as cartas ficam anônimas.
    expect(buildView(state, 'player', 'ana').currentQuestion?.kind).toBe('cards');
    for (const id of PEOPLE) expect(state.cards!.hands[id]).toHaveLength(HAND_RULES.start);
    expect(refuse(state, player('ana'), { type: 'submit_answer', text: 'oi' }).code).toBe(
      'invalid_input',
    );
    state = answerAll(state);
    expect(state.phase).toBe('revealing');
    const cards = buildView(state, 'display').reveal!;
    expect(cards.kind).toBe('cards');
    expect(cards.answers.every((answer) => answer.authorId === null)).toBe(true);
    state = run(state, host, { type: 'open_voting' });
    state = voteAll(state);
    state = run(state, host, { type: 'next_reveal' });

    // 4: escrita de novo, com os autores visíveis (sem respostas anônimas).
    expect(buildView(state, 'player', 'bia').currentQuestion?.kind).toBe('write');
    state = answerAll(state);
    expect(buildView(state, 'display').reveal!.answers.every((a) => a.authorId !== null)).toBe(
      true,
    );
    state = run(state, host, { type: 'open_voting' });
    state = voteAll(state);
    state = run(state, host, { type: 'next_reveal' });
    expect(state.phase).toBe('podium');
    // A pontuação soma as perguntas dos três tipos.
    const total = computeRanking(state).reduce((sum, entry) => sum + entry.votesReceived, 0);
    expect(total).toBe(PEOPLE.length * 4);
  });

  it('com votação no final, os resultados seguem o tipo de cada pergunta', () => {
    let state = room(['vote', 'write', 'cards'], { votingTiming: 'end' });
    state = run(state, host, { type: 'start_game' });
    for (let index = 0; index < 3; index += 1) state = answerAll(state);
    expect(state.phase).toBe('answers_closed');
    state = run(state, host, { type: 'start_reveal' });
    // A primeira é de votação: vai direto ao resultado.
    expect(state.phase).toBe('vote_closed');
    state = run(state, host, { type: 'next_reveal' });
    expect(state.phase).toBe('revealing');
    expect(buildView(state, 'display').reveal?.kind).toBe('write');
    state = run(state, host, { type: 'open_voting' });
    state = voteAll(state);
    state = run(state, host, { type: 'next_reveal' });
    expect(buildView(state, 'display').reveal?.kind).toBe('cards');
    expect(state.phase).toBe('revealing');
  });

  it('a mão só recebe cartas novas nas perguntas de cartas depois da primeira', () => {
    let state = room(['write', 'cards', 'write', 'cards'], { votingTiming: 'each' });
    state = run(state, host, { type: 'start_game' });
    for (let index = 0; index < 3; index += 1) {
      state = answerAll(state);
      if (state.phase === 'revealing') {
        state = run(state, host, { type: 'open_voting' });
        state = voteAll(state);
      }
      state = run(state, host, { type: 'next_reveal' });
    }
    // Jogou uma carta na pergunta 2 e ganha as cartas da rodada na pergunta 4.
    expect(state.questions[state.questionIndex]!.kind).toBe('cards');
    for (const id of PEOPLE) {
      expect(state.cards!.hands[id]).toHaveLength(HAND_RULES.start - 1 + HAND_RULES.perQuestion);
    }
  });

  it('sem perguntas de cartas, ninguém recebe mão', () => {
    let state = room(['write', 'vote']);
    state = run(state, host, { type: 'start_game' });
    expect(state.cards).toBeNull();
    expect(buildView(state, 'player', 'ana').me?.hand).toBeNull();
  });

  it('o tipo é obrigatório no Personalizado e fixo nos outros modos', () => {
    let state = room(['write']);
    expect(
      refuse(state, host, { type: 'add_question', questionId: 'x', text: 'Sem tipo?' }).code,
    ).toBe('invalid_input');
    state = run(state, host, {
      type: 'add_question',
      questionId: 'x',
      text: 'Quem dorme mais?',
      kind: 'vote',
      rating: 'adult',
    });
    expect(state.questions.at(-1)).toMatchObject({ kind: 'vote', rating: 'adult' });

    // No tradicional, o tipo pedido é ignorado: a pergunta é sempre de escrita.
    let classic = room(['write'], {}, 'classic');
    classic = run(classic, host, {
      type: 'add_question',
      questionId: 'y',
      text: 'Pergunta?',
      kind: 'cards',
    });
    expect(classic.questions.at(-1)?.kind).toBe('write');
  });

  it('a mesma pergunta do banco não entra duas vezes; editar o texto a torna própria', () => {
    let state = room([{ text: 'Do banco?', kind: 'write', bankId: 'wn001' }]);
    expect(
      refuse(state, host, {
        type: 'add_question',
        questionId: 'x',
        text: 'Do banco?',
        kind: 'write',
        bankId: 'wn001',
      }).message,
    ).toMatch(/já está na lista/);
    state = run(state, host, {
      type: 'edit_question',
      questionId: 'q1',
      text: 'Do banco?',
      rating: 'adult',
    });
    expect(state.questions[0]).toMatchObject({ bankId: 'wn001', rating: 'adult' });
    state = run(state, host, { type: 'edit_question', questionId: 'q1', text: 'Agora é minha?' });
    expect(state.questions[0]!.bankId).toBeUndefined();
    expect(state.questions[0]!.rating).toBe('adult');
  });
});

describe('Votar em si mesmo e na própria resposta', () => {
  it('perguntas de votação: com a opção desligada, escolher a si mesmo é recusado', () => {
    let state = run(room(['vote'], { allowSelfVote: false }), host, { type: 'start_game' });
    expect(refuse(state, player('ana'), { type: 'submit_answer', choiceId: 'ana' }).code).toBe(
      'cannot_vote',
    );
    state = run(state, player('ana'), { type: 'submit_answer', choiceId: 'bia' });
    expect(state.answers.q1!.ana!.choiceId).toBe('bia');
  });

  it('perguntas de votação: com a opção ligada, a escolha em si mesmo conta', () => {
    let state = run(room(['vote'], { allowSelfVote: true }), host, { type: 'start_game' });
    state = answerAll(state, (id) => id);
    expect(buildView(state, 'display').reveal?.result?.counts.every((c) => c.votes === 1)).toBe(
      true,
    );
  });

  it('escrita e cartas: com a opção ligada, dá para votar na própria resposta e ela conta', () => {
    for (const kind of ['write', 'cards'] as const) {
      let state = run(room([kind], { allowOwnAnswerVote: true }), host, { type: 'start_game' });
      state = answerAll(state);
      state = run(state, host, { type: 'open_voting' });
      const ana = buildView(state, 'player', 'ana').me!;
      expect(ana.voteTargets).toContain(ana.myRevealKey);
      state = run(
        state,
        player('ana'),
        kind === 'cards'
          ? { type: 'cast_vote', cardId: ana.myRevealKey! }
          : { type: 'cast_vote', authorId: 'ana' },
      );
      expect(state.votes.q1!.ana).toBe('ana');
    }
  });

  it('escrita e cartas: com a opção desligada, o pedido forjado é recusado', () => {
    for (const kind of ['write', 'cards'] as const) {
      let state = run(room([kind], { allowOwnAnswerVote: false }), host, { type: 'start_game' });
      state = answerAll(state);
      state = run(state, host, { type: 'open_voting' });
      const ana = buildView(state, 'player', 'ana').me!;
      expect(ana.voteTargets).not.toContain(ana.myRevealKey);
      expect(
        refuse(
          state,
          player('ana'),
          kind === 'cards'
            ? { type: 'cast_vote', cardId: ana.myRevealKey! }
            : { type: 'cast_vote', authorId: 'ana' },
        ).code,
      ).toBe('cannot_vote');
    }
  });
});

describe('Embaralhar a ordem das perguntas', () => {
  const mixed: QuestionInput[] = [
    { text: 'Minha 1', kind: 'write' },
    { text: 'Banco A', kind: 'write', bankId: 'wn001' },
    { text: 'Minha 2', kind: 'vote' },
    { text: 'Banco B', kind: 'vote', bankId: 'vn002' },
    { text: 'Banco C', kind: 'cards', bankId: 'cn003' },
    { text: 'Banco D', kind: 'write', bankId: 'wn004' },
  ];
  const texts = (state: GameState) => state.questions.map((question) => question.text);

  it('desligado: a ordem da lista', () => {
    const state = run(room(mixed, { shuffleOrder: 'off' }), host, { type: 'start_game' });
    expect(texts(state)).toEqual(mixed.map((item) => item.text));
  });

  it('só as do banco: as escritas pelo administrador ficam no lugar', () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const result = applyCommand(
        room(mixed, { shuffleOrder: 'bank' }),
        host,
        { type: 'start_game' },
        {
          now: NOW,
          random: seeded(seed),
        },
      );
      if (!result.ok) throw new Error(result.error.message);
      const order = texts(result.value);
      expect(order[0]).toBe('Minha 1');
      expect(order[2]).toBe('Minha 2');
      expect([...order].sort()).toEqual(mixed.map((item) => item.text).sort());
    }
  });

  it('todas: sem perder nem repetir pergunta, e a ordem muda entre partidas', () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 8; seed += 1) {
      const result = applyCommand(
        room(mixed, { shuffleOrder: 'all' }),
        host,
        { type: 'start_game' },
        {
          now: NOW,
          random: seeded(seed),
        },
      );
      if (!result.ok) throw new Error(result.error.message);
      const order = texts(result.value);
      expect([...order].sort()).toEqual(mixed.map((item) => item.text).sort());
      orders.add(order.join('|'));
    }
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe('Tomates no pódio', () => {
  /** Partida tradicional de uma pergunta já no pódio: bia 1º, caio 2º, ana 3º. */
  function podium(): GameState {
    let state = run(room(['write']), host, { type: 'start_game' });
    state = answerAll(state);
    state = run(state, host, { type: 'open_voting' });
    state = run(state, player('ana'), { type: 'cast_vote', authorId: 'bia' });
    state = run(state, player('caio'), { type: 'cast_vote', authorId: 'bia' });
    state = run(state, player('bia'), { type: 'cast_vote', authorId: 'caio' });
    state = run(state, host, { type: 'next_reveal' });
    expect(state.phase).toBe('podium');
    return state;
  }

  it('só depois que o pódio termina de aparecer, e só em quem está nele', () => {
    const state = podium();
    expect(podiumTargets(state).sort()).toEqual(['ana', 'bia', 'caio']);
    const start = state.phaseStartedAt;
    expect(checkThrow(state, 'ana', 'bia', start + 1_000)?.code).toBe('wrong_phase');
    expect(checkThrow(state, 'ana', 'bia', start + PODIUM_CUES.end)).toBeNull();
    expect(checkThrow(state, 'ana', 'zeca', start + PODIUM_CUES.end)?.code).toBe('invalid_input');
    expect(checkThrow(state, 'zeca', 'bia', start + PODIUM_CUES.end)?.code).toBe('forbidden');
    // Na lista completa (fase do ranking) também vale: quem decide o que aparece é cada tela.
    const ranking = run(state, host, { type: 'show_ranking' });
    expect(checkThrow(ranking, 'ana', 'bia', clock)).toBeNull();
  });

  it('fora dos resultados, não há lançamento', () => {
    const state = run(room(['write']), host, { type: 'start_game' });
    expect(checkThrow(state, 'ana', 'bia', clock)?.code).toBe('wrong_phase');
  });

  it('o sorteio quase sempre dá tomate, e os especiais saem com a chance combinada', () => {
    expect(drawThrowItem(() => 0.5)).toBe('tomato');
    expect(drawThrowItem(() => THROW_RULES.specialChance)).toBe('tomato');
    const sequence = [0.01, 0.99];
    expect(drawThrowItem(() => sequence.shift()!)).toBe('poop');
    const counts = new Map<string, number>();
    const draw = seeded(42);
    for (let index = 0; index < 20_000; index += 1) {
      const item = drawThrowItem(draw);
      counts.set(item, (counts.get(item) ?? 0) + 1);
    }
    const special = 20_000 - (counts.get('tomato') ?? 0);
    expect(special / 20_000).toBeGreaterThan(0.03);
    expect(special / 20_000).toBeLessThan(0.05);
    for (const item of THROW_RULES.specials) expect(counts.get(item) ?? 0).toBeGreaterThan(150);
  });
});

describe('Pódio e lista completa', () => {
  it('voltar da lista para o pódio não repete a apresentação', () => {
    let state = run(room(['write']), host, { type: 'start_game' });
    state = answerAll(state);
    state = run(state, host, { type: 'open_voting' });
    state = voteAll(state);
    state = run(state, host, { type: 'next_reveal' });
    expect(state.phase).toBe('podium');
    state = run(state, host, { type: 'show_ranking' });
    expect(state.phase).toBe('ranking');
    state = run(state, host, { type: 'show_podium' });
    expect(state.phase).toBe('podium');
    expect(clock - state.phaseStartedAt).toBeGreaterThanOrEqual(PODIUM_CUES.end);
    // E os tomates já podem ser lançados na hora.
    const target = podiumTargets(state)[0]!;
    expect(checkThrow(state, 'ana', target, clock)).toBeNull();
    expect(refuse(state, host, { type: 'show_podium' }).code).toBe('wrong_phase');
  });
});
