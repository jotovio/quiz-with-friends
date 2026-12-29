import { expect, test, type Page } from '@playwright/test';
import { createRoom, joinAs, openTv, phone } from './helpers';

/*
 * Estabilidade: conexão que cai e volta, recarregar no meio da votação, entrada com a partida
 * em andamento, saída de um jogador e uma chuva de lançamentos no pódio. Em todas as páginas,
 * erros de console e exceções reprovam o teste, e nada pode ficar animando para sempre.
 */

function watch(page: Page, label: string, errors: string[]): void {
  page.on('console', (message) => {
    // Quando a rede do aparelho é cortada de propósito, o navegador avisa no console que a
    // conexão caiu: isso é esperado neste teste, e não um erro do jogo.
    if (message.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|WebSocket/.test(message.text())) {
      errors.push(`${label}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => errors.push(`${label}: ${error.message}`));
}

test('estabilidade: conexão caindo, recarregar, entrar e sair, e uma chuva de tomates', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const { host, roomCode } = await createRoom(browser, ['Qual o pior nome para um gato?']);
  watch(host, 'administrador', errors);
  const ana = await phone(browser);
  const bia = await phone(browser);
  const caio = await phone(browser);
  const duda = await phone(browser);
  for (const [page, label] of [
    [ana, 'Ana'],
    [bia, 'Bia'],
    [caio, 'Caio'],
    [duda, 'Duda'],
  ] as const) {
    watch(page, label, errors);
  }
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Coral');
  await joinAs(duda, roomCode, 'Duda', 'Menta');
  const tv = await openTv(host);
  watch(tv, 'TV', errors);

  // A Duda sai antes de começar: some do console e da TV.
  await duda.getByRole('button', { name: 'Sair da sala' }).click();
  const confirmLeave = duda.getByRole('button', { name: /^Sair/ }).last();
  if (await confirmLeave.isVisible()) await confirmLeave.click();
  await expect(tv.getByText('Duda', { exact: true })).toHaveCount(0, { timeout: 8_000 });

  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect(ana.getByLabel('Sua resposta', { exact: true })).toBeVisible({ timeout: 10_000 });

  // Quem tenta entrar com a partida em andamento recebe um aviso claro.
  const late = await phone(browser);
  watch(late, 'Atrasado', errors);
  await late.goto(`/entrar/${roomCode}`);
  await expect(late.getByText('A partida já começou')).toBeVisible();

  // A Bia perde a conexão no meio da pergunta e volta: a partida continua para ela.
  await bia.context().setOffline(true);
  await expect(host.getByText(/sem conexão/i).first()).toBeVisible({ timeout: 15_000 });
  await ana.getByLabel('Sua resposta', { exact: true }).fill('Bigode');
  await ana.getByRole('button', { name: 'Enviar resposta' }).click();
  // Sem rede, o celular avisa que perdeu a conexão.
  await expect(bia.getByText(/Reconectando|Sem conexão|Conectando/i).first()).toBeVisible({
    timeout: 15_000,
  });
  // Tentar enviar sem rede dá um aviso claro (e nada é guardado para depois).
  await bia.getByLabel('Sua resposta', { exact: true }).fill('Sem rede');
  await bia.getByRole('button', { name: 'Enviar resposta' }).click();
  await expect(bia.getByText('Sem conexão com o servidor. Espere reconectar')).toBeVisible();
  await bia.context().setOffline(false);
  await expect(bia.getByText('Conectado ao servidor')).toBeVisible({ timeout: 20_000 });
  await expect(host.getByText(/sem conexão/i)).toHaveCount(0, { timeout: 10_000 });
  await expect(bia.getByLabel('Sua resposta', { exact: true })).toBeVisible({ timeout: 15_000 });
  await bia.getByLabel('Sua resposta', { exact: true }).fill('Senhor Gato');
  await bia.getByRole('button', { name: 'Enviar resposta' }).click();
  await caio.getByLabel('Sua resposta', { exact: true }).fill('Pão');
  await caio.getByRole('button', { name: 'Enviar resposta' }).click();

  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await ana.getByRole('button', { name: /Senhor Gato/ }).click();
  await ana.getByRole('button', { name: 'Confirmar voto' }).click();
  // Recarregar depois de votar: o voto continua lá, e não dá para votar de novo.
  await ana.reload();
  await expect(ana.getByRole('button', { name: 'Confirmar voto' })).toHaveCount(0, {
    timeout: 10_000,
  });
  await expect(tv.getByText(/1 de 3 já votaram/)).toBeVisible();
  await bia.getByRole('button', { name: /Pão/ }).click();
  await bia.getByRole('button', { name: 'Confirmar voto' }).click();
  await caio.getByRole('button', { name: /Senhor Gato/ }).click();
  await caio.getByRole('button', { name: 'Confirmar voto' }).click();
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'A mais votada é de Bia, com 2 votos!',
  );

  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await host.getByRole('button', { name: 'Voltar ao pódio' }).click();
  const players = [ana, bia, caio];
  for (const page of players) {
    await expect(page.getByRole('button', { name: /^Lançar tomate em / }).first()).toBeVisible();
  }
  const baseline = await tv.evaluate(() => document.querySelectorAll('*').length);

  // Chuva de tomates: os três clicando o mais rápido possível por 3 segundos.
  const names = ['Ana', 'Bia', 'Caio'];
  await Promise.all(
    players.map(async (page, index) => {
      const until = Date.now() + 3_000;
      let turn = index;
      while (Date.now() < until) {
        const target = names[turn % 3]!;
        turn += 1;
        await page
          .getByRole('button', { name: `Lançar tomate em ${target}` })
          .click({ force: true });
        await page.waitForTimeout(60);
      }
    }),
  );
  // Bastante coisa voando, mas com limite.
  expect(await tv.locator('[data-throw-flight], [data-throw-impact]').count()).toBeLessThanOrEqual(
    24,
  );
  // Tudo termina sozinho: nenhuma animação ou mancha fica presa, e a página volta ao tamanho.
  for (const page of [tv, ...players]) {
    await expect(page.locator('[data-throw-flight], [data-throw-impact]')).toHaveCount(0, {
      timeout: 10_000,
    });
  }
  const after = await tv.evaluate(() => document.querySelectorAll('*').length);
  expect(Math.abs(after - baseline)).toBeLessThanOrEqual(5);
  // A tela continua respondendo depois da chuva.
  await ana.getByRole('button', { name: 'Lançar tomate em Bia' }).click();
  await expect(tv.getByTestId('aviso-de-lancamento')).toContainText('Ana jogou');

  expect(errors).toEqual([]);
});
