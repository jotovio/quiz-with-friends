import { expect, test, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

const QUESTION = 'Qual seria o pior nome para um restaurante?';

/** Aviso de quem jogou o quê em quem (o item pode ser um especial, raro). */
function caption(by: string, target: string): RegExp {
  return new RegExp(`^(Que isso\\?! )?${by} jogou .+ em ${target}!$`);
}

async function answer(page: Page, text: string): Promise<void> {
  await page.getByLabel('Sua resposta', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Enviar resposta' }).click();
}

async function vote(page: Page, text: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(text) }).click();
  await page.getByRole('button', { name: 'Confirmar voto' }).click();
}

test('tomates no pódio: só jogadores lançam, só no pódio, em tempo real em todas as telas', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { host, roomCode } = await createRoom(browser, [QUESTION]);
  const ana = await phone(browser);
  const bia = await phone(browser, 360, 740);
  // O Caio joga pelo computador.
  const caio = await (
    await browser.newContext({ viewport: { width: 1366, height: 768 } })
  ).newPage();
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Coral');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  await answer(ana, 'Comida Fria');
  await answer(bia, 'Sabor Duvidoso');
  await answer(caio, 'Lanche do Ontem');
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await vote(ana, 'Sabor Duvidoso');
  await vote(bia, 'Lanche do Ontem');
  await vote(caio, 'Sabor Duvidoso');
  await expect(tv.getByTestId('resultado-da-pergunta')).toBeVisible();

  const targets = (page: Page) => page.getByRole('button', { name: /^Lançar tomate em / });

  // Durante a apresentação do pódio, ninguém lança nada.
  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await expect(ana.getByRole('heading', { name: 'Pódio' })).toBeVisible();
  for (const page of [ana, bia, caio, host, tv]) await expect(targets(page)).toHaveCount(0);

  // O administrador abre a lista completa: os celulares acompanham e não há tomates na lista.
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await expect(tv.getByRole('heading', { name: 'Ranking final' })).toBeVisible();
  for (const page of [ana, bia, caio]) {
    await expect(page.getByRole('tab', { name: 'Lista completa' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(targets(page)).toHaveCount(0);
  }
  // Cada jogador pode olhar o pódio no próprio celular, mas sem lançar enquanto a TV mostra a
  // lista (o servidor também recusa).
  await ana.getByRole('tab', { name: 'Pódio' }).click();
  await expect(ana.getByRole('heading', { name: 'Pódio' })).toBeVisible();
  await expect(targets(ana)).toHaveCount(0);
  await expect(ana.getByText('os tomates voltam junto com o pódio')).toBeVisible();

  // De volta ao pódio para todos, sem repetir a apresentação.
  await host.getByRole('button', { name: 'Voltar ao pódio' }).click();
  await expect(tv.getByText('Lancem tomates pelo celular em quem está no pódio!')).toBeVisible();
  for (const page of [ana, bia, caio]) await expect(targets(page)).toHaveCount(3);
  // O administrador e a TV só assistem.
  await expect(host.getByRole('button', { name: /Lançar tomate/ })).toHaveCount(0);
  await expect(tv.getByRole('button', { name: /Lançar tomate/ })).toHaveCount(0);

  // Tocar em alguém do pódio já lança: sem pegar o tomate antes nem esperar.
  await ana.screenshot({ path: `${SCREENS}/110-celular-podio-alvos.png`, fullPage: true });
  await expectNoHorizontalScroll(ana);
  await ana.getByRole('button', { name: 'Lançar tomate em Bia' }).click();
  // No próprio celular, o tomate sai na hora (antes de qualquer resposta).
  await expect(ana.locator('[data-throw-flight]')).toHaveCount(1, { timeout: 300 });

  // Todas as telas recebem o mesmo lançamento, quase ao mesmo tempo.
  for (const page of [tv, ana, bia, caio]) {
    await expect(page.getByTestId('aviso-de-lancamento')).toHaveText(caption('Ana', 'Bia'));
  }
  await expect(tv.locator('.throw-impact')).toHaveCount(1, { timeout: 3_000 });
  await tv.waitForTimeout(250);
  await tv.screenshot({ path: `${SCREENS}/111-tv-tomate-impacto.png` });
  // A mancha some sozinha depois de alguns segundos.
  await expect(tv.locator('.throw-impact')).toHaveCount(0, { timeout: 6_000 });

  // Vários seguidos, rápido, em alvos diferentes: todos voam juntos, sem esperar o anterior,
  // e as manchas convivem na tela.
  for (const name of ['Bia', 'Caio', 'Ana', 'Bia']) {
    await ana.getByRole('button', { name: `Lançar tomate em ${name}` }).click();
    await ana.waitForTimeout(120);
  }
  // Cada lançamento está voando ou já virou mancha: nenhum cancelou o outro.
  const inPlay = '[data-throw-flight], [data-throw-impact]';
  await expect(ana.locator(inPlay)).toHaveCount(4);
  await expect(tv.locator(inPlay)).toHaveCount(4, { timeout: 2_000 });
  await expect(tv.locator('.throw-impact')).toHaveCount(4, { timeout: 3_000 });
  await tv.screenshot({ path: `${SCREENS}/112-tv-varios-tomates.png` });
  // Lançar de novo enquanto ainda há manchas na tela também vale.
  await ana.getByRole('button', { name: 'Lançar tomate em Caio' }).click();
  await expect(tv.getByTestId('aviso-de-lancamento')).toHaveText(caption('Ana', 'Caio'));
  await expect(tv.locator('.throw-impact')).toHaveCount(0, { timeout: 8_000 });

  // Lançamentos simultâneos de dois jogadores chegam a todos.
  await Promise.all([
    bia.getByRole('button', { name: 'Lançar tomate em Ana' }).click(),
    caio.getByRole('button', { name: 'Lançar tomate em Bia' }).click(),
  ]);
  await expect(tv.locator('.throw-impact')).toHaveCount(2, { timeout: 3_000 });
  await expect(caio.locator('.throw-impact')).toHaveCount(2, { timeout: 3_000 });
  await caio.screenshot({ path: `${SCREENS}/113-computador-tomates.png` });

  // Com a lista aberta, não dá para lançar e nada é animado nessa tela.
  await bia.getByRole('tab', { name: 'Lista completa' }).click();
  await expect(targets(bia)).toHaveCount(0);
  await ana.getByRole('button', { name: 'Lançar tomate em Caio' }).click();
  await expect(bia.getByTestId('aviso-de-lancamento')).toHaveText(caption('Ana', 'Caio'));
  await expect(bia.locator('.throw-impact')).toHaveCount(0);

  // Reconectar: quem recarrega volta ao pódio e continua lançando.
  await caio.reload();
  await caio.getByRole('button', { name: 'Lançar tomate em Ana' }).click();
  await expect(tv.getByTestId('aviso-de-lancamento')).toHaveText(caption('Caio', 'Ana'));

  // Telas diferentes: celular pequeno, computador e TV sem rolagem lateral.
  for (const page of [bia, caio, tv]) await expectNoHorizontalScroll(page);
});

/** Onde está a mancha em relação ao avatar atingido (diferença das caixas, em pixels). */
async function splatOffset(page: Page, targetName: string): Promise<number> {
  return page.evaluate((name) => {
    const button = document.querySelector<HTMLElement>(`[aria-label="Lançar tomate em ${name}"]`);
    const splat = button?.querySelector<HTMLElement>('[data-throw-impact]');
    if (!button || !splat) return Number.POSITIVE_INFINITY;
    const a = button.getBoundingClientRect();
    const b = splat.getBoundingClientRect();
    return Math.max(
      Math.abs(a.left - b.left),
      Math.abs(a.top - b.top),
      Math.abs(a.width - b.width),
      Math.abs(a.height - b.height),
    );
  }, targetName);
}

test('tomates presos ao alvo: rolagem durante o voo, depois do impacto e redimensionamento', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { host, roomCode } = await createRoom(browser, [QUESTION]);
  // Celular baixinho: a página do pódio rola.
  const ana = await phone(browser, 390, 560);
  const bia = await phone(browser);
  const caio = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Coral');
  await host.getByRole('button', { name: 'Começar partida' }).click();
  await answer(ana, 'Comida Fria');
  await answer(bia, 'Sabor Duvidoso');
  await answer(caio, 'Lanche do Ontem');
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await vote(ana, 'Sabor Duvidoso');
  await vote(bia, 'Lanche do Ontem');
  await vote(caio, 'Sabor Duvidoso');
  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await host.getByRole('button', { name: 'Voltar ao pódio' }).click();
  const target = ana.getByRole('button', { name: 'Lançar tomate em Bia' });
  await expect(target).toBeVisible();
  expect(await ana.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(true);

  // 1) Rolagem durante o voo: o tomate termina no avatar, não onde ele estava antes.
  await ana.evaluate(() => window.scrollTo(0, 0));
  await target.click();
  await ana.waitForTimeout(150);
  await ana.mouse.wheel(0, 180);
  await expect(ana.locator('[data-throw-impact]')).toHaveCount(1, { timeout: 2_000 });
  expect(await splatOffset(ana, 'Bia')).toBeLessThanOrEqual(1);

  // 2) Rolagem depois do impacto: a mancha anda junto com o avatar.
  await ana.mouse.wheel(0, -120);
  await ana.waitForTimeout(150);
  expect(await splatOffset(ana, 'Bia')).toBeLessThanOrEqual(1);
  await ana.screenshot({ path: `${SCREENS}/114-celular-mancha-apos-rolagem.png` });

  // 3) Redimensionar (girar o celular) durante o voo e com a mancha na tela.
  await ana.getByRole('button', { name: 'Lançar tomate em Caio' }).click();
  await ana.waitForTimeout(150);
  await ana.setViewportSize({ width: 740, height: 390 });
  await expect(ana.locator('[data-throw-impact]')).toHaveCount(2, { timeout: 2_000 });
  expect(await splatOffset(ana, 'Caio')).toBeLessThanOrEqual(1);
  expect(await splatOffset(ana, 'Bia')).toBeLessThanOrEqual(1);
  await ana.screenshot({ path: `${SCREENS}/115-celular-deitado-manchas.png` });

  // 4) Abrir a lista no meio do voo: o lançamento some sem acertar nada nem ficar preso.
  await ana.getByRole('button', { name: 'Lançar tomate em Ana' }).click();
  await ana.getByRole('tab', { name: 'Lista completa' }).click();
  await expect(ana.locator('[data-throw-flight], [data-throw-impact]')).toHaveCount(0);
  await ana.getByRole('tab', { name: 'Pódio' }).click();
  await ana.waitForTimeout(1_000);
  await expect(ana.locator('[data-throw-flight]')).toHaveCount(0);

  // E as manchas somem sozinhas.
  await expect(ana.locator('[data-throw-impact]')).toHaveCount(0, { timeout: 6_000 });
});
