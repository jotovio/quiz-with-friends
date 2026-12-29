import { expect, test, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

const Q1 = 'Qual seria o pior nome possível para um cachorro?';
const Q2 = 'Qual o pior presente de Natal?';
const SECRET = 'Wi-Fi da vizinha';

async function answer(page: Page, text: string): Promise<void> {
  await page.getByLabel('Sua resposta', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Enviar resposta' }).click();
  await expect(page.getByText('Resposta enviada!')).toBeVisible();
}

test('rodada de respostas: celulares, console e TV em sincronia', async ({ browser }) => {
  const { host, roomCode } = await createRoom(browser, [Q1, Q2]);

  const ana = await phone(browser);
  const bia = await phone(browser, 360, 740);
  const caio = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo', 'Coroa');
  await joinAs(bia, roomCode, 'Bia', 'Verde', 'Óculos');
  await joinAs(caio, roomCode, 'Caio', 'Vermelho', 'Chapéu');
  await expect(host.getByText('3 de 12')).toBeVisible();

  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  // Todos recebem a mesma pergunta.
  for (const page of [ana, bia, caio]) {
    await expect(page.getByRole('heading', { name: Q1 })).toBeVisible();
  }
  await expect(tv.getByRole('heading', { name: Q1 })).toBeVisible();
  await expect(host.getByRole('heading', { name: Q1 })).toBeVisible();
  await expect(tv.getByText('0 de 3 já responderam')).toBeVisible();
  await expectNoHorizontalScroll(bia);
  await ana.screenshot({ path: `${SCREENS}/06-celular-pergunta.png`, fullPage: true });

  // Resposta acima do limite é bloqueada antes de sair do celular.
  await caio.getByLabel('Sua resposta', { exact: true }).fill('x'.repeat(151));
  await expect(caio.getByText('151/150')).toBeVisible();
  await caio.getByRole('button', { name: 'Enviar resposta' }).click();
  await expect(caio.getByRole('alert')).toHaveText(/no máximo 150 caracteres/);

  // A Ana responde: a contagem sobe em todas as telas, mas a resposta continua secreta.
  await answer(ana, SECRET);
  await expect(ana.getByText(`“${SECRET}”`)).toBeVisible();
  await expect(tv.getByText('1 de 3 já responderam')).toBeVisible();
  await expect(host.getByText('1 de 3 já responderam')).toBeVisible();
  await expect(bia.getByText('1 de 3 já responderam')).toBeVisible();
  for (const page of [tv, host, bia, caio]) {
    await expect(page.getByText(SECRET)).toHaveCount(0);
  }
  await ana.waitForTimeout(700);
  await ana.screenshot({ path: `${SCREENS}/07-celular-enviada.png`, fullPage: true });
  await tv.screenshot({ path: `${SCREENS}/08-tv-pergunta.png` });
  await host.screenshot({ path: `${SCREENS}/09-console-pergunta.png` });

  // A Bia começa a escrever, o celular recarrega, e o rascunho continua lá.
  await bia.getByLabel('Sua resposta', { exact: true }).fill('Roberto');
  await bia.reload();
  await expect(bia.getByLabel('Sua resposta', { exact: true })).toHaveValue('Roberto');
  await bia.getByRole('button', { name: 'Enviar resposta' }).click();
  await expect(bia.getByText('Resposta enviada!')).toBeVisible();

  // Quando o último responde, a próxima pergunta chega sozinha para todos.
  await caio.getByLabel('Sua resposta', { exact: true }).fill('Imposto de Renda');
  await caio.getByRole('button', { name: 'Enviar resposta' }).click();
  for (const page of [ana, bia, caio, tv, host]) {
    await expect(page.getByRole('heading', { name: Q2 })).toBeVisible();
  }
  await expect(caio.getByText(/foi encerrada antes de você enviar/)).toHaveCount(0);
  await expect(host.getByRole('button', { name: 'Encerrar respostas' })).toBeVisible();

  // Pergunta 2: a Ana responde, o Caio fica no rascunho e o administrador encerra.
  await answer(ana, 'Meia');
  await caio.getByLabel('Sua resposta', { exact: true }).fill('Ainda pensando');
  await host.getByRole('button', { name: 'Encerrar respostas' }).click();

  for (const page of [ana, bia, caio]) {
    await expect(page.getByRole('heading', { name: 'Respostas encerradas!' })).toBeVisible();
  }
  await expect(tv.getByRole('heading', { name: 'Respostas encerradas!' })).toBeVisible();
  await expect(host.getByRole('heading', { name: 'Respostas encerradas!' })).toBeVisible();
  await caio.waitForTimeout(700);
  await caio.screenshot({ path: `${SCREENS}/10-celular-encerrado.png`, fullPage: true });
});

test('a TV funciona num projetor 1280×720 e num notebook 1366×768', async ({ browser }) => {
  const { host, roomCode } = await createRoom(browser, [Q1]);
  const ana = await phone(browser);
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Azul');
  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect(host.getByRole('heading', { name: Q1 })).toBeVisible();

  const tv = await openTv(host, 1280, 720);
  await expect(tv.getByRole('heading', { name: Q1 })).toBeVisible();
  await expectNoHorizontalScroll(tv);
  await expectNoHorizontalScroll(host);
  await tv.waitForTimeout(700);
  await tv.screenshot({ path: `${SCREENS}/11-tv-projetor-1280.png` });
});
