# ADR 0013 — Votação anônima, integridade do banco, quantidade desejada e lançamentos imediatos

- **Status:** aceita (versão 1.6.0, em avaliação na branch `test/novos-modos-e-refinamentos`)
- **Data:** 2026-12-29

## Contexto

A 1.6.0 refina a interface e corrige comportamentos da montagem da sala e do pódio. Algumas
mudanças precisam valer no servidor, e não só na tela: a votação anônima, o texto das perguntas
do banco, a quantidade desejada e o limite de lançamentos.

## Decisão

**Votação anônima como nova configuração (`anonymousVotes`).** O jogo já nunca enviava em quem
cada pessoa votou: os aparelhos recebem só a contagem por resposta e o próprio voto. A votação
anônima vai além: o progresso (`Progress`) passa a levar `doneCount` e `anonymous`, e, nos votos
(a votação das perguntas de escrita e de cartas e as escolhas das perguntas de votação), a lista
`doneIds` sai vazia para todos os papéis, inclusive o administrador. O servidor continua guardando
os votos para contar, validar e impedir voto duplicado. Desligada, nada muda em relação à 1.5.0.

**Perguntas do banco conferidas no servidor.** Uma pergunta com `bankId` só é aceita se o texto, o
tipo e a classificação forem exatamente os do catálogo (ao criar a sala, ao adicionar no lobby e
ao importar um `.quizpack`). `edit_question` numa pergunta do banco é recusado; mover e remover
continuam valendo. Na tela, o texto aparece só para leitura.

**A quantidade desejada é um limite.** `questionTarget` deixou de ser só uma meta para completar:
a lista nunca passa dela. A regra de corte fica em `shared/questions/target.ts` (`planTrim`) e é a
mesma no navegador e no servidor: saem primeiro as perguntas do banco, do fim para o começo, e só
depois as escritas à mão. O navegador pede confirmação antes de pedir um corte que tire perguntas
escritas à mão; o servidor aplica o corte ao receber a quantidade nova, recusa adicionar além do
limite e confere a lista ao criar a sala e ao começar a partida.

**Lançamentos com referência do celular e limite em rajada.** O celular cria uma referência
(`ref`) para cada lançamento e mostra o tomate na hora, com o id `jogador.ref`. O servidor usa o
mesmo id no evento que envia a todos; quando ele volta ao próprio celular, só o objeto sorteado é
atualizado, sem recomeçar a animação. Se o servidor recusar, o tomate some. O intervalo fixo de
700 ms deu lugar a um limite em rajada (`allowThrow`): até 8 lançamentos a cada 2 segundos, com
pelo menos 80 ms entre dois, conferido no servidor e repetido no celular para nem enviar o excesso.

**Rolagem travada com janelas abertas.** `lockScroll` fixa o corpo da página no lugar enquanto há
uma janela aberta, com contagem de quem pediu a trava (janelas umas sobre as outras) e
devolução na desmontagem, e volta à posição de antes ao fechar a última.

**`.quizpack` versão 6.** Leva `anonymousVotes`. A migração 5→6 desliga a votação anônima,
transforma em perguntas próprias as perguntas do banco que não batem com o catálogo e, se a lista
passa da quantidade desejada, aumenta a quantidade para não perder perguntas.

## Consequências

- A anonimização é feita na visão de cada papel, num ponto só (`progressOf`).
- Mudanças no texto de uma pergunta do catálogo tornam inválidas as salas exportadas com a
  versão antiga dela; por isso, os textos do banco não devem ser editados depois de publicados
  (perguntas novas entram no fim da lista, como já diz o catálogo).

## Atualização (1.7.0)

- **Lançamentos só com o pódio aberto na TV.** `checkThrow` passou a aceitar só a fase
  `podium` (depois da apresentação). Com a lista completa na TV (fases `ranking` e `finished`),
  o servidor recusa, e os celulares mostram o pódio sem alvos. A lista aberta só no próprio
  celular continua sendo uma regra da tela: o servidor não sabe qual aba cada celular mostra.
- **Mancha dentro do avatar.** Medir o alvo uma vez e desenhar o voo e a mancha numa camada
  fixa fazia a mancha ficar onde o avatar estava antes da rolagem. Agora o voo relê a posição do
  alvo a cada quadro, e a mancha é desenhada dentro do elemento do avatar (portal), herdando
  todas as rolagens, transformações e mudanças de tamanho.
