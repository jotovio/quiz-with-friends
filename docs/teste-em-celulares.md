# Roteiro de teste em celulares reais

Os testes automáticos simulam celulares no navegador, mas não substituem aparelhos de verdade.
Use este roteiro numa partida com pelo menos **um iPhone e um Android**, e anote o que der
errado (modelo do celular, navegador e o que aconteceu).

## Preparação

- [ ] `npm run jogar` no computador; o QR Code aparece no terminal e no console.
- [ ] Os celulares estão no mesmo Wi-Fi do computador.

## Entrada e lobby

- [ ] A câmera do iPhone e a do Android leem o QR Code e abrem a tela "Quem é você?".
- [ ] Digitar o código na página inicial também funciona.
- [ ] O teclado não cobre o campo do apelido nem o botão "Entrar no lobby".
- [ ] O jogador aparece no console e na TV na hora.
- [ ] Trocar o personagem no lobby atualiza o avatar no console.

## Respostas

- [ ] A pergunta cabe na tela sem rolar para os lados, em pé e deitado.
- [ ] O teclado não esconde o campo de resposta nem o botão de enviar.
- [ ] Bloquear a tela por 1 minuto no meio da digitação e desbloquear: o texto continua lá e o
      selo volta a "Conectado ao servidor" em poucos segundos.
- [ ] Enviar a resposta, recarregar a página: aparece "Resposta enviada!".

## Revelação e votação

- [ ] As respostas aparecem com nome e avatar, fáceis de ler na TV a 3 metros.
- [ ] A própria resposta aparece bloqueada; dá para escolher outra e confirmar.
- [ ] Desligar o Wi-Fi do celular por 10 segundos e religar durante a votação: o celular volta
      sozinho e ainda dá para votar.

## Novidades da 1.1.0

- [ ] Exportar a sala, fechar tudo, abrir de novo e importar o arquivo: perguntas, quebras de linha e
      opções voltam iguais.
- [ ] Com tempo de 15 s: a contagem aparece na TV e no celular, fica vermelha nos últimos 10 s, e a
      pergunta fecha sozinha quando zera.
- [ ] Bloquear o celular no meio da contagem e desbloquear: a contagem continua de onde estava.
- [ ] Cada pergunta abre com a folha cobrindo a anterior e o número indo para o cabeçalho, ao mesmo
      tempo na TV e nos celulares.
- [ ] Na TV, tocar em **Ativar som**: a abertura da pergunta, a contagem dos últimos segundos e o
      pódio tocam só na TV. Com a TV fechada, os sons saem do console.
- [ ] No celular, enviar resposta e votar fazem um som curto; o botão de som desliga.

## Resultado

- [ ] O pódio mostra o 3º e o 2º; na vez do campeão, a TV escurece, dois círculos de luz passeiam
      durante o rufar e ele aparece com papel picado.
- [ ] Recarregar a TV no meio do pódio continua do ponto certo.
- [ ] Cada celular mostra a colocação certa, os pontos e a resposta mais votada.
- [ ] "Jogar de novo" leva todos de volta ao lobby sem precisar escanear de novo.

## Situações difíceis

- [ ] Fechar a aba do console no meio da votação e abrir `http://localhost:3000/host` de novo:
      a partida continua.
- [ ] Um jogador fecha o navegador no meio das respostas: o console mostra "sem conexão" e
      "Próxima pergunta" segue sem ele.
- [ ] No celular com "reduzir movimento" ligado (Acessibilidade), as animações não aparecem e
      tudo continua legível.
