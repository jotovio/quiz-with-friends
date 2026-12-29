import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { createRoom, joinAs, openTv, SCREENS } from './helpers';

/*
 * Telas em tamanhos diferentes: celular pequeno, celular grande, tablet, notebook, monitor e
 * TV. Em cada tela da partida, confere de forma automática: sem rolagem lateral, nada saindo
 * da tela, áreas de toque de pelo menos 44 × 44 px nos aparelhos de toque, texto de pelo
 * menos 14 px e nenhum problema grave de acessibilidade (axe).
 */

interface Problem {
  screen: string;
  issue: string;
}

const TOUCH = { isMobile: true, hasTouch: true };

async function device(browser: Browser, width: number, height: number, touch: boolean) {
  const context = await browser.newContext({
    viewport: { width, height },
    ...(touch ? TOUCH : {}),
  });
  return context.newPage();
}

/** Confere uma tela e anota o que estiver fora do padrão. */
async function inspect(
  page: Page,
  screen: string,
  problems: Problem[],
  options: { touch: boolean; axe?: boolean },
): Promise<void> {
  await page.waitForTimeout(400);
  // Espera as animações de entrada (as que terminam) acabarem, para medir as cores finais.
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
          .map((animation) => animation.finished.catch(() => undefined)),
      ),
      new Promise((resolve) => setTimeout(resolve, 4_000)),
    ]),
  );
  const found = await page.evaluate((touch) => {
    const issues: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > window.innerWidth + 1) {
      issues.push(`rolagem lateral de ${root.scrollWidth - window.innerWidth}px`);
    }
    const visible = (element: Element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return (
        style.visibility !== 'hidden' &&
        style.display !== 'none' &&
        Number(style.opacity) > 0.05 &&
        box.width > 0 &&
        box.height > 0 &&
        !element.closest('[aria-hidden="true"], .sr-only, [inert]')
      );
    };
    const controls = document.querySelectorAll<HTMLElement>(
      'button, a[href], input:not([type=hidden]), select, textarea, [role=tab]',
    );
    for (const control of controls) {
      if (!visible(control)) continue;
      const box = control.getBoundingClientRect();
      const name =
        control.getAttribute('aria-label') ?? control.textContent?.trim().slice(0, 30) ?? '';
      if (box.right > window.innerWidth + 1 || box.left < -1) {
        issues.push(`controle saindo da tela: "${name}"`);
      }
      // O "i" das opções tem uma área de toque maior que o desenho (pseudo-elemento).
      const extended = control.hasAttribute('data-info-tip');
      const isCheck =
        control instanceof HTMLInputElement &&
        (control.type === 'checkbox' || control.type === 'radio');
      if (touch && !extended && !isCheck && (box.width < 44 || box.height < 44)) {
        // Campos e botões que fazem parte de um rótulo maior contam o rótulo como área.
        const label = control.closest('label');
        const area = label?.getBoundingClientRect() ?? box;
        if (area.height < 44 && area.width < 44) {
          issues.push(
            `área de toque pequena (${Math.round(box.width)}×${Math.round(box.height)}): "${name}"`,
          );
        } else if (area.height < 40) {
          issues.push(`área de toque baixa (${Math.round(area.height)}px): "${name}"`);
        }
      }
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const small = new Set<string>();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      const parent = node.parentElement;
      if (!text || !parent || !visible(parent)) continue;
      const size = parseFloat(getComputedStyle(parent).fontSize);
      if (size < 14) small.add(`${text.slice(0, 24)} (${size}px)`);
    }
    for (const item of [...small].slice(0, 5)) issues.push(`texto pequeno: ${item}`);
    return issues;
  }, options.touch);
  for (const issue of found) problems.push({ screen, issue });
  if (options.axe !== false) {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    for (const violation of results.violations) {
      if (violation.impact !== 'serious' && violation.impact !== 'critical') continue;
      problems.push({
        screen,
        issue: `acessibilidade (${violation.id}): ${violation.nodes
          .slice(0, 2)
          .map(
            (node) =>
              `${node.target.join(' ')} — ${(node.failureSummary ?? '').split('\n').slice(-1)[0]}`,
          )
          .join(', ')}`,
      });
    }
  }
}

test('telas da partida em seis tamanhos: sem rolagem lateral, toque, texto e acessibilidade', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const problems: Problem[] = [];

  // Tela inicial e criação da sala em todos os tamanhos.
  for (const [label, width, height, touch] of [
    ['celular-pequeno', 320, 568, true],
    ['celular-grande', 430, 932, true],
    ['tablet', 820, 1180, true],
    ['notebook', 1366, 768, false],
    ['monitor', 2560, 1440, false],
    ['tv', 1920, 1080, false],
  ] as const) {
    const page = await device(browser, width, height, touch);
    await page.goto('/');
    await inspect(page, `início ${label}`, problems, { touch });
    await page.screenshot({ path: `${SCREENS}/140-inicio-${label}.png`, fullPage: true });
    await page.goto('/criar?modo=personalizado');
    await inspect(page, `criar sala ${label}`, problems, { touch });
    await page.screenshot({ path: `${SCREENS}/141-criar-${label}.png`, fullPage: true });
    await page
      .getByRole('button', { name: /Entenda as regras/ })
      .first()
      .click();
    await inspect(page, `regras ${label}`, problems, { touch });
    await page.keyboard.press('Escape');
    await page.close();
  }

  // Uma partida com três aparelhos de toque de tamanhos diferentes, notebook e TV.
  const { host, roomCode } = await createRoom(browser, ['Qual seria o pior nome para um bar?']);
  const small = await device(browser, 320, 568, true);
  const large = await device(browser, 430, 932, true);
  const tablet = await device(browser, 820, 1180, true);
  const players = [
    ['celular-pequeno', small],
    ['celular-grande', large],
    ['tablet', tablet],
  ] as const;
  await joinAs(small, roomCode, 'Ana', 'Roxo');
  await joinAs(large, roomCode, 'Bia', 'Verde');
  await joinAs(tablet, roomCode, 'Caio', 'Coral');
  const tv = await openTv(host);
  const all = async (screen: string) => {
    for (const [label, page] of players)
      await inspect(page, `${screen} ${label}`, problems, { touch: true });
    await inspect(tv, `${screen} tv`, problems, { touch: false });
    await inspect(host, `${screen} administrador`, problems, { touch: false });
    for (const [label, page] of players) {
      await page.screenshot({
        path: `${SCREENS}/142-${screen.replace(/ /g, '-')}-${label}.png`,
        fullPage: true,
      });
    }
  };
  await all('lobby');
  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect(small.getByLabel('Sua resposta', { exact: true })).toBeVisible({ timeout: 10_000 });
  await all('pergunta');
  for (const [index, [, page]] of players.entries()) {
    await page
      .getByLabel('Sua resposta', { exact: true })
      .fill(['Bar do Zé', 'Copo Sujo', 'Fiado'][index]!);
    await page.getByRole('button', { name: 'Enviar resposta' }).click();
  }
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await expect(small.getByRole('button', { name: 'Confirmar voto' })).toBeVisible();
  await all('votacao');
  await small.getByRole('button', { name: /Copo Sujo/ }).click();
  await small.getByRole('button', { name: 'Confirmar voto' }).click();
  await large.getByRole('button', { name: /Fiado/ }).click();
  await large.getByRole('button', { name: 'Confirmar voto' }).click();
  await tablet.getByRole('button', { name: /Copo Sujo/ }).click();
  await tablet.getByRole('button', { name: 'Confirmar voto' }).click();
  await expect(tv.getByTestId('resultado-da-pergunta')).toBeVisible();
  await all('resultado');
  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await host.getByRole('button', { name: 'Voltar ao pódio' }).click();
  await expect(small.getByRole('button', { name: /^Lançar tomate em / }).first()).toBeVisible();
  await all('podio');
  for (const [, page] of players) await page.getByRole('tab', { name: 'Lista completa' }).click();
  await all('lista');

  // Teclado: a tela inicial é navegável e o foco aparece; as regras abrem e fecham sem mouse.
  const keyboard = await device(browser, 1366, 768, false);
  await keyboard.goto('/');
  // Espera a ligação com o servidor (a tela inicial se arruma quando ela chega).
  await expect(keyboard.getByText('Conectado ao servidor')).toBeVisible();
  let focusedRules = false;
  for (let step = 0; step < 12 && !focusedRules; step += 1) {
    await keyboard.keyboard.press('Tab');
    const focused = await keyboard.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      const style = element ? getComputedStyle(element) : null;
      return {
        tag: element?.outerHTML.slice(0, 80) ?? '',
        text: element?.textContent ?? '',
        outline: style
          ? style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
          : false,
      };
    });
    if (!focused.outline) {
      problems.push({
        screen: 'teclado',
        issue: `foco sem contorno em "${focused.tag} ${focused.text.slice(0, 30)}"`,
      });
    }
    focusedRules = focused.text.includes('Entenda as regras');
  }
  expect(focusedRules).toBe(true);
  await keyboard.keyboard.press('Enter');
  await expect(keyboard.getByRole('dialog', { name: 'Tradicional' })).toBeVisible();
  await keyboard.keyboard.press('Escape');
  await expect(keyboard.getByRole('dialog', { name: 'Tradicional' })).toBeHidden();
  // O foco volta para o botão que abriu as regras.
  expect(await keyboard.evaluate(() => document.activeElement?.textContent ?? '')).toContain(
    'Entenda as regras',
  );

  if (problems.length > 0) console.log('PROBLEMAS', JSON.stringify(problems, null, 1));
  expect(problems).toEqual([]);
});
