import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createRoom, joinAs, openTv, phone } from './helpers';

const Q1 = 'Qual seria o pior nome possível para um cachorro?';

/**
 * Verificação automática de acessibilidade (axe). Falha com problemas
 * graves ou críticos: contraste, rótulos ausentes, botões sem nome, etc.
 */
async function expectAccessible(page: Page, screen: string): Promise<void> {
  // Espera as animações de entrada terminarem, para medir o contraste final.
  await page.waitForTimeout(900);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => ({
      regra: violation.id,
      problema: violation.help,
      onde: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
    }));
  expect.soft(serious, `Problemas de acessibilidade em: ${screen}`).toEqual([]);
}

test('as telas principais passam na verificação de acessibilidade', async ({ browser }) => {
  test.setTimeout(120_000);

  const home = await phone(browser);
  await home.goto('/');
  await expectAccessible(home, 'início no celular');

  const editor = await phone(browser);
  await editor.goto('/criar');
  await editor.getByLabel('Tempo para responder', { exact: true }).selectOption('Personalizado');
  await expectAccessible(editor, 'editor com tempo personalizado no celular');
  await editor.getByRole('button', { name: 'Importar sala' }).click();
  await expectAccessible(editor, 'janela de importar no celular');

  const { host, roomCode } = await createRoom(browser, [Q1]);
  await expectAccessible(host, 'console no lobby');

  const ana = await phone(browser);
  await ana.goto(`/entrar/${roomCode}`);
  await expectAccessible(ana, 'entrada no celular');
  await joinAs(ana, roomCode, 'Ana', 'Roxo', 'Coroa');
  await expectAccessible(ana, 'lobby no celular');
  await ana.getByRole('button', { name: 'Desenhar no quadro enquanto espera' }).click();
  await expectAccessible(ana, 'quadro de desenho no celular');
  await ana.getByRole('button', { name: 'Voltar à sala' }).click();
  await host.getByRole('button', { name: 'Editar perguntas' }).click();
  await expectAccessible(host, 'editor de perguntas do administrador');
  await host.getByRole('button', { name: 'Pronto' }).click();

  const bia = await phone(browser);
  await joinAs(bia, roomCode, 'Bia', 'Verde', 'Óculos');
  const tv = await openTv(host);
  await expectAccessible(tv, 'TV no lobby');

  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect(ana.getByRole('heading', { name: Q1 })).toBeVisible();
  // Medido depois da abertura da pergunta, com a tela já completa.
  await expect(ana.getByLabel('Sua resposta', { exact: true })).toBeEnabled();
  await expectAccessible(ana, 'resposta no celular');
  await expectAccessible(tv, 'pergunta na TV');
  await ana.getByLabel('Sua resposta', { exact: true }).fill('Imposto de Renda');
  await ana.getByRole('button', { name: 'Enviar resposta' }).click();
  await expectAccessible(tv, 'pergunta na TV');
  await expectAccessible(host, 'pergunta no console');

  await bia.getByLabel('Sua resposta', { exact: true }).fill('Wi-Fi da vizinha');
  await bia.getByRole('button', { name: 'Enviar resposta' }).click();
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await expect(ana.getByRole('heading', { name: 'Qual foi a melhor resposta?' })).toBeVisible();
  await expectAccessible(ana, 'votação no celular');
  await expectAccessible(tv, 'revelação na TV');

  await ana.getByRole('button', { name: /Wi-Fi da vizinha/ }).click();
  await ana.getByRole('button', { name: 'Confirmar voto' }).click();
  await bia.getByRole('button', { name: /Imposto de Renda/ }).click();
  await bia.getByRole('button', { name: 'Confirmar voto' }).click();
  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await expect(tv.getByText(/Campeões?!/)).toBeVisible({ timeout: 20_000 });
  await expectAccessible(tv, 'pódio na TV');

  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await expect(ana.getByRole('heading', { name: /lugar/ })).toBeVisible();
  await expectAccessible(ana, 'resultado no celular');
  await expectAccessible(tv, 'ranking na TV');
});
