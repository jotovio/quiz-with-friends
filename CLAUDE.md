# QuizWithFriends

Jogo web de perguntas e votação para jogar em grupo na mesma sala. O administrador hospeda o jogo no
próprio computador, a TV mostra a partida e cada pessoa joga pelo celular, no mesmo Wi-Fi. Uma sala
por servidor, estado só na memória, sem banco de dados, sem contas.

## Regras de trabalho (do dono do projeto)

- Trabalhe na branch `test/novos-modos-e-refinamentos`. Confira a branch antes de editar.
- **Nunca**, sem autorização explícita: alterar a `main`, fazer merge, publicar, apagar a branch de
  testes, `git reset` ou descartar alterações. Terminar uma tarefa não é autorização para merge.
- Não diga que algo foi testado se só foi implementado, nem que houve pessoas ou aparelhos reais se
  foram simulações.
- Mudanças são incrementais: preserve recursos e a identidade de papel. O jogo deve continuar simples
  e funcional (referência de construção: Gartic), sem ficar lotado.
- Interface, mensagens de erro, commits e documentação em português correto. Conteúdo original: nada
  copiado de jogos comerciais, nem marcas ou personagens protegidos.

## Comandos

```bash
npm run dev            # Vite na porta 3000 + servidor na 3001
npm run jogar          # build e servidor de produção na porta 3000
npm run format:check   # o CI exige; não faz parte do `check`
npm run check          # lint, tipos, testes unitários e de integração, build
npm run test:e2e       # Playwright no Chromium (cerca de 12 min); aceita o caminho de um arquivo
npx vitest run tests/unit/game/rounds.test.ts   # um arquivo só
```

Node 22.12 ou mais novo. O CI também roda `tests/e2e/webkit.spec.ts` no WebKit (`PW_WEBKIT=1`).

## Onde fica cada coisa

- `shared/game/`: regras. `machine.ts` (`applyCommand`, puro), `views.ts` (`buildView`, o sigilo),
  `scoring.ts`, `awards.ts`, `throws.ts`, `schemas.ts` (Zod), `types.ts`.
- `shared/questions/` (banco e pacotes), `shared/cards/` (baralho), `shared/quizpack/` (arquivo da sala).
- `server/room/room-manager.ts`: a sala, os tokens e as sessões. `server/realtime/handlers.ts`: eventos.
- `client/src/pages/` (telas) e `client/src/features/` (partes). Cores e temas em `client/src/styles.css`.

## Invariantes

- O servidor decide tudo. Cada aparelho recebe só `buildView` do seu papel: respostas, autores, mãos,
  votos e pontos não podem vazar antes da hora. Regra só na tela não vale.
- `applyCommand` não usa rede, relógio nem sorteio próprios: horário e `random` chegam de fora.
- Tempo é sempre horário absoluto do servidor (`phaseStartedAt`, `answerWindow`).
- Ids do banco e das cartas dependem da posição na lista: acrescente só no fim e não edite texto
  publicado, senão os `.quizpack` antigos deixam de valer.
- Configuração nova da sala passa por: `types.ts`, `DEFAULT_SETTINGS` e `validateSettings`,
  `schemas.ts` (esquema e `definedSettings`), `quizpack.ts` (versão e migração), `CreateRoom.tsx`,
  a exportação em `AdminBar.tsx` e `tips.ts`.
- Cor nova é token em `styles.css`; não use hex solto em classe. Papel claro mantém tinta escura em
  todos os temas.
- A versão do app fica em `package.json`, `package-lock.json` (dois lugares) e `shared/config.ts`.

## Documentação

- `docs/estado-do-projeto.md`: situação atual, divergências conhecidas, pendências. **Leia primeiro.**
- `docs/arquitetura.md`: fluxo, fases, sessões e contratos.
- `docs/adr/`: decisões e motivos. As antigas não são reescritas; o que mudou está em
  `estado-do-projeto.md`.
- `docs/guia-de-uso.md`, `docs/teste-1.8.md`, `docs/auditoria-1.7.md`, `docs/teste-em-celulares.md`,
  `CHANGELOG.md`.
