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

test('menu do administrador fica fixo no pé da tela, com todos os controles', async ({
  browser,
}) => {
  const { host, roomCode } = await createRoom(browser, ['Pergunta um?', 'Pergunta dois?']);
  const ana = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  const bar = host.getByRole('navigation', { name: 'Controles do administrador' });

  for (const name of [
    'Editar perguntas',
    'Exportar sala',
    'Abrir tela da TV',
    'Encerrar sala',
    'Começar partida',
  ]) {
    await expect(bar.getByRole('button', { name })).toBeVisible();
  }
  await expect(bar.getByText('Conectado ao servidor')).toBeVisible();
  await expect(
    bar.getByRole('button', { name: /Ativar som|Som ligado|Som desligado/ }),
  ).toBeVisible();

  for (const [width, height] of [
    [1366, 768],
    [820, 1180],
    [390, 844],
  ] as const) {
    await host.setViewportSize({ width, height });
    for (const scroll of [0, 10_000]) {
      await host.evaluate((y) => window.scrollTo(0, y), scroll);
      const box = await bar.boundingBox();
      expect(Math.round(box!.y + box!.height)).toBe(height);
      expect(box!.width).toBeLessThanOrEqual(width);
    }
    // Rolando até o fim, o último conteúdo da página fica acima do menu.
    const lastContent = await host.evaluate(() => {
      const main = document.querySelector('main')!;
      const items = [...main.children].filter((child) => child.tagName !== 'NAV');
      return items.at(-1)!.getBoundingClientRect().bottom;
    });
    const top = (await bar.boundingBox())!.y;
    expect(lastContent).toBeLessThanOrEqual(top + 1);
    await host.screenshot({ path: `${SCREENS}/81-menu-admin-${width}.png` });
  }
});

test('tela de entrada: título e sala centralizados, QR Code grande e passos alinhados', async ({
  browser,
}) => {
  const { host, roomCode } = await createRoom(browser, ['Pergunta?']);
  const tv = await openTv(host);
  for (const [width, height] of [
    [1920, 1080],
    [1280, 720],
    [1024, 768],
  ] as const) {
    await tv.setViewportSize({ width, height });
    const title = await tv.getByRole('heading', { name: 'Quiz With Friends' }).boundingBox();
    expect(Math.abs(title!.x + title!.width / 2 - width / 2)).toBeLessThan(width * 0.05);
    // O nome da sala e o modo ficam numa linha só, centralizada embaixo do título.
    const room = await tv.getByText('Churrasco do sábado').locator('..').boundingBox();
    expect(room!.y).toBeGreaterThan(title!.y);
    expect(Math.abs(room!.x + room!.width / 2 - width / 2)).toBeLessThan(width * 0.05);

    // A entrada é o destaque: o QR ocupa boa parte da altura da tela.
    const qr = await tv.getByRole('img', { name: /QR Code para entrar/ }).boundingBox();
    expect(qr!.width).toBeGreaterThanOrEqual(Math.min(width * 0.28, height * 0.37));
    const steps = tv.getByRole('list', { name: 'Como entrar na sala' });
    await expect(steps).toContainText('Aponte a câmera do celular para o QR Code.');
    await expect(steps).toContainText('Ou abra o endereço e digite o código.');
    await expect(steps).toContainText('Todos precisam estar no mesmo Wi-Fi.');
    // Os três passos ficam centralizados uns sob os outros (nada encostado à esquerda).
    const centers = await steps.locator('li').evaluateAll((items) =>
      items.map((item) => {
        const box = item.getBoundingClientRect();
        return Math.round(box.left + box.width / 2);
      }),
    );
    expect(Math.max(...centers) - Math.min(...centers)).toBeLessThanOrEqual(2);
    // Quem já chegou aparece inteiro na tela, sem rolar.
    const row = await tv.getByText('Quem já chegou').boundingBox();
    expect(row!.y + row!.height).toBeLessThanOrEqual(height);
    await tv.screenshot({ path: `${SCREENS}/82-tv-entrada-${width}.png` });
  }

  // No celular, o cabeçalho cabe numa linha só.
  const ana = await phone(browser, 360, 740);
  await joinAs(ana, roomCode, 'Ana');
  // Espera o selo aparecer antes de medir (sem isso, a medida às vezes sai antes da tela).
  await expect(ana.getByText(`Sala ${roomCode}`)).toBeVisible();
  const pill = await ana.getByText(`Sala ${roomCode}`).boundingBox();
  expect(pill!.height).toBeLessThan(48);
});

test('personalização: novos personagens, cores e acessórios aparecem para todos', async ({
  browser,
}) => {
  const { host, roomCode } = await createRoom(browser, ['Pergunta?']);
  const tv = await openTv(host);
  const ana = await phone(browser, 360, 740);
  await ana.goto(`/entrar/${roomCode}`);
  for (const name of ['Redondo', 'Gatinho', 'Ursinho', 'Fantasminha']) {
    await expect(ana.getByRole('button', { name, exact: true })).toBeVisible();
  }
  for (const name of ['Amarelo', 'Turquesa', 'Marrom', 'Boné', 'Fone', 'Flor', 'Bigode']) {
    await expect(ana.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await ana.getByRole('button', { name: 'Fantasminha', exact: true }).click();
  await ana.getByRole('button', { name: 'Turquesa', exact: true }).click();
  await ana.getByRole('button', { name: 'Fone', exact: true }).click();
  const overflow = await ana.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await ana.screenshot({ path: `${SCREENS}/83-celular-personalizacao.png`, fullPage: true });
  await ana.getByLabel('Seu apelido', { exact: true }).fill('Ana');
  await ana.getByRole('button', { name: 'Entrar no lobby' }).click();

  const bia = await phone(browser);
  await joinAs(bia, roomCode, 'Bia', 'Marrom', 'Bigode');
  const look = '[data-avatar="fantasminha-turquesa-fone"]';
  for (const page of [host, tv, bia, ana]) {
    await expect(page.locator(look).first()).toBeVisible();
  }
  await expect(tv.locator('[data-avatar="redondo-marrom-bigode"]').first()).toBeVisible();

  // Trocar de personagem no lobby também chega a todos.
  await ana.getByRole('button', { name: 'Trocar personagem' }).click();
  await ana.getByRole('button', { name: 'Ursinho', exact: true }).click();
  await ana.getByRole('button', { name: 'Flor', exact: true }).click();
  await ana.getByRole('button', { name: /Salvar/ }).click();
  await expect(tv.locator('[data-avatar="ursinho-turquesa-flor"]').first()).toBeVisible();
  await expect(bia.locator('[data-avatar="ursinho-turquesa-flor"]').first()).toBeVisible();
});
