import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

const WRITE = 'Qual seria o pior presente de aniversário?';
const VOTE = 'Quem aqui chegaria atrasado no próprio casamento?';

async function editor(page: Page, mode: string): Promise<void> {
  await page.goto(`/criar?modo=${mode}`);
  await page.evaluate(() => localStorage.removeItem('qwf:draft'));
  await page.reload();
}

test('banco de perguntas: filtro Normais/+18/Todas, adicionar com +, sem repetir e tirar da sala', async ({
  browser,
}) => {
  const page = await (
    await browser.newContext({ viewport: { width: 1366, height: 900 } })
  ).newPage();
  await editor(page, 'tradicional');
  await page.getByRole('button', { name: 'Banco de perguntas' }).click();
  const bank = page.getByRole('dialog', { name: 'Banco de perguntas' });
  await expect(bank).toBeVisible();
  const content = bank.getByRole('radiogroup', { name: 'Conteúdo' });
  const list = bank.getByRole('list', { name: 'Perguntas do banco: Escrita' });

  // No pacote Geral, cada filtro mostra só o que deve: 72 normais, 72 +18, 144 no total.
  await bank.getByRole('button', { name: 'Geral', exact: true }).click();
  await expect(content.getByRole('radio', { name: /Normais/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(list.getByRole('listitem')).toHaveCount(72);
  await expect(list.getByText('+18', { exact: true })).toHaveCount(0);
  await content.getByRole('radio', { name: /\+18/ }).click();
  await expect(list.getByRole('listitem')).toHaveCount(72);
  await expect(list.getByText('Normal', { exact: true })).toHaveCount(0);
  await content.getByRole('radio', { name: /Todas/ }).click();
  await expect(list.getByRole('listitem')).toHaveCount(144);
  await content.getByRole('radio', { name: /Normais/ }).click();

  // Adicionar com o +: o botão vira ✓ e a mesma pergunta não entra duas vezes.
  const first = list.getByRole('button', { name: /^Adicionar: / }).first();
  const text = (await first.getAttribute('aria-label'))!.replace('Adicionar: ', '');
  await first.click();
  await expect(bank.getByRole('button', { name: `Tirar da sala: ${text}` })).toBeVisible();
  await expect(bank.getByRole('button', { name: `Adicionar: ${text}` })).toHaveCount(0);
  await expect(bank.getByRole('status')).toContainText('1 já na sala');
  await page.screenshot({ path: `${SCREENS}/100-banco-de-perguntas.png` });
  await bank.getByRole('button', { name: 'Pronto' }).click();
  // O campo vazio do começo dá lugar à pergunta do banco.
  await expect(page.getByTestId('pergunta-do-editor')).toHaveCount(1);
  await expect(page.getByLabel('Pergunta 1', { exact: true })).toHaveValue(text);
  await expect(page.getByTestId('pergunta-do-editor').getByText('Do banco')).toBeVisible();

  // Reabrindo: continua marcada. Tirar da sala remove da lista.
  await page.getByRole('button', { name: 'Banco de perguntas' }).click();
  await bank.getByRole('button', { name: `Tirar da sala: ${text}` }).click();
  await expect(bank.getByRole('button', { name: `Adicionar: ${text}` })).toBeVisible();
  await bank.getByRole('button', { name: 'Fechar janela' }).click();
  await expect(page.getByTestId('pergunta-do-editor')).toHaveCount(1);
  await expect(page.getByLabel('Pergunta 1', { exact: true })).toHaveValue('');

  // No celular, o banco cabe na tela.
  const small = await phone(browser);
  await editor(small, 'tradicional');
  await small.getByRole('button', { name: 'Banco de perguntas' }).click();
  await expect(small.getByRole('dialog', { name: 'Banco de perguntas' })).toBeVisible();
  await expectNoHorizontalScroll(small);
  await small.screenshot({ path: `${SCREENS}/101-celular-banco.png` });
});

test('completar com o banco: o X fecha sem adicionar e a escolha de conteúdo é respeitada', async ({
  browser,
}) => {
  const page = await (
    await browser.newContext({ viewport: { width: 1366, height: 900 } })
  ).newPage();
  await editor(page, 'quem-e-mais-provavel');
  await page.getByLabel('Pergunta 1', { exact: true }).fill(VOTE);
  // Sem quantidade desejada, não há o que completar.
  await expect(page.getByRole('button', { name: 'Completar com o banco' })).toBeDisabled();
  await page.getByRole('spinbutton', { name: 'Quantidade desejada' }).fill('6');
  await page.keyboard.press('Enter');
  await expect(page.getByText('1 de 6 desejadas')).toBeVisible();

  await page.getByRole('button', { name: 'Completar com o banco' }).click();
  const dialog = page.getByRole('dialog', { name: 'Completar perguntas com o banco' });
  await expect(dialog).toContainText('Você já adicionou 1 pergunta.');
  await expect(dialog).toContainText('Escolha quais tipos de conteúdo deseja utilizar');
  for (const label of [
    'Somente perguntas normais',
    'Somente perguntas +18',
    'Perguntas normais e +18',
  ]) {
    await expect(dialog.getByLabel(label)).toBeVisible();
  }
  await page.screenshot({ path: `${SCREENS}/102-completar-com-banco.png` });
  // O X fecha sem adicionar nada.
  await dialog.getByRole('button', { name: 'Fechar janela' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('pergunta-do-editor')).toHaveCount(1);

  // Somente +18: entram 5, todas +18 e do banco, sem repetir.
  await page.getByRole('button', { name: 'Completar com o banco' }).click();
  await dialog.getByLabel('Somente perguntas +18', { exact: true }).check();
  await dialog.getByRole('button', { name: 'Completar com 5' }).click();
  await expect(page.getByTestId('pergunta-do-editor')).toHaveCount(6);
  await expect(page.getByText('6 de 6 desejadas')).toBeVisible();
  const texts: string[] = [];
  const rows = page.getByTestId('pergunta-do-editor');
  for (let index = 2; index <= 6; index += 1) {
    // Do banco: classificação e texto travados (só leitura), mas a linha continua na lista.
    const row = rows.nth(index - 1);
    await expect(row.getByText('+18', { exact: true })).toBeVisible();
    await expect(row.getByText('Do banco · texto fixo')).toBeVisible();
    const field = page.getByLabel(`Pergunta ${index}`, { exact: true });
    await expect(field).toHaveAttribute('readonly', '');
    texts.push(await field.inputValue());
  }
  expect(new Set(texts).size).toBe(5);
  for (const text of texts) expect(text).toMatch(/^Quem /);
  await expect(page.getByLabel('Classificação da pergunta 1', { exact: true })).toHaveValue(
    'normal',
  );
});

test('Personalizado: escrita, votação e cartas na mesma partida, com tipo visível e transições sincronizadas', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { host, roomCode } = await createRoom(browser, [WRITE], {
    mode: 'personalizado',
    configure: async (page) => {
      await expect(page.getByLabel('Tipo da pergunta 1', { exact: true })).toHaveValue('write');
      // Nova pergunta: o + pergunta o tipo antes.
      await page.getByRole('button', { name: 'Nova pergunta', exact: true }).click();
      const menu = page.getByRole('group', { name: 'Tipo da nova pergunta' });
      await menu.getByRole('button', { name: /Votação/ }).click();
      await page.getByLabel('Pergunta 2', { exact: true }).fill(VOTE);
      await expect(page.getByLabel('Tipo da pergunta 2', { exact: true })).toHaveValue('vote');
      // A terceira vem do banco de Cartas.
      await page.getByRole('button', { name: 'Banco de perguntas' }).click();
      const bank = page.getByRole('dialog', { name: 'Banco de perguntas' });
      await bank.getByRole('tab', { name: /Cartas/ }).click();
      await bank
        .getByRole('button', { name: /^Adicionar: / })
        .first()
        .click();
      await bank.getByRole('button', { name: 'Pronto' }).click();
      // A do banco mostra o tipo como etiqueta: não dá para trocar.
      await expect(
        page.getByTestId('pergunta-do-editor').nth(2).getByText('Cartas', { exact: true }),
      ).toBeVisible();
      await expect(page.getByLabel('Tipo da pergunta 3', { exact: true })).toHaveCount(0);
      // Votar em si mesmo desligado; votar na própria resposta continua desligado.
      await page.getByLabel('Permitir votar em si mesmo', { exact: true }).uncheck();
      await expect(
        page.getByLabel('Permitir votar na própria resposta', { exact: true }),
      ).not.toBeChecked();
      await page.screenshot({ path: `${SCREENS}/103-criar-personalizado.png`, fullPage: true });
    },
  });
  await expect(host.getByTestId('modo-da-sala')).toHaveText(/Personalizado/);
  const ana = await phone(browser);
  const bia = await phone(browser, 360, 740);
  const caio = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Coral');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  // 1ª: escrita. O tipo aparece em texto na TV e nos celulares.
  await expect(tv.getByRole('heading', { name: WRITE })).toBeVisible({ timeout: 8_000 });
  await expect(tv.getByText('Escrita', { exact: true }).first()).toBeVisible();
  await expect(ana.getByText('Escrita', { exact: true }).first()).toBeVisible();
  for (const [page, text] of [
    [ana, 'Um boleto'],
    [bia, 'Meia furada'],
    [caio, 'Nada'],
  ] as const) {
    await page.getByLabel('Sua resposta', { exact: true }).fill(text);
    await page.getByRole('button', { name: 'Enviar resposta' }).click();
  }

  // 2ª: votação nas pessoas. O próprio nome fica bloqueado (votar em si desligado).
  await expect(ana.getByRole('heading', { name: VOTE })).toBeVisible({ timeout: 8_000 });
  await expect(ana.getByText('Votação', { exact: true }).first()).toBeVisible();
  await expect(ana.getByRole('button', { name: /Ana\s*\(você\)/ })).toBeDisabled();
  await ana.screenshot({
    path: `${SCREENS}/104-celular-personalizado-votacao.png`,
    fullPage: true,
  });
  for (const [page, target] of [
    [ana, /^Bia/],
    [bia, /^Caio/],
    [caio, /^Bia/],
  ] as const) {
    await page.getByRole('button', { name: target }).click();
    await page.getByRole('button', { name: 'Confirmar escolha' }).click();
  }

  // 3ª: cartas. Cada um recebe a mão só agora.
  const hand = (page: Page) =>
    page.getByRole('list', { name: 'Cartas na sua mão' }).getByRole('button');
  for (const page of [ana, bia, caio]) await expect(hand(page)).toHaveCount(3, { timeout: 8_000 });
  await expect(tv.getByText('Cartas', { exact: true }).first()).toBeVisible();
  await tv.screenshot({ path: `${SCREENS}/105-tv-personalizado-cartas.png` });
  for (const page of [ana, bia, caio]) {
    await hand(page).first().click();
    await page.getByRole('button', { name: 'Jogar esta carta' }).click();
  }

  // Revelação na ordem, com o tipo de cada pergunta.
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(tv.getByText('Um boleto')).toBeVisible();
  await expect(caio.getByText('Um boleto')).toBeVisible();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await expect(ana.getByRole('button', { name: /Um boleto/ })).toHaveCount(0);
  for (const [page, text] of [
    [ana, /Meia furada/],
    [bia, /Nada/],
    [caio, /Meia furada/],
  ] as const) {
    await page.getByRole('button', { name: text }).click();
    await page.getByRole('button', { name: 'Confirmar voto' }).click();
  }
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'A mais votada é de Bia, com 2 votos!',
  );
  // A votação de pessoas já tem resultado: Bia foi a mais escolhida.
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'Bia foi a pessoa mais escolhida, com 2 votos!',
    { timeout: 12_000 },
  );
  await expect(ana.getByTestId('nota-da-revelacao')).toHaveText(
    'Bia foi a pessoa mais escolhida, com 2 votos!',
  );
  await tv.screenshot({ path: `${SCREENS}/106-tv-personalizado-votacao.png` });
  await expectNoHorizontalScroll(bia);
});

test('Personalizado: exportar e importar mantém modo, tipos, classificação, ordem e regras', async ({
  browser,
}) => {
  const { host } = await createRoom(browser, [WRITE], {
    mode: 'personalizado',
    configure: async (page) => {
      await page.getByRole('button', { name: 'Nova pergunta', exact: true }).click();
      await page
        .getByRole('group', { name: 'Tipo da nova pergunta' })
        .getByRole('button', { name: /Votação/ })
        .click();
      await page.getByLabel('Pergunta 2', { exact: true }).fill(VOTE);
      await page.getByLabel('Classificação da pergunta 2', { exact: true }).selectOption('adult');
      await page.getByLabel('Permitir votar em si mesmo', { exact: true }).uncheck();
      await page.getByLabel('Permitir votar na própria resposta', { exact: true }).check();
      await page.getByLabel('Ordem das perguntas', { exact: true }).selectOption('all');
      await page.getByRole('spinbutton', { name: 'Quantidade desejada' }).fill('2');
      await page.keyboard.press('Enter');
    },
  });

  await host.getByRole('button', { name: 'Exportar sala' }).click();
  const dialog = host.getByRole('dialog', { name: 'Exportar configuração da sala' });
  await expect(dialog).toContainText('Personalizado');
  const downloadPromise = host.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Confirmar exportação' }).click();
  const download = await downloadPromise;
  const content = await readFile((await download.path())!, 'utf8');
  const document = JSON.parse(content) as {
    version: number;
    room: {
      mode: string;
      questions: { order: number; text: string; kind: string; rating: string }[];
      settings: Record<string, unknown>;
    };
  };
  expect(document.version).toBe(7);
  expect(document.room.mode).toBe('custom');
  expect(document.room.questions).toEqual([
    { order: 1, text: WRITE, kind: 'write', rating: 'normal' },
    { order: 2, text: VOTE, kind: 'vote', rating: 'adult' },
  ]);
  expect(document.room.settings).toMatchObject({
    allowSelfVote: false,
    allowOwnAnswerVote: true,
    anonymousVotes: false,
    shuffleOrder: 'all',
    questionTarget: 2,
  });
  // Nada da partida vai junto: nem jogadores, nem respostas, votos ou pontos.
  expect(content).not.toMatch(/"(players|answers|votes|scores)"/);

  const target = await (
    await browser.newContext({ viewport: { width: 1366, height: 900 } })
  ).newPage();
  await editor(target, 'tradicional');
  await target.getByRole('button', { name: 'Importar sala' }).click();
  const importDialog = target.getByRole('dialog', { name: 'Importar configuração da sala' });
  const chooser = target.waitForEvent('filechooser');
  await target.getByRole('button', { name: /Selecionar arquivo|Escolher outro arquivo/ }).click();
  await (
    await chooser
  ).setFiles({
    name: 'personalizado.quizpack',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(content, 'utf8'),
  });
  await expect(importDialog.getByTestId('resumo-configuracao')).toContainText('Personalizado');
  await importDialog.getByRole('button', { name: /^(Substituir e importar|Importar)$/ }).click();
  await expect(target).toHaveURL(/modo=personalizado/);
  await expect(target.getByLabel('Tipo da pergunta 1', { exact: true })).toHaveValue('write');
  await expect(target.getByLabel('Tipo da pergunta 2', { exact: true })).toHaveValue('vote');
  await expect(target.getByLabel('Classificação da pergunta 2', { exact: true })).toHaveValue(
    'adult',
  );
  await expect(target.getByLabel('Pergunta 2', { exact: true })).toHaveValue(VOTE);
  await expect(target.getByLabel('Permitir votar em si mesmo', { exact: true })).not.toBeChecked();
  await expect(
    target.getByLabel('Permitir votar na própria resposta', { exact: true }),
  ).toBeChecked();
  await expect(target.getByLabel('Ordem das perguntas', { exact: true })).toHaveValue('all');
  await expect(target.getByRole('spinbutton', { name: 'Quantidade desejada' })).toHaveValue('2');
});
