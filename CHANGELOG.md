# Histórico de versões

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
