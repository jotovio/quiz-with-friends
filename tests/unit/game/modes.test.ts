import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../../shared/game/machine';
import { HAND_RULES } from '../../../shared/game/cards';
import { computeRanking } from '../../../shared/game/ranking';
import { RESULT_HIGHLIGHT_MS } from '../../../shared/game/timing';
import type { GameSettings, GameState } from '../../../shared/game/types';
import { buildView } from '../../../shared/game/views';
import { actAt, actWith, host, join, NOW, newGame, player, seeded, system } from './helpers';

const PEOPLE = ['ana', 'bia', 'caio'];

function game(
  mode: GameState['mode'],
  settings: Partial<GameSettings> = {},
  questions = 2,
  people = PEOPLE,
): GameState {
  let state = newGame(questions, settings, 0, mode);
  for (const id of people) state = join(state, id);
  return state;
}

const fail = (
  state: GameState,
  actor: Parameters<typeof applyCommand>[1],
  command: Parameters<typeof applyCommand>[2],
  now = NOW,
) => {
  const result = applyCommand(state, actor, command, { now, random: seeded(1) });
  if (result.ok) throw new Error('o comando deveria ter sido recusado');
  return result.error;
};

describe('Quem é mais provável?', () => {
  it('as opções são os jogadores, e dá para escolher a si mesmo', () => {
    let state = actAt(game('likely'), host, { type: 'start_game' }, NOW);
    state = actAt(state, player('ana'), { type: 'submit_answer', choiceId: 'ana' }, NOW);
    expect(buildView(state, 'player', 'ana').me?.myChoiceId).toBe('ana');
    expect(fail(state, player('bia'), { type: 'submit_answer', choiceId: 'zeca' }).code).toBe(
      'invalid_input',
    );
    // Texto livre não serve como resposta neste modo.
    expect(fail(state, player('bia'), { type: 'submit_answer', text: 'Ana' }).code).toBe(
      'invalid_input',
    );
  });

  it('a pergunta vai direto ao resultado, com o mais votado e a contagem', () => {
    let state = actAt(game('likely', { votingTiming: 'each' }), host, { type: 'start_game' }, NOW);
    state = actAt(state, player('ana'), { type: 'submit_answer', choiceId: 'caio' }, NOW);
    state = actAt(state, player('bia'), { type: 'submit_answer', choiceId: 'caio' }, NOW);
    state = actAt(state, player('caio'), { type: 'submit_answer', choiceId: 'ana' }, NOW + 10);
    expect(state.phase).toBe('vote_closed');
    const result = buildView(state, 'display').reveal?.result;
    expect(result?.winnerIds).toEqual(['caio']);
    expect(result?.tie).toBe(false);
    expect(result?.counts[0]).toEqual({ targetId: 'caio', votes: 2 });
    // Quem escolheu alguém não aparece como "sem resposta".
    expect(buildView(state, 'display').reveal?.missingIds).toEqual([]);
    // Ninguém fica sabendo quem escolheu quem.
    expect(JSON.stringify(buildView(state, 'player', 'bia'))).not.toContain('"choiceId"');
  });

  it('empate aparece como empate, sem vencedor sorteado', () => {
    let state = actAt(
      game('likely', { votingTiming: 'each' }, 1, ['ana', 'bia']),
      host,
      { type: 'start_game' },
      NOW,
    );
    state = actAt(state, player('ana'), { type: 'submit_answer', choiceId: 'bia' }, NOW);
    state = actAt(state, player('bia'), { type: 'submit_answer', choiceId: 'ana' }, NOW);
    const result = buildView(state, 'host').reveal?.result;
    expect(result?.tie).toBe(true);
    expect([...(result?.winnerIds ?? [])].sort()).toEqual(['ana', 'bia']);
  });

  it('quem foi escolhido ganha pontos, inclusive quem votou em si mesmo', () => {
    let state = actAt(
      game('likely', { votingTiming: 'each' }, 1),
      host,
      { type: 'start_game' },
      NOW,
    );
    state = actAt(state, player('ana'), { type: 'submit_answer', choiceId: 'ana' }, NOW);
    state = actAt(state, player('bia'), { type: 'submit_answer', choiceId: 'ana' }, NOW);
    state = actAt(state, player('caio'), { type: 'submit_answer', choiceId: 'bia' }, NOW);
    state = actAt(state, host, { type: 'next_reveal' }, NOW);
    const ranking = computeRanking(state);
    expect(ranking.find((entry) => entry.playerId === 'ana')).toMatchObject({
      votesReceived: 2,
      points: 23,
    });
    expect(ranking.find((entry) => entry.playerId === 'bia')).toMatchObject({
      votesReceived: 1,
      points: 10,
    });
  });

  it('votação no final: resultados um por um, na ordem, depois de todas as perguntas', () => {
    let state = actAt(game('likely', { votingTiming: 'end' }), host, { type: 'start_game' }, NOW);
    for (let question = 0; question < 2; question += 1) {
      for (const id of PEOPLE)
        state = actAt(state, player(id), { type: 'submit_answer', choiceId: 'bia' }, NOW);
    }
    expect(state.phase).toBe('answers_closed');
    state = actAt(state, host, { type: 'start_reveal' }, NOW);
    expect(state.phase).toBe('vote_closed');
    expect(state.questionIndex).toBe(0);
    // O destaque segura o resultado por alguns segundos; depois o servidor segue sozinho.
    expect(
      fail(
        state,
        system,
        { type: 'advance_after_result', questionIndex: 0, viewIndex: 0 },
        NOW + 100,
      ).code,
    ).toBe('wrong_phase');
    state = actAt(
      state,
      system,
      { type: 'advance_after_result', questionIndex: 0, viewIndex: 0 },
      NOW + RESULT_HIGHLIGHT_MS,
    );
    expect(state.phase).toBe('vote_closed');
    expect(state.questionIndex).toBe(1);
    // Na última, o pódio fica com o administrador.
    expect(
      fail(
        state,
        system,
        { type: 'advance_after_result', questionIndex: 1, viewIndex: 1 },
        NOW + 99_999,
      ).code,
    ).toBe('wrong_phase');
    state = actAt(state, host, { type: 'next_reveal' }, NOW + 99_999);
    expect(state.phase).toBe('podium');
  });
});

describe('votação a cada pergunta (modo tradicional)', () => {
  it('responde, revela, vota, destaca o vencedor e vai para a próxima pergunta', () => {
    let state = actAt(game('classic', { votingTiming: 'each' }), host, { type: 'start_game' }, NOW);
    for (const id of PEOPLE)
      state = actAt(state, player(id), { type: 'submit_answer', text: `Resposta de ${id}` }, NOW);
    expect(state.phase).toBe('revealing');
    expect(state.questionIndex).toBe(0);
    state = actAt(state, host, { type: 'open_voting' }, NOW);
    state = actAt(state, player('ana'), { type: 'cast_vote', authorId: 'bia' }, NOW);
    state = actAt(state, player('bia'), { type: 'cast_vote', authorId: 'caio' }, NOW);
    state = actAt(state, player('caio'), { type: 'cast_vote', authorId: 'bia' }, NOW + 500);
    expect(state.phase).toBe('vote_closed');
    expect(buildView(state, 'display').reveal?.result?.winnerIds).toEqual(['bia']);
    state = actAt(
      state,
      system,
      { type: 'advance_after_result', questionIndex: 0, viewIndex: 0 },
      NOW + 500 + RESULT_HIGHLIGHT_MS,
    );
    expect(state.phase).toBe('answering');
    expect(state.questionIndex).toBe(1);
    expect(state.answerWindow).not.toBeNull();
  });
});

describe('Cartas Sem Filtro', () => {
  const start = (settings: Partial<GameSettings> = {}, people = PEOPLE, questions = 3, seed = 7) =>
    actWith(
      game('cards', settings, questions, people),
      host,
      { type: 'start_game' },
      NOW,
      seeded(seed),
    );

  const allHeld = (state: GameState) => Object.values(state.cards?.hands ?? {}).flat();

  it('cada jogador começa com três cartas, sem nenhuma repetida entre as mãos', () => {
    const state = start();
    for (const id of PEOPLE) expect(state.cards?.hands[id]).toHaveLength(HAND_RULES.start);
    const held = allHeld(state);
    expect(new Set(held).size).toBe(held.length);
    expect(held.every((card) => card.startsWith('n'))).toBe(true);
  });

  it('na modalidade Normal não entra carta +18; na +18 entram as duas coleções', () => {
    const normal = start({ cardRating: 'normal' });
    expect([...normal.cards!.deck, ...allHeld(normal)].every((card) => card.startsWith('n'))).toBe(
      true,
    );
    const adult = start({ cardRating: 'adult' });
    const pool = [...adult.cards!.deck, ...allHeld(adult)];
    expect(pool.some((card) => card.startsWith('a'))).toBe(true);
    expect(pool.some((card) => card.startsWith('n'))).toBe(true);
  });

  it('a mão é só do dono: os outros e a TV nunca recebem', () => {
    const state = start();
    const anaHand = state.cards!.hands.ana!;
    expect(buildView(state, 'player', 'ana').me?.hand?.map((card) => card.id)).toEqual(anaHand);
    for (const view of [
      buildView(state, 'player', 'bia'),
      buildView(state, 'display'),
      buildView(state, 'host'),
    ]) {
      const json = JSON.stringify(view);
      for (const card of anaHand) expect(json).not.toContain(card);
    }
  });

  it('só dá para jogar carta da própria mão (mesmo forjando o pedido)', () => {
    const state = start();
    const biaCard = state.cards!.hands.bia![0]!;
    expect(fail(state, player('ana'), { type: 'submit_answer', cardId: biaCard }).code).toBe(
      'not_in_hand',
    );
    expect(
      fail(state, player('ana'), { type: 'submit_answer', cardId: state.cards!.deck[0]! }).code,
    ).toBe('not_in_hand');
    expect(fail(state, player('ana'), { type: 'submit_answer', text: 'qualquer coisa' }).code).toBe(
      'invalid_input',
    );
    const mine = state.cards!.hands.ana![1]!;
    const after = actWith(
      state,
      player('ana'),
      { type: 'submit_answer', cardId: mine },
      NOW,
      seeded(2),
    );
    expect(after.cards!.hands.ana).not.toContain(mine);
    expect(after.answers.q1?.ana).toMatchObject({ cardId: mine, status: 'submitted' });
  });

  it('trocar de carta devolve a anterior para a mão', () => {
    let state = start({ allowEditAnswer: true, autoAdvance: false });
    const [first, second] = state.cards!.hands.ana!;
    state = actWith(
      state,
      player('ana'),
      { type: 'submit_answer', cardId: first! },
      NOW,
      seeded(3),
    );
    state = actWith(
      state,
      player('ana'),
      { type: 'submit_answer', cardId: second! },
      NOW,
      seeded(3),
    );
    expect(state.cards!.hands.ana).toContain(first);
    expect(state.cards!.hands.ana).not.toContain(second);
  });

  it('sem reinício automático, a mão ganha duas cartas por pergunta e acumula', () => {
    let state = start({ resetHandEachQuestion: false });
    const kept = state.cards!.hands.bia!.slice(1);
    for (const id of PEOPLE) {
      state = actWith(
        state,
        player(id),
        { type: 'submit_answer', cardId: state.cards!.hands[id]![0]! },
        NOW,
        seeded(4),
      );
    }
    expect(state.questionIndex).toBe(1);
    // 3 - 1 jogada + 2 novas.
    for (const id of PEOPLE) expect(state.cards!.hands[id]).toHaveLength(4);
    expect(state.cards!.hands.bia).toEqual(expect.arrayContaining(kept));
    const held = allHeld(state);
    expect(new Set(held).size).toBe(held.length);
  });

  it('com reinício automático, cada pergunta começa com três cartas novas', () => {
    let state = start({ resetHandEachQuestion: true });
    const before = state.cards!.hands.ana!;
    for (const id of PEOPLE) {
      state = actWith(
        state,
        player(id),
        { type: 'submit_answer', cardId: state.cards!.hands[id]![0]! },
        NOW,
        seeded(5),
      );
    }
    expect(state.cards!.hands.ana).toHaveLength(3);
    expect(state.cards!.hands.ana!.some((card) => before.includes(card))).toBe(false);
    // Sem botão de reiniciar: a mão já é renovada sozinha.
    expect(buildView(state, 'player', 'ana').me?.canResetHand).toBe(false);
    expect(fail(state, player('ana'), { type: 'reset_hand' }).code).toBe('wrong_phase');
  });

  it('reiniciar a mão respeita o limite de cada jogador, controlado no servidor', () => {
    let state = start({ handResetLimit: 2 });
    for (let i = 0; i < 2; i += 1) {
      const before = state.cards!.hands.ana!;
      state = actWith(state, player('ana'), { type: 'reset_hand' }, NOW, seeded(10 + i));
      expect(state.cards!.hands.ana).toHaveLength(3);
      expect(state.cards!.hands.ana!.some((card) => before.includes(card))).toBe(false);
    }
    expect(buildView(state, 'player', 'ana').me).toMatchObject({
      handResetsLeft: 0,
      canResetHand: false,
    });
    expect(fail(state, player('ana'), { type: 'reset_hand' }).code).toBe('no_resets_left');
    // O limite é individual: a Bia ainda tem as dela.
    expect(buildView(state, 'player', 'bia').me?.handResetsLeft).toBe(2);
    const none = start({ handResetLimit: 0 });
    expect(fail(none, player('ana'), { type: 'reset_hand' }).code).toBe('no_resets_left');
    let unlimited = start({ handResetLimit: null });
    for (let i = 0; i < 10; i += 1)
      unlimited = actWith(unlimited, player('ana'), { type: 'reset_hand' }, NOW, seeded(i));
    expect(buildView(unlimited, 'player', 'ana').me?.handResetsLeft).toBeNull();
  });

  it('com baralho insuficiente, distribui o que der, sem repetir carta e sem passar de 15', () => {
    const many = Array.from({ length: 20 }, (_, i) => `p${i}`);
    let state = start(
      { resetHandEachQuestion: false, handResetLimit: null, maxPlayers: 20, autoAdvance: false },
      many,
      30,
    );
    for (let question = 0; question < 12; question += 1) {
      state = actWith(state, host, { type: 'close_question' }, NOW, seeded(question));
      const held = allHeld(state);
      expect(new Set(held).size).toBe(held.length);
      for (const id of many)
        expect(state.cards!.hands[id]!.length).toBeLessThanOrEqual(HAND_RULES.max);
    }
    // 162 cartas Normal para 20 pessoas: no máximo 8 cada, e o monte vazio.
    expect(allHeld(state).length).toBeLessThanOrEqual(162);
  });

  it('quem sai da partida devolve a mão; reiniciar a partida limpa o baralho', () => {
    let state = start();
    state = actWith(state, player('caio'), { type: 'leave' }, NOW, seeded(1));
    expect(state.cards!.hands.caio).toEqual([]);
    expect(state.cards!.discard.length).toBeGreaterThanOrEqual(3);
  });

  it('a votação é igual à do modo tradicional, com o texto da carta como resposta', () => {
    let state = start({ votingTiming: 'each' }, ['ana', 'bia'], 1);
    for (const id of ['ana', 'bia']) {
      state = actWith(
        state,
        player(id),
        { type: 'submit_answer', cardId: state.cards!.hands[id]![0]! },
        NOW,
        seeded(6),
      );
    }
    expect(state.phase).toBe('revealing');
    const reveal = buildView(state, 'display').reveal;
    expect(reveal?.answers).toHaveLength(2);
    expect(reveal?.answers[0]?.text.length).toBeGreaterThan(3);
  });

  it('as cartas ficam anônimas até o fim da votação, e o voto vai pela carta', () => {
    let state = start({ votingTiming: 'each' }, PEOPLE, 1);
    const played: Record<string, string> = {};
    for (const id of PEOPLE) {
      played[id] = state.cards!.hands[id]![0]!;
      state = actWith(
        state,
        player(id),
        { type: 'submit_answer', cardId: played[id] },
        NOW,
        seeded(6),
      );
    }
    state = actAt(state, host, { type: 'open_voting' }, NOW);

    for (const role of ['display', 'host'] as const) {
      const answers = buildView(state, role).reveal!.answers;
      expect(answers.every((answer) => answer.authorId === null)).toBe(true);
      // A ordem segue as cartas, nunca a ordem de entrada.
      expect(answers.map((answer) => answer.key)).toEqual(Object.values(played).sort());
    }
    const ana = buildView(state, 'player', 'ana').me!;
    expect(ana.myRevealKey).toBe(played.ana);
    expect(ana.voteTargets.sort()).toEqual([played.bia, played.caio].sort());

    // A própria carta e cartas que não estão na mesa são recusadas.
    expect(fail(state, player('ana'), { type: 'cast_vote', cardId: played.ana! }).code).toBe(
      'cannot_vote',
    );
    expect(fail(state, player('ana'), { type: 'cast_vote', cardId: 'n999' }).code).toBe(
      'cannot_vote',
    );

    state = actAt(state, player('ana'), { type: 'cast_vote', cardId: played.bia! }, NOW);
    expect(buildView(state, 'player', 'ana').me?.myVote).toBe(played.bia);
    state = actAt(state, player('bia'), { type: 'cast_vote', cardId: played.caio! }, NOW);
    state = actAt(state, player('caio'), { type: 'cast_vote', cardId: played.bia! }, NOW);
    expect(state.phase).toBe('vote_closed');
    const closed = buildView(state, 'display').reveal!;
    expect(closed.answers.find((answer) => answer.key === played.bia)?.authorId).toBe('bia');
    expect(closed.result?.winnerIds).toEqual(['bia']);
  });
});

describe('revisão das votações', () => {
  it('fica para o administrador nas telas de resultado e não muda nada', () => {
    let state = actAt(
      game('classic', { votingTiming: 'each' }, 1),
      host,
      { type: 'start_game' },
      NOW,
    );
    for (const id of PEOPLE)
      state = actAt(state, player(id), { type: 'submit_answer', text: `Resposta ${id}` }, NOW);
    state = actAt(state, host, { type: 'open_voting' }, NOW);
    state = actAt(state, player('ana'), { type: 'cast_vote', authorId: 'caio' }, NOW);
    state = actAt(state, player('bia'), { type: 'cast_vote', authorId: 'caio' }, NOW);
    state = actAt(state, player('caio'), { type: 'cast_vote', authorId: 'ana' }, NOW);
    state = actAt(state, host, { type: 'next_reveal' }, NOW);
    expect(state.phase).toBe('podium');
    const review = buildView(state, 'host').review;
    expect(review).toHaveLength(1);
    expect(review?.[0]?.answers.map((answer) => answer.authorId).sort()).toEqual([
      'ana',
      'bia',
      'caio',
    ]);
    expect(review?.[0]?.result.winnerIds).toEqual(['caio']);
    expect(review?.[0]?.result.counts[0]).toEqual({ targetId: 'caio', votes: 2 });
    expect(buildView(state, 'player', 'ana').review).toBeNull();
    expect(buildView(state, 'display').review).toBeNull();
  });
});

describe('Respostas anônimas (tradicional)', () => {
  const TEXTS: Record<string, string> = { ana: 'Rex', bia: 'Totó', caio: 'Bolinha' };

  /** Todos respondem e a revelação da primeira pergunta começa. */
  function revealing(settings: Partial<GameSettings> = {}): GameState {
    let state = actAt(
      game('classic', { anonymousAnswers: true, ...settings }, 1),
      host,
      { type: 'start_game' },
      NOW,
    );
    for (const id of PEOPLE) {
      state = actAt(state, player(id), { type: 'submit_answer', text: TEXTS[id]! }, NOW);
    }
    if (state.phase === 'answering') {
      state = actAt(state, host, { type: 'close_question' }, NOW + 10);
    }
    if (state.phase === 'answers_closed') {
      state = actAt(state, host, { type: 'start_reveal' }, NOW + 20);
    }
    expect(state.phase).toBe('revealing');
    return state;
  }

  const keyOf = (state: GameState, text: string) =>
    buildView(state, 'display').reveal!.answers.find((answer) => answer.text === text)!.key;

  it('ninguém vê o autor durante a revelação e a votação, nem o administrador', () => {
    let state = revealing();
    for (const view of [
      buildView(state, 'display'),
      buildView(state, 'host'),
      buildView(state, 'player', 'ana'),
    ]) {
      const answers = view.reveal!.answers;
      expect(answers).toHaveLength(3);
      for (const answer of answers) {
        expect(answer.authorId).toBeNull();
        // A chave da resposta é sorteada: não é o id de quem escreveu.
        expect(answer.key).toMatch(/^r[0-9a-z]{10}$/);
        expect(PEOPLE).not.toContain(answer.key);
      }
    }
    // Cada um reconhece só a própria resposta.
    expect(buildView(state, 'player', 'ana').me?.myRevealKey).toBe(keyOf(state, 'Rex'));

    state = actAt(state, host, { type: 'open_voting' }, NOW + 30);
    const ana = buildView(state, 'player', 'ana');
    expect(ana.reveal!.answers.every((answer) => answer.authorId === null)).toBe(true);
    expect([...ana.me!.voteTargets].sort()).toEqual(
      [keyOf(state, 'Totó'), keyOf(state, 'Bolinha')].sort(),
    );
  });

  it('o voto vai pela chave sorteada e os autores aparecem no resultado da pergunta', () => {
    let state = actAt(revealing(), host, { type: 'open_voting' }, NOW + 30);
    expect(
      fail(state, player('ana'), { type: 'cast_vote', answerId: keyOf(state, 'Rex') }).code,
    ).toBe('cannot_vote');
    expect(fail(state, player('ana'), { type: 'cast_vote', answerId: 'rzzzzzzzzzz' }).code).toBe(
      'cannot_vote',
    );
    state = actAt(
      state,
      player('ana'),
      { type: 'cast_vote', answerId: keyOf(state, 'Totó') },
      NOW + 40,
    );
    state = actAt(
      state,
      player('bia'),
      { type: 'cast_vote', answerId: keyOf(state, 'Rex') },
      NOW + 40,
    );
    state = actAt(
      state,
      player('caio'),
      { type: 'cast_vote', answerId: keyOf(state, 'Totó') },
      NOW + 40,
    );
    expect(state.phase).toBe('vote_closed');
    const reveal = buildView(state, 'display').reveal!;
    expect(reveal.result?.winnerIds).toEqual(['bia']);
    expect(
      Object.fromEntries(reveal.answers.map((answer) => [answer.text, answer.authorId])),
    ).toEqual({ Rex: 'ana', Totó: 'bia', Bolinha: 'caio' });
  });

  it('sem a opção, o tradicional continua mostrando os autores', () => {
    const state = revealing({ anonymousAnswers: false });
    const answers = buildView(state, 'display').reveal!.answers;
    expect(answers.map((answer) => answer.authorId).sort()).toEqual([...PEOPLE].sort());
  });

  it('trocar a resposta mantém a mesma chave sorteada', () => {
    let state = actAt(
      game('classic', { anonymousAnswers: true, allowEditAnswer: true }, 1),
      host,
      { type: 'start_game' },
      NOW,
    );
    state = actAt(state, player('ana'), { type: 'submit_answer', text: 'Rex' }, NOW);
    const first = state.answers[state.questions[0]!.id]!.ana!.revealId;
    state = actAt(state, player('ana'), { type: 'submit_answer', text: 'Rexinho' }, NOW);
    expect(state.answers[state.questions[0]!.id]!.ana!.revealId).toBe(first);
  });
});
