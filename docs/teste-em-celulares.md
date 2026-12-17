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

## Resultado

- [ ] O pódio revela o 3º, o 2º e o campeão na TV, e o papel picado aparece.
- [ ] Cada celular mostra a colocação certa, os pontos e a resposta mais votada.
- [ ] "Jogar de novo" leva todos de volta ao lobby sem precisar escanear de novo.

## Situações difíceis

- [ ] Fechar a aba do console no meio da votação e abrir `http://localhost:3000/host` de novo:
      a partida continua.
- [ ] Um jogador fecha o navegador no meio das respostas: o console mostra "sem conexão" e
      "Próxima pergunta" segue sem ele.
- [ ] No celular com "reduzir movimento" ligado (Acessibilidade), as animações não aparecem e
      tudo continua legível.
