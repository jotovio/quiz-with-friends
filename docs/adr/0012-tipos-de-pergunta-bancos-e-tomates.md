# ADR 0012 — Tipos de pergunta, bancos, modo Personalizado e lançamentos no pódio

- **Status:** aceita (versão 1.5.0, em avaliação na branch `test/novos-modos-e-refinamentos`)
- **Data:** 2026-12-28

## Contexto

Até a 1.4.0, o tipo de resposta dependia só do modo da sala. A 1.5.0 traz o modo Personalizado,
que mistura escrita, cartas e votação na mesma partida, bancos de perguntas prontos, regras de
voto configuráveis, embaralhamento e uma brincadeira em tempo real no pódio.

## Decisão

**O tipo é da pergunta, não da sala.** Cada `Question` tem `kind` (`write`, `cards` ou `vote`) e
`rating` (`normal` ou `adult`). Nos modos fixos, `kindForMode` força o tipo do modo; no
`custom`, o tipo é obrigatório. Tudo o que antes olhava o modo (resposta, revelação, chave do
voto, pontuação, resultado, revisão) passou a olhar o tipo da pergunta. Isso mantém uma máquina
de estados só, e os modos antigos continuam funcionando sem mudança de comportamento.

**Cartas só quando precisa.** O estado das mãos é criado se houver alguma pergunta de cartas; as
cartas extras de cada rodada só são distribuídas a partir da segunda pergunta de cartas.

**Bancos separados do baralho.** As perguntas ficam em `shared/questions/` (seis listas: tipo ×
classificação), com ids estáveis (`wn001`, `ca072`…). Uma pergunta adicionada guarda o `bankId`;
o servidor recusa o mesmo `bankId` duas vezes, e editar o texto ou o tipo desliga a pergunta do
banco. O sorteio para completar usa Fisher-Yates e exclui o que já está na sala.

**Regras de voto e embaralhamento no servidor.** `allowSelfVote`, `allowOwnAnswerVote`,
`shuffleOrder` e `questionTarget` são configurações da sala. A ordem é sorteada no `start_game`,
com o gerador do servidor, para que todas as telas vejam a mesma.

**Lançamentos como evento, não como estado.** Um lançamento (`ThrowEvent`: id, quem, alvo, item,
rodada e horário) passa pelo evento `podium:throw`. O servidor confere tudo (fase de pódio, fim
da apresentação, jogador ativo, alvo entre os três primeiros com empates, intervalo de 700 ms por
jogador), sorteia o item (cerca de 4% de especiais) e repassa a todos. Os lançamentos não entram
no estado da partida: não mudam pontos, não vão para o `.quizpack` e não são reprisados para quem
reconecta (o cliente descarta eventos de outra rodada ou com mais de 4 s). Cada aparelho calcula a
posição do alvo no próprio layout, então a mesma jogada funciona no celular, no computador e na
TV.

**Itens especiais genéricos.** Os especiais são ovo, chinelo e cocô de desenho, desenhados em SVG
próprio. A ideia de uma bola de captura no estilo de franquias de jogos foi trocada por itens
genéricos, para não usar marcas ou desenhos protegidos.

**`.quizpack` versão 5.** Guarda modo, tipo, classificação e `bankId` de cada pergunta e as
novas configurações. A migração 4→5 dá às perguntas o tipo do modo e a classificação normal, e
usa os padrões das novas opções.

## Consequências

- Um modo novo que só combine tipos existentes não precisa mexer na máquina de estados.
- Os eventos de lançamento são descartáveis: se uma tela estiver fechada, ela perde a animação,
  mas nada no jogo fica diferente.
- O limite de 700 ms vale no servidor e no cliente; o cliente só evita cliques repetidos.
