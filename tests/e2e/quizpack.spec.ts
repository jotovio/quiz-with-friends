import { readFile } from 'node:fs/promises';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

const MULTILINE = 'Complete a frase:\n"Eu nunca..."';
const SPACED = '  Espaços   no começo e no fim  ';
const ACCENTS = 'Qual é a pior comida de São João? 🌽🎉';

async function editor(browser: Browser, width = 1366, height = 768): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  const page = await context.newPage();
  await page.goto('/criar');
  return page;
}

async function chooseFile(page: Page, name: string, content: string): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Selecionar arquivo|Escolher outro arquivo/ }).click();
  await (
    await chooser
  ).setFiles({
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(content, 'utf8'),
  });
}

test('exportar a sala e importar de novo devolve tudo igual, mesmo com o arquivo renomeado', async ({
  browser,
}) => {
  const source = await editor(browser);
  await source.getByLabel('Nome da sala', { exact: true }).fill('Churrasco do sábado');
  await source.getByLabel('Seu nome', { exact: true }).fill('João');
  await source.getByLabel('Máximo de jogadores', { exact: true }).fill('7');
  await source
    .getByLabel('Deixar trocar a resposta antes de fechar a pergunta', { exact: true })
    .check();
  const typed = [MULTILINE, SPACED, ACCENTS];
  for (const [index, question] of typed.entries()) {
    if (index > 0) await source.getByRole('button', { name: 'Nova pergunta', exact: true }).click();
    await source.getByLabel(`Pergunta ${index + 1}`, { exact: true }).fill(question);
  }
  // Exportar não existe mais no editor: só depois que a sala é criada.
  await expect(source.getByRole('button', { name: 'Exportar sala' })).toHaveCount(0);
  await source.getByRole('button', { name: /Criar sala com/ }).click();
  const replace = source.getByRole('button', { name: 'Encerrar e criar esta' });
  await expect(
    replace.or(source.getByRole('navigation', { name: 'Controles do administrador' })),
  ).toBeVisible();
  if (await replace.isVisible()) await replace.click();
  await expect(source).toHaveURL(/\/host$/);
  // O servidor só tira os espaços das pontas; o resto do texto fica como foi escrito.
  const questions = [MULTILINE, SPACED.trim(), ACCENTS];

  await source.getByRole('button', { name: 'Exportar sala' }).click();
  const dialog = source.getByRole('dialog', { name: 'Exportar configuração da sala' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('3 perguntas')).toBeVisible();
  await expectNoHorizontalScroll(source);
  await source.screenshot({ path: `${SCREENS}/30-exportar-sala.png`, animations: 'disabled' });

  const downloadPromise = source.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Confirmar exportação' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('churrasco-do-sabado.quizpack');
  await expect(dialog).toBeHidden();
  await expect(source.getByText(/Configuração exportada no arquivo/)).toBeVisible();

  const content = await readFile((await download.path())!, 'utf8');
  const document = JSON.parse(content) as {
    format: string;
    version: number;
    room: {
      mode: string;
      questions: { order: number; text: string; kind: string; rating: string }[];
    };
  };
  expect(document.format).toBe('quizpack');
  expect(document.version).toBe(7);
  expect(document.room.questions.every((q) => q.kind === 'write' && q.rating === 'normal')).toBe(
    true,
  );
  expect(document.room.mode).toBe('classic');
  expect(document.room.questions.map((question) => question.text)).toEqual(questions);

  // Outro computador, com algo já escrito no editor, importa o arquivo renomeado para backup.json.
  const target = await editor(browser, 390, 844);
  await target.getByLabel('Nome da sala', { exact: true }).fill('Sala antiga');
  await target.getByLabel('Pergunta 1', { exact: true }).fill('Pergunta antiga');
  await target.getByRole('button', { name: 'Importar sala' }).click();
  const importDialog = target.getByRole('dialog', { name: 'Importar configuração da sala' });
  await expect(importDialog).toBeVisible();
  await chooseFile(target, 'backup.json', content);

  await expect(importDialog.getByTestId('resumo-configuracao')).toContainText(
    'Churrasco do sábado',
  );
  await expect(importDialog.getByRole('alert')).toHaveText(/serão\s+substituídos/);
  await expectNoHorizontalScroll(target);
  await target.screenshot({ path: `${SCREENS}/31-importar-previa-celular.png` });
  // Até confirmar, nada muda no editor.
  await expect(target.getByLabel('Nome da sala', { exact: true })).toHaveValue('Sala antiga');

  await importDialog.getByRole('button', { name: 'Substituir e importar' }).click();
  await expect(importDialog).toBeHidden();
  await expect(target.getByText(/importada com 3 perguntas/)).toBeVisible();
  await expect(target).toHaveURL(/\/criar(\?modo=tradicional)?$/);
  await expect(target.getByLabel('Nome da sala', { exact: true })).toHaveValue(
    'Churrasco do sábado',
  );
  await expect(target.getByLabel('Seu nome', { exact: true })).toHaveValue('João');
  await expect(target.getByLabel('Máximo de jogadores', { exact: true })).toHaveValue('7');
  await expect(
    target.getByLabel('Deixar trocar a resposta antes de fechar a pergunta', { exact: true }),
  ).toBeChecked();
  await expect(
    target.getByLabel('Avançar sozinho quando todos responderem', { exact: true }),
  ).not.toBeChecked();
  for (const [index, question] of questions.entries()) {
    await expect(target.getByLabel(`Pergunta ${index + 1}`, { exact: true })).toHaveValue(question);
  }
});

test('arquivos inválidos ou maliciosos são recusados e o editor continua intacto', async ({
  browser,
}) => {
  const page = await editor(browser);
  await page.getByLabel('Nome da sala', { exact: true }).fill('Minha sala');
  await page.getByLabel('Pergunta 1', { exact: true }).fill('Minha pergunta');

  const valid = {
    format: 'quizpack',
    version: 1,
    metadata: {
      application: 'QuizWithFriends',
      appVersion: '1.0.0',
      exportedAt: '2026-12-18T10:00:00.000Z',
    },
    room: {
      name: 'Invasão',
      hostName: 'X',
      settings: { maxPlayers: 4, autoAdvance: true, allowEditAnswer: false },
      questions: [{ order: 1, text: '<img src=x onerror="window.hacked=1">' }],
    },
  };
  const attempts: [string, string, RegExp][] = [
    ['quebrado.quizpack', '{"format": "quizpack", ', /corrompido/],
    [
      'prototipo.quizpack',
      JSON.stringify(valid).replace('"room":{', '"room":{"__proto__":{"admin":true},'),
      /não permitido/,
    ],
    ['extra.quizpack', JSON.stringify({ ...valid, script: 'alert(1)' }), /não reconhece/],
    ['futuro.quizpack', JSON.stringify({ ...valid, version: 9 }), /versão mais nova/],
    ['imagem.png', '\u0089PNG\r\n\u001a\n', /corrompido/],
  ];

  await page.getByRole('button', { name: 'Importar sala' }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar configuração da sala' });
  for (const [name, content, message] of attempts) {
    await chooseFile(page, name, content);
    await expect(dialog.getByRole('alert')).toHaveText(message);
  }
  await page.screenshot({ path: `${SCREENS}/32-importar-erro.png` });
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByLabel('Nome da sala', { exact: true })).toHaveValue('Minha sala');
  await expect(page.getByLabel('Pergunta 1', { exact: true })).toHaveValue('Minha pergunta');
  await expect(page).toHaveURL(/\/criar$/);

  // HTML no texto da pergunta é mostrado como texto, nunca executado.
  await page.getByRole('button', { name: 'Importar sala' }).click();
  await chooseFile(page, 'html.quizpack', JSON.stringify(valid));
  await expect(dialog.getByText('<img src=x onerror="window.hacked=1">')).toBeVisible();
  await dialog.getByRole('button', { name: 'Substituir e importar' }).click();
  expect(await page.evaluate(() => (window as { hacked?: number }).hacked)).toBeUndefined();
  expect(await page.evaluate(() => ({}) as Record<string, unknown>)).not.toHaveProperty('admin');
});

test('quebras de linha aparecem na TV e a exportação sai com as perguntas editadas', async ({
  browser,
}) => {
  const { host, roomCode } = await createRoom(browser, [
    MULTILINE,
    'Pergunta que vai sumir?',
    'Terceira?',
  ]);

  // O administrador edita, apaga, adiciona e reordena pelo botão "Editar perguntas".
  await host.getByRole('button', { name: 'Editar perguntas' }).click();
  const editor = host.getByRole('dialog', { name: 'Editar perguntas' });
  await expect(editor).toBeVisible();
  await host.screenshot({ path: `${SCREENS}/34-editar-perguntas.png`, animations: 'disabled' });
  await editor.getByRole('button', { name: 'Apagar a pergunta 2' }).click();
  await expect(editor.getByText('Pergunta que vai sumir?')).toHaveCount(0);
  await editor.getByRole('button', { name: 'Editar' }).nth(1).click();
  await editor.getByLabel('Texto da pergunta 2', { exact: true }).fill('Terceira, agora editada?');
  await editor.getByRole('button', { name: 'Salvar' }).click();
  await expect(editor.getByText('2. Terceira, agora editada?')).toBeVisible();
  await editor.getByLabel('Nova pergunta', { exact: true }).fill('Novinha?');
  await editor.getByRole('button', { name: 'Adicionar' }).click();
  await expect(editor.getByText('3. Novinha?')).toBeVisible();
  await editor.getByRole('button', { name: 'Subir a pergunta 3' }).click();
  await expect(editor.getByText('2. Novinha?')).toBeVisible();
  await editor.getByRole('button', { name: 'Pronto' }).click();

  const downloadPromise = host.waitForEvent('download');
  await host.getByRole('button', { name: 'Exportar sala' }).click();
  await host.getByRole('button', { name: 'Confirmar exportação' }).click();
  const download = await downloadPromise;
  const document = JSON.parse(await readFile((await download.path())!, 'utf8')) as {
    room: { questions: { text: string }[] };
  };
  expect(document.room.questions.map((question) => question.text)).toEqual([
    MULTILINE,
    'Novinha?',
    'Terceira, agora editada?',
  ]);

  const ana = await phone(browser);
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  const heading = tv.getByRole('heading', { level: 2 }).filter({ hasText: 'Complete a frase:' });
  await expect(heading).toBeVisible();
  expect(await heading.innerText()).toBe(MULTILINE);
  const phoneHeading = ana.getByRole('heading').filter({ hasText: 'Complete a frase:' });
  expect(await phoneHeading.innerText()).toBe(MULTILINE);
  await tv.screenshot({ path: `${SCREENS}/33-tv-pergunta-com-quebra.png` });
});
