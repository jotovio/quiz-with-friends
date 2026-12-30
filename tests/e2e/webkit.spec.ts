import { devices, expect, test } from '@playwright/test';
import { createRoom, joinAs } from './helpers';

/*
 * Safari (motor WebKit) num iPhone emulado. Roda só no projeto "webkit" (no CI do GitHub, onde
 * o WebKit do Playwright pode ser baixado). É uma emulação: não substitui um iPhone de verdade
 * (teclado virtual, barra do Safari que encolhe, áreas seguras reais e Wi-Fi da casa).
 */

const IPHONE = devices['iPhone 13'];

test.skip(({ browserName }) => browserName !== 'webkit', 'Só no WebKit.');

test('no iPhone (WebKit): entrar, escolher personagem, responder, votar e ver o pódio', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { host, roomCode } = await createRoom(browser, ['Qual seria o pior nome para um bar?']);
  const phones = [];
  for (const [name, color, accessory] of [
    ['Ana', 'Roxo', 'Coroa'],
    ['Bia', 'Verde', 'Óculos'],
  ] as const) {
    const context = await browser.newContext({ ...IPHONE });
    const page = await context.newPage();
    await joinAs(page, roomCode, name, color, accessory);
    phones.push(page);
  }
  const [ana, bia] = phones as [(typeof phones)[number], (typeof phones)[number]];

  // Janela de regras: abre, trava o fundo e fecha.
  await ana.getByRole('button', { name: /Entenda as regras/ }).click();
  await expect(ana.getByRole('dialog')).toBeVisible();
  await ana.getByRole('button', { name: 'Entendi' }).click();
  await expect(ana.getByRole('dialog')).toHaveCount(0);

  await host.getByRole('button', { name: 'Começar partida' }).click();
  for (const [page, text] of [
    [ana, 'Bar do Zé'],
    [bia, 'Boteco Fechado'],
  ] as const) {
    await page.getByLabel('Sua resposta', { exact: true }).tap();
    await page.getByLabel('Sua resposta', { exact: true }).fill(text);
    await page.getByRole('button', { name: 'Enviar resposta' }).tap();
  }
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await ana.getByRole('button', { name: /Boteco Fechado/ }).tap();
  await ana.getByRole('button', { name: 'Confirmar voto' }).tap();
  await bia.getByRole('button', { name: /Bar do Zé/ }).tap();
  await bia.getByRole('button', { name: 'Confirmar voto' }).tap();
  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await host.getByRole('button', { name: 'Voltar ao pódio' }).click();

  // Tomate pelo toque, e nada de rolagem horizontal.
  await ana
    .getByRole('button', { name: /Lançar tomate em/ })
    .first()
    .tap();
  await expect(ana.locator('[data-throw-flight], [data-throw-impact]').first()).toBeAttached();
  const overflow = await ana.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  // Recarregar a página no meio (como o Safari faz ao voltar para a aba) mantém o jogador.
  await bia.reload();
  await expect(bia.getByRole('heading', { name: 'Pódio' })).toBeVisible();
});
