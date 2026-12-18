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
    await page.getByLabel('Sua resposta').fill(text);
    await page.getByRole('button', { name: 'Enviar resposta' }).click();
  }
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await host.getByRole('button', { name: 'Abrir votação' }).click();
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

  // Luzes baixas e holofotes passeando: ninguém revelado ainda. Os celulares olham para a TV.
  await at(3_200);
  expect(await revealed(tv)).toEqual([]);
  const dim = await tv
    .locator('.podium-dim')
    .evaluate((element) => getComputedStyle(element).opacity);
  expect(Number(dim)).toBeGreaterThan(0.8);
  await expect(ana.getByRole('heading', { name: 'Olhe para a TV!' })).toBeVisible();
  await tv.screenshot({ path: `${SCREENS}/70-tv-podio-holofotes.png` });

  // 3º lugar.
  await at(6_200);
  expect(await revealed(tv)).toEqual(['3']);
  await tv.screenshot({ path: `${SCREENS}/71-tv-podio-terceiro.png` });

  // 2º lugar; a TV recarrega e continua de onde estava.
  await at(9_300);
  expect((await revealed(tv)).sort()).toEqual(['2', '3']);
  await tv.reload();
  await expect(tv.locator('[data-podium="show"]')).toBeVisible();
  await enableSound(tv);
  expect((await revealed(tv)).sort()).toEqual(['2', '3']);

  // Rufar de tambor; o campeão ainda escondido.
  await at(13_000);
  expect(await revealed(tv)).not.toContain('1');
  await tv.screenshot({ path: `${SCREENS}/72-tv-podio-rufar.png` });

  // Campeã no momento certo, com papel picado.
  await expect(tv.getByText('Campeão!')).toBeVisible({ timeout: 5_000 });
  const championAt = Date.now() - t0;
  expect(championAt).toBeGreaterThan(14_000);
  expect(championAt).toBeLessThan(15_800);
  await expect(tv.locator('.confetti')).toBeAttached();
  await tv.waitForTimeout(700);
  await tv.screenshot({ path: `${SCREENS}/73-tv-podio-campea.png` });

  // A trilha toca uma vez cada parte, mesmo depois de recarregar.
  const sounds = await soundLog(tv);
  expect(sounds.filter((sound) => sound === 'drumRoll')).toHaveLength(1);
  expect(sounds.filter((sound) => sound === 'victory')).toHaveLength(1);
  expect(sounds).not.toContain('spotlight');

  // Fim: pódio iluminado ao lado do ranking; cada celular mostra o próprio resultado.
  await expect(tv.getByRole('heading', { name: 'Ranking final' })).toBeVisible({
    timeout: 8_000,
  });
  await expect(tv.locator('.podium-dim')).toHaveCount(0);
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
