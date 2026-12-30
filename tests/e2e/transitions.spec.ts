import { expect, test, type Page } from '@playwright/test';
import { createRoom, joinAs, openTv, phone, SCREENS } from './helpers';

const Q1 = 'Qual a pior desculpa para chegar atrasado?';
const Q2 = 'Qual o pior nome para uma banda?';

/** Centro do número da pergunta, em fração da janela. */
async function numberCenter(page: Page): Promise<{ x: number; y: number }> {
  return page.getByTestId('numero-da-pergunta').evaluate((element) => {
    const box = element.getBoundingClientRect();
    return {
      x: (box.left + box.width / 2) / window.innerWidth,
      y: (box.top + box.height / 2) / window.innerHeight,
    };
  });
}

test('abertura das perguntas: Cobrir e Transformar em sincronia, sem recomeçar ao recarregar', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const { host, roomCode } = await createRoom(browser, [Q1, Q2]);
  const ana = await phone(browser);
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  const tv = await openTv(host);
  await expect(tv.getByText('Ana')).toBeVisible();

  await host.getByRole('button', { name: 'Começar partida' }).click();

  // Durante a abertura, o número da pergunta aparece grande no meio da TV.
  await expect(tv.locator('[data-intro="playing"]')).toBeVisible();
  const startedAt = Date.now();
  await tv.waitForTimeout(1_000);
  const middle = await numberCenter(tv);
  expect(Math.abs(middle.x - 0.5)).toBeLessThan(0.12);
  expect(middle.y).toBeGreaterThan(0.25);
  await tv.screenshot({ path: `${SCREENS}/50-tv-abertura-numero.png` });

  // Enquanto a pergunta não abre, o celular não deixa responder.
  await expect(ana.getByLabel('Sua resposta', { exact: true })).toBeDisabled();

  // A TV recarrega no meio da abertura e continua do ponto certo, sem recomeçar.
  await tv.reload();
  await expect(tv.getByRole('heading', { name: Q1 })).toBeAttached();
  await expect(tv.locator('[data-intro="done"]')).toBeVisible({ timeout: 4_000 });
  const tvDoneAfter = Date.now() - startedAt;
  expect(tvDoneAfter).toBeLessThan(3_800);

  // Depois da abertura, o número está no cabeçalho, e o celular libera a resposta.
  const settled = await numberCenter(tv);
  expect(settled.y).toBeLessThan(0.2);
  await expect(ana.getByLabel('Sua resposta', { exact: true })).toBeEnabled();
  await expect(ana.getByLabel('Sua resposta', { exact: true })).toBeFocused();
  await tv.screenshot({ path: `${SCREENS}/51-tv-abertura-final.png` });

  // Próxima pergunta: a folha nova cobre a anterior, que fica embaixo por um instante.
  for (const [page, text] of [
    [ana, 'Trânsito de foguetes'],
    [bia, 'O gato sentou no teclado'],
  ] as const) {
    await page.getByLabel('Sua resposta', { exact: true }).fill(text);
    await page.getByRole('button', { name: 'Enviar resposta' }).click();
  }
  await expect(tv.locator('[inert]')).toBeAttached();
  await tv.screenshot({ path: `${SCREENS}/52-tv-cobrir.png` });
  await expect(tv.getByRole('heading', { name: Q2 })).toBeAttached();
  await expect(tv.locator('[inert]')).toHaveCount(0, { timeout: 3_000 });
  await expect(ana.getByLabel('Sua resposta', { exact: true })).toBeEnabled({ timeout: 5_000 });
});

test('com movimento reduzido, a pergunta aparece direto, sem animação', async ({ browser }) => {
  const { host, roomCode } = await createRoom(browser, [Q1]);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  const ana = await context.newPage();
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect(ana.getByRole('heading', { name: Q1 })).toBeVisible();
  const animations = await ana.evaluate(
    () =>
      document.getAnimations().filter((animation) => {
        const name = (animation as CSSAnimation).animationName ?? '';
        return name.startsWith('intro-');
      }).length,
  );
  expect(animations).toBe(0);
  // O tempo para abrir é o mesmo para todos: só a animação some.
  await expect(ana.getByLabel('Sua resposta', { exact: true })).toBeEnabled({ timeout: 5_000 });
});
