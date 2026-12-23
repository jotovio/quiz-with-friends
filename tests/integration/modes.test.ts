import type { ChildProcess } from 'node:child_process';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { PlayerJoined, RoomCreated } from '../../shared/events';
import { Device, startServer } from './helpers';

const PORT = 4_137;
const AVATAR = { base: 'redondo', color: 'azul', accessory: 'nenhum' } as const;

let server: ChildProcess;
const devices: Device[] = [];

function device(): Device {
  const created = new Device(PORT);
  devices.push(created);
  return created;
}

beforeAll(async () => {
  server = await startServer(PORT);
}, 20_000);

afterEach(() => {
  devices.splice(0).forEach((item) => item.close());
});

afterAll(() => {
  server?.kill('SIGTERM');
});

async function room(
  mode: string,
  settings: Record<string, unknown>,
  questions = ['Pergunta 1?', 'Pergunta 2?'],
) {
  const host = device();
  const created = await host.call<RoomCreated>('host:create_room', {
    mode,
    roomName: 'Modos',
    hostName: 'João',
    questions,
    settings,
    replace: true,
  });
  if (!created.ok) throw new Error(created.error.message);
  const players: Array<{ phone: Device; id: string }> = [];
  for (const name of ['Ana', 'Bia', 'Caio']) {
    const phone = device();
    const joined = await phone.call<PlayerJoined>('player:join', {
      roomCode: created.roomCode,
      name,
      avatar: AVATAR,
    });
    if (!joined.ok) throw new Error(joined.error.message);
    players.push({ phone, id: joined.playerId });
  }
  const display = device();
  const resumed = await display.call('session:resume', {
    role: 'display',
    roomCode: created.roomCode,
    token: (await host.until((d) => d.last?.displayToken !== undefined), host.last!.displayToken!),
  });
  expect(resumed.ok).toBe(true);
  return { host, players, display };
}

describe('modos de jogo pelo servidor de verdade', () => {
  it('Cartas Sem Filtro: cada um recebe só a própria mão, sem cartas repetidas', async () => {
    const { host, players, display } = await room('cards', {
      cardRating: 'adult',
      handResetLimit: 1,
    });
    expect((await host.call('host:command', { command: { type: 'start_game' } })).ok).toBe(true);
    for (const { phone } of players)
      await phone.until((d) => (d.last?.view.me?.hand?.length ?? 0) === 3);

    const hands = players.map(({ phone }) => phone.last!.view.me!.hand!.map((card) => card.id));
    expect(new Set(hands.flat()).size).toBe(9);
    // Ninguém mais recebe a mão de ninguém: nem os outros jogadores, nem a TV, nem o administrador.
    await display.until((d) => d.last?.view.phase === 'answering');
    for (const [index, hand] of hands.entries()) {
      const others = [host, display, ...players.filter((_, i) => i !== index).map((p) => p.phone)];
      for (const other of others) {
        const json = JSON.stringify(other.last);
        for (const card of hand) expect(json).not.toContain(`"${card}"`);
      }
    }

    // Carta de outra pessoa (pedido forjado) é recusada pelo servidor.
    const [ana, bia] = players;
    const stolen = await ana!.phone.call('player:command', {
      type: 'submit_answer',
      cardId: hands[1]![0],
    });
    expect(stolen.ok).toBe(false);
    if (!stolen.ok) expect(stolen.error.code).toBe('not_in_hand');

    // Reiniciar a mão: uma vez só.
    const first = await bia!.phone.call('player:command', { type: 'reset_hand' });
    expect(first.ok).toBe(true);
    await bia!.phone.until((d) => d.last?.view.me?.handResetsLeft === 0);
    const second = await bia!.phone.call('player:command', { type: 'reset_hand' });
    expect(second.ok).toBe(false);

    const played = await ana!.phone.call('player:command', {
      type: 'submit_answer',
      cardId: hands[0]![0],
    });
    expect(played.ok).toBe(true);
  });

  it('Quem é mais provável: dá para escolher a si mesmo e o resultado mostra o mais votado', async () => {
    const { host, players, display } = await room('likely', {
      votingTiming: 'each',
      autoAdvance: true,
    });
    await host.call('host:command', { command: { type: 'start_game' } });
    const [ana, bia, caio] = players;
    for (const [phone, choice] of [
      [ana!.phone, ana!.id],
      [bia!.phone, ana!.id],
      [caio!.phone, bia!.id],
    ] as const) {
      const sent = await phone.call('player:command', { type: 'submit_answer', choiceId: choice });
      expect(sent.ok).toBe(true);
    }
    await display.until((d) => d.last?.view.phase === 'vote_closed');
    expect(display.last?.view.reveal?.result?.winnerIds).toEqual([ana!.id]);
    expect(display.last?.view.reveal?.result?.counts[0]).toEqual({ targetId: ana!.id, votes: 2 });
    // Depois do destaque, o servidor segue sozinho para a próxima pergunta.
    await display.until(
      (d) => d.last?.view.phase === 'answering' && d.last.view.questionIndex === 1,
      8_000,
    );
  }, 15_000);

  it('votação a cada pergunta no modo tradicional, com a revisão no final só para o administrador', async () => {
    const { host, players } = await room('classic', { votingTiming: 'each', autoAdvance: true }, [
      'Única?',
    ]);
    await host.call('host:command', { command: { type: 'start_game' } });
    for (const { phone } of players) {
      await phone.call('player:command', {
        type: 'submit_answer',
        text: `Resposta ${phone.last?.view.me?.playerId}`,
      });
    }
    await host.until((d) => d.last?.view.phase === 'revealing');
    await host.call('host:command', { command: { type: 'open_voting' } });
    const [ana, bia, caio] = players;
    await ana!.phone.call('player:command', { type: 'cast_vote', authorId: bia!.id });
    await bia!.phone.call('player:command', { type: 'cast_vote', authorId: caio!.id });
    await caio!.phone.call('player:command', { type: 'cast_vote', authorId: bia!.id });
    await host.until((d) => d.last?.view.phase === 'vote_closed');
    expect(host.last?.view.reveal?.result?.winnerIds).toEqual([bia!.id]);
    await host.call('host:command', { command: { type: 'next_reveal' } });
    await host.until((d) => d.last?.view.phase === 'podium');
    expect(host.last?.view.review?.[0]?.result.winnerIds).toEqual([bia!.id]);
    await ana!.phone.until((d) => d.last?.view.phase === 'podium');
    expect(ana!.phone.last?.view.review).toBeNull();
  });

  it('respostas anônimas: ninguém recebe o autor antes do resultado e o voto vai pela chave', async () => {
    const { host, players, display } = await room(
      'classic',
      { votingTiming: 'each', autoAdvance: true, anonymousAnswers: true },
      ['Única?'],
    );
    await host.call('host:command', { command: { type: 'start_game' } });
    const [ana, bia, caio] = players;
    for (const [person, text] of [
      [ana!, 'Rex'],
      [bia!, 'Totó'],
      [caio!, 'Bolinha'],
    ] as const) {
      await person.phone.call('player:command', { type: 'submit_answer', text });
    }
    await host.until((d) => d.last?.view.phase === 'revealing');
    await host.call('host:command', { command: { type: 'open_voting' } });
    await ana!.phone.until((d) => (d.last?.view.me?.voteTargets.length ?? 0) === 2);
    // Nenhum aparelho recebe o autor de nenhuma resposta antes do resultado.
    for (const other of [host, display, ...players.map((p) => p.phone)]) {
      for (const answer of other.last!.view.reveal!.answers) expect(answer.authorId).toBeNull();
    }
    const keyOf = (text: string) =>
      display.last!.view.reveal!.answers.find((answer) => answer.text === text)!.key;
    // Pedido forjado com a própria resposta é recusado.
    const own = await ana!.phone.call('player:command', {
      type: 'cast_vote',
      answerId: keyOf('Rex'),
    });
    expect(own.ok).toBe(false);
    for (const [person, text] of [
      [ana!, 'Totó'],
      [bia!, 'Bolinha'],
      [caio!, 'Totó'],
    ] as const) {
      const sent = await person.phone.call('player:command', {
        type: 'cast_vote',
        answerId: keyOf(text),
      });
      expect(sent.ok).toBe(true);
    }
    await display.until((d) => d.last?.view.phase === 'vote_closed');
    expect(display.last?.view.reveal?.result?.winnerIds).toEqual([bia!.id]);
    const authors = display.last!.view.reveal!.answers.map((answer) => answer.authorId);
    expect(authors.sort()).toEqual([ana!.id, bia!.id, caio!.id].sort());
  });
});
