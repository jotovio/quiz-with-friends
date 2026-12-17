import { expect, test, type Browser, type Page } from '@playwright/test';

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const SCREENS = 'test-results/telas';

async function phone(browser: Browser): Promise<Page> {
  const context = await browser.newContext(PHONE);
  return context.newPage();
}

/** A página não pode ter rolagem horizontal: tudo precisa caber na largura da tela. */
async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function joinAs(page: Page, roomCode: string, name: string, color: string, extra: string) {
  await page.goto(`/entrar/${roomCode}`);
  await expect(page.getByRole('heading', { name: 'Quem é você?' })).toBeVisible();
  await page.getByRole('button', { name: color, exact: true }).click();
  await page.getByRole('button', { name: extra, exact: true }).click();
  await page.getByLabel('Seu apelido').fill(name);
  await page.getByRole('button', { name: 'Entrar no lobby' }).click();
  await expect(page).toHaveURL(new RegExp(`/sala/${roomCode}$`));
}

test('criar sala, entrar pelo celular e ver o lobby ao vivo', async ({ browser }) => {
  // Administrador, no computador.
  const hostContext = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const host = await hostContext.newPage();
  await host.goto('/criar');
  await host.getByLabel('Nome da sala').fill('Churrasco do sábado');
  await host.getByLabel('Seu nome').fill('João');
  await host
    .getByLabel('Pergunta 1', { exact: true })
    .fill('Qual seria o pior nome para um cachorro?');
  await host.getByRole('button', { name: '+ Adicionar pergunta' }).click();
  await host.getByLabel('Pergunta 2', { exact: true }).fill('Qual o pior presente de Natal?');
  await host.screenshot({ path: `${SCREENS}/01-criar-sala.png`, fullPage: true });
  await host.getByRole('button', { name: /Criar sala com 2 perguntas/ }).click();

  await expect(host).toHaveURL(/\/host$/);
  await expect(host.getByRole('heading', { name: 'Churrasco do sábado' })).toBeVisible();
  const roomCode = await host.evaluate(
    () => (JSON.parse(localStorage.getItem('qwf:host') ?? '{}') as { roomCode: string }).roomCode,
  );
  expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);
  await expect(host.getByRole('button', { name: 'Começar partida' })).toBeDisabled();

  // Dois celulares entram.
  const ana = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo', 'Coroa');
  await expect(ana.getByText(/Aguardando João começar a partida/)).toBeVisible();
  await expect(ana.getByText('Você é o primeiro a chegar!')).toBeVisible();
  await expectNoHorizontalScroll(ana);

  const bia = await phone(browser);
  await bia.goto(`/entrar/${roomCode}`);
  await bia.screenshot({ path: `${SCREENS}/02-celular-entrada.png`, fullPage: true });
  await expectNoHorizontalScroll(bia);
  await joinAs(bia, roomCode, 'Bia', 'Verde', 'Óculos');

  // Todos veem a chegada sem atualizar a página.
  await expect(ana.getByText('Também estão aqui (1)')).toBeVisible();
  await expect(host.getByText('2 de 12')).toBeVisible();
  await expect(host.getByRole('button', { name: 'Começar partida' })).toBeEnabled();
  await ana.screenshot({ path: `${SCREENS}/03-celular-lobby.png`, fullPage: true });
  await host.screenshot({ path: `${SCREENS}/04-console-lobby.png`, fullPage: true });

  // Apelido repetido, mesmo sem acento e em minúsculas, é recusado.
  const intruso = await phone(browser);
  await intruso.goto(`/entrar/${roomCode}`);
  await intruso.getByLabel('Seu apelido').fill('ana');
  await intruso.getByRole('button', { name: 'Entrar no lobby' }).click();
  await expect(intruso.getByRole('alert')).toHaveText(/Já tem alguém com esse apelido/);

  // A Ana recarrega a página e continua sendo a Ana.
  await ana.reload();
  await expect(ana.getByText(/Aguardando João começar a partida/)).toBeVisible();
  await expect(ana.getByRole('img', { name: 'Avatar de Ana' })).toBeVisible();
  await expect(host.getByText('2 de 12')).toBeVisible();

  // Tela da TV, aberta pelo console.
  const popupPromise = host.waitForEvent('popup');
  await host.getByRole('button', { name: 'Abrir tela da TV' }).click();
  const tv = await popupPromise;
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await expect(tv.getByRole('heading', { name: 'Quem já chegou' })).toBeVisible();
  await expect(tv.getByText('Bia', { exact: true })).toBeVisible();
  await tv.screenshot({ path: `${SCREENS}/05-tv-lobby.png` });

  // O administrador começa e todos recebem ao mesmo tempo.
  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect(ana.getByText(/A partida começou/)).toBeVisible();
  await expect(bia.getByText(/A partida começou/)).toBeVisible();
  await expect(tv.getByText(/A partida começou/)).toBeVisible();

  // Quem chega atrasado não entra.
  await intruso.goto(`/entrar/${roomCode}`);
  await expect(intruso.getByRole('heading', { name: 'A partida já começou' })).toBeVisible();
});

test('código errado mostra aviso claro', async ({ browser }) => {
  const page = await phone(browser);
  await page.goto('/');
  await page.getByLabel('Digite o código que aparece na TV:').fill('ZZZZZZ');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sala não encontrada' })).toBeVisible();
});
