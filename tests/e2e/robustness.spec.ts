import { expect, test, type Page } from '@playwright/test';
import { createRoom, joinAs, openTv, phone } from './helpers';

const Q1 = 'Qual seria o pior nome possível para um cachorro?';

async function answer(page: Page, text: string): Promise<void> {
  await page.getByLabel('Sua resposta', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Enviar resposta' }).click();
}

test('recarregar a página em cada fase não perde nada', async ({ browser }) => {
  test.setTimeout(90_000);
  const { host, roomCode } = await createRoom(browser, [Q1]);
  const ana = await phone(browser);
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  // Respostas: a Ana responde e recarrega; a resposta enviada continua lá.
  await answer(ana, 'Imposto de Renda');
  await expect(ana.getByText('Resposta enviada!')).toBeVisible();
  await ana.reload();
  await expect(ana.getByText('“Imposto de Renda”')).toBeVisible();

  // A TV recarrega e volta para a mesma pergunta, com a mesma contagem.
  await tv.reload();
  await expect(tv.getByRole('heading', { name: Q1 })).toBeVisible();
  await expect(tv.getByText('1 de 2 já responderam')).toBeVisible();

  // O console recarrega depois das respostas e continua de onde parou.
  await answer(bia, 'Wi-Fi da vizinha');
  await expect(host.getByRole('heading', { name: 'Respostas encerradas!' })).toBeVisible();
  await host.reload();
  await expect(host.getByRole('button', { name: 'Começar a revelação' })).toBeVisible();
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();

  // Votação: a Ana recarrega antes de votar e ainda consegue votar.
  await ana.reload();
  await expect(ana.getByRole('heading', { name: 'Qual foi a melhor resposta?' })).toBeVisible();
  await ana.getByRole('button', { name: /Wi-Fi da vizinha/ }).click();
  await ana.getByRole('button', { name: 'Confirmar voto' }).click();
  await expect(ana.getByRole('heading', { name: 'Voto registrado!' })).toBeVisible();
  await ana.reload();
  await expect(ana.getByText('Você votou em: “Wi-Fi da vizinha”')).toBeVisible();

  // O administrador fecha o console no meio da votação.
  const hostContext = host.context();
  await host.close();
  await expect(ana.getByText(/João saiu por um instante/)).toBeVisible();
  await expect(tv.getByText(/João está sem conexão/)).toBeVisible();

  // A votação continua sem ele e fecha sozinha quando todos votam.
  await bia.getByRole('button', { name: /Imposto de Renda/ }).click();
  await bia.getByRole('button', { name: 'Confirmar voto' }).click();
  await expect(bia.getByRole('heading', { name: 'Votação encerrada!' })).toBeVisible();

  // Ele reabre o console e retoma exatamente dali.
  const hostAgain = await hostContext.newPage();
  await hostAgain.goto('/host');
  await expect(hostAgain.getByRole('button', { name: 'Ver o pódio' })).toBeVisible();
  await expect(ana.getByText(/João saiu por um instante/)).toHaveCount(0);
  await hostAgain.getByRole('button', { name: 'Ver o pódio' }).click();
  await hostAgain.getByRole('button', { name: 'Ver lista completa' }).click();

  // Resultado: recarregar o celular mostra o mesmo resultado.
  await expect(ana.getByRole('heading', { name: '1º lugar' })).toBeVisible();
  await ana.reload();
  await expect(ana.getByRole('heading', { name: '1º lugar' })).toBeVisible();
});

test('jogador que perde a conexão aparece marcado e volta para a fase certa', async ({
  browser,
}) => {
  const { host, roomCode } = await createRoom(browser, [Q1]);
  const ana = await phone(browser);
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Azul');
  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect(bia.getByRole('heading', { name: Q1 })).toBeVisible();

  // O celular da Bia "morre" (aba fechada): o console mostra quem está travando a rodada.
  const biaContext = bia.context();
  await bia.close();
  await answer(ana, 'Imposto de Renda');
  await expect(host.getByText('sem conexão')).toBeVisible();

  // O administrador não espera e encerra; a Bia volta e cai na fase certa.
  await host.getByRole('button', { name: 'Encerrar respostas' }).click();
  const biaAgain = await biaContext.newPage();
  await biaAgain.goto(`/sala/${roomCode}`);
  await expect(biaAgain.getByRole('heading', { name: 'Respostas encerradas!' })).toBeVisible();
});

test('sala encerrada mostra aviso claro e link antigo não prende ninguém', async ({ browser }) => {
  const { host, roomCode } = await createRoom(browser, [Q1]);
  const ana = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');

  await host.getByRole('button', { name: 'Encerrar sala' }).click();
  await host.getByRole('button', { name: 'Sim, encerrar' }).click();
  await expect(ana.getByRole('heading', { name: 'A sala foi encerrada' })).toBeVisible();

  // Um link antigo, depois de a sala acabar, não deixa ninguém preso.
  await ana.goto(`/sala/${roomCode}`);
  await expect(ana).toHaveURL(new RegExp(`/entrar/${roomCode}$`));
  await expect(ana.getByRole('heading', { name: 'Sala não encontrada' })).toBeVisible();
});
