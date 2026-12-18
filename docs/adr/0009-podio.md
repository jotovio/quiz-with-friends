# ADR 0009 — Apresentação sincronizada do pódio

- **Status:** aceita
- **Data:** 2026-12-18

## Decisão

O pódio virou uma apresentação de 19,5 segundos com roteiro fixo (`shared/game/podium.ts`), contado
a partir de `phaseStartedAt`:

| Momento   | O que acontece                                                             |
| --------- | -------------------------------------------------------------------------- |
| 0 a 1,5 s | as luzes baixam: a tela escurece, sem ficar preta                          |
| 1,5 s     | dois holofotes começam a passear pelo palco                                |
| 5,5 s     | os holofotes param no 3º lugar, que aparece                                |
| 8,5 s     | depois, no 2º lugar                                                        |
| 11 s      | rufar de tambor, holofotes agitados                                        |
| 14 s      | os holofotes se juntam no 1º lugar                                         |
| 14,5 s    | o campeão aparece com fanfarra, "êêê!" da plateia e chuva de papel picado  |
| 18 s      | as luzes voltam                                                            |
| 19,5 s    | pódio completo ao lado do ranking; cada celular mostra o próprio resultado |

- **Sincronia e recarga.** Como nas transições, as animações CSS usam atraso negativo calculado
  pelo horário do servidor, e as revelações vêm do mesmo roteiro. Quem recarrega entra no ponto
  certo. O papel picado só cai no momento do campeão, e não de novo para quem recarrega depois.
- **Holofotes.** Os holofotes medem onde cada degrau está e vão até ele com `translateX`. Usam
  `mix-blend-mode: screen` sobre a camada escura.
- **Nomes legíveis no escuro.** Nome e pontos ficam em etiquetas brancas.
- **Empates.** Empatados dividem o degrau, e o holofote ilumina o degrau inteiro. Quando um lugar
  não existe (por exemplo, dois empatados em 1º fazem o próximo ser 3º), o momento dele passa em
  silêncio.
- **Sons.** Holofote, revelações, rufar e vitória tocam no alto-falante da sala, cada um uma vez.
  Um som já passado não toca para quem chega depois.
- **Movimento reduzido.** Sem holofotes e com o escurecimento parado, mas as revelações acontecem
  nos mesmos momentos.
- **Pular.** O administrador pode ir direto ao ranking a qualquer momento; a fase do ranking mostra
  o pódio iluminado ao lado do ranking.

## Revisão (dezembro de 2026)

Os holofotes em forma de feixe foram trocados por **dois círculos de luz** com borda difusa, que
aparecem **só na vez do campeão**. O 3º lugar aparece aos 2 s e o 2º aos 5 s, sem luzes. Aos 8,5 s
a tela escurece, os círculos acendem e passeiam durante o rufar. Aos 11,5 s eles se juntam no 1º
lugar, e o campeão aparece aos 12 s. O fim vem aos 17 s. Os círculos ficam atrás dos nomes, para não
apagar o texto do vencedor.
