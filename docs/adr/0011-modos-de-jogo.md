# ADR 0011 — Modos de jogo, mãos de cartas e votação a cada pergunta

- **Status:** aceita (versão 1.3.0, em avaliação na branch `test/novos-modos-e-refinamentos`)
- **Data:** 2026-12-22

## Contexto

O jogo tinha um modo só: resposta em texto livre e votação no final. A 1.3.0 traz dois modos novos
("Quem é Mais Provável?" e "Cartas Sem Filtro") e a opção de votar a cada pergunta. Os modos
precisam ficar separados, mas sem duplicar o que é comum (sala, lobby, tempo, revelação, votos,
pontuação, pódio).

## Decisão

**Um campo de modo, fixo na criação.** `GameState.mode` vale `classic`, `likely` ou `cards` e não
muda durante a sala. A máquina de estados continua uma só. Cada regra específica fica num ponto
isolado:

- `submit_answer`: texto no `classic`, `choiceId` (um jogador ativo, inclusive o próprio) no
  `likely` e `cardId` (uma carta da própria mão) no `cards`;
- `resultPhaseFor`: no `likely`, a escolha já é o voto, então a pergunta vai direto para o
  resultado (`vote_closed`), sem revelação nem votação.

**Pontuação igual em todos os modos.** No `likely`, as escolhas contam como votos, inclusive a
escolha em si mesmo. A regra continua ×10 por voto, mais o bônus da mais votada.

**Cartas no servidor.** O baralho (`shared/cards/`) tem ids estáveis (`n001…`, `a001…`); por isso,
cartas novas entram sempre no fim da lista. O estado `cards` guarda o monte, o descarte, as mãos e
as reinicializações usadas. As regras:

- o servidor sorteia com `crypto.randomInt`, e os testes usam um sorteio com semente;
- cada carta está num lugar só (monte, descarte, mão ou jogada), e o teste de invariantes confere
  isso com sorteios aleatórios;
- quando o monte acaba, o descarte é embaralhado de novo; se ainda faltar, cada um recebe o que
  der, sem repetir;
- a mão tem no máximo 15 cartas;
- na modalidade Normal, só entram cartas `normal`; na +18, as duas coleções.

**Privacidade.** A mão só vai na visão do próprio jogador (`me.hand`). No modo cards, a revelação
não mostra os autores enquanto a votação da pergunta não termina:

- cada resposta é identificada pela carta (`key`), e o voto vai pela carta (`cast_vote` com
  `cardId`);
- o servidor descobre o autor;
- as cartas são ordenadas pelo id da carta, e não pela ordem de entrada dos jogadores.

No `likely`, ninguém recebe quem escolheu quem, só a contagem.

**Votação a cada pergunta.** `settings.votingTiming` vale `end` (o padrão, igual à 1.2.0) ou `each`.
Com `each`, fechar uma pergunta leva ao resultado dela; o fim do resultado abre a próxima pergunta.

**Destaque do vencedor.** O destaque dura `RESULT_HIGHLIGHT_MS` (4,5 s):

- `DeadlineScheduler` arma um alarme no fim do destaque e envia o comando de sistema
  `advance_after_result`;
- a máquina só aceita esse comando para a pergunta que ainda está na tela, depois do tempo, e nunca
  na última pergunta;
- enquanto o administrador revê uma pergunta anterior (`viewIndex` menor que `questionIndex`), não
  há alarme e o comando é recusado; na volta, `phaseStartedAt` recomeça e o destaque dura inteiro;
- o administrador pode avançar antes;
- o empate nunca é desfeito por sorteio.

**Revisão.** `view.review` lista todas as perguntas com respostas, autores, votos, vencedores e
empates. Ela vai só para o administrador, nas fases de resultado, e é montada a partir do estado,
então sobrevive a recarregar a página.

**Arquivo da sala.** O `.quizpack` passa para a versão 3, com o modo e as opções novas. A migração
`2 → 3` transforma arquivos antigos em modo Tradicional com votação no final.

## Consequências

- O modo Tradicional com votação no final continua igual, com duas mudanças visíveis: o resultado
  de cada pergunta (votos e destaque) e o avanço automático depois do destaque.
- Um modo novo exige mexer em `submit_answer`, `resultPhaseFor`, `questionResult` e nas telas do
  celular; o resto (tempo, reconexão, pódio, ranking) vem pronto.
- Não há banco de dados: tudo continua na memória do servidor.

## Adendo (1.4.0): respostas anônimas no modo Tradicional

**Decisão.** A sala ganha a opção `anonymousAnswers`. Com ela ligada, o modo Tradicional esconde os
autores da mesma forma que o Cartas Sem Filtro: até o resultado de cada pergunta, as visões levam
`authorId: null` e a chave de cada resposta é um identificador sorteado no servidor (`revealId`,
"r" seguido de 10 letras ou números), guardado na própria resposta. O voto chega como
`cast_vote { answerId }` e o servidor descobre o autor. Trocar a resposta mantém o mesmo
identificador.

**Por quê.** Se a chave fosse o id do jogador, qualquer celular poderia descobrir o autor olhando os
dados recebidos. Com a chave sorteada, o sigilo continua no servidor, como já acontecia com as
cartas. A ordem das respostas segue as chaves sorteadas, inclusive depois do resultado, para a
posição não entregar ninguém e os cartões não trocarem de lugar quando os autores aparecem.

**Arquivo da sala.** O `.quizpack` passa para a versão 4, com a opção nova. Arquivos das versões 1
a 3 são migrados com `anonymousAnswers: false`, ou seja, com os autores visíveis, como antes.
