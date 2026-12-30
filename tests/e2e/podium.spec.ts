import { expect, test, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

const Q = 'Qual o pior presente de amigo secreto?';

async function revealed(tv: Page): Promise<string[]> {
  return tv
    .locator('[data-place][data-revealed="true"]')
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-place') ?? ''));
}

async function soundLog(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as { __qwfAudioLog: () => Array<{ sound: string }> })
      .__qwfAudioLog()
      .map((item) => item.sound),
  );
}

async function enableSound(tv: Page): Promise<void> {
  const box = await tv.getByRole('button', { name: 'Ativar som' }).boundingBox();
  await tv.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await expect(tv.getByRole('button', { name: 'Som ligado' })).toBeVisible();
}

test('pódio: luzes, holofotes, 3º, 2º, rufar e campeão em sincronia, sem recomeçar ao recarregar', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, roomCode } = await createRoom(browser, [Q]);
  const ana = await phone(browser);
  const bia = await phone(browser);
  const caio = await phone(browser, 360, 740);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Azul');
  const tv = await openTv(host);
  await enableSound(tv);

  await host.getByRole('button', { name: 'Começar partida' }).click();
  const answers: Array<[Page, string]> = [
    [ana, 'Um pote de sorvete cheio de feijão'],
    [bia, 'Cupom de 5% numa loja que fechou'],
    [caio, 'Meias'],
  ];
  for (const [page, text] of answers) {
    await page.getByLabel('Sua resposta', { exact: true }).fill(text);
    await page.getByRole('button', { name: 'Enviar resposta' }).click();
  }
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  // Ana: 2 votos (campeã), Bia: 1 voto (2º), Caio: 0 (3º).
  for (const [page, target] of [
    [bia, /feijão/],
    [caio, /feijão/],
    [ana, /Cupom/],
  ] as const) {
    await page.getByRole('button', { name: target }).click();
    await page.getByRole('button', { name: 'Confirmar voto' }).click();
  }
  await host.getByRole('button', { name: 'Ver o pódio' }).click();

  await expect(tv.locator('[data-podium="show"]')).toBeVisible();
  const t0 = Date.now();
  const at = (ms: number) => tv.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));

  const opacity = (selector: string) =>
    tv.locator(selector).evaluate((element) => Number(getComputedStyle(element).opacity));

  // Começo: ninguém revelado ainda, sem holofotes. Os celulares olham para a TV.
  await at(1_200);
  expect(await revealed(tv)).toEqual([]);
  // O celular acompanha o pódio da TV durante a apresentação, sem tomates ainda.
  await expect(ana.getByRole('heading', { name: 'Pódio' })).toBeVisible();
  await expect(ana.getByRole('button', { name: 'Lançar tomate' })).toHaveCount(0);

  // 3º lugar: revelação simples, sem holofotes e sem escurecer.
  await at(2_700);
  expect(await revealed(tv)).toEqual(['3']);
  expect(await opacity('.podium-light-a')).toBe(0);
  expect(await opacity('.podium-dim')).toBeLessThan(0.05);
  await expect(tv.locator('.podium-beam')).toHaveCount(0);
  await tv.screenshot({ path: `${SCREENS}/70-tv-podio-terceiro.png` });

  // 2º lugar, também sem holofotes; a TV recarrega e continua de onde estava.
  await at(5_700);
  expect((await revealed(tv)).sort()).toEqual(['2', '3']);
  expect(await opacity('.podium-light-b')).toBe(0);
  await tv.reload();
  await expect(tv.locator('[data-podium="show"]')).toBeVisible();
  await enableSound(tv);
  expect((await revealed(tv)).sort()).toEqual(['2', '3']);

  // Vez do campeão: a tela escurece e os dois círculos de luz passeiam durante o rufar.
  await at(9_800);
  expect(await revealed(tv)).not.toContain('1');
  expect(await opacity('.podium-dim')).toBeGreaterThan(0.8);
  expect(await opacity('.podium-light-a')).toBeGreaterThan(0.8);
  expect(await opacity('.podium-light-b')).toBeGreaterThan(0.8);
  await tv.screenshot({ path: `${SCREENS}/71-tv-podio-rufar.png` });

  // Campeã no momento certo, com papel picado, e os dois círculos juntos em cima dela.
  await expect(tv.getByText('Campeão!')).toBeVisible({ timeout: 5_000 });
  const championAt = Date.now() - t0;
  expect(championAt).toBeGreaterThan(11_500);
  expect(championAt).toBeLessThan(13_300);
  await expect(tv.locator('.confetti')).toBeAttached();
  const centers = await tv.evaluate(() => {
    const center = (selector: string) => {
      const box = document.querySelector(selector)!.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
    return {
      a: center('.podium-light-a'),
      b: center('.podium-light-b'),
      first: center('[data-place="1"]'),
    };
  });
  expect(Math.abs(centers.a.x - centers.b.x)).toBeLessThan(4);
  expect(Math.abs(centers.a.x - centers.first.x)).toBeLessThan(40);
  await tv.waitForTimeout(700);
  await tv.screenshot({ path: `${SCREENS}/72-tv-podio-campea.png` });

  // A trilha toca uma vez cada parte, mesmo depois de recarregar.
  const sounds = await soundLog(tv);
  for (const sound of ['spotlight', 'drumRoll', 'victory']) {
    expect(sounds.filter((item) => item === sound)).toHaveLength(1);
  }

  // Fim: o pódio fica aceso na TV, pronto para os tomates; cada celular alterna entre o pódio
  // e a lista completa com o próprio resultado.
  await expect(tv.getByText('Lancem tomates pelo celular em quem está no pódio!')).toBeVisible({
    timeout: 8_000,
  });
  await expect(tv.locator('.podium-dim')).toHaveCount(0);
  for (const page of [ana, caio]) {
    await expect(page.getByRole('button', { name: /^Lançar tomate em / })).toHaveCount(3);
    await page.getByRole('tab', { name: 'Lista completa' }).click();
  }
  await expect(ana.getByRole('heading', { name: '1º lugar' })).toBeVisible();
  await expect(caio.getByRole('heading', { name: '3º lugar' })).toBeVisible();
  await expectNoHorizontalScroll(caio);
  await tv.waitForTimeout(600);
  await tv.screenshot({ path: `${SCREENS}/74-tv-podio-final.png` });

  // Num projetor 1280×720 e num notebook, o final cabe sem rolagem lateral.
  for (const [width, height] of [
    [1280, 720],
    [1366, 768],
  ] as const) {
    await tv.setViewportSize({ width, height });
    await expectNoHorizontalScroll(tv);
  }
  await tv.screenshot({ path: `${SCREENS}/75-tv-podio-final-1366.png`, fullPage: true });
  await expectNoHorizontalScroll(host);
});
