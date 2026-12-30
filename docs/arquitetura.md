# Arquitetura

Retrato do código na versão 1.8.0. Os motivos de cada escolha estão em [`adr/`](adr/).

## Visão geral

Um processo Node (`server/index.ts`) serve o front-end gerado e mantém a sala na memória. Os aparelhos
conversam com ele por Socket.IO; só duas rotas HTTP existem: `/api/info` e `/api/rooms/:code`. O contrato
dos eventos fica em `shared/events.ts`.

```
aparelho → evento → limite de frequência → Zod → RoomManager → applyCommand → estado novo
                                                                                  ↓
aparelhos ← room:update (visão completa do papel de cada um) ← buildView ←────────┘
```

Não há atualização parcial: cada mudança manda a visão inteira. O quadro de desenho e os tomates são as
exceções, com eventos próprios (`board:*` e `podium:throw`), fora do estado da partida.

| Camada    | Tecnologia                                                        |
| --------- | ----------------------------------------------------------------- |
| Front-end | React 19, TypeScript, Vite, React Router, Tailwind CSS 4          |
| Servidor  | Node `http`, `sirv`, Socket.IO; empacotado com esbuild            |
| Validação | Zod 4                                                             |
| Testes    | Vitest (unidade e integração), Playwright com axe (ponta a ponta) |

## Páginas

| Rota            | Papel                                                                    |
| --------------- | ------------------------------------------------------------------------ |
| `/`             | Início: partida rápida, modos e entrada por código                       |
| `/criar`        | Montagem da sala (rascunho no `localStorage`)                            |
| `/host`         | Console do administrador; serve de TV e de alto-falante sem a tela extra |
| `/tela`         | Tela separada da TV, por token                                           |
| `/entrar/:code` | Entrada do jogador; com `?adm=`, entrada do administrador como jogador   |
| `/sala/:code`   | Celular do jogador                                                       |

## Fases da partida

```
lobby → answering → answers_closed → voting → vote_closed → podium ⇄ ranking → lobby (jogar de novo)
```

- **Votação no final** (`votingTiming: 'end'`): todas as perguntas em `answering`; depois, `voting` e
  `vote_closed` para cada uma.
- **A cada pergunta** (`'each'`): `answering → voting → vote_closed` e a próxima pergunta, sem
  `answers_closed`.
- Perguntas do tipo `vote` pulam `voting`: a escolha já é o voto.
- `revealing`, `open_voting` e `finished` continuam no código, mas a interface não chega a eles.

O modo (`classic`, `likely`, `cards`, `custom`) define os tipos aceitos; a mecânica vem do tipo de cada
pergunta (`write`, `vote`, `cards`).

## Papéis e sessões

| Papel     | Como prova quem é                                            | Pode                                 |
| --------- | ------------------------------------------------------------ | ------------------------------------ |
| `host`    | token criado com a sala; criar sala só no próprio computador | comandar a partida                   |
| `display` | token da TV                                                  | só ver                               |
| `player`  | token recebido ao entrar                                     | responder, votar, desenhar, lançar   |
| `system`  | o próprio servidor                                           | prazos, conexão, contagem de tomates |

O administrador que joga tem **duas sessões**: `host` no console e `player` (com `isHost`) no celular. Ele
entra com o `hostJoinKey`, que só o console recebe.

Estados do jogador: `active`, `waiting` (chegou no meio), `left` e `kicked`.

## Sigilo (`shared/game/views.ts`)

- Respostas só saem quando a votação da pergunta abre.
- Autores ficam escondidos até o resultado nas cartas e, se a sala pedir, nas respostas escritas.
- A mão de cartas só vai para o dono. Ninguém recebe em quem cada pessoa votou.
- Com a votação anônima, nem a lista de quem já votou sai do servidor.
- Pontos só a partir do pódio (o placar da noite também aparece no lobby).

## Dados

| O quê                                     | Onde vive                                   | Até quando              |
| ----------------------------------------- | ------------------------------------------- | ----------------------- |
| Sala, partida, placar da noite, quadro    | memória do servidor                         | a sala fechar           |
| Tokens, rascunho, som, tema, nome do host | `localStorage` (`qwf:*`) de cada aparelho   | o navegador limpar      |
| Credencial da última sala, para voltar    | `localStorage` (`qwf:volta`) do celular     | sair de outra sala      |
| Configuração exportada                    | arquivo `.quizpack` (versão 7, migra 1 a 6) | o administrador guardar |

## Conteúdo

- Banco: 624 perguntas. Geral com 432 (72 por tipo e classificação) e quatro pacotes com 48 cada.
- Baralho de respostas: 162 cartas normais; na modalidade +18 entram 322 no total.
- Personagens: 7 bases, 13 cores e 13 acessórios.

## Temas

`settings.theme` vira `data-theme` no `<html>`. Cada tema em `styles.css` redefine a superfície e a tinta
escrita direto nela; uma regra única devolve a tinta escura a tudo que é papel (`bg-white`, `bg-postit`,
janelas, campos). Um elemento novo que seja papel precisa de uma dessas classes ou de `data-paper`.
