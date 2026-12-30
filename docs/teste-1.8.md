# Testes da 1.8.0

Como repetir os testes desta versão e o que cada um cobre. Todos usam jogadores simulados
(conexões e navegadores automáticos no mesmo computador); nenhum teste foi feito com pessoas
nem com celulares de verdade.

## Como rodar

```bash
npm run format:check   # formatação (o CI exige)
npm run check          # lint, tipos, testes unitários e de integração, build
npx playwright test    # ponta a ponta no Chromium (inclui os quatro temas)
PW_WEBKIT=1 npx playwright test   # iPhone emulado no WebKit (precisa do WebKit do Playwright)
```

As capturas dos temas ficam em `test-results/telas/temas/<tema>/`.

## O que está coberto

| Área                                                                                 | Onde                                                                                                                       | Tipo                          |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Votação direta (sem etapa de só ler)                                                 | `tests/unit/game/rounds.test.ts`, `tests/e2e/game.spec.ts`                                                                 | unidade e navegador           |
| Regras que seguem a sala                                                             | `tests/e2e/new-features.spec.ts`, `tests/e2e/refinements.spec.ts`                                                          | navegador                     |
| Entrada no meio (os três tipos de pergunta, cartas sem repetir, votação no final)    | `tests/unit/game/session-features.test.ts`, `tests/integration/session-features.test.ts`, `tests/e2e/themes.spec.ts`       | unidade, servidor e navegador |
| Administrador jogador (link secreto, um jogador só, pontuação, sem tomates)          | `tests/unit/game/session-features.test.ts`, `tests/integration/session-features.test.ts`, `tests/e2e/new-features.spec.ts` | unidade, servidor e navegador |
| Placar da noite (soma, ausentes, novos, sair e voltar, zerar, recarregar)            | `tests/unit/game/session-features.test.ts`, `tests/integration/session-features.test.ts`, `tests/e2e/new-features.spec.ts` | unidade, servidor e navegador |
| Prêmios (dados reais, empates, sem dados, tomates contados pelo servidor)            | `tests/unit/game/session-features.test.ts`, `tests/integration/session-features.test.ts`                                   | unidade e servidor            |
| Pacotes e partida rápida (ids, filtros, sem repetir, só normais, falta de perguntas) | `tests/unit/packs.test.ts`, `tests/e2e/new-features.spec.ts`                                                               | unidade e navegador           |
| Quatro temas em console, TV e celulares, com axe (contraste) em 14 telas             | `tests/e2e/themes.spec.ts`                                                                                                 | navegador                     |
| `.quizpack` versão 7 e migração da 6                                                 | `tests/unit/quizpack.test.ts`, `tests/e2e/quizpack.spec.ts`                                                                | unidade e navegador           |
| iPhone emulado no WebKit                                                             | `tests/e2e/webkit.spec.ts` (job `safari-webkit` do CI)                                                                     | navegador emulado             |

## O que não foi testado

- **iPhone e Safari de verdade.** O WebKit do Playwright não pôde ser baixado no ambiente de
  desenvolvimento (a rede bloqueia o servidor de download); o teste do iPhone emulado roda só no CI
  do GitHub. Emulação não reproduz o teclado virtual, a barra do Safari que encolhe, as áreas
  seguras reais nem o Wi-Fi da casa. Falta testar num iPhone: entrada, personagem, respostas,
  votação, janelas, configurações, sala de espera, pódio, tomates, animações e reconexão.
- **Firefox, Edge e Android de verdade**: não testados.
- **Depois desta página**, em 2026-12-30, houve uma partida com dois celulares reais, sem problemas
  relatados. Os modelos não foram anotados; veja o [estado do projeto](estado-do-projeto.md).
- **Prêmios com votação dos jogadores** (categorias subjetivas): não implementados; todos os
  prêmios são calculados.
- **Placar da noite depois de reiniciar o servidor**: ele vive na memória, junto com a sala, e some
  quando o servidor é desligado.
