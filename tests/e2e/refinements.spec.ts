import { expect, test, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

const RED = 'rgb(217, 58, 43)';
const GREEN = 'rgb(36, 119, 74)';

async function editor(page: Page, mode: string): Promise<void> {
  await page.goto(`/criar?modo=${mode}`);
  await page.evaluate(() => localStorage.removeItem('qwf:draft'));
  await page.reload();
}

test('Home: quatro quadrados iguais, alinhados, sem texto cortado, um botão de cada cor', async ({
  browser,
}) => {
  for (const [width, height, columns] of [
    [320, 640, 1],
    [390, 844, 1],
    [768, 1024, 1],
    [1024, 768, 2],
    [1366, 768, 2],
    [1920, 1080, 4],
    [2560, 1440, 4],
  ] as const) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto('/');
    const cards = page.locator('[data-testid^="modo-"]');
    await expect(cards).toHaveCount(4);
    const boxes = await cards.evaluateAll((items) =>
      items.map((item) => {
        const box = item.getBoundingClientRect();
        const title = item.querySelector('h3')!;
        const line = parseFloat(getComputedStyle(title).lineHeight);
        const buttons = item.querySelector('a')!.getBoundingClientRect();
        return {
          x: Math.round(box.x),
          y: Math.round(box.y),
          width: Math.round(box.width),
          height: Math.round(box.height),
          titleLines: Math.round(title.getBoundingClientRect().height / line),
          configureTop: Math.round(buttons.top - box.top),
          overflow:
            item.scrollHeight > item.clientHeight + 1 || item.scrollWidth > item.clientWidth + 1,
        };
      }),
    );
    const label = `${width}×${height}`;
    // Mesma largura e mesma altura nos quatro, e quadrados.
    expect(new Set(boxes.map((box) => box.width)).size, label).toBe(1);
    expect(new Set(boxes.map((box) => box.height)).size, label).toBe(1);
    if (width >= 390)
      expect(Math.abs(boxes[0]!.width - boxes[0]!.height), label).toBeLessThanOrEqual(1);
    // Colunas e linhas certas, com o mesmo espaço entre elas.
    const xs = [...new Set(boxes.map((box) => box.x))].sort((a, b) => a - b);
    const ys = [...new Set(boxes.map((box) => box.y))].sort((a, b) => a - b);
    expect(xs.length, label).toBe(columns);
    expect(ys.length, label).toBe(4 / columns);
    const gaps = xs.slice(1).map((x, index) => x - xs[index]! - boxes[0]!.width);
    // (arredondamento de subpixel: até 1 px de diferença)
    if (gaps.length > 0) {
      expect(Math.max(...gaps) - Math.min(...gaps), label).toBeLessThanOrEqual(1);
    }
    // O botão Configurar fica na mesma altura dentro de todos os cartões.
    expect(new Set(boxes.map((box) => box.configureTop)).size, label).toBe(1);
    for (const box of boxes) {
      expect(box.overflow, label).toBe(false);
      expect(box.titleLines, label).toBeLessThanOrEqual(2);
    }
    await expectNoHorizontalScroll(page);
    await page.screenshot({ path: `${SCREENS}/120-home-${width}.png`, fullPage: true });
    if (width === 1366) {
      const colors = await page
        .getByRole('link', { name: /^Configurar/ })
        .evaluateAll((links) => links.map((link) => getComputedStyle(link).backgroundColor));
      // Tradicional vermelho, Quem é Mais Provável? azul, Cartas roxo, Personalizado verde.
      expect(colors).toEqual([RED, 'rgb(47, 107, 194)', 'rgb(117, 72, 196)', GREEN]);
    }
    await page.close();
  }
});

test('Entenda as regras: guia organizado, botão Entendi verde e o fundo não rola', async ({
  browser,
}) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 390, height: 700 },
  ]) {
    const page = await browser.newPage({ viewport });
    await page.goto('/');
    // Quando as fontes chegam, os textos mudam de altura e o navegador reajusta a rolagem. A
    // referência só vale depois disso.
    await expect(page.getByRole('button', { name: 'Jogar agora' })).toBeVisible();
    await page.evaluate(() =>
      Promise.all(
        ['Gochi Hand', 'Patrick Hand'].map((font) => document.fonts.load(`20px "${font}"`)),
      ),
    );
    await page.evaluate(() => window.scrollTo(0, 400));
    // O clique do teste rola o botão para dentro da tela, se preciso: a posição de referência
    // é a de depois disso, a mesma em que a janela abre.
    const rules = page.getByRole('button', { name: /Entenda as regras do modo Tradicional/ });
    await rules.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(300);

    await rules.click();
    const dialog = page.getByRole('dialog', { name: 'Tradicional' });
    await expect(dialog).toBeVisible();
    // Todos os textos continuam: abertura, as quatro etapas e as três observações.
    // Só as regras: a abertura e as quatro etapas, sem a seção "Bom saber".
    await expect(dialog).toContainText('a turma vota na melhor resposta');
    await expect(dialog.getByRole('listitem')).toHaveCount(4);
    await expect(dialog).toContainText(
      'Por padrão, não vale votar na própria resposta; o administrador pode liberar.',
    );
    await expect(dialog.getByRole('heading', { name: 'Como funciona' })).toBeVisible();
    await expect(dialog.getByText('Bom saber')).toHaveCount(0);
    const understood = dialog.getByRole('button', { name: 'Entendi' });
    expect(await understood.evaluate((button) => getComputedStyle(button).backgroundColor)).toBe(
      GREEN,
    );

    // A roda do mouse sobre o fundo escuro não mexe a página; dentro da janela, ela rola.
    await page.mouse.move(5, viewport.height / 2);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => document.body.style.position)).toBe('fixed');
    const inner = dialog.locator('div.overflow-y-auto');
    const box = (await inner.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => inner.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await page.screenshot({ path: `${SCREENS}/121-regras-${viewport.width}.png` });

    // Ao fechar, a página volta exatamente para onde estava e rola de novo.
    await understood.click();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => document.body.style.position)).toBe('');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before);

    // Várias janelas em sequência (fechando pelo X e pelo Esc): nada fica travado.
    for (const name of ['Quem é Mais Provável?', 'Cartas Sem Filtro', 'Personalizado']) {
      await page
        .getByRole('button', {
          name: new RegExp(`Entenda as regras do modo ${name.replace('?', '\\?')}`),
        })
        .click();
      const next = page.getByRole('dialog', { name });
      await expect(next).toBeVisible();
      if (name === 'Cartas Sem Filtro') await page.keyboard.press('Escape');
      else await next.getByRole('button', { name: 'Fechar janela' }).click();
      await expect(next).toBeHidden();
    }
    expect(await page.evaluate(() => document.body.style.position)).toBe('');
    await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(before);
    await page.close();
  }
});

test('configurações: em grupos, todas com o "i" discreto, e a explicação não sai da tela', async ({
  browser,
}) => {
  for (const viewport of [
    { width: 1366, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({ viewport });
    await editor(page, 'cartas-sem-filtro');
    for (const group of ['Sala', 'Respostas', 'Votação', 'Cartas de resposta']) {
      await expect(page.getByRole('region', { name: group })).toBeVisible();
    }
    // Cada opção da sala tem o seu "i".
    const options = [
      'Nome da sala',
      'Seu nome',
      'Eu também vou jogar',
      'Máximo de jogadores',
      'Tempo para responder',
      'Avançar sozinho quando todos responderem',
      'Deixar trocar a carta antes de fechar a pergunta',
      'Votação anônima',
      'Permitir votar na própria resposta',
      'Reiniciar cartas de resposta a cada pergunta',
      'Quantas vezes cada jogador pode reiniciar a mão',
      'Quantidade desejada',
      'Ordem das perguntas',
    ];
    for (const option of options) {
      await expect(page.getByLabel(option, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('group', { name: /Quando votar/ })).toBeVisible();
    await expect(page.getByRole('group', { name: /Modalidade das cartas/ })).toBeVisible();
    // Um "i" para cada opção, e mais os das escolhas: quando votar, modalidade, pacotes e tema.
    const tips = page.locator('[data-info-tip]');
    await expect(tips).toHaveCount(options.length + 4);
    // Discreto: o "i" é pequeno, sem competir com o nome da opção.
    for (const box of await tips.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().width),
    )) {
      expect(box).toBeLessThanOrEqual(26);
    }

    // Toque no "i" mais à direita: a explicação abre inteira dentro da tela.
    await page.getByRole('button', { name: 'Como funciona a votação anônima' }).click();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toHaveText(
      'Oculta a identidade de quem já votou: as telas mostram só quantos votaram.',
    );
    const box = (await tooltip.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({
      path: `${SCREENS}/122-configuracoes-${viewport.width}.png`,
      fullPage: true,
    });
    await expectNoHorizontalScroll(page);
    await page.close();
  }
});

test('trocar de modo: sem perguntas troca direto; com perguntas, só depois de confirmar', async ({
  browser,
}) => {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  await editor(page, 'tradicional');
  const modes = page.getByRole('group', { name: 'Modo de jogo' });
  const question = page.getByLabel('Pergunta 1', { exact: true });

  // Sem perguntas: troca na hora, sem aviso.
  await modes.getByText('Cartas Sem Filtro', { exact: true }).click();
  await expect(page).toHaveURL(/modo=cartas-sem-filtro/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await modes.getByText('Tradicional', { exact: true }).click();
  await expect(page).toHaveURL(/modo=tradicional/);

  await question.fill('Qual seria o pior presente de aniversário?');
  await page.getByLabel('Nome da sala', { exact: true }).fill('Sala de teste');
  const confirm = page.getByRole('dialog', { name: 'Deseja realmente mudar o modo de jogo?' });

  // Cancelar mantém tudo como estava.
  await modes.getByText('Quem é Mais Provável?', { exact: true }).click();
  await expect(confirm).toContainText('as perguntas atuais serão removidas da montagem da sala');
  await page.screenshot({ path: `${SCREENS}/123-trocar-modo.png` });
  await confirm.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page).toHaveURL(/modo=tradicional/);
  await expect(question).toHaveValue('Qual seria o pior presente de aniversário?');

  // Fechar pelo X também não muda nada.
  await modes.getByText('Personalizado', { exact: true }).click();
  await confirm.getByRole('button', { name: 'Fechar janela' }).click();
  await expect(page).toHaveURL(/modo=tradicional/);
  await expect(question).toHaveValue('Qual seria o pior presente de aniversário?');

  // Confirmar: modo novo, lista recomeçada, as outras configurações continuam.
  await modes.getByText('Quem é Mais Provável?', { exact: true }).click();
  await confirm.getByRole('button', { name: 'Mudar de modo' }).click();
  await expect(page).toHaveURL(/modo=quem-e-mais-provavel/);
  await expect(page.getByTestId('pergunta-do-editor')).toHaveCount(1);
  await expect(page.getByLabel('Pergunta 1', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Nome da sala', { exact: true })).toHaveValue('Sala de teste');

  // Voltando para a tela inicial e escolhendo outro modo com perguntas no rascunho: o aviso
  // aparece também, e cancelar deixa o modo do rascunho.
  await page.getByLabel('Pergunta 1', { exact: true }).fill('Quem dormiria no cinema?');
  await page.goto('/criar?modo=tradicional');
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page).toHaveURL(/modo=quem-e-mais-provavel/);
  await expect(page.getByLabel('Pergunta 1', { exact: true })).toHaveValue(
    'Quem dormiria no cinema?',
  );
});

test('quantidade desejada: completar, diminuir, aumentar e diminuir abaixo das perguntas escritas', async ({
  browser,
}) => {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  await editor(page, 'tradicional');
  const rows = page.getByTestId('pergunta-do-editor');
  const target = page.getByRole('spinbutton', { name: 'Quantidade desejada' });
  const setTarget = async (value: string) => {
    await target.fill(value);
    await target.press('Enter');
  };
  await page.getByLabel('Pergunta 1', { exact: true }).fill('Minha primeira?');
  await page.getByRole('button', { name: 'Nova pergunta', exact: true }).click();
  await page.getByLabel('Pergunta 2', { exact: true }).fill('Minha segunda?');

  // 10 desejadas, completadas pelo banco.
  await setTarget('10');
  await page.getByRole('button', { name: 'Completar com o banco' }).click();
  await page
    .getByRole('dialog', { name: 'Completar perguntas com o banco' })
    .getByRole('button', { name: 'Completar com 8' })
    .click();
  await expect(rows).toHaveCount(10);
  await expect(page.getByText('10 de 10 desejadas')).toBeVisible();
  // Na meta, não dá para adicionar mais nada.
  await expect(page.getByRole('button', { name: 'Nova pergunta', exact: true })).toBeDisabled();

  // Diminuir para 5: saem as do banco, as escritas à mão ficam.
  await setTarget('5');
  await expect(rows).toHaveCount(5);
  await expect(page.getByText('5 de 5 desejadas')).toBeVisible();
  await expect(page.getByLabel('Pergunta 1', { exact: true })).toHaveValue('Minha primeira?');
  await expect(page.getByLabel('Pergunta 2', { exact: true })).toHaveValue('Minha segunda?');
  await expect(page.getByRole('status').filter({ hasText: 'saíram da lista' })).toBeVisible();

  // Aumentar para 8 não inventa perguntas; completar de novo não repete nenhuma.
  await setTarget('8');
  await expect(rows).toHaveCount(5);
  await page.getByRole('button', { name: 'Completar com o banco' }).click();
  await page
    .getByRole('dialog', { name: 'Completar perguntas com o banco' })
    .getByRole('button', { name: 'Completar com 3' })
    .click();
  await expect(rows).toHaveCount(8);
  const texts = await page
    .locator('textarea[id^="pergunta-"]')
    .evaluateAll((items) => items.map((item) => (item as HTMLTextAreaElement).value));
  expect(new Set(texts).size).toBe(8);

  // Diminuir para 1 tiraria uma pergunta escrita à mão: pede confirmação.
  await setTarget('1');
  const confirm = page.getByRole('dialog', { name: 'Diminuir para 1 pergunta?' });
  await expect(confirm).toContainText('Minha segunda?');
  await confirm.getByRole('button', { name: 'Cancelar' }).click();
  await expect(rows).toHaveCount(8);
  await expect(target).toHaveValue('8');
  await setTarget('1');
  await confirm.getByRole('button', { name: 'Ajustar a lista' }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.getByLabel('Pergunta 1', { exact: true })).toHaveValue('Minha primeira?');
  await expect(page.getByRole('button', { name: 'Criar sala com 1 pergunta' })).toBeVisible();
});

test('perguntas do banco: texto travado, mas sobem, descem e saem; as escritas continuam editáveis', async ({
  browser,
}) => {
  const { host } = await createRoom(browser, ['Minha pergunta?'], {
    configure: async (page) => {
      await page.getByRole('button', { name: 'Banco de perguntas' }).click();
      const bank = page.getByRole('dialog', { name: 'Banco de perguntas' });
      await bank
        .getByRole('button', { name: /^Adicionar: / })
        .first()
        .click();
      await bank
        .getByRole('button', { name: /^Adicionar: / })
        .first()
        .click();
      await bank.getByRole('button', { name: 'Pronto' }).click();
      const banked = page.getByLabel('Pergunta 2', { exact: true });
      const original = await banked.inputValue();
      // Tentar digitar não muda nada.
      await banked.click();
      await page.keyboard.type(' mais texto');
      await page.keyboard.press('Backspace');
      await expect(banked).toHaveValue(original);
      await expect(page.getByLabel('Classificação da pergunta 2', { exact: true })).toHaveCount(0);
      // Mudar de lugar e apagar continuam valendo.
      await page.getByRole('button', { name: 'Subir a pergunta 2' }).click();
      await expect(page.getByLabel('Pergunta 1', { exact: true })).toHaveValue(original);
      await page.getByRole('button', { name: 'Apagar a pergunta 3' }).click();
      await expect(page.getByTestId('pergunta-do-editor')).toHaveCount(2);
      // A pergunta escrita à mão continua editável.
      await page.getByLabel('Pergunta 2', { exact: true }).fill('Minha pergunta, editada?');
    },
  });

  // No lobby: a do banco não tem "Editar"; a escrita tem.
  await host.getByRole('button', { name: 'Editar perguntas' }).click();
  const lobby = host.getByRole('dialog', { name: 'Editar perguntas' });
  const items = lobby.getByRole('listitem');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0).getByText('Do banco · texto fixo')).toBeVisible();
  await expect(items.nth(0).getByRole('button', { name: 'Editar' })).toHaveCount(0);
  await expect(items.nth(1).getByRole('button', { name: 'Editar' })).toBeVisible();
  await lobby.getByRole('button', { name: 'Descer a pergunta 1' }).click();
  await expect(items.nth(1).getByText('Do banco · texto fixo')).toBeVisible();
});

test('votação anônima: ninguém vê quem já votou, só quantos, e o resultado sai normal', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, roomCode } = await createRoom(browser, ['Qual seria o pior nome para um gato?'], {
    configure: async (page) => {
      await page.getByLabel('Votação anônima', { exact: true }).check();
    },
  });
  await expect(host.getByText('Votação anônima', { exact: true })).toBeVisible();
  const ana = await phone(browser);
  const bia = await phone(browser);
  const caio = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  await joinAs(caio, roomCode, 'Caio', 'Coral');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();
  for (const [page, text] of [
    [ana, 'Bigode'],
    [bia, 'Senhor Gato'],
    [caio, 'Pão'],
  ] as const) {
    await page.getByLabel('Sua resposta', { exact: true }).fill(text);
    await page.getByRole('button', { name: 'Enviar resposta' }).click();
  }
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await ana.getByRole('button', { name: /Senhor Gato/ }).click();
  await ana.getByRole('button', { name: 'Confirmar voto' }).click();

  for (const page of [tv, host, bia]) {
    await expect(page.getByText(/1 de 3 já votaram/)).toBeVisible();
    await expect(page.getByText('Votação anônima: só a contagem aparece')).toBeVisible();
    // Nenhum avatar diz quem já votou.
    await expect(page.getByRole('img', { name: /já votou/ })).toHaveCount(0);
    await expect(page.getByRole('img', { name: /ainda não votou/ })).toHaveCount(0);
  }
  await tv.screenshot({ path: `${SCREENS}/124-tv-votacao-anonima.png` });
  await bia.getByRole('button', { name: /Pão/ }).click();
  await bia.getByRole('button', { name: 'Confirmar voto' }).click();
  await caio.getByRole('button', { name: /Senhor Gato/ }).click();
  await caio.getByRole('button', { name: 'Confirmar voto' }).click();
  // A contagem e o resultado continuam iguais aos de uma votação comum.
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'A mais votada é de Bia, com 2 votos!',
  );
});
