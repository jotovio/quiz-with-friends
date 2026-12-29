import { describe, expect, it } from 'vitest';
import { buildView } from '../../../shared/game/views';
import { act, host, inReveal, newGame, join, NOW, player, startedGame } from './helpers';

const json = (value: unknown) => JSON.stringify(value);

describe('sigilo das visões', () => {
  it('no lobby, só o administrador vê as perguntas', () => {
    const state = join(newGame(3), 'ana');
    expect(buildView(state, 'host').questions).toHaveLength(3);
    expect(buildView(state, 'display').questions).toBeNull();
    expect(buildView(state, 'player', 'ana').questions).toBeNull();
    expect(json(buildView(state, 'player', 'ana'))).not.toContain('Pergunta 2?');
  });

  it('durante as respostas, ninguém vê a resposta dos outros', () => {
    let state = startedGame(['ana', 'bia', 'caio']);
    state = act(state, player('ana'), { type: 'submit_answer', text: 'segredo da Ana' });

    for (const view of [
      buildView(state, 'host'),
      buildView(state, 'display'),
      buildView(state, 'player', 'bia'),
    ]) {
      expect(json(view)).not.toContain('segredo da Ana');
    }

    const anaView = buildView(state, 'player', 'ana');
    expect(anaView.me?.myAnswer).toBe('segredo da Ana');
    expect(anaView.answerProgress?.doneIds).toEqual(['ana']);
  });

  it('durante as respostas, só a pergunta atual aparece para jogadores e tela', () => {
    const state = startedGame(['ana', 'bia'], 3);
    const view = buildView(state, 'display');
    expect(view.currentQuestion).toEqual({
      index: 0,
      text: 'Pergunta 1?',
      kind: 'write',
      opensAt: NOW,
      deadline: null,
    });
    expect(json(view)).not.toContain('Pergunta 2?');
    expect(json(buildView(state, 'player', 'ana'))).not.toContain('Pergunta 3?');
  });

  it('na revelação, as respostas aparecem com o autor', () => {
    const state = inReveal(['ana', 'bia'], 2);
    const reveal = buildView(state, 'display').reveal;
    expect(reveal?.question).toBe('Pergunta 1?');
    expect(reveal?.answers).toEqual([
      { key: 'ana', authorId: 'ana', text: 'ana na rodada 0' },
      { key: 'bia', authorId: 'bia', text: 'bia na rodada 0' },
    ]);
  });

  it('em quem cada pessoa votou nunca aparece, e pontos só no pódio', () => {
    let state = act(inReveal(['ana', 'bia', 'caio'], 1), host, { type: 'open_voting' });
    state = act(state, player('ana'), { type: 'cast_vote', authorId: 'caio' });

    const display = buildView(state, 'display');
    expect(display.voteProgress?.doneIds).toEqual(['ana']);
    expect(display.ranking).toBeNull();
    expect(json(display)).not.toMatch(/"votes"|"myVote":"caio"/);

    const bia = buildView(state, 'player', 'bia');
    expect(bia.me?.myVote).toBeNull();
    expect(bia.me?.voteTargets).toEqual(['ana', 'caio']);

    const ana = buildView(state, 'player', 'ana');
    expect(ana.me?.myVote).toBe('caio');
    expect(ana.me?.voteTargets).toEqual([]);

    state = act(state, host, { type: 'close_voting' });
    state = act(state, host, { type: 'next_reveal' });
    const podium = buildView(state, 'player', 'caio');
    expect(podium.ranking?.[0]).toMatchObject({ playerId: 'caio', points: 13, position: 1 });
    expect(podium.me?.result?.position).toBe(1);
  });

  it('um id de jogador desconhecido não recebe dados pessoais', () => {
    const state = startedGame();
    expect(buildView(state, 'player', 'intruso').me).toBeNull();
  });
});
