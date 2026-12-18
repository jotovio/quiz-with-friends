# ADR 0010 — Quadro de desenho colaborativo na sala de espera

- **Status:** aceita
- **Data:** 2026-12-18

## Decisão

**Onde fica.** O quadro vive na memória do servidor (`server/room/board.ts`), ao lado da sala mas
fora do estado da partida. Assim os traços não pesam nas atualizações `room:update` e não mexem na
versão da partida. Ele é apagado quando a partida começa.

**Coordenadas.** O quadro é um quadrado com coordenadas inteiras de 0 a 10.000, iguais em todos os
aparelhos. Cada tela desenha o maior quadrado que cabe, centralizado. Por isso o desenho sai igual
no celular em pé e na TV deitada.

**Traços.** Cada traço tem:

- um id criado no aparelho;
- o autor (conferido pela sessão no servidor);
- o número de ordem dado pelo servidor;
- a cor e a espessura (de listas fechadas);
- os pontos.

Todos desenham na ordem do servidor. O próprio autor vê o traço na hora, antes da confirmação.

**Eventos e volume.**

- `board:start` cria o traço.
- `board:points` manda pacotes de no máximo 120 pontos, a cada 60 ms, só com pontos a pelo menos
  14 unidades do anterior. O pacote traz `from`, a posição do primeiro ponto. Um pacote repetido ou
  fora de ordem é ignorado no servidor, e o aparelho que perceber uma falha pede o quadro de novo
  com `board:sync`.
- `board:end` termina o traço.
- `board:erase` apaga traços.
- `board:snapshot` manda o quadro inteiro a quem entra ou reconecta.

Os eventos do quadro têm um limite de mensagens próprio (120 de folga e 60 por segundo), separado
do limite do jogo.

**Autoria no servidor.** Só jogadores ativos desenham, e só no lobby. Continuar, terminar ou apagar
um traço exige ser o autor dele. O servidor ignora pedidos para apagar traços de outras pessoas,
mesmo que alguém altere o navegador.

**Limites.** 1.500 traços, 1.500 pontos por traço e 80.000 pontos no quadro inteiro. Com isso, o
quadro completo nunca passa de algumas centenas de KB. Quem cai da rede tem os traços em andamento
terminados pelo servidor.

**Na tela.**

- Quem desenha abre o modo desenho: a folha vira o quadro, com caneta, borracha (que só apaga os
  próprios traços), oito cores, três espessuras, **Desfazer** e **Apagar meus traços**.
- Quem só espera, a TV e o console veem o mesmo quadro ao vivo no fundo do papel, com 30% de
  opacidade, atrás de todo o conteúdo.
