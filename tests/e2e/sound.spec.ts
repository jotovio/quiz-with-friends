import { expect, test, type Page } from '@playwright/test';
import { joinAs, openTv, phone, SCREENS } from './helpers';

type LogEntry = { sound: string; at: number };

async function soundLog(page: Page): Promise<LogEntry[]> {
  return page.evaluate(() =>
    (window as unknown as { __qwfAudioLog: () => LogEntry[] }).__qwfAudioLog(),
  );
}

const count = (log: LogEntry[], sound: string) => log.filter((item) => item.sound === sound).length;

test('sons: a TV é o alto-falante da sala, os celulares tocam só os próprios sons', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const host = await context.newPage();
  await host.goto('/criar');
  await host.getByLabel('Nome da sala', { exact: true }).fill('Churrasco do sábado');
  await host.getByLabel('Seu nome', { exact: true }).fill('João');
  await host.getByLabel('Tempo para responder', { exact: true }).selectOption('Personalizado');
  await host.getByLabel('Segundos por pergunta', { exact: true }).fill('10');
  await host.getByLabel('Pergunta 1', { exact: true }).fill('Qual o pior presente?');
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
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Verde');

  // A TV abre sem som: o navegador exige um toque. Ela mostra o botão para ativar.
  const tv = await openTv(host);
  const activate = tv.getByRole('button', { name: 'Ativar som' });
  await expect(activate).toBeVisible();
  await activate.click();
  await expect(tv.getByRole('button', { name: 'Som ligado' })).toBeVisible();
  await tv.getByLabel('Volume', { exact: true }).fill('60');

  await host.getByRole('button', { name: 'Começar partida' }).click();
  await expect.poll(async () => count(await soundLog(tv), 'questionStart')).toBe(1);

  // Recarregar a TV no meio da pergunta não toca a abertura de novo (nem no console,
  // que vira alto-falante enquanto a TV está fora).
  await tv.reload();
  await tv.getByRole('button', { name: 'Ativar som' }).waitFor();
  // Clique de verdade com o mouse: durante a abertura animada, a checagem automática
  // do Playwright às vezes acha que outro elemento está por cima.
  const box = await tv.getByRole('button', { name: 'Ativar som' }).boundingBox();
  await tv.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await expect(tv.getByRole('button', { name: 'Som ligado' })).toBeVisible();
  await ana.getByLabel('Sua resposta', { exact: true }).fill('Meia furada');
  await ana.getByRole('button', { name: 'Enviar resposta' }).click();
  await expect.poll(async () => count(await soundLog(ana), 'answerSent')).toBe(1);

  // Contagem só na TV: um tic por segundo dos 10 aos 6, dois por segundo nos últimos 5.
  await expect(tv.getByRole('heading', { name: 'Respostas encerradas!' })).toBeVisible({
    timeout: 20_000,
  });
  const tvLog = await soundLog(tv);
  expect(count(tvLog, 'questionStart')).toBe(0);
  expect(count(tvLog, 'tick')).toBeGreaterThanOrEqual(3);
  expect(count(tvLog, 'tick')).toBeLessThanOrEqual(5);
  expect(count(tvLog, 'tickUrgent')).toBeGreaterThanOrEqual(8);
  expect(count(tvLog, 'tickUrgent')).toBeLessThanOrEqual(10);

  // Com a TV aberta, o console fica em silêncio; os celulares não tocam a contagem.
  const hostLog = await soundLog(host);
  expect(hostLog.filter((item) => item.sound.startsWith('tick'))).toHaveLength(0);
  expect(count(hostLog, 'questionStart')).toBe(0);
  expect((await soundLog(bia)).filter((item) => item.sound.startsWith('tick'))).toHaveLength(0);

  // Voto confirmado toca no celular de quem votou.
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await bia.getByRole('button', { name: /Meia furada/ }).click();
  await bia.getByRole('button', { name: 'Confirmar voto' }).click();
  await expect.poll(async () => count(await soundLog(bia), 'voteConfirmed')).toBe(1);

  // No mudo, nada toca.
  await ana.getByRole('button', { name: 'Som ligado' }).click();
  await expect(ana.getByRole('button', { name: 'Som desligado' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await tv.screenshot({ path: `${SCREENS}/60-tv-controle-de-som.png` });
});
