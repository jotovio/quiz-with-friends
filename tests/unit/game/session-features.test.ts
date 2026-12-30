import { describe, expect, it } from 'vitest';
import { DEFAULT_AVATAR } from '../../../shared/avatars/catalog';
import { computeAwards } from '../../../shared/game/awards';
import { applyCommand, createGame } from '../../../shared/game/machine';
import { checkThrow } from '../../../shared/game/throws';
import { PODIUM_CUES } from '../../../shared/game/podium';
import { buildView } from '../../../shared/game/views';
import type { GameMode, GameSettings, GameState, QuestionKind } from '../../../shared/game/types';
import { act, actAt, guest, host, join, newGame, NOW, player, reject, system } from './helpers';

/** Entrada de quem chega com a partida em andamento. */
function lateJoin(state: GameState, playerId: string, name = playerId): GameState {
  return act(state, guest, { type: 'join', playerId, name, avatar: DEFAULT_AVATAR });
}

/** Partida com perguntas de tipos escolhidos (Personalizado). */
function customGame(kinds: QuestionKind[], settings: Partial<GameSettings> = {}): GameState {
  const result = createGame({
    mode: 'custom' as GameMode,
    roomCode: 'K7RX4P',
    roomName: 'Sala',
    hostName: 'João',
    questions: kinds.map((kind, index) => ({
      id: `q${index + 1}`,
      text: `Pergunta ${index + 1}?`,
      kind,
    })),
    settings: { autoAdvance: true, ...settings },
    questionIntroMs: 0,
    now: NOW,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('entrada com a partida em andamento', () => {
  it('quem chega espera, não responde nem vota, e entra na pergunta seguinte', () => {
    let state = join(join(newGame(3), 'ana'), 'bia');
    state = act(state, host, { type: 'start_game' });
    state = lateJoin(state, 'caio');

    expect(state.players.find((p) => p.id === 'caio')?.status).toBe('waiting');
    expect(buildView(state, 'player', 'caio').me?.waiting).toBe('question');
    expect(reject(state, player('caio'), { type: 'submit_answer', text: 'oi' })).toBe('forbidden');

    // A pergunta 1 fecha só com as respostas de quem estava jogando.
    state = act(state, player('ana'), { type: 'submit_answer', text: 'um' });
    state = act(state, player('bia'), { type: 'submit_answer', text: 'dois' });
    expect(state.questionIndex).toBe(1);
    const caio = state.players.find((p) => p.id === 'caio');
    expect(caio).toMatchObject({ status: 'active', firstQuestion: 1 });
    expect(state.answers.q1?.caio).toBeUndefined();

    // Agora ele responde a pergunta 2 normalmente.
    state = act(state, player('caio'), { type: 'submit_answer', text: 'cheguei' });
    expect(state.answers.q2?.caio?.text).toBe('cheguei');
  });

  it('não aparece como "sem resposta" nas perguntas que vieram antes dele', () => {
    let state = join(join(newGame(2, { votingTiming: 'each' }), 'ana'), 'bia');
    state = act(state, host, { type: 'start_game' });
    state = lateJoin(state, 'caio');
    state = act(state, player('ana'), { type: 'submit_answer', text: 'um' });
    state = act(state, player('bia'), { type: 'submit_answer', text: 'dois' });
    // Votação da pergunta 1: o Caio ainda espera.
    expect(state.phase).toBe('voting');
    expect(state.players.find((p) => p.id === 'caio')?.status).toBe('waiting');
    expect(buildView(state, 'display').reveal?.missingIds).toEqual([]);
    state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });
    // Pergunta 2: ele entrou.
    expect(state.players.find((p) => p.id === 'caio')).toMatchObject({ status: 'active' });
    expect(state.phase).toBe('answering');
  });

  it('nas perguntas de votação, só quem participava delas é opção', () => {
    let state = customGame(['vote', 'vote'], { votingTiming: 'each' });
    state = join(join(state, 'ana'), 'bia');
    state = act(state, host, { type: 'start_game' });
    state = lateJoin(state, 'caio');
    state = act(state, player('ana'), { type: 'submit_answer', choiceId: 'bia' });
    state = act(state, player('bia'), { type: 'submit_answer', choiceId: 'ana' });
    const result = buildView(state, 'display').reveal?.result;
    expect(result?.counts.map((item) => item.targetId).sort()).toEqual(['ana', 'bia']);
  });

  it('nas perguntas de cartas, recebe uma mão sem cartas repetidas de ninguém', () => {
    let state = customGame(['cards', 'cards', 'cards']);
    state = join(join(state, 'ana'), 'bia');
    state = act(state, host, { type: 'start_game' });
    state = lateJoin(state, 'caio');
    expect(state.cards?.hands.caio ?? []).toHaveLength(0);
    state = act(state, host, { type: 'close_question' });
    const hands = state.cards!.hands;
    expect(hands.caio?.length).toBeGreaterThan(0);
    const all = Object.values(hands).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(all.some((card) => state.cards!.deck.includes(card))).toBe(false);
  });

  it('com votação no final, não vota nas perguntas anteriores à entrada, só dali em diante', () => {
    let state = join(join(newGame(2), 'ana'), 'bia');
    state = act(state, host, { type: 'start_game' });
    state = lateJoin(state, 'caio');
    state = act(state, player('ana'), { type: 'submit_answer', text: 'um' });
    state = act(state, player('bia'), { type: 'submit_answer', text: 'dois' });
    for (const id of ['ana', 'bia', 'caio']) {
      state = act(state, player(id), { type: 'submit_answer', text: `${id} na segunda` });
    }
    state = act(state, host, { type: 'start_reveal' });

    // Pergunta 1: o Caio não tem em quem votar, e a votação não espera por ele.
    expect(state.phase).toBe('voting');
    expect(buildView(state, 'display').voteProgress?.expectedIds).toEqual(['ana', 'bia']);
    expect(buildView(state, 'player', 'caio').me).toMatchObject({
      voteTargets: [],
      firstQuestion: 1,
    });
    expect(reject(state, player('caio'), { type: 'cast_vote', authorId: 'ana' })).toBe(
      'cannot_vote',
    );
    state = act(state, player('ana'), { type: 'cast_vote', authorId: 'bia' });
    state = act(state, player('bia'), { type: 'cast_vote', authorId: 'ana' });
    expect(state.phase).toBe('vote_closed');

    // Pergunta 2: ele participou, então vota, e a votação espera por ele.
    state = act(state, host, { type: 'next_reveal' });
    expect(buildView(state, 'display').voteProgress?.expectedIds).toEqual(['ana', 'bia', 'caio']);
    state = act(state, player('ana'), { type: 'cast_vote', authorId: 'bia' });
    state = act(state, player('bia'), { type: 'cast_vote', authorId: 'ana' });
    expect(state.phase).toBe('voting');
    state = act(state, player('caio'), { type: 'cast_vote', authorId: 'ana' });
    expect(state.phase).toBe('vote_closed');

    // Na partida seguinte, ele joga desde a primeira pergunta.
    state = act(state, host, { type: 'next_reveal' });
    state = act(state, host, { type: 'restart_game' });
    expect(buildView(state, 'player', 'caio').me?.firstQuestion).toBe(0);
  });

  it('com votação no final, quem chega na revelação entra só na próxima partida', () => {
    let state = join(join(newGame(1), 'ana'), 'bia');
    state = act(state, host, { type: 'start_game' });
    state = act(state, player('ana'), { type: 'submit_answer', text: 'um' });
    state = act(state, player('bia'), { type: 'submit_answer', text: 'dois' });
    state = act(state, host, { type: 'start_reveal' });
    state = lateJoin(state, 'caio');
    expect(buildView(state, 'player', 'caio').me?.waiting).toBe('game');
    state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });
    expect(state.phase).toBe('podium');
    expect(buildView(state, 'display').ranking?.map((entry) => entry.playerId)).not.toContain(
      'caio',
    );
    state = act(state, host, { type: 'restart_game' });
    expect(state.players.find((p) => p.id === 'caio')?.status).toBe('active');
  });

  it('o lugar de quem espera conta no limite da sala, e o apelido não pode repetir', () => {
    let state = join(join(newGame(2, { maxPlayers: 3 }), 'ana', 'Ana'), 'bia', 'Bia');
    state = act(state, host, { type: 'start_game' });
    expect(
      reject(state, guest, { type: 'join', playerId: 'x', name: 'ana', avatar: DEFAULT_AVATAR }),
    ).toBe('name_taken');
    state = lateJoin(state, 'caio', 'Caio');
    expect(
      reject(state, guest, { type: 'join', playerId: 'd', name: 'Duda', avatar: DEFAULT_AVATAR }),
    ).toBe('room_full');
    // Quem espera pode desistir e sai da sala.
    state = act(state, player('caio'), { type: 'leave' });
    expect(state.players.find((p) => p.id === 'caio')).toBeUndefined();
  });
});

describe('administrador que também joga', () => {
  it('só entra como jogador com a opção ligada, e só uma vez', () => {
    const off = newGame();
    expect(
      reject(off, guest, {
        type: 'join',
        playerId: 'adm',
        name: 'João',
        avatar: DEFAULT_AVATAR,
        asHost: true,
      }),
    ).toBe('forbidden');

    let state = newGame(2, { hostPlays: true });
    state = act(state, guest, {
      type: 'join',
      playerId: 'adm',
      name: 'João',
      avatar: DEFAULT_AVATAR,
      asHost: true,
    });
    expect(state.players[0]).toMatchObject({ id: 'adm', isHost: true, status: 'active' });
    expect(buildView(state, 'display').players[0]?.isHost).toBe(true);
    expect(
      reject(state, guest, {
        type: 'join',
        playerId: 'adm2',
        name: 'Outro',
        avatar: DEFAULT_AVATAR,
        asHost: true,
      }),
    ).toBe('invalid_input');

    // Desligar a opção tira o administrador da lista.
    state = act(state, host, { type: 'update_settings', settings: { hostPlays: false } });
    expect(state.players).toHaveLength(0);
  });

  it('pontua pelas mesmas regras e não lança tomates', () => {
    let state = newGame(1, { hostPlays: true });
    state = act(state, guest, {
      type: 'join',
      playerId: 'adm',
      name: 'João',
      avatar: DEFAULT_AVATAR,
      asHost: true,
    });
    state = join(join(state, 'ana'), 'bia');
    state = act(state, host, { type: 'start_game' });
    for (const id of ['adm', 'ana', 'bia']) {
      state = act(state, player(id), { type: 'submit_answer', text: `resposta ${id}` });
    }
    state = act(state, host, { type: 'start_reveal' });
    state = act(state, player('ana'), { type: 'cast_vote', authorId: 'adm' });
    state = act(state, player('bia'), { type: 'cast_vote', authorId: 'adm' });
    // O administrador vota como qualquer um, uma vez só.
    state = act(state, player('adm'), { type: 'cast_vote', authorId: 'ana' });
    expect(reject(state, player('adm'), { type: 'cast_vote', authorId: 'bia' })).toBe(
      'wrong_phase',
    );
    state = act(state, host, { type: 'next_reveal' });
    const ranking = buildView(state, 'display').ranking!;
    expect(ranking[0]).toMatchObject({ playerId: 'adm', points: 23 });
    const later = state.phaseStartedAt + PODIUM_CUES.end + 1;
    expect(checkThrow(state, 'adm', 'ana', later)?.code).toBe('forbidden');
    expect(checkThrow(state, 'ana', 'adm', later)).toBeNull();
  });
});

/** Joga uma partida de uma pergunta em que `winner` leva o voto de todos os outros. */
function playMatch(state: GameState, ids: string[], winner: string): GameState {
  let next = act(state, host, { type: 'start_game' });
  for (const id of ids) next = act(next, player(id), { type: 'submit_answer', text: `r ${id}` });
  next = act(next, host, { type: 'start_reveal' });
  for (const id of ids) {
    if (id === winner) continue;
    next = act(next, player(id), { type: 'cast_vote', authorId: winner });
  }
  if (next.phase === 'voting') next = act(next, host, { type: 'close_voting' });
  return act(next, host, { type: 'next_reveal' });
}

describe('placar da noite', () => {
  it('soma as partidas seguidas, uma vez cada, e mantém quem faltou', () => {
    let state = join(join(join(newGame(1), 'ana', 'Ana'), 'bia', 'Bia'), 'caio', 'Caio');
    state = playMatch(state, ['ana', 'bia', 'caio'], 'ana');
    expect(state.phase).toBe('podium');
    expect(state.night.matches).toBe(1);
    // Ir e voltar da lista não soma de novo.
    state = act(state, host, { type: 'show_ranking' });
    state = act(state, host, { type: 'show_podium' });
    expect(state.night.matches).toBe(1);

    // Segunda partida sem o Caio, com a Duda nova.
    state = act(state, host, { type: 'restart_game' });
    state = act(state, player('caio'), { type: 'leave' });
    state = join(state, 'duda', 'Duda');
    state = playMatch(state, ['ana', 'bia', 'duda'], 'bia');

    const night = buildView(state, 'display').night!;
    expect(night.matches).toBe(2);
    const points = Object.fromEntries(night.rows.map((row) => [row.name, row.points]));
    expect(points).toEqual({ Ana: 23, Bia: 23, Caio: 0, Duda: 0 });
    expect(night.rows.find((row) => row.name === 'Ana')?.matches).toBe(2);
    expect(night.rows.find((row) => row.name === 'Caio')?.matches).toBe(1);
    // Empate divide a posição.
    expect(night.rows.slice(0, 2).map((row) => row.position)).toEqual([1, 1]);
  });

  it('quem volta é reconhecido pela pessoa, não pelo apelido', () => {
    let state = join(join(newGame(1), 'ana', 'Ana'), 'bia', 'Bia');
    state = playMatch(state, ['ana', 'bia'], 'ana');
    state = act(state, host, { type: 'restart_game' });
    state = act(state, player('ana'), { type: 'leave' });
    // Outra pessoa pega o apelido; a Ana volta (mesmo celular) com outro.
    state = join(state, 'intrusa', 'Ana');
    state = act(state, guest, {
      type: 'join',
      playerId: 'ana2',
      personId: 'ana',
      name: 'Aninha',
      avatar: DEFAULT_AVATAR,
    });
    // Já no lobby, a linha antiga passa a ser da jogadora que voltou.
    expect(buildView(state, 'display').night!.rows[0]).toMatchObject({
      playerId: 'ana2',
      name: 'Aninha',
      points: 13,
    });
    state = playMatch(state, ['ana2', 'bia', 'intrusa'], 'ana2');
    const rows = buildView(state, 'display').night!.rows;
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ playerId: 'ana2', name: 'Aninha', points: 36, matches: 2 });
    expect(rows.find((row) => row.playerId === 'intrusa')).toMatchObject({ points: 0, matches: 1 });
  });

  it('uma pessoa que ainda está na sala não pode ser assumida por outro jogador', () => {
    let state = join(join(newGame(1), 'ana', 'Ana'), 'bia', 'Bia');
    state = act(state, guest, {
      type: 'join',
      playerId: 'falsa',
      personId: 'ana',
      name: 'Falsa',
      avatar: DEFAULT_AVATAR,
    });
    expect(state.players.map((item) => item.personId)).toEqual(['ana', 'bia', 'falsa']);
  });

  /** Duas perguntas, três jogadores: a Ana ganha a primeira (2 votos) e sai antes da segunda. */
  function anaLeavesAfterFirst(): GameState {
    let state = join(join(join(newGame(2), 'ana', 'Ana'), 'bia', 'Bia'), 'caio', 'Caio');
    state = act(state, host, { type: 'start_game' });
    for (let question = 0; question < 2; question += 1) {
      for (const id of ['ana', 'bia', 'caio']) {
        state = act(state, player(id), { type: 'submit_answer', text: `resposta de ${id}` });
      }
    }
    state = act(state, host, { type: 'start_reveal' });
    state = act(state, player('bia'), { type: 'cast_vote', authorId: 'ana' });
    state = act(state, player('caio'), { type: 'cast_vote', authorId: 'ana' });
    state = act(state, player('ana'), { type: 'cast_vote', authorId: 'bia' });
    state = act(state, host, { type: 'next_reveal' });
    return act(state, player('ana'), { type: 'leave' });
  }

  it('quem sai antes do pódio leva para a noite os pontos que já tinha', () => {
    let state = anaLeavesAfterFirst();
    state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });
    // Na partida, ela continua fora do ranking; os outros pontos não mudam.
    const view = buildView(state, 'display');
    expect(view.ranking?.map((entry) => entry.playerId)).toEqual(['bia', 'caio']);
    const rows = view.night!.rows;
    expect(rows.find((row) => row.name === 'Ana')).toMatchObject({ points: 23, matches: 1 });
    for (const entry of view.ranking!) {
      expect(rows.find((row) => row.playerId === entry.playerId)?.points).toBe(entry.points);
    }
  });

  it('quem sai e volta na mesma partida conta uma partida só, com os pontos somados', () => {
    let state = anaLeavesAfterFirst();
    state = act(state, guest, {
      type: 'join',
      playerId: 'ana2',
      personId: 'ana',
      name: 'Ana',
      avatar: DEFAULT_AVATAR,
    });
    state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });
    const rows = buildView(state, 'display').night!.rows.filter((row) => row.name === 'Ana');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ playerId: 'ana2', points: 23, matches: 1 });
  });

  it('quem foi removido pelo administrador não leva os pontos daquela partida', () => {
    let state = join(join(join(newGame(1), 'ana', 'Ana'), 'bia', 'Bia'), 'caio', 'Caio');
    state = act(state, host, { type: 'start_game' });
    for (const id of ['ana', 'bia', 'caio']) {
      state = act(state, player(id), { type: 'submit_answer', text: id });
    }
    state = act(state, host, { type: 'start_reveal' });
    state = act(state, player('bia'), { type: 'cast_vote', authorId: 'ana' });
    state = act(state, host, { type: 'kick_player', playerId: 'ana' });
    if (state.phase === 'voting') state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });
    expect(buildView(state, 'display').night!.rows.map((row) => row.name)).not.toContain('Ana');
  });

  it('o administrador zera o placar, sem somar de novo a partida atual', () => {
    let state = join(join(newGame(1), 'ana'), 'bia');
    state = playMatch(state, ['ana', 'bia'], 'ana');
    expect(reject(state, player('ana'), { type: 'reset_night' })).toBe('forbidden');
    state = act(state, host, { type: 'reset_night' });
    expect(buildView(state, 'display').night).toBeNull();
    state = act(state, host, { type: 'show_ranking' });
    state = act(state, host, { type: 'show_podium' });
    expect(state.night.matches).toBe(0);
    state = act(state, host, { type: 'restart_game' });
    state = playMatch(state, ['ana', 'bia'], 'bia');
    expect(state.night.matches).toBe(1);
  });
});

describe('prêmios', () => {
  it('saem de dados reais e trazem o critério', () => {
    let state = join(join(join(newGame(2), 'ana', 'Ana'), 'bia', 'Bia'), 'caio', 'Caio');
    state = actAt(state, host, { type: 'start_game' }, NOW);
    state = actAt(state, player('ana'), { type: 'submit_answer', text: 'a1' }, NOW + 1_000);
    state = actAt(state, player('bia'), { type: 'submit_answer', text: 'b1' }, NOW + 5_000);
    state = actAt(state, player('caio'), { type: 'submit_answer', text: 'c1' }, NOW + 9_000);
    state = actAt(state, player('ana'), { type: 'submit_answer', text: 'a2' }, NOW + 10_000);
    state = actAt(state, player('bia'), { type: 'submit_answer', text: 'b2' }, NOW + 15_000);
    state = actAt(state, player('caio'), { type: 'submit_answer', text: 'c2' }, NOW + 19_000);
    state = act(state, host, { type: 'start_reveal' });
    state = act(state, player('bia'), { type: 'cast_vote', authorId: 'ana' });
    state = act(state, player('caio'), { type: 'cast_vote', authorId: 'ana' });
    state = act(state, player('ana'), { type: 'cast_vote', authorId: 'bia' });
    state = act(state, host, { type: 'next_reveal' });
    state = act(state, player('bia'), { type: 'cast_vote', authorId: 'ana' });
    state = act(state, player('caio'), { type: 'cast_vote', authorId: 'ana' });
    state = act(state, player('ana'), { type: 'cast_vote', authorId: 'bia' });
    state = act(state, host, { type: 'next_reveal' });
    state = act(state, system, { type: 'tally_throws', counts: { bia: 5, caio: 1 } });
    state = act(state, host, { type: 'show_ranking' });

    const awards = buildView(state, 'display').awards!;
    expect(awards.length).toBeLessThanOrEqual(3);
    const all = computeAwards({ ...state, round: 0 });
    const byId = Object.fromEntries(
      [0, 1, 2, 3, 4, 5, 6].flatMap((round) =>
        computeAwards({ ...state, round }).map((award) => [award.id, award]),
      ),
    );
    expect(all.length).toBeGreaterThan(0);
    expect(byId.tomatoes).toMatchObject({
      winnerIds: ['bia'],
      detail: 'Recebeu 5 lançamentos no pódio',
    });
    expect(byId.fastest).toMatchObject({ winnerIds: ['ana'] });
    // A Bia recebeu dois votos sem vencer nenhuma pergunta.
    expect(byId.almost).toMatchObject({
      winnerIds: ['bia'],
      detail: '2 votos e nenhuma pergunta vencida',
    });
    // A Caio ficou sem votos nas duas perguntas.
    expect(byId.unnoticed).toMatchObject({ winnerIds: ['caio'] });
    // Ninguém faltou: o prêmio de quem some não aparece.
    expect(byId.missing).toBeUndefined();
  });

  it('empate entre três ou mais não premia ninguém; entre dois, os dois levam', () => {
    let state = join(join(join(newGame(1), 'ana'), 'bia'), 'caio');
    state = playMatch(state, ['ana', 'bia', 'caio'], 'ana');
    const three = act(state, system, { type: 'tally_throws', counts: { ana: 4, bia: 4, caio: 4 } });
    expect(
      [0, 1, 2, 3, 4, 5, 6].flatMap((round) =>
        computeAwards({ ...three, round }).filter((award) => award.id === 'tomatoes'),
      ),
    ).toHaveLength(0);
    const two = act(state, system, { type: 'tally_throws', counts: { ana: 4, bia: 4, caio: 1 } });
    const tomato = [0, 1, 2, 3, 4, 5, 6]
      .flatMap((round) => computeAwards({ ...two, round }))
      .find((award) => award.id === 'tomatoes');
    expect(tomato?.winnerIds.sort()).toEqual(['ana', 'bia']);
  });

  it('sem dados suficientes, nenhum prêmio aparece', () => {
    let state = join(join(newGame(1), 'ana'), 'bia');
    state = act(state, host, { type: 'start_game' });
    state = act(state, host, { type: 'close_question' });
    state = act(state, host, { type: 'start_reveal' });
    state = act(state, host, { type: 'next_reveal' });
    state = act(state, host, { type: 'show_ranking' });
    expect(buildView(state, 'display').awards).toEqual([]);
  });

  it('só o servidor conta os tomates', () => {
    const state = join(join(newGame(1), 'ana'), 'bia');
    const forged = applyCommand(
      state,
      player('ana'),
      { type: 'tally_throws', counts: { bia: 99 } },
      { now: NOW },
    );
    expect(forged.ok || forged.error.code).toBe('forbidden');
  });
});
