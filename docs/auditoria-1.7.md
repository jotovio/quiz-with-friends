# Auditoria da versão 1.7.0

Esta página descreve como a versão 1.7.0 foi verificada e como repetir as verificações. Todos os
participantes dos testes são **simulações automatizadas** (sessões independentes do navegador e
conexões diretas com o servidor), e não pessoas de verdade. Nenhum celular físico foi usado.

## Como repetir

```bash
npm install
npx playwright install chromium   # só na primeira vez
npm run check                     # formatação, lint, tipos, testes unitários e de integração, build
npm run test:e2e                  # testes de ponta a ponta (sobe o servidor sozinho)
```

Para rodar só uma parte:

```bash
npx vitest run tests/integration/security.test.ts       # segurança
npx playwright test tests/e2e/audit.spec.ts             # partidas completas nos quatro modos
npx playwright test tests/e2e/responsive.spec.ts        # seis tamanhos de tela e acessibilidade
npx playwright test tests/e2e/stability.spec.ts         # conexão, recarregar e chuva de tomates
npx playwright test tests/e2e/tomatoes.spec.ts          # tomates, rolagem e redimensionamento
```

As capturas de tela de cada teste ficam em `test-results/telas/`.

## O que cada grupo verifica

| Arquivo                              | Tipo                                | O que verifica                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/e2e/audit.spec.ts`            | Sessões independentes no navegador  | Partidas de 2 a 4 perguntas em cada modo, com administrador (computador), TV, dois celulares de tamanhos diferentes, um tablet e um jogador no computador; respostas e votos simultâneos; anonimato; pontuação somada; pódio; tomates de quatro aparelhos ao mesmo tempo; nenhum erro no console                                                                                                        |
| `tests/integration/security.test.ts` | Pedidos forjados direto no servidor | Votos duplicados, fora de hora, em opção inexistente, em si mesmo e em nome de outra pessoa; perguntas do banco alteradas, tipos e classificações inválidos, repetidas e acima da quantidade; lançamentos fora do pódio, do administrador e da TV, em alvo inválido, repetidos, em excesso e com o objeto escolhido; sessões inválidas, sala cheia, saída e sala substituída; rotas públicas sem tokens |
| `tests/e2e/responsive.spec.ts`       | Sessões independentes no navegador  | Início, criação da sala, regras, lobby, pergunta, votação, resultado, pódio e lista em celular pequeno (320 px), celular grande (430 px), tablet (820 px), notebook (1366 px), monitor (2560 px) e TV (1920 px): sem rolagem lateral, nada saindo da tela, toque de pelo menos 44 px, texto de pelo menos 14 px, verificação automática de acessibilidade (axe) e navegação por teclado                 |
| `tests/e2e/stability.spec.ts`        | Sessões independentes no navegador  | Saída antes da partida, entrada com a partida em andamento, queda e volta da rede no meio da pergunta, envio sem rede, recarregar depois de votar e uma chuva de tomates de três aparelhos por 3 segundos, com todas as animações terminando e a página voltando ao tamanho                                                                                                                             |
| `tests/e2e/tomatoes.spec.ts`         | Sessões independentes no navegador  | Lançamento imediato, vários seguidos e simultâneos, mancha presa ao avatar ao rolar e ao girar o celular, lista aberta no meio do voo                                                                                                                                                                                                                                                                   |
| `tests/integration/load.test.ts`     | Conexões diretas com o servidor     | Partida inteira com o número máximo de jogadores                                                                                                                                                                                                                                                                                                                                                        |

## Limitações conhecidas

- O teste com celulares de verdade, na rede de casa, não foi feito: o celular não conseguia
  acessar o notebook (provável isolamento de aparelhos no roteador).
- O navegador dos testes é o Chromium. Safari (iPhone) e Firefox não foram testados.
- O desempenho foi verificado pelo número de elementos na página e pelo fim das animações, não
  por medições de memória ao longo de uma partida longa.
