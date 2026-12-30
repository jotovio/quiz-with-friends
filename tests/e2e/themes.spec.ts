import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

/*
 * Os quatro temas numa partida de verdade: o administrador escolhe o tema, e o console, a TV e
 * os celulares (inclusive quem entra depois) mostram o mesmo. Em cada tela, o axe confere o
 * contraste e os outros problemas graves; as capturas ficam em test-results/telas/temas.
 */

const THEMES = [
  ['notebook', 'Caderno'],
  ['chalkboard', 'Quadro-negro'],
  ['kraft', 'Papel Kraft'],
  ['blueprint', 'Planta Azul'],
] as const;

const Q1 = 'Qual seria o pior nome possível para um cachorro?';
const Q2 = 'Qual é o pior presente de amigo secreto?';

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

const themeOf = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);

/** Espera a abertura da pergunta terminar (o texto aparece aos poucos durante ela). */
async function introDone(page: Page): Promise<void> {
  await expect(page.locator('[data-intro="playing"]')).toHaveCount(0, { timeout: 10_000 });
}

async function vote(page: Page, answer: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(answer) }).click();
  await page.getByRole('button', { name: 'Confirmar voto' }).click();
}

for (const [theme, label] of THEMES) {
  test(`tema ${label}: o mesmo tema em todas as telas, com contraste nos papéis e no fundo`, async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const shots = `${SCREENS}/temas/${theme}`;

    const { host, roomCode } = await createRoom(browser, [Q1, Q2], {
      configure: async (page) => {
        const option = page.getByRole('radio', { name: new RegExp(label) });
        await option.check({ force: true });
        await expect(option).toBeChecked();
        // A página de criação já mostra o tema escolhido.
        expect(await themeOf(page)).toBe(theme);
        await page.screenshot({ path: `${shots}/01-criar.png`, fullPage: true });
        await expectAccessible(page, `criar sala (${label})`);
      },
    });
    expect(await themeOf(host)).toBe(theme);
    await expectAccessible(host, `console no lobby (${label})`);

    const tv = await openTv(host);
    await expect.poll(() => themeOf(tv)).toBe(theme);

    const ana = await phone(browser);
    await ana.goto(`/entrar/${roomCode}`);
    await expect.poll(() => themeOf(ana)).toBe(theme);
    await expectAccessible(ana, `entrada no celular (${label})`);
    await joinAs(ana, roomCode, 'Ana', 'Roxo', 'Coroa');
    const bia = await phone(browser, 360, 740);
    await joinAs(bia, roomCode, 'Bia', 'Verde', 'Óculos');
    await expect(tv.getByText('Bia')).toBeVisible();
    await expectAccessible(ana, `lobby no celular (${label})`);
    await expectAccessible(tv, `lobby na TV (${label})`);
    await tv.screenshot({ path: `${shots}/02-tv-lobby.png` });
    await ana.screenshot({ path: `${shots}/03-celular-lobby.png`, fullPage: true });

    // Regras abertas (janela): papel claro sobre qualquer fundo.
    await ana.getByRole('button', { name: /Entenda as regras/ }).click();
    await expectAccessible(ana, `regras no celular (${label})`);
    await ana.getByRole('button', { name: 'Entendi' }).click();

    await host.getByRole('button', { name: 'Começar partida' }).click();
    await expect(ana.getByRole('heading', { name: Q1 })).toBeVisible();
    await introDone(tv);
    await introDone(ana);
    await expectAccessible(ana, `pergunta no celular (${label})`);
    await expectAccessible(tv, `pergunta na TV (${label})`);
    await tv.screenshot({ path: `${shots}/04-tv-pergunta.png` });
    await ana.screenshot({ path: `${shots}/05-celular-pergunta.png`, fullPage: true });
    await expectNoHorizontalScroll(ana);

    // Quem chega agora também recebe o tema da sala.
    const caio = await phone(browser);
    await caio.goto(`/entrar/${roomCode}`);
    await expect.poll(() => themeOf(caio)).toBe(theme);
    await expect(caio.getByTestId('entrada-no-meio')).toBeVisible();
    await caio.getByLabel('Seu apelido').fill('Caio');
    await caio.getByRole('button', { name: 'Entrar na sala' }).click();
    await expect(caio.getByTestId('espera-proxima-rodada')).toBeVisible();
    await expectAccessible(caio, `espera da próxima rodada (${label})`);
    await caio.screenshot({ path: `${shots}/06-celular-espera.png`, fullPage: true });

    for (const [page, text] of [
      [ana, 'Totó'],
      [bia, 'Rex'],
    ] as const) {
      await page.getByLabel('Sua resposta').fill(text);
      await page.getByRole('button', { name: 'Enviar resposta' }).click();
    }
    // A pergunta 2 abre: o Caio entra nela.
    await expect(caio.getByRole('heading', { name: Q2 })).toBeVisible();
    for (const [page, text] of [
      [ana, 'Meia'],
      [bia, 'Pedra'],
      [caio, 'Cheguei'],
    ] as const) {
      await page.getByLabel('Sua resposta').fill(text);
      await page.getByRole('button', { name: 'Enviar resposta' }).click();
    }

    await host.getByRole('button', { name: 'Começar a revelação' }).click();
    await expect(ana.getByRole('heading', { name: 'Qual foi a melhor resposta?' })).toBeVisible();
    await expectAccessible(ana, `votação no celular (${label})`);
    await expectAccessible(tv, `votação na TV (${label})`);
    await tv.screenshot({ path: `${shots}/07-tv-votacao.png` });
    await ana.screenshot({ path: `${shots}/08-celular-votacao.png`, fullPage: true });

    // O Caio entrou depois da pergunta 1: não vota nela, e a votação fecha sem esperar por ele.
    await expect(caio.getByTestId('nota-da-revelacao')).toHaveText(
      'Você entrou depois desta pergunta. Seu voto vale a partir da pergunta 2.',
    );
    await expect(caio.getByRole('button', { name: 'Confirmar voto' })).toHaveCount(0);
    await expectAccessible(caio, `votação sem voto no celular (${label})`);
    await caio.screenshot({ path: `${shots}/08-celular-sem-voto.png`, fullPage: true });
    await vote(bia, 'Totó');
    await vote(ana, 'Rex');
    await expect(tv.getByTestId('resultado-da-pergunta')).toBeVisible();
    await host.getByRole('button', { name: 'Próxima pergunta' }).click();
    // Na pergunta 2 ele já vota, e o voto dele desempata a favor da Ana.
    await vote(caio, 'Meia');
    await host.getByRole('button', { name: 'Encerrar votação' }).click();
    await host.getByRole('button', { name: 'Ver o pódio' }).click();
    await expect(tv.getByText('Campeão!')).toBeVisible({ timeout: 25_000 });
    await tv.waitForTimeout(800);
    await expectAccessible(tv, `pódio na TV (${label})`);
    await tv.screenshot({ path: `${shots}/09-tv-podio.png` });

    await host.getByRole('button', { name: 'Ver lista completa' }).click();
    await expect(tv.getByRole('heading', { name: 'Ranking final' })).toBeVisible();
    await expectAccessible(tv, `lista e placar da noite na TV (${label})`);
    await expectAccessible(ana, `resultado no celular (${label})`);
    await tv.screenshot({ path: `${shots}/10-tv-lista.png`, fullPage: true });
    await ana.screenshot({ path: `${shots}/11-celular-resultado.png`, fullPage: true });

    for (const page of [host, tv, ana, bia, caio]) expect(await themeOf(page)).toBe(theme);
  });
}
