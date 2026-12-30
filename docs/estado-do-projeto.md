# Estado do projeto

Auditoria de 2026-12-29, feita sobre o commit `4f1c749` (versão 1.8.0), na passagem do desenvolvimento do
Claude Chat para o Claude Code. Atualize esta página quando a situação mudar.

Os documentos de transferência citados no pedido não estavam disponíveis. A auditoria comparou o código com
o README, o guia de uso, o changelog, os ADRs e as páginas de teste.

## Git

Situação em 2026-12-30, com o [pull request nº 20](https://github.com/jotovio/quiz-with-friends/pull/20) aberto e ainda não mesclado.

| Item                                 | Situação                                                             |
| ------------------------------------ | -------------------------------------------------------------------- |
| `main`                               | `18f5ac2`, versão 1.2.0; o repositório não tem tags nem lançamentos  |
| `test/novos-modos-e-refinamentos`    | origem do pull request nº 20; nenhum commit atrás da `main`          |
| Versões no pull request nº 20        | 1.3.0 a 1.8.0, ainda sem lançamento                                  |
| 19 branches antigas (etapas e afins) | todas já contidas na `main`                                          |
| Pull requests                        | 19 mesclados na `main` e o nº 20 aberto                              |
| CI de `0fc5b6a`                      | passou nos três jobs: `verificar`, `ponta-a-ponta` e `safari-webkit` |
| Proteção da `main` no GitHub         | desligada: só a regra de trabalho impede um push direto              |
| Licença                              | nenhuma, com o repositório público                                   |

Na cópia de trabalho da nuvem há arquivos que nunca foram versionados (estão em `.git/info/exclude`):
`tests/tour/tour.spec.ts`, `playwright.tour.config.ts` e `tour-shots/`. É um roteiro que fotografa as telas em
vários tamanhos; não faz parte dos testes e não existe em outros clones.

## O que foi confirmado

Suíte local na auditoria: formatação, lint, tipos, 283 testes unitários e de integração e build. A suíte de
ponta a ponta tem 59 testes no Chromium e 1 no WebKit; ela passou no CI e não foi repetida na auditoria.

Existem no código e têm teste automático: os quatro modos, os três tipos de pergunta, o banco com pacotes,
completar e quantidade desejada, tempo para responder, respostas e votação anônimas, regras de voto,
embaralhamento, quadro de desenho, pódio com tomates, rever votação, `.quizpack`, temas, partida rápida,
administrador jogador, entrada no meio, prêmios e placar da noite.

## Divergências conhecidas

Comportamentos do código que contrariam o que foi pedido ou documentado. Nenhum destes foi corrigido.

1. **A sala não fecha 15 minutos depois do fim.** A limpeza depende da fase `finished`, e nenhum botão envia
   `finish_game`. Vale só o fechamento 30 minutos depois de o administrador sumir.
2. **Tema e "Eu também vou jogar" só se escolhem na criação.** O servidor aceita mudar no lobby, mas não há
   controle na tela.
3. **Foco do teclado**: na tela inicial, usar Tab no primeiro meio segundo pode perder o foco quando a
   conexão chega (registrado na auditoria da 1.7.0, não verificado de novo).

## Decisões antigas que mudaram

Os ADRs guardam o que valia na data deles. Hoje:

| ADR  | Dizia                                       | Hoje                                                               |
| ---- | ------------------------------------------- | ------------------------------------------------------------------ |
| 0002 | O CI roda o mesmo que `npm run check`       | O CI também roda `format:check` e o Playwright                     |
| 0003 | O administrador não responde nem vota       | Pode, como jogador, se a sala permitir (0014)                      |
| 0003 | Nunca se vota na própria resposta           | Padrão desligado, mas configurável (0012)                          |
| 0005 | Formato na versão 1                         | Versão 7                                                           |
| 0009 | Pódio completo ao lado do ranking           | Pódio e lista completa são telas separadas; a lista tem os prêmios |
| 0011 | O fim das respostas leva a `revealing`      | Vai direto a `voting` (0014)                                       |
| 0012 | Editar pergunta do banco a desliga do banco | A edição é recusada (0013)                                         |
| 0012 | Um lançamento a cada 700 ms                 | Até 8 em 2 s, com 80 ms entre dois (0013)                          |

## Limites dos testes

- Uma partida com celulares reais, em 2026-12-30, no commit `0fc5b6a`: dois aparelhos no mesmo Wi-Fi do
  computador, sem problemas segundo o relato do dono do projeto. Não foram anotados os modelos, os
  navegadores, o número de pessoas nem os itens do [roteiro](teste-em-celulares.md) conferidos. Por isso, não
  dá para afirmar que um iPhone ou um Android específico foi testado.
- Numa tentativa anterior, os celulares não alcançaram o notebook. A causa não foi descoberta, e em
  2026-12-30 a conexão funcionou sem mudar o firewall.
- iPhone emulado (WebKit) só no CI. Firefox e Edge não testados.
- O contraste dos temas foi medido em 14 telas por tema. Ficaram fora: tela inicial, partida rápida, banco
  de perguntas, console durante a partida, pódio no celular e janelas do console.
- Entrada no meio: pelo navegador, só no Tradicional; votação e cartas têm teste unitário.
- Os testes de ponta a ponta são sensíveis a máquina lenta: `podium.spec.ts` e `new-features.spec.ts` já
  falharam uma vez por demora e passaram ao repetir.

## Pendências e ideias

Nada aqui está aprovado para desenvolvimento.

- Decidir o que fazer com as divergências acima.
- Repetir o [roteiro](teste-em-celulares.md) num iPhone e num Android, anotando modelos e resultados, e jogar
  uma noite com mais gente.
- Música de fundo só na TV: avaliada como viável; faltam escolher as faixas e as licenças.
- Prêmios subjetivos por votação dos jogadores.
- Hospedagem na internet com várias salas: discutida como o maior passo para uso público, sem decisão.
- Revisar e mesclar o pull request nº 20 e, depois, decidir se a versão ganha a tag `v1.8.0`.

## O que não se sabe

- O conteúdo dos documentos de transferência.
- Como o jogo se sai com um grupo: diversão, ritmo, clareza das regras, qualidade das perguntas.
- O que impediu os celulares de entrar na primeira tentativa.
- Consumo de memória numa noite longa.
- Se o repositório deve ter licença e continuar público.
