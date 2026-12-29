import type { ChildProcess } from 'node:child_process';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { PlayerJoined, RoomCreated } from '../../shared/events';
import { Device, startServer } from './helpers';
import { THROW_RULES, throwId } from '../../shared/game/throws';
import { findBankQuestion } from '../../shared/questions/catalog';

/** Uma pergunta do banco exatamente como está no catálogo. */
function bankQuestion(id: string) {
  const original = findBankQuestion(id)!;
  return { text: original.text, kind: original.kind, rating: original.rating, bankId: id };
}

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

  it('Personalizado: a sala aceita perguntas de tipos diferentes e cada uma usa a sua mecânica', async () => {
    const { host, players, display } = await room(
      'custom',
      { votingTiming: 'each', autoAdvance: true },
      [
        { text: 'Escreva algo?', kind: 'write', rating: 'normal' },
        { ...bankQuestion('va001') },
        { text: 'Minha carta é ______.', kind: 'cards', rating: 'normal' },
      ] as never,
    );
    await host.call('host:command', { command: { type: 'start_game' } });
    await display.until((d) => d.last?.view.currentQuestion?.kind === 'write');
    for (const { phone } of players) {
      expect((await phone.call('player:command', { type: 'submit_answer', text: 'oi' })).ok).toBe(
        true,
      );
    }
    await host.call('host:command', { command: { type: 'open_voting' } });
    for (const { phone } of players) {
      await phone.until((d) => (d.last?.view.me?.voteTargets.length ?? 0) > 0);
      const target = phone.last!.view.me!.voteTargets[0]!;
      await phone.call('player:command', { type: 'cast_vote', authorId: target });
    }
    await host.until((d) => d.last?.view.phase === 'vote_closed');
    await host.call('host:command', { command: { type: 'next_reveal' } });
    await display.until((d) => d.last?.view.currentQuestion?.kind === 'vote');
    // Pergunta de votação: texto não vale; a escolha vale.
    const [ana, bia] = players;
    expect((await ana!.phone.call('player:command', { type: 'submit_answer', text: 'x' })).ok).toBe(
      false,
    );
    for (const { phone } of players) {
      await phone.call('player:command', { type: 'submit_answer', choiceId: bia!.id });
    }
    await display.until((d) => d.last?.view.phase === 'vote_closed');
    expect(display.last?.view.reveal?.result?.winnerIds).toEqual([bia!.id]);
    await host.call('host:command', { command: { type: 'next_reveal' } });
    await ana!.phone.until((d) => d.last?.view.currentQuestion?.kind === 'cards');
    expect(ana!.phone.last?.view.me?.hand).toHaveLength(3);
  });

  it('tomates: só jogadores lançam, só no pódio, e todos recebem o mesmo lançamento', async () => {
    const { host, players, display } = await room(
      'classic',
      { votingTiming: 'each', autoAdvance: true },
      ['Única?'],
    );
    await host.call('host:command', { command: { type: 'start_game' } });
    for (const { phone } of players) {
      await phone.call('player:command', { type: 'submit_answer', text: `de ${phone.socket.id}` });
    }
    await host.until((d) => d.last?.view.phase === 'revealing');
    const [ana, bia, caio] = players;
    const target = bia!.id;
    // Antes dos resultados não dá para lançar.
    expect((await ana!.phone.call('podium:throw', { targetId: target })).ok).toBe(false);
    await host.call('host:command', { command: { type: 'open_voting' } });
    for (const [voter, author] of [
      [ana!, bia!],
      [bia!, caio!],
      [caio!, bia!],
    ] as const) {
      await voter.phone.call('player:command', { type: 'cast_vote', authorId: author.id });
    }
    await host.until((d) => d.last?.view.phase === 'vote_closed');
    await host.call('host:command', { command: { type: 'next_reveal' } });
    await host.until((d) => d.last?.view.phase === 'podium');
    // Durante a apresentação do pódio ainda não vale; com a lista completa na TV, também não.
    expect((await ana!.phone.call('podium:throw', { targetId: target })).ok).toBe(false);
    await host.call('host:command', { command: { type: 'show_ranking' } });
    await host.until((d) => d.last?.view.phase === 'ranking');
    expect((await ana!.phone.call('podium:throw', { targetId: target })).ok).toBe(false);
    await host.call('host:command', { command: { type: 'show_podium' } });
    await host.until((d) => d.last?.view.phase === 'podium');

    // O administrador e a TV não lançam; alvo fora do pódio é recusado.
    expect((await host.call('podium:throw', { targetId: target })).ok).toBe(false);
    expect((await display.call('podium:throw', { targetId: target })).ok).toBe(false);
    expect((await ana!.phone.call('podium:throw', { targetId: 'ninguem' })).ok).toBe(false);

    // Dois jogadores lançando ao mesmo tempo: os dois lançamentos chegam a todos.
    const [first, second] = await Promise.all([
      ana!.phone.call<{ throw: { id: string } }>('podium:throw', { targetId: target }),
      caio!.phone.call<{ throw: { id: string } }>('podium:throw', { targetId: caio!.id }),
    ]);
    expect(first!.ok && second!.ok).toBe(true);
    for (const watcher of [host, display, ana!.phone, bia!.phone, caio!.phone]) {
      await watcher.until((d) => d.throws.length === 2);
      const ids = watcher.throws.map((event) => event.id).sort();
      expect(new Set(ids).size).toBe(2);
      expect(ids).toEqual(host.throws.map((event) => event.id).sort());
    }
    // Todos veem o mesmo objeto e o mesmo alvo de cada lançamento.
    const byId = new Map(host.throws.map((event) => [event.id, event]));
    for (const event of display.throws) expect(event).toEqual(byId.get(event.id));
    const anaThrow = host.throws.find((event) => event.byId === ana!.id)!;
    expect(anaThrow.targetId).toBe(target);
    expect(['tomato', 'egg', 'slipper', 'poop']).toContain(anaThrow.item);

    // Vários lançamentos seguidos valem (com a referência do celular como id), até o limite
    // da rajada; o excesso é barrado. O primeiro lançamento já contou.
    const results: boolean[] = [];
    for (let index = 0; index < THROW_RULES.burst; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, THROW_RULES.minGapMs + 20));
      const ref = `rajada${index}x`;
      const response = await ana!.phone.call('podium:throw', { targetId: target, ref });
      results.push(response.ok);
      if (response.ok) {
        expect((response as unknown as { throw: { id: string } }).throw.id).toBe(
          throwId(ana!.id, ref),
        );
      } else {
        expect(response.error.code).toBe('rate_limited');
      }
    }
    expect(results.slice(0, THROW_RULES.burst - 1).every(Boolean)).toBe(true);
    expect(results.at(-1)).toBe(false);
  });
});
