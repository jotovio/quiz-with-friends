import { expect, test, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

/** Desenha uma linha arrastando o mouse (ou o dedo) de um ponto a outro do quadro. */
async function scribble(page: Page, from: [number, number], to: [number, number]): Promise<void> {
  const box = (await page.getByTestId('quadro-desenho').boundingBox())!;
  const side = Math.min(box.width, box.height);
  const left = box.x + (box.width - side) / 2;
  const top = box.y + (box.height - side) / 2;
  const at = ([x, y]: [number, number]) => [left + side * x, top + side * y] as const;
  const [x0, y0] = at(from);
  const [x1, y1] = at(to);
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12);
  }
  await page.mouse.up();
}

const count = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((element) => Number(element.getAttribute('data-strokes')));

test('quadro colaborativo: desenhar junto, ver no fundo, apagar só o que é seu', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const { host, roomCode } = await createRoom(browser, ['Pergunta?']);
  const ana = await phone(browser);
  const bia = await phone(browser, 360, 740);
  const caio = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Azul');
  const tv = await openTv(host);

  // Ana e Bia entram no modo desenho; o Caio só espera.
  for (const page of [ana, bia]) {
    await page.getByRole('button', { name: 'Desenhar no quadro enquanto espera' }).click();
    await expect(page.getByTestId('quadro-desenho')).toBeVisible();
    await expectNoHorizontalScroll(page);
  }

  // As duas desenham ao mesmo tempo, com traços que se cruzam.
  await Promise.all([scribble(ana, [0.1, 0.1], [0.9, 0.9]), scribble(bia, [0.9, 0.1], [0.1, 0.9])]);
  await ana.getByRole('button', { name: 'Vermelho' }).click();
  await scribble(ana, [0.2, 0.5], [0.8, 0.5]);

  // Todo mundo vê os três traços: quem desenha, quem só espera (no fundo) e a TV.
  await expect.poll(() => count(ana, 'quadro-desenho')).toBe(3);
  await expect.poll(() => count(bia, 'quadro-desenho')).toBe(3);
  for (const page of [caio, tv, host]) {
    await expect.poll(() => count(page, 'quadro-fundo')).toBe(3);
  }
  const backdrop = await caio
    .getByTestId('quadro-fundo')
    .evaluate((element) => Number(getComputedStyle(element).opacity));
  expect(backdrop).toBeLessThan(0.5);
  await bia.screenshot({ path: `${SCREENS}/90-celular-quadro.png` });
  await tv.screenshot({ path: `${SCREENS}/91-tv-quadro-no-fundo.png` });

  // A Bia passa a borracha em cima do traço da Ana: o traço da Ana continua.
  // (Só num trecho longe do traço dela, que cruza o meio do quadro.)
  await bia.getByRole('button', { name: 'Borracha' }).click();
  await scribble(bia, [0.2, 0.5], [0.35, 0.5]);
  await bia.waitForTimeout(400);
  await expect.poll(() => count(tv, 'quadro-fundo')).toBe(3);

  // Mas apaga o próprio traço.
  await scribble(bia, [0.88, 0.12], [0.12, 0.88]);
  await expect.poll(() => count(tv, 'quadro-fundo')).toBe(2);
  await expect.poll(() => count(ana, 'quadro-desenho')).toBe(2);

  // A Ana desfaz o último traço dela.
  await ana.getByRole('button', { name: 'Desfazer' }).click();
  await expect.poll(() => count(caio, 'quadro-fundo')).toBe(1);

  // Quem entra depois recebe o quadro; quem recarrega também.
  const dani = await phone(browser);
  await joinAs(dani, roomCode, 'Dani', 'Rosa');
  await expect.poll(() => count(dani, 'quadro-fundo')).toBe(1);
  await caio.reload();
  await expect.poll(() => count(caio, 'quadro-fundo')).toBe(1);

  // Voltar à sala; quando a partida começa, o quadro da espera some.
  await ana.getByRole('button', { name: 'Voltar à sala' }).click();
  await expect(ana.getByTestId('quadro-desenho')).toHaveCount(0);
  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect(tv.getByTestId('quadro-fundo')).toHaveCount(0);
});

test('no celular, dá para desenhar com o dedo', async ({ browser }) => {
  const { roomCode } = await createRoom(browser, ['Pergunta?']);
  const ana = await phone(browser);
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await ana.getByRole('button', { name: 'Desenhar no quadro enquanto espera' }).click();
  const box = (await ana.getByTestId('quadro-desenho').boundingBox())!;
  const cdp = await ana.context().newCDPSession(ana);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', dx: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y: y + dx / 2 }],
    });
  await touch('touchStart', 0);
  for (let i = 1; i <= 10; i += 1) await touch('touchMove', i * 12);
  await touch('touchEnd', 0);
  await expect.poll(() => count(bia, 'quadro-fundo')).toBe(1);
});
