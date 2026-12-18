# ADR 0007 — Transições entre perguntas

- **Status:** aceita
- **Data:** 2026-12-18

## Decisão

Cada pergunta abre com uma sequência de 3 segundos (`QUESTION_INTRO_MS`), inspirada nas transições
do PowerPoint, usando só elementos reais do jogo:

| Trecho     | O que acontece                                                            |
| ---------- | ------------------------------------------------------------------------- |
| 0% a 22%   | **Cobrir**: a folha da pergunta nova entra da esquerda e cobre a anterior |
| 22% a 50%  | Parada: número da pergunta grande e barra de progresso no meio da tela    |
| 50% a 88%  | **Transformar**: número e barra deslizam e encolhem até o cabeçalho       |
| 62% a 100% | Pergunta, contagem, sala e quem respondeu aparecem                        |

**Sincronia.** A abertura vai de `phaseStartedAt` a `answerWindow.opensAt`, horários do servidor.
O componente `QuestionIntro` mede, ao montar, quanto da abertura já passou e aplica esse valor como
atraso negativo nas animações CSS. Todos os aparelhos ficam no mesmo ponto, e quem recarrega a
página continua de onde parou.

**Transformar de verdade.** O número e a barra são os mesmos elementos do cabeçalho. Ao montar, o
componente mede onde eles estão e calcula o deslocamento e a escala até o meio da tela (técnica
FLIP). A animação leva esses elementos de volta ao lugar com `transform`.

**Cobrir.** Ao trocar de pergunta, a tela grande mantém a pergunta anterior embaixo por um quarto da
abertura, e a folha nova entra por cima com `translateX`.

**Desempenho e acessibilidade.** Só `transform` e `opacity` são animados. Com movimento reduzido
nenhuma animação roda, mas o tempo para abrir é o mesmo para todos.

**O servidor manda.** O cronômetro começa em `opensAt`. Respostas enviadas antes disso (com 300 ms
de tolerância) são recusadas, e o campo do celular fica bloqueado durante a abertura. Os testes de
integração sobem o servidor com `--intro-ms 0`.
