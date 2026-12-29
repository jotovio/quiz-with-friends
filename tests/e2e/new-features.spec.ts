import { expect, test, type Page } from '@playwright/test';
import { createRoom, joinAs, phone } from './helpers';

/*
 * Funcionalidades da 1.8.0 pelo navegador: partida rápida, administrador que também joga,
 * regras que seguem as configurações, pacotes do banco e placar da noite.
 */

async function answer(page: Page, text: string): Promise<void> {
  await page.getByLabel('Sua resposta', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Enviar resposta' }).click();
}

async function vote(page: Page, text: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(text) }).click();
  await page.getByRole('button', { name: 'Confirmar voto' }).click();
}

test('partida rápida: modo e quantidade, perguntas do banco, e aviso quando faltam perguntas', async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Jogar agora' }).click();
  const dialog = page.getByRole('dialog', { name: 'Partida rápida' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('checkbox', { name: 'Incluir perguntas +18' })).not.toBeChecked();

  // Poucas perguntas no pacote escolhido: o aviso diz quantas há.
  await dialog.getByRole('radio', { name: 'Quem é Mais Provável?' }).check({ force: true });
  await dialog.getByText('Escolher pacotes (opcional)').click();
  await dialog.getByRole('button', { name: 'Família', exact: true }).click();
  await dialog.getByLabel('Quantidade de perguntas').fill('30');
  await dialog.getByRole('button', { name: /Jogar com 30/ }).click();
  await expect(dialog.getByText(/O banco tem só \d+ perguntas/)).toBeVisible();

  await dialog.getByLabel('Quantidade de perguntas').fill('5');
  await dialog.getByRole('button', { name: 'Jogar com 5 perguntas' }).click();
  const replace = dialog.getByRole('button', { name: 'Encerrar e criar esta' });
  await expect(
    replace.or(page.getByRole('heading', { name: 'Entrem pelo celular' })),
  ).toBeVisible();
  if (await replace.isVisible()) await replace.click();
  await expect(page).toHaveURL(/\/host$/);
  await expect(page.getByRole('list', { name: 'Resumo da sala' })).toContainText('5 situações');

  // As perguntas são do banco, só normais, do pacote escolhido.
  await page.getByRole('button', { name: 'Editar perguntas' }).click();
  const editor = page.getByRole('dialog', { name: 'Editar perguntas' });
  await expect(editor.getByText('Do banco · texto fixo')).toHaveCount(5);
  await expect(editor.getByText('+18', { exact: true })).toHaveCount(0);
});

test('administrador que também joga: link só no console, um jogador só, pontua e não lança tomates', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, roomCode } = await createRoom(browser, ['Qual seria o pior nome para um bar?'], {
    configure: async (page) => {
      await page.getByLabel('Eu também vou jogar', { exact: true }).check();
      await page.getByLabel('Permitir votar na própria resposta', { exact: true }).check();
    },
  });
  const card = host.getByTestId('cartao-administrador-jogador');
  await expect(card).toBeVisible();
  const link = await card
    .getByRole('link', { name: /Jogar neste computador/ })
    .getAttribute('href');
  expect(link).toContain(`/entrar/${roomCode}?adm=`);

  // As regras seguem a sala: votar na própria resposta está liberado.
  await host.getByRole('button', { name: /Entenda as regras/ }).click();
  await expect(host.getByRole('dialog', { name: 'Tradicional' })).toContainText(
    'Você também pode votar na sua própria resposta.',
  );
  await host.getByRole('button', { name: 'Entendi' }).click();

  const me = await phone(browser);
  await me.goto(new URL(link!).pathname + new URL(link!).search);
  await expect(me.getByTestId('entrada-administrador')).toBeVisible();
  await me.getByLabel('Seu apelido').fill('João');
  await me.getByRole('button', { name: 'Entrar no lobby' }).click();
  await expect(card.getByText('Você está na sala como')).toBeVisible();

  // O link comum não mostra nada de administrador.
  const ana = await phone(browser);
  await ana.goto(`/entrar/${roomCode}`);
  await expect(ana.getByTestId('entrada-administrador')).toHaveCount(0);
  await joinAs(ana, roomCode, 'Ana', 'Roxo', 'Coroa');
  const bia = await phone(browser);
  await joinAs(bia, roomCode, 'Bia', 'Verde', 'Óculos');
  await expect(host.getByText('3 de 12')).toBeVisible();

  await host.getByRole('button', { name: 'Começar partida' }).click();
  await answer(me, 'Bar do Chefe');
  await answer(ana, 'Boteco Sem Nome');
  await answer(bia, 'Bar Fechado');
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await vote(ana, 'Bar do Chefe');
  await vote(bia, 'Bar do Chefe');
  await vote(me, 'Boteco Sem Nome');
  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await host.getByRole('button', { name: 'Voltar ao pódio' }).click();

  // O administrador está no pódio (pontuou como os outros), mas não lança.
  await expect(
    me.getByText('Como administrador, você só assiste aos tomates voando.'),
  ).toBeVisible();
  await expect(me.getByRole('button', { name: /Lançar tomate/ })).toHaveCount(0);
  await expect(ana.getByRole('button', { name: /Lançar tomate em João/ })).toBeVisible();
});

test('placar da noite: duas partidas somadas, visível no lobby e zerado com confirmação', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { host, roomCode } = await createRoom(browser, ['Pior presente de amigo secreto?']);
  const ana = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo', 'Coroa');
  const bia = await phone(browser);
  await joinAs(bia, roomCode, 'Bia', 'Verde', 'Óculos');

  for (const round of [1, 2]) {
    await host.getByRole('button', { name: 'Começar partida' }).click();
    await answer(ana, `Meia ${round}`);
    await answer(bia, `Pedra ${round}`);
    await host.getByRole('button', { name: 'Começar a revelação' }).click();
    await vote(bia, `Meia ${round}`);
    await vote(ana, `Pedra ${round}`);
    await host.getByRole('button', { name: 'Ver o pódio' }).click();
    await host.getByRole('button', { name: 'Ver lista completa' }).click();
    if (round === 1) {
      await host.getByRole('button', { name: 'Jogar de novo' }).click();
      await expect(host.getByTestId('placar-da-noite-resumo')).toContainText('1 partida');
    }
  }
  await expect(host.getByTestId('placar-da-noite')).toContainText('2 partidas somadas');
  await ana.getByRole('tab', { name: 'Lista completa' }).click();
  await expect(ana.getByTestId('placar-da-noite')).toContainText('Ana (você)');

  await host.getByRole('button', { name: 'Placar da noite' }).click();
  await host
    .getByRole('dialog', { name: 'Placar da noite' })
    .getByRole('button', { name: 'Zerar placar' })
    .click();
  const confirm = host.getByRole('dialog', { name: 'Zerar o placar da noite?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Zerar placar' }).click();
  await expect(host.getByTestId('placar-da-noite')).toHaveCount(0);
  await host.getByRole('button', { name: 'Jogar de novo' }).click();
  await expect(host.getByTestId('placar-da-noite-resumo')).toHaveCount(0);
});
