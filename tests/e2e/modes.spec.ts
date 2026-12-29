import { expect, test, type Page } from '@playwright/test';
import { NORMAL_CARDS } from '../../shared/cards/normal';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

const NORMAL = new Set(NORMAL_CARDS);

/** Textos das cartas na mão do celular. */
async function handTexts(page: Page): Promise<string[]> {
  const cards = page.getByRole('list', { name: 'Cartas na sua mão' }).getByRole('button');
  return (await cards.allInnerTexts()).map((text) => text.replace(/\s*Cartas Sem Filtro\s*$/, ''));
}

test('tela inicial: três modos, cada um com descrição e botão para configurar', async ({
  browser,
}) => {
  const page = await phone(browser);
  await page.goto('/');
  for (const [slug, name] of [
    ['tradicional', 'Tradicional'],
    ['quem-e-mais-provavel', 'Quem é Mais Provável?'],
    ['cartas-sem-filtro', 'Cartas Sem Filtro'],
  ] as const) {
    const card = page.getByTestId(`modo-${slug}`);
    await expect(card.getByRole('heading', { name })).toBeVisible();
    await expect(card.getByRole('link', { name: `Configurar o modo ${name}` })).toBeVisible();
  }
  await expectNoHorizontalScroll(page);
  await page.screenshot({ path: `${SCREENS}/90-celular-modos.png`, fullPage: true });

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desktop.goto('/');
  await desktop.screenshot({ path: `${SCREENS}/91-inicio-modos.png`, fullPage: true });
  await desktop.getByRole('link', { name: 'Configurar o modo Cartas Sem Filtro' }).click();
  await expect(desktop).toHaveURL(/\/criar\?modo=cartas-sem-filtro$/);
  await expect(desktop.getByRole('heading', { name: 'Cartas de resposta' })).toBeVisible();
  await expect(
    desktop.getByLabel('Reiniciar cartas de resposta a cada pergunta', { exact: true }),
  ).toBeVisible();
});

test('Quem é Mais Provável?: as opções são as pessoas, vale votar em si e o resultado sai na hora', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const { host, roomCode } = await createRoom(
    browser,
    ['Quem é mais provável de dormir no cinema?', 'Quem é mais provável de virar meme?'],
    {
      mode: 'quem-e-mais-provavel',
      configure: async (page) => {
        await page.getByLabel('Votação a cada pergunta', { exact: true }).check();
      },
    },
  );
  await expect(host.getByTestId('modo-da-sala')).toHaveText(/Quem é Mais Provável\?/);
  const ana = await phone(browser);
  const bia = await phone(browser);
  const caio = await phone(browser, 360, 740);
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Coral', 'Óculos escuros');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  // Nada de campo de texto: as opções são os jogadores, inclusive a própria pessoa.
  await expect(ana.getByRole('button', { name: /Ana\s*\(você\)/ })).toBeEnabled({
    timeout: 6_000,
  });
  await expect(ana.getByLabel('Sua resposta', { exact: true })).toHaveCount(0);
  await expect(ana.getByRole('list', { name: 'Pessoas da sala' }).getByRole('button')).toHaveCount(
    3,
  );
  await ana.screenshot({ path: `${SCREENS}/92-celular-quem-e-mais-provavel.png`, fullPage: true });

  // O último a escolher já faz a pergunta fechar (avanço automático ligado).
  const choose = async (page: Page, name: RegExp, last = false) => {
    await page.getByRole('button', { name }).click();
    await page.getByRole('button', { name: 'Confirmar escolha' }).click();
    if (!last) await expect(page.getByTestId('escolha-enviada')).toBeVisible();
  };
  await choose(ana, /Ana\s*\(você\)/);
  await expect(tv.getByText('1 de 3 já escolheram')).toBeVisible();
  await choose(bia, /^Ana/);
  await choose(caio, /^Bia/, true);

  // Resultado da pergunta: a mais escolhida em destaque e os votos de cada um.
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'Ana foi a pessoa mais escolhida, com 2 votos!',
  );
  await expect(tv.locator('[data-highlight="winner"]')).toContainText('Ana');
  await expect(tv.getByRole('list', { name: 'Sem resposta' })).toHaveCount(0);
  await tv.waitForTimeout(700);
  await expect(caio.getByTestId('nota-da-revelacao')).toHaveText(
    'Ana foi a pessoa mais escolhida, com 2 votos!',
  );
  await tv.screenshot({ path: `${SCREENS}/93-tv-quem-e-mais-provavel-resultado.png` });
  await expectNoHorizontalScroll(caio);

  // Depois do destaque, a próxima pergunta abre sozinha. Empate aparece como empate.
  await expect(ana.getByRole('button', { name: /Ana\s*\(você\)/ })).toBeEnabled({
    timeout: 12_000,
  });
  await choose(ana, /^Bia/);
  await choose(bia, /^Caio/);
  await choose(caio, /Caio\s*\(você\)/, true);
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'Caio foi a pessoa mais escolhida, com 2 votos!',
  );

  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await host.getByRole('button', { name: 'Rever votação' }).click();
  const review = host.getByRole('dialog', { name: 'Rever votação' });
  await expect(review.getByTestId('revisao-resultado')).toHaveText(
    'Ana foi a pessoa mais escolhida, com 2 votos!',
  );
  await review.getByRole('button', { name: 'Seguinte →' }).click();
  await expect(review.getByTestId('revisao-resultado')).toHaveText(
    'Caio foi a pessoa mais escolhida, com 2 votos!',
  );

  // Recarregar a página não perde nada: os resultados ficam no servidor.
  await host.reload();
  await host.getByRole('button', { name: 'Rever votação' }).click();
  await expect(
    host.getByRole('dialog', { name: 'Rever votação' }).getByTestId('revisao-resultado'),
  ).toHaveText('Ana foi a pessoa mais escolhida, com 2 votos!');
});

test('Cartas Sem Filtro: mão privada, carta anônima, reiniciar mão com limite e modalidade Normal', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, roomCode } = await createRoom(
    browser,
    ['O segredo de um churrasco perfeito é ______.', 'Meu talento escondido é ______.'],
    {
      mode: 'cartas-sem-filtro',
      configure: async (page) => {
        // A dica do "i" abre com toque e com o mouse.
        await page.getByRole('button', { name: /Como funciona reiniciar as cartas/ }).click();
        await expect(page.getByRole('tooltip')).toContainText(
          'No fim de cada pergunta, as cartas da mão saem',
        );
        await page.screenshot({ path: `${SCREENS}/94-criar-cartas-dica.png`, fullPage: true });
        await page.keyboard.press('Escape');
        await expect(page.getByRole('tooltip')).toHaveCount(0);
        await page
          .getByLabel('Quantas vezes cada jogador pode reiniciar a mão', { exact: true })
          .selectOption({ label: '1 vez' });
      },
    },
  );
  const ana = await phone(browser);
  const bia = await phone(browser);
  const caio = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Menta', 'Sardas');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  // Cada um recebe três cartas da modalidade Normal, sem nenhuma repetida entre as mãos.
  const hands: string[][] = [];
  for (const page of [ana, bia, caio]) {
    await expect(
      page.getByRole('list', { name: 'Cartas na sua mão' }).getByRole('button'),
    ).toHaveCount(3);
    hands.push(await handTexts(page));
  }
  // Recarregar o celular (ou reconectar) devolve a mesma mão: ela fica no servidor.
  await ana.reload();
  await expect(
    ana.getByRole('list', { name: 'Cartas na sua mão' }).getByRole('button'),
  ).toHaveCount(3);
  expect(await handTexts(ana)).toEqual(hands[0]);
  const all = hands.flat();
  expect(new Set(all).size).toBe(9);
  for (const text of all) expect(NORMAL.has(text)).toBe(true);
  // A TV e o console nunca mostram as mãos.
  for (const text of all) {
    await expect(tv.getByText(text, { exact: true })).toHaveCount(0);
    await expect(host.getByText(text, { exact: true })).toHaveCount(0);
  }
  await expect(ana.getByRole('button', { name: hands[0]![0]! })).toBeEnabled({ timeout: 6_000 });
  await ana.screenshot({ path: `${SCREENS}/95-celular-mao-de-cartas.png`, fullPage: true });

  // Reiniciar a mão: uma vez só (limite da sala), e o botão trava depois.
  await expect(bia.getByTestId('reinicializacoes')).toHaveText('1 reinicialização restante');
  await bia.getByRole('button', { name: 'Reiniciar mão' }).click();
  await bia.getByRole('button', { name: 'Trocar', exact: true }).click();
  await expect(bia.getByTestId('reinicializacoes')).toHaveText('Nenhuma reinicialização restante');
  await expect(bia.getByRole('button', { name: 'Reiniciar mão' })).toBeDisabled();
  const newHand = await handTexts(bia);
  expect(newHand).toHaveLength(3);
  expect(newHand.some((text) => hands[1]!.includes(text))).toBe(false);
  hands[1] = newHand;

  const play = async (page: Page, text: string, last = false) => {
    await page.getByRole('button', { name: text }).click();
    await page.getByRole('button', { name: 'Jogar esta carta' }).click();
    if (!last) await expect(page.getByTestId('carta-jogada')).toContainText(text);
  };
  await play(ana, hands[0]![0]!);
  await play(bia, hands[1]![0]!);
  await play(caio, hands[2]![0]!, true);

  // Sem reinício automático, a mão acumula: sobram 2 e chegam mais 2.
  for (const page of [ana, bia, caio]) {
    await expect(
      page.getByRole('list', { name: 'Cartas na sua mão' }).getByRole('button'),
    ).toHaveCount(4);
  }
  for (const [index, page] of [ana, bia, caio].entries()) {
    await play(page, (await handTexts(page))[index]!, index === 2);
  }

  // Revelação: as cartas aparecem sem autor até o fim da votação.
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(tv.getByText(hands[0]![0]!, { exact: true })).toBeVisible();
  for (const name of ['Ana', 'Bia', 'Caio']) {
    await expect(tv.locator('main').getByText(name, { exact: true })).toHaveCount(0);
  }
  await tv.waitForTimeout(700);
  await tv.screenshot({ path: `${SCREENS}/96-tv-cartas-anonimas.png` });
  await ana.screenshot({ path: `${SCREENS}/96b-celular-cartas-anonimas.png`, fullPage: true });
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await expect(ana.getByText('Sua carta')).toBeVisible();
  await expect(ana.getByRole('button', { name: hands[0]![0]! })).toHaveCount(0);

  const vote = async (page: Page, text: string) => {
    await page.getByRole('button', { name: text }).click();
    await page.getByRole('button', { name: 'Confirmar voto' }).click();
  };
  await vote(ana, hands[1]![0]!);
  await vote(bia, hands[2]![0]!);
  await vote(caio, hands[1]![0]!);

  // Fim da votação: a carta da Bia vence, e agora os autores aparecem.
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'A mais votada é de Bia, com 2 votos!',
  );
  await expect(tv.locator('[data-highlight="winner"]')).toContainText(hands[1]![0]!);
  await expect(tv.locator('[data-highlight="winner"]')).toContainText('Bia');
  await tv.waitForTimeout(700);
  await tv.screenshot({ path: `${SCREENS}/97-tv-cartas-vencedora.png` });
});

test('Cartas Sem Filtro +18: cartas da coleção adulta entram no jogo', async ({ browser }) => {
  const { host, roomCode } = await createRoom(browser, ['Pergunta?'], {
    mode: 'cartas-sem-filtro',
    configure: async (page) => {
      await page.getByLabel('+18', { exact: true }).check();
      await page
        .getByLabel('Reiniciar cartas de resposta a cada pergunta', { exact: true })
        .check();
      // Com reinício automático, não há limite de reinicializações para escolher.
      await expect(
        page.getByLabel('Quantas vezes cada jogador pode reiniciar a mão', { exact: true }),
      ).toHaveCount(0);
    },
  });
  const players = [await phone(browser), await phone(browser)];
  await joinAs(players[0]!, roomCode, 'Ana');
  await joinAs(players[1]!, roomCode, 'Bia');
  await expect(
    host.getByRole('list', { name: 'Resumo da sala' }).getByText('Cartas +18'),
  ).toBeVisible();
  await host.getByRole('button', { name: 'Começar partida' }).click();
  for (const page of players) {
    await expect(
      page.getByRole('list', { name: 'Cartas na sua mão' }).getByRole('button'),
    ).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Reiniciar mão' })).toHaveCount(0);
  }
});

test('lobby da TV: entrada em destaque em cima, jogadores numa fileira embaixo, sem cortes', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, roomCode } = await createRoom(browser, ['Pergunta?']);
  const tv = await openTv(host);
  const qrBefore = (await tv.getByRole('img', { name: /QR Code para entrar/ }).boundingBox())!;

  const names = [
    'Ana',
    'Bia',
    'Maximiliano Aguiar',
    'Jaqueline Pyg',
    'Guga',
    'Leo',
    'Rafaela Quintino',
    'Téo',
    'Zé',
    'Bruna',
    'Yuri',
    'Gigi',
  ];
  for (const name of names) {
    const page = await phone(browser);
    await joinAs(page, roomCode, name);
    await page.close();
  }
  await expect(tv.getByTestId('fileira-de-jogadores').getByRole('listitem')).toHaveCount(
    names.length,
  );

  for (const [width, height] of [
    [1920, 1080],
    [1280, 720],
    [1024, 768],
  ] as const) {
    await tv.setViewportSize({ width, height });
    const entry = (await tv.getByTestId('entrada-da-sala').boundingBox())!;
    const row = (await tv.getByTestId('fileira-de-jogadores').boundingBox())!;
    // A fileira fica embaixo da entrada e o QR não encolhe por causa dos jogadores.
    expect(row.y).toBeGreaterThan(entry.y + entry.height - 1);
    if (width === 1920) {
      const qr = (await tv.getByRole('img', { name: /QR Code para entrar/ }).boundingBox())!;
      expect(qr.width).toBeGreaterThanOrEqual(qrBefore.width - 1);
    }
    // Nenhum nome cortado: o texto cabe inteiro na sua caixa.
    const clipped = await tv
      .getByTestId('fileira-de-jogadores')
      .locator('li > span')
      .evaluateAll(
        (items) =>
          items.filter(
            (item) =>
              item.scrollWidth > item.clientWidth + 1 || item.scrollHeight > item.clientHeight + 1,
          ).length,
      );
    expect(clipped).toBe(0);
    await expectNoHorizontalScroll(tv);
    await tv.screenshot({ path: `${SCREENS}/98-tv-lobby-${width}.png`, fullPage: true });
  }
});

test('personalização: editor centralizado com novos personagens, cores e acessórios de rosto', async ({
  browser,
}) => {
  const { host, roomCode } = await createRoom(browser, ['Pergunta?']);
  const tv = await openTv(host);
  for (const [width, height] of [
    [360, 740],
    [820, 1180],
  ] as const) {
    const page = await phone(browser, width, height);
    await page.goto(`/entrar/${roomCode}`);
    for (const name of ['Coelhinho', 'Sapinho', 'Robozinho', 'Menta', 'Lilás', 'Coral', 'Cinza']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    }
    for (const name of ['Óculos escuros', 'Sardas', 'Máscara', 'Curativo']) {
      await expect(
        page.getByRole('group', { name: 'No rosto' }).getByRole('button', { name }),
      ).toBeVisible();
    }
    // As categorias ficam centralizadas na tela.
    const legend = (await page.getByText('Personagem', { exact: true }).boundingBox())!;
    expect(Math.abs(legend.x + legend.width / 2 - width / 2)).toBeLessThan(width * 0.08);
    await expectNoHorizontalScroll(page);
    await page.screenshot({ path: `${SCREENS}/99-editor-${width}.png`, fullPage: true });
    await page.close();
  }

  const ana = await phone(browser);
  await ana.goto(`/entrar/${roomCode}`);
  await ana.getByRole('button', { name: 'Robozinho', exact: true }).click();
  await ana.getByRole('button', { name: 'Lilás', exact: true }).click();
  await ana.getByRole('button', { name: 'Máscara', exact: true }).click();
  await ana.getByLabel('Seu apelido', { exact: true }).fill('Ana');
  await ana.getByRole('button', { name: 'Entrar no lobby' }).click();
  // Todos veem o mesmo personagem: a TV desenha a mesma combinação.
  await expect(tv.locator('[data-avatar="robozinho-lilas-mascara"]')).toBeVisible();
});

test('telas dos modos em TV, projetor, notebook, tablet e celular, sem rolagem lateral', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, roomCode } = await createRoom(
    browser,
    ['Qual é a pior coisa para levar a um casamento? ______.'],
    {
      mode: 'cartas-sem-filtro',
      configure: async (page) => {
        await page.getByLabel('Votação a cada pergunta', { exact: true }).check();
      },
    },
  );
  const ana = await phone(browser, 360, 740);
  const bia = await browser.newPage({ viewport: { width: 820, height: 1180 }, hasTouch: true });
  await joinAs(ana, roomCode, 'Ana', 'Lilás', 'Máscara');
  await joinAs(bia, roomCode, 'Bia', 'Coral', 'Sardas');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();
  const screens = [
    ['tv', 1920, 1080],
    ['projetor', 1280, 800],
    ['notebook', 1366, 768],
    ['desktop', 1440, 900],
  ] as const;

  for (const page of [ana, bia]) {
    await expect(
      page.getByRole('list', { name: 'Cartas na sua mão' }).getByRole('button'),
    ).toHaveCount(3);
    await expectNoHorizontalScroll(page);
  }
  await bia.screenshot({ path: `${SCREENS}/100-tablet-mao.png`, fullPage: true });
  for (const [name, width, height] of screens) {
    await tv.setViewportSize({ width, height });
    await expectNoHorizontalScroll(tv);
    await tv.screenshot({ path: `${SCREENS}/101-${name}-pergunta-cartas.png` });
  }

  const [anaCard] = await handTexts(ana);
  const [biaCard] = await handTexts(bia);
  await ana.getByRole('button', { name: anaCard! }).click();
  await ana.getByRole('button', { name: 'Jogar esta carta' }).click();
  await bia.getByRole('button', { name: biaCard! }).click();
  await bia.getByRole('button', { name: 'Jogar esta carta' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await ana.getByRole('button', { name: biaCard! }).click();
  await ana.getByRole('button', { name: 'Confirmar voto' }).click();
  await bia.getByRole('button', { name: anaCard! }).click();
  await bia.getByRole('button', { name: 'Confirmar voto' }).click();
  await expect(tv.getByTestId('resultado-da-pergunta')).toContainText('Empate!');
  await tv.waitForTimeout(700);
  for (const page of [ana, bia]) await expectNoHorizontalScroll(page);
  await ana.screenshot({ path: `${SCREENS}/102-celular-empate.png`, fullPage: true });
  for (const [name, width, height] of screens) {
    await tv.setViewportSize({ width, height });
    await expectNoHorizontalScroll(tv);
    await tv.screenshot({ path: `${SCREENS}/103-${name}-empate.png` });
  }
  await host.screenshot({ path: `${SCREENS}/104-console-empate.png` });
});

test('Tradicional com respostas anônimas: autores escondidos até o resultado da pergunta', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const { host, roomCode } = await createRoom(browser, ['Qual o pior nome para um peixe?'], {
    configure: async (page) => {
      await page.getByRole('button', { name: 'Como funcionam as respostas anônimas' }).click();
      await expect(page.getByRole('tooltip')).toContainText('Esconde quem escreveu cada resposta');
      await page.keyboard.press('Escape');
      await page.getByLabel('Respostas anônimas', { exact: true }).check();
    },
  });
  await expect(host.getByRole('list', { name: 'Resumo da sala' })).toContainText(
    'Respostas anônimas',
  );
  const ana = await phone(browser);
  const bia = await phone(browser);
  const caio = await phone(browser, 360, 740);
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Coral');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  for (const [page, text] of [
    [ana, 'Nemo'],
    [bia, 'Peixe Frito'],
    [caio, 'Sushi'],
  ] as const) {
    await page.getByLabel('Sua resposta', { exact: true }).fill(text);
    await page.getByRole('button', { name: 'Enviar resposta' }).click();
  }
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(tv.getByText('Peixe Frito')).toBeVisible();
  // Nenhum nome aparece junto das respostas: nem na TV, nem no console, nem nos celulares.
  for (const page of [tv, host]) {
    for (const name of ['Ana', 'Bia', 'Caio']) {
      await expect(page.getByText(name, { exact: true })).toHaveCount(0);
    }
  }
  await expect(ana.getByText('Sua resposta')).toBeVisible();
  await expect(ana.getByText('Bia', { exact: true })).toHaveCount(0);
  await tv.screenshot({ path: `${SCREENS}/97-tv-respostas-anonimas.png` });

  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  for (const [page, choice] of [
    [ana, 'Peixe Frito'],
    [bia, 'Sushi'],
    [caio, 'Peixe Frito'],
  ] as const) {
    await page.getByRole('button', { name: new RegExp(choice) }).click();
    await page.getByRole('button', { name: 'Confirmar voto' }).click();
  }
  // No resultado, os autores aparecem.
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'A mais votada é de Bia, com 2 votos!',
  );
  await expect(tv.locator('[data-highlight="winner"]')).toContainText('Bia');
  await expect(tv.locator('[data-highlight="winner"]')).toContainText('Peixe Frito');
  await tv.screenshot({ path: `${SCREENS}/98-tv-anonimas-resultado.png` });
});
