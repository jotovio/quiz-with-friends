# ADR 0014 — Temas, administrador jogador, entrada tardia, prêmios e placar da noite

- **Status:** aceita (versão 1.8.0, em avaliação na branch `test/novos-modos-e-refinamentos`)
- **Data:** 2026-12-29

## Contexto

A 1.8.0 traz recursos que mexem na identidade visual e no ciclo da sala: quatro temas, o
administrador como jogador, a entrada com a partida em andamento, a partida rápida, pacotes no
banco, prêmios e um placar que atravessa partidas. Tudo precisa continuar valendo no servidor
(uma sala por computador, sem banco de dados) e sem confundir configuração da sala com dados
temporários de uma noite de jogo.

## Decisão

**Temas como superfície, não como pintura geral.** `settings.theme` (`notebook`, `chalkboard`,
`kraft`, `blueprint`) vai para todos os papéis e o cliente aplica `data-theme` no `<html>`. Cada
tema redefine só a superfície (fundo, linhas, moldura) e a "tinta" de quem escreve direto nela.
Todo papel (fundos brancos e coloridos, botões, campos e janelas) volta para a tinta do caderno
numa regra única em `styles.css`, então o texto sobre papel claro continua escuro em qualquer
tema. As cores fixas espalhadas viraram tokens (`lilac`, `mint`, `silver`, `bronze`, `warn`...).
As ilustrações de objetos (tomate, ovo, QR Code) mantêm cores próprias de propósito. As prévias
da escolha usam as mesmas variáveis num `data-theme-preview`, sem duplicar cores.

**Administrador jogador por link secreto.** Com `hostPlays`, o servidor gera um `hostJoinKey`
que só o console recebe (`RoomUpdate.hostJoinKey`). Entrar com ele cria um jogador com
`isHost: true`; o pedido `join` com `asHost` só é aceito pelo servidor depois de conferir o
código, e só um jogador administrador existe por sala. Abrir o link de novo devolve uma credencial
nova para o mesmo jogador, em vez de criar outro. O jogador administrador pontua como todos e não
lança tomates (`checkThrow`). Os comandos de administração continuam só no papel `host`, que não
depende do jogador.

**Entrada tardia como estado `waiting`.** Quem entra fora do lobby fica `waiting`: ocupa lugar
(limite de jogadores e apelido único contam com ele), mas não é ativo. Ele vira ativo só em
`openQuestion` (a fronteira de rodada, decidida pelo servidor), com `firstQuestion` marcando a
primeira pergunta que vale para ele, e recebe uma mão do monte no modo de cartas. As perguntas
anteriores não o mostram como opção nem como "sem resposta", e ele não vota nelas. Com votação no final e as perguntas
já encerradas, ele entra na próxima partida (`restart_game`).

**Votação direta.** `revealing` saiu do caminho: depois das respostas, a pergunta vai para
`voting` (ou `vote_closed`, sem ninguém para votar). `open_voting` continua aceito sem efeito para
consoles antigos.

**Placar da noite no estado da partida.** `GameState.night` soma o ranking de cada partida uma vez
(`countedRound`), quando ela chega ao pódio, e identifica a pessoa por `Player.personId`, o id do
primeiro jogador dela na sala. Ao sair, o aparelho guarda a última credencial (`qwf:volta`) e a
manda como `returnToken` ao entrar de novo; o servidor a troca pela pessoa (`tokenPeople`). A
credencial antiga não reabre a sessão, e não vale se a pessoa ainda estiver na sala. O administrador
jogador é reconhecido pelo link secreto. Até esta mudança, a chave era o apelido, e quem o
reutilizasse herdava os pontos. Quem sai antes do pódio (`left`) soma à noite os votos que já tinha
recebido, sem mudar o ranking da partida; quem é removido pelo administrador não soma aquela
partida. Ele fica na memória do servidor junto com a sala: sobrevive a recarregar a página,
reconectar e jogar de novo, e some com a sala. Não vai para o `.quizpack`, que guarda só a
configuração.

**Prêmios calculados, nunca sorteados.** `shared/game/awards.ts` gera candidatos a partir de votos,
tempos (`openedAt` por pergunta), respostas e tomates (contados pelo servidor e gravados com o
comando de sistema `tally_throws` antes da lista completa). Empate entre três ou mais e falta de
dados não premiam. Categorias subjetivas, com votação própria, ficaram de fora para não alongar o
fim da partida.

**Pacotes por metadado.** Cada pergunta do banco tem `packs` e `source`. As perguntas novas ficam
em faixas de ids por pacote (amigos 201+, família 301+...), e `EXTRA_PACK_TAGS` coloca perguntas
do banco geral em pacotes sem duplicar o texto. Um pacote novo é um id, uma entrada em `PACKS` e a
lista de perguntas.

## Consequências

- O `.quizpack` foi para a versão 7, com migração da 6 (tema caderno, administrador fora do jogo,
  todos os pacotes).
- Reiniciar o servidor apaga o placar da noite junto com a sala, como sempre aconteceu com a sala.
- O WebKit não pode ser baixado no ambiente de desenvolvimento usado; o teste do iPhone emulado
  roda no CI do GitHub. Um iPhone de verdade continua sem teste (veja `docs/teste-1.8.md`).
