import { expect, test, type Locator } from '@playwright/test';
import { createRoom, joinAs, openTv, phone, SCREENS } from './helpers';

/** O texto cabe inteiro na caixa, sem cortar a perna das letras (g, j, p, q, y). */
async function expectNotClipped(locator: Locator): Promise<void> {
  const sizes = await locator.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const text = range.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return {
      textBottom: text.bottom,
      boxBottom: box.bottom + parseFloat(getComputedStyle(element).paddingBottom),
    };
  });
  expect(sizes.textBottom).toBeLessThanOrEqual(sizes.boxBottom + 0.5);
}

test('título com as palavras separadas, nomes sem cortes e tela de pergunta limpa', async ({
  browser,
}) => {
  const { host, roomCode } = await createRoom(browser, ['Qual o pior jeito de pagar a conta?']);
  await expect(host.getByText('Quiz With Friends').first()).toBeAttached();

  const ana = await phone(browser);
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Jaqueline Pyg');
  await joinAs(bia, roomCode, 'Guga Quintiliano', 'Verde');
  const tv = await openTv(host);

  for (const page of [host, tv]) {
    const name = page.getByText('Jaqueline Pyg', { exact: true }).first();
    await expect(name).toBeVisible();
    await expectNotClipped(name);
  }
  const mine = ana.getByText('Jaqueline Pyg', { exact: true }).first();
  await expectNotClipped(mine);

  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect(tv.locator('[data-intro="done"]')).toBeVisible({ timeout: 6_000 });
  // Sem as barrinhas de progresso na pergunta: só o número, o enunciado e o tempo (quando há).
  for (const page of [tv, host, ana]) {
    await expect(page.getByRole('progressbar')).toHaveCount(0);
  }
  await tv.screenshot({ path: `${SCREENS}/80-tv-pergunta-limpa.png` });
});
