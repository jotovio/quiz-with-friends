# ADR 0003 — Regras do jogo como máquina de estados pura

- **Status:** aceita
- **Data:** 2026-12-17

## Decisão

As regras ficam em `shared/game/`, sem rede, relógio nem aleatoriedade:

- `createGame` cria a partida no lobby; `applyCommand(estado, autor, comando, { now })`
  devolve um estado novo ou um erro com mensagem em português. O estado recebido nunca muda.
- Cada comando tem um autor (`host`, `player`, `guest` ou `system`) e a permissão é conferida
  antes de qualquer regra. Jogadores não controlam a partida; o administrador não responde nem
  vota.
- A versão cresce a cada mudança. Comandos do administrador podem enviar `expectedVersion`:
  um clique duplo em "próxima pergunta" avança uma vez só.
- `buildView(estado, papel, jogador?)` monta o que cada aparelho pode ver. O servidor nunca
  envia o estado completo.
- A pontuação é uma função trocável (`ScoringRule`). A regra padrão (`votesWithTopBonus`) dá
  10 pontos por voto recebido. A resposta mais votada de cada pergunta ganha 3 pontos de bônus;
  se duas empatarem no topo, cada uma ganha 2; com três ou mais empatadas, não há bônus. Os
  valores ficam em `SCORING`.
- Os esquemas Zod em `schemas.ts` conferem o formato de tudo que chega pela rede.

## Regras decididas

| Situação                    | Regra                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Mínimo de jogadores         | 2                                                                                                            |
| Resposta                    | De 1 a 150 caracteres, sem edição (a não ser que a configuração permita)                                     |
| Quem não respondeu          | Fica registrado como "sem resposta" e pode votar                                                             |
| Voto                        | Um por pergunta, sem trocar, nunca na própria resposta                                                       |
| Votação sem ninguém apto    | É pulada automaticamente                                                                                     |
| Avanço automático           | Quando todos os ativos respondem, ou todos os aptos votam                                                    |
| Jogador expulso ou que saiu | Deixa de travar o avanço e sai do ranking; votos nele deixam de contar                                       |
| Pontuação                   | 10 por voto; bônus de +3 para a única mais votada, +2 para cada uma se duas empatarem, nada com três ou mais |
| Pontos                      | Só aparecem no pódio                                                                                         |
| Empate no total             | Mesma posição (1º, 1º, 3º) e o mesmo degrau do pódio; a ordem de exibição segue o nome                       |
| Sigilo                      | Ninguém vê respostas antes da revelação nem em quem cada pessoa votou                                        |
| Rever perguntas             | Só na revelação e com a votação fechada; durante a votação, todos veem a mesma pergunta                      |
| Jogar de novo               | Volta ao lobby com as mesmas pessoas e perguntas, apagando respostas e votos                                 |

## Consequências

As regras são testadas sem servidor, incluindo um teste com milhares de ações aleatórias que
confere se nenhuma sequência quebra as invariantes (voto em si mesmo, voto duplo, resposta
acima do limite, sala acima da lotação).
