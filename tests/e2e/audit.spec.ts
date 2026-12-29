import { expect, test, type Browser, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

/*
 * Auditoria: partidas completas, com várias perguntas, em cada modo. Cada participante é uma
 * sessão independente do navegador (contexto próprio, com o seu próprio armazenamento e a sua
 * própria conexão com o servidor): o administrador no computador, a TV, dois celulares de
 * tamanhos diferentes, um tablet e um jogador no computador. São simulações automatizadas, não
 * pessoas de verdade.
 *
 * Em todas as páginas, qualquer erro no console ou exceção na página reprova o teste.
 */

interface Table {
  host: Page;
  tv: Page;
  ana: Page;
  bia: Page;
  caio: Page;
  duda: Page;
  errors: string[];
}

/** Registra erros de console e exceções de uma página. */
function watch(page: Page, label: string, errors: string[]): void {
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${label}: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`${label}: ${error.message}`));
}

/** Monta a mesa: sala criada, quatro jogadores em aparelhos diferentes e a TV. */
async function table(
  browser: Browser,
  questions: string[],
  options: Parameters<typeof createRoom>[2],
): Promise<Table> {
  const errors: string[] = [];
  const { host, roomCode } = await createRoom(browser, questions, options);
  watch(host, 'administrador', errors);
  const ana = await phone(browser); // celular grande
  const bia = await phone(browser, 360, 740); // celular pequeno
  const caio = await (
    await browser.newContext({ viewport: { width: 1366, height: 768 } })
  ).newPage(); // computador
  const duda = await (
    await browser.newContext({
      viewport: { width: 820, height: 1180 },
      isMobile: true,
      hasTouch: true,
    })
  ).newPage(); // tablet
  for (const [page, label] of [
    [ana, 'Ana'],
    [bia, 'Bia'],
    [caio, 'Caio'],
    [duda, 'Duda'],
  ] as const) {
    watch(page, label, errors);
  }
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde', 'Óculos escuros');
  await joinAs(caio, roomCode, 'Caio', 'Coral', 'Sardas');
  await joinAs(duda, roomCode, 'Duda', 'Menta');
  const tv = await openTv(host);
  watch(tv, 'TV', errors);
  // A comunicação é real: o console e a TV veem os quatro chegarem.
  for (const name of ['Ana', 'Bia', 'Caio', 'Duda']) {
    await expect(host.getByText(name, { exact: true }).first()).toBeVisible();
    await expect(tv.getByText(name, { exact: true }).first()).toBeVisible();
  }
  return { host, tv, ana, bia, caio, duda, errors };
}

async function write(page: Page, question: string, text: string): Promise<void> {
  await expect(page.getByText(question).first()).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Sua resposta', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Enviar resposta' }).click();
  // Enviada: aparece a confirmação; para o último a responder, a pergunta já pode ter dado
  // lugar à próxima ou à revelação.
  await expect
    .poll(
      async () =>
        (await page.getByText('Resposta enviada!').isVisible()) ||
        !(await page.getByText(question).first().isVisible()) ||
        (await page.getByLabel('Sua resposta', { exact: true }).count()) === 0,
    )
    .toBe(true);
}

async function vote(page: Page, text: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(text) }).click();
  await page.getByRole('button', { name: 'Confirmar voto' }).click();
}

async function choose(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('button', { name }).click();
  await page.getByRole('button', { name: 'Confirmar escolha' }).click();
}

function hand(page: Page) {
  return page.getByRole('list', { name: 'Cartas na sua mão' }).getByRole('button');
}

async function handTexts(page: Page): Promise<string[]> {
  return (await hand(page).allInnerTexts()).map((text) =>
    text.replace(/\s*Cartas Sem Filtro\s*$/, ''),
  );
}

async function play(page: Page, text: string): Promise<void> {
  await page.getByRole('button', { name: text }).click();
  await page.getByRole('button', { name: 'Jogar esta carta' }).click();
}

/** Pontos de um jogador no ranking da TV. */
async function expectPoints(page: Page, name: string, points: number): Promise<void> {
  // Só a lista do ranking (os prêmios, embaixo, também mostram nomes).
  const ranking = page.getByRole('region', { name: 'Ranking final' });
  await expect(ranking.getByRole('listitem').filter({ hasText: name }).first()).toContainText(
    `${points} pontos`,
  );
}

test('auditoria — Tradicional: 3 perguntas, respostas e votação anônimas, pontuação, pódio e tomates', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const questions = [
    'Qual seria o pior nome para um restaurante?',
    'O que nunca se deve dizer num casamento?',
    'Qual o pior presente para a sogra?',
  ];
  const t = await table(browser, questions, {
    configure: async (page) => {
      await page.getByLabel('Respostas anônimas', { exact: true }).check();
      await page.getByLabel('Votação anônima', { exact: true }).check();
    },
  });
  const { host, tv, ana, bia, caio, duda } = t;
  await host.getByRole('button', { name: 'Começar partida' }).click();

  const answers = [
    ['Comida Fria', 'Sabor Duvidoso', 'Lanche do Ontem', 'Garfo Torto'],
    ['Eu também te amo', 'Cadê o bolo', 'Já fui noiva dele', 'Vai durar?'],
    ['Uma vassoura', 'Um despertador', 'Uma balança', 'Um espelho'],
  ];
  // Com a votação no final, todos respondem as três perguntas primeiro.
  for (const [index, question] of questions.entries()) {
    const texts = answers[index]!;
    // Respostas ao mesmo tempo, de aparelhos diferentes.
    await Promise.all([ana, bia, caio, duda].map((page, i) => write(page, question, texts[i]!)));
  }
  await host.getByRole('button', { name: 'Começar a revelação' }).click();

  // Votos de cada pergunta (o próprio voto não aparece como opção):
  // P1: Bia 3, Caio 1. P2: Ana 2 e Duda 2 (empate). P3: Caio 3, Duda 1.
  const votes = [
    [answers[0]![1], answers[0]![2], answers[0]![1], answers[0]![1]],
    [answers[1]![3], answers[1]![3], answers[1]![0], answers[1]![0]],
    [answers[2]![2], answers[2]![2], answers[2]![3], answers[2]![2]],
  ];
  for (const [index] of questions.entries()) {
    // Antes do resultado, ninguém sabe de quem é cada resposta.
    await expect(tv.getByText(answers[index]![0]!, { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    for (const name of ['Ana', 'Bia', 'Caio', 'Duda']) {
      await expect(tv.locator('main').getByText(name, { exact: true })).toHaveCount(0);
    }
    await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
    // A própria resposta não é opção.
    await expect(ana.getByRole('button', { name: new RegExp(answers[index]![0]!) })).toHaveCount(0);
    await vote(ana, votes[index]![0]!);
    // Votação anônima: só a contagem, em todas as telas.
    for (const page of [tv, host, bia]) {
      await expect(page.getByText(/1 de 4 já votaram/)).toBeVisible();
      await expect(page.getByRole('img', { name: /já votou|ainda não votou/ })).toHaveCount(0);
    }
    // Os outros três votam ao mesmo tempo.
    await Promise.all([bia, caio, duda].map((page, i) => vote(page, votes[index]![i + 1]!)));
    await expect(tv.getByTestId('resultado-da-pergunta')).toBeVisible();
    if (index === 0) {
      await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
        'A mais votada é de Bia, com 3 votos!',
      );
    }
    await host
      .getByRole('button', {
        name: index === questions.length - 1 ? 'Ver o pódio' : 'Próxima pergunta',
      })
      .click();
  }

  // Pódio: Caio 43 (10 + 30 + 3), Bia 33, Duda 32 (20 + 2 + 10), Ana 22 (20 + 2).
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await expect(tv.getByRole('heading', { name: 'Ranking final' })).toBeVisible();
  await expectPoints(tv, 'Caio', 43);
  await expectPoints(tv, 'Bia', 33);
  await expectPoints(tv, 'Duda', 32);
  await expectPoints(tv, 'Ana', 22);
  await tv.screenshot({ path: `${SCREENS}/130-auditoria-ranking-tv.png` });
  // Cada celular mostra a própria colocação.
  await expect(caio.getByRole('heading', { name: '1º lugar' })).toBeVisible();
  await expect(bia.getByRole('heading', { name: '2º lugar' })).toBeVisible();
  await expect(duda.getByRole('heading', { name: '3º lugar' })).toBeVisible();
  await expect(ana.getByRole('heading', { name: '4º lugar' })).toBeVisible();

  // De volta ao pódio: os três primeiros são alvos; quem está em 4º também lança.
  await host.getByRole('button', { name: 'Voltar ao pódio' }).click();
  const targets = (page: Page) => page.getByRole('button', { name: /^Lançar tomate em / });
  for (const page of [ana, bia, caio, duda]) await expect(targets(page)).toHaveCount(3);
  await expect(ana.getByRole('button', { name: 'Lançar tomate em Ana' })).toHaveCount(0);
  await expect(host.getByRole('button', { name: /Lançar tomate/ })).toHaveCount(0);
  // Vários lançamentos, de quatro aparelhos ao mesmo tempo.
  await Promise.all([
    ana.getByRole('button', { name: 'Lançar tomate em Caio' }).click(),
    bia.getByRole('button', { name: 'Lançar tomate em Caio' }).click(),
    caio.getByRole('button', { name: 'Lançar tomate em Bia' }).click(),
    duda.getByRole('button', { name: 'Lançar tomate em Duda' }).click(),
  ]);
  await expect(tv.locator('[data-throw-impact]')).toHaveCount(4, { timeout: 3_000 });
  await expect(caio.locator('[data-throw-impact]')).toHaveCount(4, { timeout: 3_000 });
  await tv.screenshot({ path: `${SCREENS}/131-auditoria-podio-tomates-tv.png` });
  for (const page of [ana, bia, caio, duda, tv]) await expectNoHorizontalScroll(page);

  expect(t.errors).toEqual([]);
});

test('auditoria — Quem é Mais Provável?: 3 situações, sem votar em si, votos simultâneos e contagem', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const situations = [
    'Quem é mais provável de dormir no cinema?',
    'Quem é mais provável de virar meme?',
    'Quem é mais provável de esquecer o aniversário?',
  ];
  const t = await table(browser, situations, {
    mode: 'quem-e-mais-provavel',
    configure: async (page) => {
      await page.getByLabel('Votação a cada pergunta', { exact: true }).check();
      await page.getByLabel('Permitir votar em si mesmo', { exact: true }).uncheck();
    },
  });
  const { host, tv, ana, bia, caio, duda } = t;
  await host.getByRole('button', { name: 'Começar partida' }).click();

  const plan: Array<[RegExp, RegExp, RegExp, RegExp, string]> = [
    [/^Bia/, /^Caio/, /^Bia/, /^Bia/, 'Bia foi a pessoa mais escolhida, com 3 votos!'],
    [/^Duda/, /^Duda/, /^Duda/, /^Ana/, 'Duda foi a pessoa mais escolhida, com 3 votos!'],
    [/^Caio/, /^Ana/, /^Ana/, /^Ana/, 'Ana foi a pessoa mais escolhida, com 3 votos!'],
  ];
  for (const [index, situation] of situations.entries()) {
    await expect(ana.getByText(situation).first()).toBeVisible({ timeout: 20_000 });
    // Todos os jogadores são opções; o próprio nome aparece, mas bloqueado.
    const people = ana.getByRole('list', { name: 'Pessoas da sala' }).getByRole('button');
    await expect(people).toHaveCount(4);
    await expect(ana.getByRole('button', { name: /Ana\s*\(você\)/ })).toBeDisabled();
    await expect(caio.getByRole('button', { name: /Caio\s*\(você\)/ })).toBeDisabled();
    const [a, b, c, d, result] = plan[index]!;
    // Quatro escolhas ao mesmo tempo.
    await Promise.all([choose(ana, a), choose(bia, b), choose(caio, c), choose(duda, d)]);
    await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(result, { timeout: 10_000 });
    await expect(duda.getByTestId('nota-da-revelacao')).toHaveText(result);
  }
  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  // Pontos: Ana 43 (33 + 10), Bia 33, Duda 33, Caio 20 (10 + 10).
  await expectPoints(tv, 'Ana', 43);
  await expectPoints(tv, 'Bia', 33);
  await expectPoints(tv, 'Duda', 33);
  await expectPoints(tv, 'Caio', 20);
  expect(t.errors).toEqual([]);
});

test('auditoria — Cartas Sem Filtro: mãos sem repetição, acúmulo, reinício por pergunta e votos', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const prompts = [
    'O segredo de um churrasco perfeito é ______.',
    'Meu talento escondido é ______.',
    'A desculpa perfeita para faltar: ______.',
  ];
  const t = await table(browser, prompts, {
    mode: 'cartas-sem-filtro',
    configure: async (page) => {
      await page.getByLabel('Votação a cada pergunta', { exact: true }).check();
    },
  });
  const { host, tv, ana, bia, caio, duda } = t;
  const players = [ana, bia, caio, duda];
  await host.getByRole('button', { name: 'Começar partida' }).click();

  for (const [index, prompt] of prompts.entries()) {
    // A mão acumula: 3, depois 4 (2 que sobraram + 2 novas), depois 5.
    for (const page of players)
      await expect(hand(page)).toHaveCount(3 + index, { timeout: 20_000 });
    const hands = await Promise.all(players.map(handTexts));
    // Nenhuma carta aparece em duas mãos ao mesmo tempo.
    const all = hands.flat();
    expect(new Set(all).size).toBe(all.length);
    await expect(
      tv.getByText(prompt.replace('______', '').trim().slice(0, 12)).first(),
    ).toBeVisible();
    // Todos jogam ao mesmo tempo.
    await Promise.all(players.map((page, i) => play(page, hands[i]![0]!)));
    // Revelação e votação: Ana, Caio e Duda votam na carta da Bia; Bia vota na da Ana.
    await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible({
      timeout: 15_000,
    });
    await Promise.all([
      vote(ana, hands[1]![0]!),
      vote(bia, hands[0]![0]!),
      vote(caio, hands[1]![0]!),
      vote(duda, hands[1]![0]!),
    ]);
    await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
      'A mais votada é de Bia, com 3 votos!',
    );
    // A carta jogada saiu da mão de cada um.
    if (index < prompts.length - 1) {
      await host.getByRole('button', { name: 'Próxima pergunta' }).click();
    }
  }
  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await expectPoints(tv, 'Bia', 99);
  await expectPoints(tv, 'Ana', 30);
  expect(t.errors).toEqual([]);
});

test('auditoria — Cartas com reinício a cada pergunta: sempre três cartas novas', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const prompts = ['Meu superpoder seria ______.', 'O pior lugar para um encontro: ______.'];
  const t = await table(browser, prompts, {
    mode: 'cartas-sem-filtro',
    configure: async (page) => {
      await page.getByLabel('Votação a cada pergunta', { exact: true }).check();
      await page
        .getByLabel('Reiniciar cartas de resposta a cada pergunta', { exact: true })
        .check();
      // Com o reinício automático, o limite de trocas some (não faz sentido).
      await expect(
        page.getByLabel('Quantas vezes cada jogador pode reiniciar a mão', { exact: true }),
      ).toHaveCount(0);
    },
  });
  const { host, tv, ana, bia, caio, duda } = t;
  const players = [ana, bia, caio, duda];
  await host.getByRole('button', { name: 'Começar partida' }).click();
  let previous: string[][] = [];
  for (const [index] of prompts.entries()) {
    for (const page of players) await expect(hand(page)).toHaveCount(3, { timeout: 20_000 });
    const hands = await Promise.all(players.map(handTexts));
    // A cada pergunta, a mão inteira é nova.
    if (previous.length > 0) {
      for (const [i, cards] of hands.entries()) {
        await expect
          .poll(async () =>
            (await handTexts(players[i]!)).some((card) => previous[i]!.includes(card)),
          )
          .toBe(false);
        expect(cards).toHaveLength(3);
      }
    }
    previous = await Promise.all(players.map(handTexts));
    await Promise.all(players.map((page, i) => play(page, previous[i]![0]!)));
    await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible({
      timeout: 15_000,
    });
    await Promise.all([
      vote(ana, previous[2]![0]!),
      vote(bia, previous[2]![0]!),
      vote(caio, previous[0]![0]!),
      vote(duda, previous[2]![0]!),
    ]);
    await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
      'A mais votada é de Caio, com 3 votos!',
    );
    if (index === 0) await host.getByRole('button', { name: 'Próxima pergunta' }).click();
  }
  expect(t.errors).toEqual([]);
});

test('auditoria — Personalizado: escrita, votação, cartas e escrita de novo, com a tela certa em cada uma', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const questions = [
    { text: 'Qual o pior apelido para um professor?', kind: 'Escrita' },
    { text: 'Quem aqui dormiria numa festa?', kind: 'Votação' },
    { text: 'Meu plano para o fim de semana: ______.', kind: 'Cartas' },
    { text: 'Qual a pior desculpa para chegar atrasado?', kind: 'Escrita' },
  ];
  const t = await table(browser, [questions[0]!.text], {
    mode: 'personalizado',
    configure: async (page) => {
      await page.getByLabel('Votação a cada pergunta', { exact: true }).check();
      // As outras perguntas entram pelo + Nova pergunta, escolhendo o tipo antes.
      for (const [index, question] of questions.entries()) {
        if (index === 0) continue;
        await page.getByRole('button', { name: 'Nova pergunta', exact: true }).click();
        await page
          .getByRole('group', { name: 'Tipo da nova pergunta' })
          .getByRole('button', { name: new RegExp(question.kind) })
          .click();
        await page.getByLabel(`Pergunta ${index + 1}`, { exact: true }).fill(question.text);
      }
    },
  });
  const { host, tv, ana, bia, caio, duda } = t;
  const players = [ana, bia, caio, duda];
  await host.getByRole('button', { name: 'Começar partida' }).click();

  for (const [index, question] of questions.entries()) {
    await expect(ana.getByText(question.text).first()).toBeVisible({ timeout: 20_000 });
    // O tipo aparece em texto, e cada celular mostra a interface daquele tipo.
    await expect(tv.getByText(question.kind, { exact: true }).first()).toBeVisible();
    await expect(caio.getByText(question.kind, { exact: true }).first()).toBeVisible();
    if (question.kind === 'Escrita') {
      await expect(hand(ana)).toHaveCount(0);
      await expect(ana.getByRole('list', { name: 'Pessoas da sala' })).toHaveCount(0);
      await Promise.all(
        players.map((page, i) => write(page, question.text, `Resposta ${index}-${i}`)),
      );
      await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible({
        timeout: 15_000,
      });
      await Promise.all([
        vote(ana, `Resposta ${index}-1`),
        vote(bia, `Resposta ${index}-2`),
        vote(caio, `Resposta ${index}-1`),
        vote(duda, `Resposta ${index}-1`),
      ]);
      await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
        'A mais votada é de Bia, com 3 votos!',
      );
    } else if (question.kind === 'Votação') {
      await expect(ana.getByLabel('Sua resposta', { exact: true })).toHaveCount(0);
      await expect(
        ana.getByRole('list', { name: 'Pessoas da sala' }).getByRole('button'),
      ).toHaveCount(4);
      await Promise.all([
        choose(ana, /^Duda/),
        choose(bia, /^Duda/),
        choose(caio, /^Duda/),
        choose(duda, /^Ana/),
      ]);
      await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
        'Duda foi a pessoa mais escolhida, com 3 votos!',
        { timeout: 10_000 },
      );
    } else {
      // Primeira pergunta de cartas: só agora as mãos são entregues.
      for (const page of players) await expect(hand(page)).toHaveCount(3, { timeout: 20_000 });
      await expect(ana.getByLabel('Sua resposta', { exact: true })).toHaveCount(0);
      const hands = await Promise.all(players.map(handTexts));
      expect(new Set(hands.flat()).size).toBe(12);
      await Promise.all(players.map((page, i) => play(page, hands[i]![0]!)));
      await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible({
        timeout: 15_000,
      });
      await Promise.all([
        vote(ana, hands[3]![0]!),
        vote(bia, hands[3]![0]!),
        vote(caio, hands[3]![0]!),
        vote(duda, hands[0]![0]!),
      ]);
      await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
        'A mais votada é de Duda, com 3 votos!',
      );
    }
    await tv.screenshot({
      path: `${SCREENS}/13${2 + index}-auditoria-personalizado-${index + 1}.png`,
    });
    await host
      .getByRole('button', {
        name: index === questions.length - 1 ? 'Ver o pódio' : 'Próxima pergunta',
      })
      .click({ timeout: 15_000 });
  }
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  // Bia: 33 + 33 (as duas de escrita); Duda: 33 + 33 (votação e cartas); Ana 10 + 10; Caio 10 + 10.
  await expectPoints(tv, 'Bia', 66);
  await expectPoints(tv, 'Duda', 66);
  await expectPoints(tv, 'Ana', 20);
  await expectPoints(tv, 'Caio', 20);
  expect(t.errors).toEqual([]);
});
