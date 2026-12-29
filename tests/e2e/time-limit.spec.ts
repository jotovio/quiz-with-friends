import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

const Q1 = 'Qual o pior lugar para tirar um cochilo?';
const Q2 = 'Qual seria o pior sabor de sorvete?';

test('tempo para responder: contagem em todas as telas e o servidor fecha a pergunta', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const host = await context.newPage();
  await host.goto('/criar');
  await host.getByLabel('Nome da sala', { exact: true }).fill('Churrasco do sábado');
  await host.getByLabel('Seu nome', { exact: true }).fill('João');
  await host.getByLabel('Tempo para responder', { exact: true }).selectOption('Personalizado');
  await host.getByLabel('Segundos por pergunta', { exact: true }).fill('5');
  await expect(host.getByText('De 10 a 600 segundos.')).toBeVisible();
  await host.getByLabel('Pergunta 1', { exact: true }).fill(Q1);
  await host.getByRole('button', { name: 'Nova pergunta', exact: true }).click();
  await host.getByLabel('Pergunta 2', { exact: true }).fill(Q2);
  await host.getByRole('button', { name: /Criar sala com/ }).click();
  await expect(host.getByRole('alert')).toHaveText('Confira o tempo para responder.');
  await host.getByLabel('Segundos por pergunta', { exact: true }).fill('10');
  await host.getByRole('button', { name: /Criar sala com/ }).click();
  const replace = host.getByRole('button', { name: 'Encerrar e criar esta' });
  await expect(
    replace.or(host.getByRole('heading', { name: 'Churrasco do sábado' })),
  ).toBeVisible();
  if (await replace.isVisible()) await replace.click();
  await expect(host).toHaveURL(/\/host$/);
  const roomCode = await host.evaluate(
    () => (JSON.parse(localStorage.getItem('qwf:host') ?? '{}') as { roomCode: string }).roomCode,
  );

  const ana = await phone(browser);
  const bia = await phone(browser, 360, 740);
  const caio = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Azul');
  await expect(
    host.getByRole('list', { name: 'Resumo da sala' }).getByText('10 s por pergunta'),
  ).toBeVisible();
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  // A contagem aparece na TV e nos celulares, partindo do mesmo prazo.
  for (const page of [tv, ana, bia]) {
    await expect(page.getByRole('timer')).toBeVisible();
  }
  const tvSeconds = Number(await tv.getByTestId('contagem').getAttribute('data-seconds'));
  expect(tvSeconds).toBeGreaterThan(5);
  expect(tvSeconds).toBeLessThanOrEqual(10);
  await expectNoHorizontalScroll(bia);
  await bia.screenshot({ path: `${SCREENS}/40-celular-contagem.png`, fullPage: true });

  // Recarregar não reinicia a contagem.
  await bia.reload();
  await expect(bia.getByRole('timer')).toBeVisible();
  const afterReload = Number(await bia.getByTestId('contagem').getAttribute('data-seconds'));
  expect(afterReload).toBeLessThanOrEqual(tvSeconds);

  await ana.getByLabel('Sua resposta', { exact: true }).fill('No meio da roda de samba');
  await ana.getByRole('button', { name: 'Enviar resposta' }).click();
  await expect(ana.getByText('Resposta enviada!')).toBeVisible();
  // O Caio fecha o celular (sem conexão); a Bia não responde.
  await caio.context().close();

  await expect(tv.getByTestId('contagem')).toHaveAttribute('data-seconds', /^[0-9]$/, {
    timeout: 15_000,
  });
  await tv.screenshot({ path: `${SCREENS}/41-tv-ultimos-segundos.png` });

  // Acabou o tempo: o servidor passa para a pergunta 2 sozinho.
  await expect(tv.getByRole('heading', { name: Q2 })).toBeVisible({ timeout: 15_000 });
  await expect(bia.getByRole('heading', { name: Q2 })).toBeVisible();

  // Na pergunta 2 ninguém responde; o administrador fecha na mão.
  await host.getByRole('button', { name: 'Encerrar respostas' }).click();
  await expect(host.getByRole('heading', { name: 'Respostas encerradas!' })).toBeVisible();
  await host.getByRole('button', { name: 'Começar a revelação' }).click();

  // A revelação separa quem ficou sem resposta por tempo e por conexão.
  const missing = tv.getByRole('list', { name: 'Sem resposta' });
  await expect(missing).toContainText('Tempo esgotado: Bia');
  await expect(missing).toContainText('Sem conexão: Caio');
  await expect(
    bia.getByText('Você ficou sem resposta nesta pergunta (tempo esgotado).'),
  ).toBeVisible();
  await tv.screenshot({ path: `${SCREENS}/42-tv-revelacao-sem-resposta.png` });
});
