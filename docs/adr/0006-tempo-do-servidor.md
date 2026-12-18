# ADR 0006 — O relógio do servidor manda no tempo da partida

- **Status:** aceita
- **Data:** 2026-12-18

## Contexto

As próximas funções dependem de tempo: o limite para responder, as transições entre perguntas, a
contagem regressiva e a sequência do pódio. Cada aparelho tem o seu relógio, às vezes adiantado ou
atrasado em segundos, e qualquer um pode recarregar a página no meio de uma animação.

## Decisão

**Horários absolutos no estado.** A partida guarda `phaseStartedAt`, o horário do servidor em que a
etapa atual começou (mudança de fase ou de pergunta). Os prazos que vierem depois (fim do tempo,
abertura da pergunta) também serão horários absolutos do servidor, nunca "faltam N segundos".

**Cada aparelho mede a diferença de relógio.** Ao conectar e a cada 30 segundos, o cliente faz
cinco pings (`client:ping`) e usa a medida de ida e volta mais rápida, como no NTP. Antes da
primeira medida, usa a hora que vem em cada `room:update`. O relógio local usa
`performance.now()`, que não pula se a hora do aparelho mudar.

**A tela desenha, o servidor decide.** Contagens e animações são calculadas a partir desses
horários, então quem recarrega a página continua do ponto certo em vez de recomeçar. Mas nenhuma
animação ou contagem local muda o estado da partida: fechar a pergunta por tempo é decisão do
servidor.

**TV aberta.** O servidor conta as conexões da tela separada da TV e envia `displayOnline` a todos.
Quando ela está aberta, os sons da sala tocam só nela; quando não está, o console do administrador
faz esse papel.
