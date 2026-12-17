# ADR 0004 — Sessões, tempo real e quem pode fazer o quê

- **Status:** aceita
- **Data:** 2026-12-17

## Decisão

**Uma sala por servidor.** O `RoomManager` guarda a sala na memória, junto com os segredos que
nunca saem do servidor: o token do administrador, o da tela da TV e o de cada jogador.

**Sessões por token.** Ao criar a sala ou entrar nela, o aparelho recebe um token e guarda no
`localStorage`. A cada conexão (inclusive depois de recarregar a página ou de o Wi-Fi cair) o
cliente envia `session:resume` com esse token e volta exatamente para onde estava. Uma
credencial errada é recusada sem derrubar a sessão que o aparelho já tinha.

**Criar sala só no computador do jogo.** `host:create_room` só é aceito quando a conexão vem do
próprio computador do servidor (localhost ou um dos IPs dele). Em desenvolvimento, o endereço
real vem do cabeçalho `X-Forwarded-For` que o proxy do Vite adiciona.

**O servidor empurra a tela pronta.** Depois de cada mudança, o servidor manda a cada aparelho
um `room:update` com a visão do seu papel (`buildView`). Não há eventos parciais para juntar:
quem perdeu alguma mensagem recebe o estado inteiro na próxima.

**Fim de sessão explícito.** Quem é expulso, sai, ou está numa sala que fechou recebe
`session:ended` com o motivo, e o cliente apaga o token guardado.

**Proteções.** Toda mensagem passa por um limite de frequência por conexão e pelos esquemas Zod
antes de chegar às regras. As mensagens têm tamanho máximo de 64 KB.

**Limpeza.** A sala fecha sozinha 30 minutos depois que o administrador some, ou 15 minutos depois
do fim da partida.

## Consequências

- O console do administrador pode ser fechado e reaberto sem perder a sala.
- Para simular vários jogadores no mesmo computador, use navegadores ou janelas anônimas
  diferentes, porque o token do jogador fica no armazenamento do navegador.
- Os testes de ponta a ponta (`npm run test:e2e`) abrem um console e vários "celulares" de
  verdade no navegador e guardam fotos das telas em `test-results/telas/`.
