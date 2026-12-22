# Histórico de versões

## 1.3.0 — 2026-12-22 (branch de testes `test/novos-modos-e-refinamentos`, ainda não publicada)

- Escolha do modo de jogo na tela inicial: **Tradicional**, **Quem é Mais Provável?** e
  **Cartas Sem Filtro**, cada um com descrição, desenho e botão para configurar.
- **Quem é Mais Provável?**: as opções são as pessoas da sala (vale escolher a si mesmo); o
  resultado mostra o mais escolhido, os votos de cada um e os empates, sem sorteio.
- **Cartas Sem Filtro**: mãos de três cartas sorteadas pelo servidor, sem carta repetida entre
  mãos, entregues só ao dono; cartas anônimas até o fim da votação; modalidades Normal e +18
  (cartas +18 nunca entram na Normal); opção "Reiniciar cartas de resposta a cada pergunta", com
  dica no "i" que também abre por toque; botão "Reiniciar mão" com limite (nenhuma, 1, 2, 3 ou
  ilimitado) controlado no servidor; baralho que recicla o descarte sem repetir cartas.
- Votação a cada pergunta ou somente no final, em todos os modos.
- Destaque do vencedor de cada pergunta (cresce e brilha por 4,5 s, as outras ficam apagadas),
  com os votos de cada resposta e empates marcados; depois do destaque a partida segue sozinha.
- **Rever votação** para o administrador, pergunta por pergunta, depois de todas as votações.
- Lobby da TV em duas faixas: entrada em destaque (QR Code bem maior, código e passos) em cima e
  os jogadores numa fileira embaixo, que se ajusta para salas cheias sem cortar nomes.
- Editor de personagem centralizado, com categorias e grades equilibradas; novos personagens
  (Coelhinho, Sapinho, Robozinho), cores (Menta, Lilás, Coral, Cinza) e acessórios de rosto
  (Óculos escuros, Sardas, Máscara, Curativo).
- Arquivo `.quizpack` versão 3 (modo e novas opções); arquivos das versões 1 e 2 continuam
  sendo importados, como modo Tradicional com votação no final.

## 1.2.0 — 2026-12-18

- Quadro de desenho colaborativo na sala de espera, em tempo real, com autoria validada no servidor
  (cada um só apaga os próprios traços) e o quadro visível no fundo para quem só espera.
- Título "Quiz With Friends" com as palavras separadas; letras com perna não são mais cortadas.
- Tela de entrada com título e nome da partida centralizados, QR Code maior e passos alinhados.
- Menu fixo do administrador no pé da tela, com Editar perguntas, Exportar sala, Abrir tela da TV,
  Encerrar sala e a ação da fase.
- Exportar sala só depois de criar a sala, sempre com o estado atual; Importar sala mais discreto.
- Tela de perguntas sem as barrinhas de progresso: só o número, o enunciado e a barra de tempo.
- Pódio com dois círculos de luz só na vez do campeão.
- Avanço automático começa desmarcado.
- Novos personagens (Gatinho, Ursinho, Fantasminha), cores (Amarelo, Turquesa, Marrom) e acessórios
  (Boné, Fone, Flor, Bigode).

## 1.1.0 — 2026-12-18

- Exportar e importar a configuração da sala (`.quizpack`, formato versão 2), com validação estrita,
  prévia e importação atômica.
- Perguntas com quebra de linha.
- Tempo para responder controlado pelo servidor, com contagem na tela e motivo de cada resposta que
  faltou (tempo esgotado, sem conexão ou pergunta fechada antes).
- Abertura de 3 s em cada pergunta (Cobrir e Transformar), sincronizada pelo horário do servidor.
- Gerenciador de áudio com sons sintetizados, volume, mudo e alto-falante único da sala.
- Apresentação do pódio com luzes, holofotes, rufar de tambor, fanfarra e papel picado; ranking e
  resultado individual no fim.
- Relógio do servidor como referência para todos os tempos (ADR 0006).

## 1.0.0 — 2026-12-17

- Primeira versão completa: salas, lobby, respostas, revelação, votação, pódio, ranking e jogar de
  novo.
