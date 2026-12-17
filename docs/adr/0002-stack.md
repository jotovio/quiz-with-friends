# ADR 0002 — Tecnologias

- **Status:** aceita
- **Data:** 2026-12-17

## Decisão

| Camada    | Escolha                                  | Motivo                                                            |
| --------- | ---------------------------------------- | ----------------------------------------------------------------- |
| Front-end | React, TypeScript, Vite, React Router    | Simples, rápido e sem necessidade de renderização no servidor     |
| Estilo    | Tailwind CSS 4 com tokens próprios       | Mantém a identidade "caderno escolar" aprovada na proposta visual |
| Fontes    | Gochi Hand e Patrick Hand via Fontsource | Ficam dentro do projeto, então funcionam sem internet             |
| Servidor  | Node.js com `http`, `sirv` e Socket.IO   | Um único processo, sem framework web desnecessário                |
| Contrato  | Tipos de eventos em `shared/`            | Cliente e servidor usam as mesmas definições                      |
| Testes    | Vitest (unidade e integração)            | Mesmo ecossistema do Vite                                         |
| Qualidade | ESLint, Prettier e GitHub Actions        | O CI roda o mesmo que `npm run check`                             |

## Desenvolvimento e produção usam a mesma porta pública

Em desenvolvimento, o Vite ocupa a porta pública (3000) e repassa `/api` e `/socket.io` para o
servidor do jogo na porta 3001. Em produção, o servidor do jogo ocupa a 3000 e serve os
arquivos gerados. Assim, o endereço e o QR Code são os mesmos nos dois modos, e dá para testar
pelo celular durante o desenvolvimento.

## Descartado

Next.js, Supabase e PostgreSQL: foram planejados quando havia banco de dados e hospedagem na
nuvem, mas deixaram de fazer sentido com o servidor local e sem persistência (ADR 0001).
