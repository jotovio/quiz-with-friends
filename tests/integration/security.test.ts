import type { ChildProcess } from 'node:child_process';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { PlayerJoined, RoomCreated } from '../../shared/events';
import { THROW_RULES } from '../../shared/game/throws';
import { findBankQuestion } from '../../shared/questions/catalog';
import { Device, startServer } from './helpers';

/*
 * Auditoria de segurança: pedidos forjados, como um celular adulterado mandaria, direto no
 * servidor de verdade. Nada aqui passa pelas telas: o que vale é o que o servidor aceita.
 */

const PORT = 4_151;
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

const bank = (id: string) => {
  const original = findBankQuestion(id)!;
  return { text: original.text, kind: original.kind, rating: original.rating, bankId: id };
};

interface Player {
  phone: Device;
  id: string;
  token: string;
}

async function room(
  mode: string,
  settings: Record<string, unknown>,
  questions: unknown[] = ['Pergunta 1?'],
  names = ['Ana', 'Bia', 'Caio', 'Duda'],
) {
  const host = device();
  const created = await host.call<RoomCreated>('host:create_room', {
    mode,
    roomName: 'Segurança',
    hostName: 'João',
    questions,
    settings,
    replace: true,
  });
  if (!created.ok) throw new Error(created.error.message);
  const players: Player[] = [];
  for (const name of names) {
    const phone = device();
    const joined = await phone.call<PlayerJoined>('player:join', {
      roomCode: created.roomCode,
      name,
      avatar: AVATAR,
    });
    if (!joined.ok) throw new Error(joined.error.message);
    players.push({ phone, id: joined.playerId, token: joined.playerToken });
  }
  const display = device();
  await host.until((d) => d.last?.displayToken !== undefined);
  const resumed = await display.call('session:resume', {
    role: 'display',
    roomCode: created.roomCode,
    token: host.last!.displayToken!,
  });
  expect(resumed.ok).toBe(true);
  return { host, display, players, roomCode: created.roomCode };
}

const command = (host: Device, body: Record<string, unknown>) =>
  host.call('host:command', { command: body });
const playerCommand = (phone: Device, body: Record<string, unknown>) =>
  phone.call('player:command', body);
const code = (result: { ok: boolean; error?: { code: string } }) =>
  result.ok ? 'ok' : result.error!.code;

/** Leva a partida (Tradicional, uma pergunta) até a votação aberta. */
async function toVoting(settings: Record<string, unknown> = {}) {
  const table = await room('classic', { votingTiming: 'each', autoAdvance: false, ...settings });
  const { host, players } = table;
  expect(code(await command(host, { type: 'start_game' }))).toBe('ok');
  await players[0]!.phone.until((d) => d.last?.view.phase === 'answering', 8_000);
  for (const [index, player] of players.entries()) {
    expect(
      code(await playerCommand(player.phone, { type: 'submit_answer', text: `R${index}` })),
    ).toBe('ok');
  }
  expect(code(await command(host, { type: 'close_question' }))).toBe('ok');
  await host.until(
    (d) => d.last?.view.phase === 'revealing' || d.last?.view.phase === 'answers_closed',
  );
  if (host.last!.view.phase === 'answers_closed') await command(host, { type: 'start_reveal' });
  expect(code(await command(host, { type: 'open_voting' }))).toBe('ok');
  await players[0]!.phone.until((d) => d.last?.view.phase === 'voting');
  return table;
}

describe('segurança: votos', () => {
  it('não dá para votar duas vezes, em si mesmo, em opção inexistente nem depois de fechar', async () => {
    const { host, players } = await toVoting();
    const [ana, bia, caio] = players;
    expect(code(await playerCommand(ana!.phone, { type: 'cast_vote', authorId: bia!.id }))).toBe(
      'ok',
    );
    // Segundo voto na mesma pergunta.
    expect(code(await playerCommand(ana!.phone, { type: 'cast_vote', authorId: caio!.id }))).toBe(
      'already_voted',
    );
    // A própria resposta (bloqueada por padrão), uma pessoa que não existe e um formato inválido.
    expect(code(await playerCommand(bia!.phone, { type: 'cast_vote', authorId: bia!.id }))).toBe(
      'cannot_vote',
    );
    expect(
      code(await playerCommand(bia!.phone, { type: 'cast_vote', authorId: 'zzzzzzzzzzzz' })),
    ).toBe('cannot_vote');
    expect(code(await playerCommand(bia!.phone, { type: 'cast_vote', authorId: 42 }))).toBe(
      'invalid_input',
    );
    // Mandar o voto "em nome de outra pessoa": o campo extra é ignorado, o voto é de quem enviou.
    expect(
      code(
        await playerCommand(caio!.phone, {
          type: 'cast_vote',
          authorId: bia!.id,
          playerId: players[3]!.id,
          actorId: players[3]!.id,
        }),
      ),
    ).toBe('ok');
    await caio!.phone.until((d) => d.last?.view.me?.myVote !== null);
    await players[3]!.phone.until((d) => d.last !== null);
    expect(players[3]!.phone.last!.view.me!.myVote).toBeNull();
    // Comando de administrador vindo de um celular.
    expect(
      code(await players[3]!.phone.call('host:command', { command: { type: 'close_voting' } })),
    ).toBe('forbidden');
    // Depois de fechar a votação, nenhum voto entra.
    expect(code(await command(host, { type: 'close_voting' }))).toBe('ok');
    expect(
      code(await playerCommand(players[3]!.phone, { type: 'cast_vote', authorId: bia!.id })),
    ).toBe('wrong_phase');
  });

  it('com a votação anônima, nenhum aparelho recebe quem votou em quem nem quem já votou', async () => {
    const { host, display, players } = await toVoting({ anonymousVotes: true });
    const [ana, bia] = players;
    expect(code(await playerCommand(ana!.phone, { type: 'cast_vote', authorId: bia!.id }))).toBe(
      'ok',
    );
    await host.until((d) => d.last?.view.voteProgress?.doneCount === 1);
    await display.until((d) => d.last?.view.voteProgress?.doneCount === 1);
    for (const watcher of [host, display, ...players.slice(1).map((p) => p.phone)]) {
      await watcher.until((d) => d.last?.view.voteProgress?.doneCount === 1);
      const view = watcher.last!.view;
      expect(view.voteProgress!.doneIds).toEqual([]);
      // O voto da Ana não aparece em lugar nenhum da tela dos outros.
      const json = JSON.stringify(watcher.last);
      expect(json).not.toMatch(/"votes"\s*:/);
      expect(view.me?.myVote ?? null).toBeNull();
    }
  });
});

describe('segurança: perguntas', () => {
  it('banco alterado, tipo trocado, classificação inventada, repetidas e acima da quantidade', async () => {
    const { host, players } = await room('classic', { questionTarget: 3 }, [
      bank('wn001'),
      'Minha pergunta?',
    ]);
    const add = (body: Record<string, unknown>) => command(host, { type: 'add_question', ...body });
    // Pergunta do banco com o texto mexido, outro tipo ou outra classificação.
    expect(code(await add({ ...bank('wn002'), text: 'Mexida?' }))).toBe('invalid_input');
    expect(code(await add({ ...bank('wn002'), rating: 'adult' }))).toBe('invalid_input');
    expect(code(await add({ ...bank('va001') }))).toBe('invalid_input');
    // Classificação que não existe.
    expect(code(await add({ text: 'Outra?', rating: 'proibida' }))).toBe('invalid_input');
    // A mesma do banco de novo.
    expect(code(await add(bank('wn001')))).toBe('invalid_input');
    // Editar a do banco.
    await host.until((d) => (d.last?.view.questions?.length ?? 0) === 2);
    const banked = host.last!.view.questions!.find((question) => question.bankId === 'wn001')!;
    expect(
      code(await command(host, { type: 'edit_question', questionId: banked.id, text: 'Mexida?' })),
    ).toBe('invalid_input');
    // Acima da quantidade desejada (3).
    expect(code(await add({ text: 'Terceira?' }))).toBe('ok');
    expect(code(await add({ text: 'Quarta?' }))).toBe('too_many_questions');
    // Um jogador tentando mexer nas perguntas.
    expect(
      code(
        await players[0]!.phone.call('host:command', {
          command: { type: 'add_question', text: 'X?' },
        }),
      ),
    ).toBe('forbidden');
  });

  it('pergunta de outro tipo num modo fixo vira o tipo do modo; criar com lista inválida é recusado', async () => {
    const { host } = await room('classic', {}, [{ text: 'Votação disfarçada?', kind: 'vote' }]);
    await host.until((d) => (d.last?.view.questions?.length ?? 0) === 1);
    expect(host.last!.view.questions![0]!.kind).toBe('write');
    // Sala com mais perguntas do que a quantidade desejada.
    const other = device();
    const created = await other.call('host:create_room', {
      mode: 'classic',
      roomName: 'Sala',
      hostName: 'João',
      questions: ['A?', 'B?', 'C?'],
      settings: { questionTarget: 2 },
      replace: true,
    });
    expect(code(created)).toBe('too_many_questions');
    // No Personalizado, toda pergunta precisa de tipo.
    const custom = await other.call('host:create_room', {
      mode: 'custom',
      roomName: 'Sala',
      hostName: 'João',
      questions: [{ text: 'Sem tipo?' }],
      replace: true,
    });
    expect(code(custom)).toBe('invalid_input');
  });

  it('não começa sem perguntas nem com poucos jogadores', async () => {
    const { host } = await room('classic', {}, ['Só uma?'], ['Ana']);
    expect(code(await command(host, { type: 'start_game' }))).not.toBe('ok');
    await host.until((d) => (d.last?.view.questions?.length ?? 0) === 1);
    const only = host.last!.view.questions![0]!;
    await command(host, { type: 'remove_question', questionId: only.id });
    expect(code(await command(host, { type: 'start_game' }))).not.toBe('ok');
  });
});

describe('segurança: lançamentos no pódio', () => {
  it('quem, quando, em quem, quantos e qual objeto: tudo decidido pelo servidor', async () => {
    const { host, display, players } = await toVoting();
    const [ana, bia, caio, duda] = players;
    // Votos: Bia 3, Caio 1 -> Bia 1º, Caio 2º, Ana e Duda empatadas em 3º (0 pontos).
    await playerCommand(ana!.phone, { type: 'cast_vote', authorId: bia!.id });
    await playerCommand(bia!.phone, { type: 'cast_vote', authorId: caio!.id });
    await playerCommand(caio!.phone, { type: 'cast_vote', authorId: bia!.id });
    await playerCommand(duda!.phone, { type: 'cast_vote', authorId: bia!.id });
    await host.until((d) => d.last?.view.phase === 'vote_closed');
    const throwAt = (who: Device, body: Record<string, unknown>) => who.call('podium:throw', body);
    // Antes do pódio.
    expect(code(await throwAt(ana!.phone, { targetId: bia!.id }))).toBe('wrong_phase');
    await command(host, { type: 'next_reveal' });
    await host.until((d) => d.last?.view.phase === 'podium');
    // Durante a apresentação.
    expect(code(await throwAt(ana!.phone, { targetId: bia!.id }))).toBe('wrong_phase');
    // Com a lista completa na TV.
    await command(host, { type: 'show_ranking' });
    await host.until((d) => d.last?.view.phase === 'ranking');
    expect(code(await throwAt(ana!.phone, { targetId: bia!.id }))).toBe('wrong_phase');
    await command(host, { type: 'show_podium' });
    await host.until((d) => d.last?.view.phase === 'podium');
    // O administrador e a TV.
    expect(code(await throwAt(host, { targetId: bia!.id }))).toBe('forbidden');
    expect(code(await throwAt(display, { targetId: bia!.id }))).toBe('forbidden');
    // Alvo que não existe, formato inválido e referência adulterada.
    expect(code(await throwAt(ana!.phone, { targetId: 'zzzzzzzzzzzz' }))).toBe('invalid_input');
    expect(code(await throwAt(ana!.phone, { targetId: 7 }))).toBe('invalid_input');
    expect(code(await throwAt(ana!.phone, { targetId: bia!.id, ref: '../../x' }))).toBe(
      'invalid_input',
    );
    // Escolher o objeto: o campo é ignorado; o servidor sorteia (quase sempre tomate).
    const items: string[] = [];
    for (let index = 0; index < THROW_RULES.burst; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, THROW_RULES.minGapMs + 20));
      const result = await ana!.phone.call<{ throw: { item: string } }>('podium:throw', {
        targetId: bia!.id,
        item: 'poop',
        ref: `escolha${index}x`,
      });
      if (result.ok) items.push(result.throw.item);
    }
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((item) => ['tomato', 'egg', 'slipper', 'poop'].includes(item))).toBe(true);
    expect(items.filter((item) => item === 'poop').length).toBeLessThan(items.length);
    // O mesmo lançamento reenviado (mesma referência) não vale duas vezes.
    await new Promise((resolve) => setTimeout(resolve, THROW_RULES.windowMs + 50));
    const once = await throwAt(bia!.phone, { targetId: caio!.id, ref: 'repetido01' });
    await new Promise((resolve) => setTimeout(resolve, THROW_RULES.minGapMs + 20));
    const twice = await throwAt(bia!.phone, { targetId: caio!.id, ref: 'repetido01' });
    expect(code(once)).toBe('ok');
    expect(code(twice)).toBe('invalid_input');
    // Excesso: uma enxurrada é cortada pelo limite.
    const flood = await Promise.all(
      Array.from({ length: 30 }, () => throwAt(caio!.phone, { targetId: bia!.id })),
    );
    const accepted = flood.filter((result) => result.ok).length;
    expect(accepted).toBeGreaterThan(0);
    expect(accepted).toBeLessThanOrEqual(THROW_RULES.burst);
  });
});

describe('segurança: salas e sessões', () => {
  it('sessões inválidas, sala cheia, saída e sala substituída', async () => {
    const { host, players, roomCode } = await room('classic', { maxPlayers: 4 });
    // Sala cheia.
    const extra = device();
    const full = await extra.call('player:join', { roomCode, name: 'Zeca', avatar: AVATAR });
    expect(code(full)).not.toBe('ok');
    // Código errado.
    const wrong = await extra.call('player:join', {
      roomCode: 'ZZZZZZ',
      name: 'Zeca',
      avatar: AVATAR,
    });
    expect(code(wrong)).not.toBe('ok');
    // Token inventado ou de outra pessoa com outro papel.
    const stranger = device();
    expect(
      code(
        await stranger.call('session:resume', { role: 'player', roomCode, token: 'x'.repeat(24) }),
      ),
    ).toBe('not_found');
    expect(
      code(await stranger.call('session:resume', { role: 'host', token: players[0]!.token })),
    ).toBe('not_found');
    expect(
      code(
        await stranger.call('session:resume', {
          role: 'display',
          roomCode,
          token: players[0]!.token,
        }),
      ),
    ).toBe('not_found');
    // Sem sessão, nada funciona.
    expect(code(await stranger.call('player:command', { type: 'leave' }))).toBe('forbidden');
    expect(code(await stranger.call('host:command', { command: { type: 'start_game' } }))).toBe(
      'forbidden',
    );
    expect(code(await stranger.call('host:close_room'))).toBe('forbidden');
    // Reconectar com o próprio token funciona e devolve o mesmo jogador.
    const again = device();
    expect(
      code(
        await again.call('session:resume', { role: 'player', roomCode, token: players[1]!.token }),
      ),
    ).toBe('ok');
    await again.until((d) => d.last?.view.me?.playerId === players[1]!.id);
    // Nenhuma tela recebe o token de ninguém.
    for (const watcher of [host, again]) {
      const json = JSON.stringify(watcher.last!.view);
      for (const player of players) expect(json).not.toContain(player.token);
    }
    // As rotas públicas só mostram o resumo da sala aberta, sem tokens nem dados da partida.
    const summary = await (await fetch(`http://127.0.0.1:${PORT}/api/rooms/${roomCode}`)).text();
    for (const player of players) expect(summary).not.toContain(player.token);
    expect(summary).not.toMatch(/token|answers|votes/i);
    expect((await fetch(`http://127.0.0.1:${PORT}/api/rooms/ZZZZZZ`)).status).toBe(404);
    const info = await (await fetch(`http://127.0.0.1:${PORT}/api/info`)).text();
    expect(info).not.toMatch(/token/i);
    // Saída: quem saiu não manda mais nada.
    expect(code(await playerCommand(players[2]!.phone, { type: 'leave' }))).toBe('ok');
    expect(code(await playerCommand(players[2]!.phone, { type: 'leave' }))).toBe('forbidden');
    // Outra sala no lugar: os aparelhos da sala antiga são desconectados da partida.
    const next = await room('classic', {}, ['Nova?'], ['Eva', 'Fábio', 'Gabi']);
    await players[0]!.phone.until((d) => d.ended !== null);
    expect(code(await playerCommand(players[0]!.phone, { type: 'leave' }))).toBe('forbidden');
    expect(
      code(
        await device().call('session:resume', {
          role: 'player',
          roomCode: next.roomCode,
          token: players[0]!.token,
        }),
      ),
    ).toBe('not_found');
  });
});
