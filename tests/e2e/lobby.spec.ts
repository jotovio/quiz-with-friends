import { expect, test } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

test('criar sala, entrar pelo celular e ver o lobby ao vivo', async ({ browser }) => {
  const { host, roomCode } = await createRoom(browser, [
    'Qual seria o pior nome para um cachorro?',
    'Qual o pior presente de Natal?',
  ]);
  expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);
  await expect(host.getByRole('heading', { name: 'Churrasco do sábado' })).toBeVisible();
  await expect(host.getByRole('button', { name: 'Começar partida' })).toBeDisabled();

  // Dois celulares entram.
  const ana = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo', 'Coroa');
  await expect(ana.getByText(/Aguardando João começar a partida/)).toBeVisible();
  await expect(ana.getByText('Você é o primeiro a chegar!')).toBeVisible();
  await expectNoHorizontalScroll(ana);

  const bia = await phone(browser, 360, 740);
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
  await intruso.getByLabel('Seu apelido', { exact: true }).fill('ana');
  await intruso.getByRole('button', { name: 'Entrar no lobby' }).click();
  await expect(intruso.getByRole('alert')).toHaveText(/Já tem alguém com esse apelido/);

  // A Ana recarrega a página e continua sendo a Ana.
  await ana.reload();
  await expect(ana.getByText(/Aguardando João começar a partida/)).toBeVisible();
  await expect(ana.getByRole('img', { name: 'Avatar de Ana' })).toBeVisible();
  await expect(host.getByText('2 de 12')).toBeVisible();

  // Tela da TV, aberta pelo console.
  const tv = await openTv(host);
  await expect(tv.getByRole('heading', { name: 'Quem já chegou' })).toBeVisible();
  await expect(tv.getByText('Bia', { exact: true })).toBeVisible();
  await tv.screenshot({ path: `${SCREENS}/05-tv-lobby.png` });

  // O administrador começa e todos recebem a primeira pergunta ao mesmo tempo.
  await host.getByRole('button', { name: 'Começar partida' }).click();
  for (const page of [ana, bia]) {
    await expect(page.getByText('Pergunta 1 de 2')).toBeVisible();
  }
  await expect(tv.getByText('Qual seria o pior nome para um cachorro?')).toBeVisible();

  // Quem chega atrasado não entra.
  await intruso.goto(`/entrar/${roomCode}`);
  await expect(intruso.getByRole('heading', { name: 'A partida já começou' })).toBeVisible();
});

test('código errado mostra aviso claro', async ({ browser }) => {
  const page = await phone(browser);
  await page.goto('/');
  await page.getByLabel('Digite o código que aparece na TV:', { exact: true }).fill('ZZZZZZ');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sala não encontrada' })).toBeVisible();
});
