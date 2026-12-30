import { expect, test, type Page } from '@playwright/test';
import { createRoom, expectNoHorizontalScroll, joinAs, openTv, phone, SCREENS } from './helpers';

const Q1 = 'Qual seria o pior nome possível para um cachorro?';
const Q2 = 'Qual o pior presente de Natal?';

async function answer(page: Page, text: string): Promise<void> {
  await page.getByLabel('Sua resposta', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Enviar resposta' }).click();
}

/** Vota numa resposta. O último a votar já cai em "Votação encerrada!". */
async function vote(page: Page, answerText: string, last = false): Promise<void> {
  await page.getByRole('button', { name: new RegExp(answerText) }).click();
  await page.getByRole('button', { name: 'Confirmar voto' }).click();
  const heading = last ? 'Votação encerrada!' : 'Voto registrado!';
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
}

test('rever a pergunta anterior segura a partida, que segue sozinha depois da volta', async ({
  browser,
}) => {
  const Q3 = 'O que não pode faltar numa festa?';
  const { host, roomCode } = await createRoom(browser, [Q1, Q2, Q3]);
  const ana = await phone(browser);
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo');
  await joinAs(bia, roomCode, 'Bia', 'Verde');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();
  for (const question of [Q1, Q2, Q3]) {
    for (const page of [ana, bia]) {
      await expect(page.getByRole('heading', { name: question })).toBeVisible();
      await answer(page, 'Qualquer coisa');
    }
  }
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await host.getByRole('button', { name: 'Encerrar votação' }).click();
  await host.getByRole('button', { name: 'Próxima pergunta' }).click();
  await host.getByRole('button', { name: 'Encerrar votação' }).click();

  // Na revisão, passa mais que o tempo do destaque e a TV continua na pergunta 1.
  await host.getByRole('button', { name: '← Anterior' }).click();
  await expect(tv.getByText('Revendo uma pergunta anterior')).toBeVisible();
  await tv.waitForTimeout(6_000);
  await expect(tv.getByText('Revendo uma pergunta anterior')).toBeVisible();
  await expect(tv.getByRole('heading', { name: Q1 })).toBeVisible();

  // De volta à pergunta 2, o resultado ainda aparece; depois a partida segue sozinha.
  await host.getByRole('button', { name: 'Seguinte →' }).click();
  await expect(tv.getByRole('heading', { name: Q2 })).toBeVisible();
  await tv.waitForTimeout(2_000);
  await expect(tv.getByRole('heading', { name: Q2 })).toBeVisible();
  await expect(tv.getByRole('heading', { name: Q3 })).toBeVisible({ timeout: 8_000 });
});

test('partida completa: respostas, revelação, votação, pódio, ranking e jogar de novo', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, roomCode } = await createRoom(browser, [Q1, Q2]);
  const ana = await phone(browser);
  const bia = await phone(browser, 360, 740);
  const caio = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo', 'Coroa');
  await joinAs(bia, roomCode, 'Bia', 'Verde', 'Óculos');
  await joinAs(caio, roomCode, 'Caio', 'Vermelho', 'Chapéu');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  // Respostas: na 1ª todos respondem; na 2ª o Caio fica sem responder.
  await answer(ana, 'Imposto de Renda');
  await answer(bia, 'Wi-Fi da vizinha');
  await answer(caio, 'Roberto');
  await expect(ana.getByRole('heading', { name: Q2 })).toBeVisible();
  await answer(ana, 'Meia de Natal usada');
  await answer(bia, 'Uma pedra embrulhada');
  await host.getByRole('button', { name: 'Encerrar respostas' }).click();

  // Revelação da 1ª pergunta: as respostas chegam com autor e com a votação já aberta.
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(tv.getByText('Wi-Fi da vizinha')).toBeVisible();
  await expect(tv.getByText('Imposto de Renda')).toBeVisible();
  await expect(tv.getByText(/Votação aberta! Qual foi a melhor resposta\?/)).toBeVisible();
  await expect(caio.getByRole('heading', { name: 'Qual foi a melhor resposta?' })).toBeVisible();
  await expect(caio.getByText('Roberto')).toBeVisible();
  await tv.waitForTimeout(800);
  await tv.screenshot({ path: `${SCREENS}/12-tv-revelacao.png` });

  // Votação: a própria resposta não é um botão; depois de confirmar, não dá para trocar.
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await expect(ana.getByRole('heading', { name: 'Qual foi a melhor resposta?' })).toBeVisible();
  await expect(ana.getByRole('button', { name: /Imposto de Renda/ })).toHaveCount(0);
  await expect(ana.getByRole('button', { name: 'Confirmar voto' })).toBeDisabled();
  await expectNoHorizontalScroll(bia);
  await ana.getByRole('button', { name: /Wi-Fi da vizinha/ }).click();
  await ana.waitForTimeout(400);
  await ana.screenshot({ path: `${SCREENS}/13-celular-votacao.png`, fullPage: true });
  await ana.getByRole('button', { name: 'Confirmar voto' }).click();
  await expect(ana.getByRole('heading', { name: 'Voto registrado!' })).toBeVisible();
  await expect(ana.getByText('Você votou em: “Wi-Fi da vizinha”')).toBeVisible();
  await expect(tv.getByText(/1 de 3 já votaram/)).toBeVisible();
  await ana.screenshot({ path: `${SCREENS}/14-celular-voto-registrado.png`, fullPage: true });
  await host.screenshot({ path: `${SCREENS}/15-console-votacao.png` });

  await vote(bia, 'Roberto');
  await vote(caio, 'Wi-Fi da vizinha', true);
  // Todos votaram: a votação fecha sozinha, o vencedor ganha destaque e os pontos continuam
  // escondidos (só os votos da pergunta aparecem).
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'A mais votada é de Bia, com 2 votos!',
  );
  await expect(tv.locator('[data-highlight="winner"]')).toContainText('Wi-Fi da vizinha');
  await expect(tv.locator('[data-highlight="dim"]')).toHaveCount(2);
  await expect(ana.getByRole('heading', { name: 'Votação encerrada!' })).toBeVisible();
  await expect(tv.getByText(/\d+ pontos?$/)).toHaveCount(0);
  await tv.screenshot({ path: `${SCREENS}/12b-tv-destaque-vencedor.png` });

  // Depois do destaque (alguns segundos), a partida segue sozinha para a 2ª pergunta.
  // O Caio não respondeu, mas vota. Com a votação aberta, todos ficam na mesma pergunta;
  // depois do resultado, o administrador revê a anterior.
  await expect(tv.getByRole('heading', { name: Q2 })).toBeVisible({ timeout: 8_000 });
  await expect(tv.getByRole('list', { name: 'Sem resposta' })).toHaveText('Não respondeu: Caio');
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();
  await expect(host.getByRole('button', { name: '← Anterior' })).toHaveCount(0);
  await vote(caio, 'Meia de Natal usada');
  await vote(ana, 'Uma pedra embrulhada');
  await vote(bia, 'Meia de Natal usada', true);

  await host.getByRole('button', { name: '← Anterior' }).click();
  await expect(tv.getByText('Revendo uma pergunta anterior')).toBeVisible();
  await expect(tv.getByRole('heading', { name: Q1 })).toBeVisible();
  await host.screenshot({ path: `${SCREENS}/16-console-revendo.png` });
  await host.getByRole('button', { name: 'Seguinte →' }).click();
  await expect(tv.getByRole('heading', { name: Q2 })).toBeVisible();

  // Pódio: Bia 23 + 10 = 33 pontos, Ana 0 + 23 = 23, Caio 10 + 0 = 10. O campeão aparece por último.
  await host.getByRole('button', { name: 'Ver o pódio' }).click();
  // Durante a apresentação, o celular acompanha o pódio da TV, ainda sem tomates.
  await expect(ana.getByRole('heading', { name: 'Pódio' })).toBeVisible();
  await expect(ana.getByRole('button', { name: 'Lançar tomate' })).toHaveCount(0);
  await expect(tv.getByText('Campeão!')).toBeVisible({ timeout: 20_000 });
  await expect(tv.getByText('Bia', { exact: true })).toBeVisible();
  await tv.waitForTimeout(600);
  await tv.screenshot({ path: `${SCREENS}/17-tv-podio.png` });

  // Ranking completo e resultado individual no celular.
  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  await expect(tv.getByRole('heading', { name: 'Ranking final' })).toBeVisible();
  await expect(bia.getByRole('heading', { name: '1º lugar' })).toBeVisible();
  await expect(bia.getByText('33 pontos').first()).toBeVisible();
  await expect(caio.getByText('10 pontos').first()).toBeVisible();
  await expect(bia.getByText('“Wi-Fi da vizinha”')).toBeVisible();
  await expect(caio.getByRole('heading', { name: '3º lugar' })).toBeVisible();
  await expect(caio.getByText('Respostas enviadas').locator('..')).toContainText('1de 2');
  await expectNoHorizontalScroll(bia);
  await tv.waitForTimeout(800);
  await tv.screenshot({ path: `${SCREENS}/18-tv-ranking.png` });
  await bia.screenshot({ path: `${SCREENS}/19-celular-resultado.png`, fullPage: true });

  // Rever votação: só o administrador, pergunta por pergunta, sem mudar nada.
  for (const page of [ana, tv]) {
    await expect(page.getByRole('button', { name: 'Rever votação' })).toHaveCount(0);
  }
  await host.getByRole('button', { name: 'Rever votação' }).click();
  const review = host.getByRole('dialog', { name: 'Rever votação' });
  await expect(review.getByTestId('revisao-resultado')).toHaveText(
    'A mais votada é de Bia, com 2 votos!',
  );
  await expect(review.getByText('Wi-Fi da vizinha')).toBeVisible();
  await review.getByRole('button', { name: 'Seguinte →' }).click();
  await expect(review.getByText(Q2)).toBeVisible();
  await expect(review.getByTestId('revisao-resultado')).toHaveText(
    'A mais votada é de Ana, com 2 votos!',
  );
  await expect(review.getByText('Sem resposta: Caio')).toBeVisible();
  await host.screenshot({ path: `${SCREENS}/19b-console-rever-votacao.png` });
  await review.getByRole('button', { name: '← Anterior' }).click();
  await expect(review.getByText(Q1)).toBeVisible();
  await review.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(review).toBeHidden();

  // Jogar de novo: todos voltam ao lobby, sem precisar entrar outra vez.
  await host.getByRole('button', { name: 'Jogar de novo' }).click();
  for (const page of [ana, bia, caio]) {
    await expect(page.getByText(/Aguardando João começar a partida/)).toBeVisible();
  }
  await expect(host.getByText('3 de 12')).toBeVisible();
});

test('empate no total: os dois sobem juntos no mesmo degrau do pódio', async ({ browser }) => {
  const { host, roomCode } = await createRoom(browser, [Q1]);
  const ana = await phone(browser);
  const bia = await phone(browser);
  await joinAs(ana, roomCode, 'Ana', 'Roxo', 'Coroa');
  await joinAs(bia, roomCode, 'Bia', 'Verde', 'Óculos');
  const tv = await openTv(host);
  await host.getByRole('button', { name: 'Começar partida' }).click();

  await answer(ana, 'Imposto de Renda');
  await answer(bia, 'Wi-Fi da vizinha');
  await host.getByRole('button', { name: 'Começar a revelação' }).click();
  await expect(host.getByRole('button', { name: 'Encerrar votação' })).toBeVisible();

  // Cada uma vota na outra: empate no topo com 1 voto, então 10 + 2 de bônus para cada.
  await vote(ana, 'Wi-Fi da vizinha');
  await vote(bia, 'Imposto de Renda', true);
  // Empate: as duas respostas ganham destaque, sem sortear um vencedor.
  await expect(tv.getByTestId('resultado-da-pergunta')).toHaveText(
    'Empate! As respostas de Ana e Bia ficaram com 1 voto cada.',
  );
  await expect(tv.locator('[data-highlight="winner"]')).toHaveCount(2);
  await tv.screenshot({ path: `${SCREENS}/20a-tv-empate-destaque.png` });
  await host.getByRole('button', { name: 'Ver o pódio' }).click();

  await expect(tv.getByText('Campeões!')).toBeVisible({ timeout: 20_000 });
  await expect(tv.getByText('Ana e Bia', { exact: true })).toBeVisible();
  await expect(tv.getByText('12 pontos')).toBeVisible();
  await tv.waitForTimeout(600);
  await tv.screenshot({ path: `${SCREENS}/20-tv-podio-empate.png` });

  await host.getByRole('button', { name: 'Ver lista completa' }).click();
  for (const page of [ana, bia]) {
    await expect(page.getByRole('heading', { name: '1º lugar' })).toBeVisible();
  }
});
