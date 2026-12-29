import { expect, type Browser, type Page } from '@playwright/test';

export const SCREENS = 'test-results/telas';
export const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

/** Um "celular": contexto separado, como se fosse outro aparelho. */
export async function phone(browser: Browser, width = 390, height = 844): Promise<Page> {
  const context = await browser.newContext({ ...PHONE, viewport: { width, height } });
  return context.newPage();
}

/** A página não pode ter rolagem horizontal: tudo precisa caber na largura da tela. */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

/** Cria a sala pelo formulário e devolve a página do console e o código. */
export interface RoomOptions {
  /** Modo pelo endereço: tradicional, quem-e-mais-provavel ou cartas-sem-filtro. */
  mode?: string;
  /** Ajustes extras no formulário antes de criar a sala. */
  configure?: (host: Page) => Promise<void>;
}

export async function createRoom(
  browser: Browser,
  questions: string[],
  options: RoomOptions = {},
): Promise<{ host: Page; roomCode: string }> {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const host = await context.newPage();
  await host.goto(options.mode ? `/criar?modo=${options.mode}` : '/criar');
  await host.getByLabel('Nome da sala', { exact: true }).fill('Churrasco do sábado');
  await host.getByLabel('Seu nome', { exact: true }).fill('João');
  // Começa desmarcado; os testes de partida usam o avanço automático.
  const autoAdvance = host.getByLabel('Avançar sozinho quando todos responderem', { exact: true });
  await expect(autoAdvance).not.toBeChecked();
  await autoAdvance.check();
  for (const [index, question] of questions.entries()) {
    if (index > 0) await host.getByRole('button', { name: 'Nova pergunta', exact: true }).click();
    await host.getByLabel(`Pergunta ${index + 1}`, { exact: true }).fill(question);
  }
  await options.configure?.(host);
  await host.getByRole('button', { name: /Criar sala com/ }).click();
  // Os testes dividem o mesmo servidor: se sobrou a sala de um teste anterior, ela é substituída.
  const replace = host.getByRole('button', { name: 'Encerrar e criar esta' });
  await expect(
    replace.or(host.getByRole('heading', { name: 'Churrasco do sábado' })),
  ).toBeVisible();
  if (await replace.isVisible()) await replace.click();
  await expect(host).toHaveURL(/\/host$/);
  const roomCode = await host.evaluate(
    () => (JSON.parse(localStorage.getItem('qwf:host') ?? '{}') as { roomCode: string }).roomCode,
  );
  return { host, roomCode };
}

export async function joinAs(
  page: Page,
  roomCode: string,
  name: string,
  color = 'Laranja',
  accessory = 'Sem acessório',
): Promise<void> {
  await page.goto(`/entrar/${roomCode}`);
  await expect(page.getByRole('heading', { name: 'Quem é você?' })).toBeVisible();
  await page.getByRole('button', { name: color, exact: true }).click();
  await page.getByRole('button', { name: accessory, exact: true }).click();
  await page.getByLabel('Seu apelido', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Entrar no lobby' }).click();
  await expect(page).toHaveURL(new RegExp(`/sala/${roomCode}$`));
}

/** Abre a tela da TV pelo botão do console. */
export async function openTv(host: Page, width = 1920, height = 1080): Promise<Page> {
  const popupPromise = host.waitForEvent('popup');
  await host.getByRole('button', { name: 'Abrir tela da TV' }).click();
  const tv = await popupPromise;
  await tv.setViewportSize({ width, height });
  return tv;
}
