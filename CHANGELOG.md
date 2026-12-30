# Histórico de versões

## 1.8.0 — 2026-12-29 (branch de testes `test/novos-modos-e-refinamentos`, ainda não publicada)

- **Temas visuais**: Caderno (o de sempre), Quadro-negro, Papel Kraft e Planta Azul. O
  administrador escolhe na criação da sala, por prévias, e o console, a TV e os celulares (inclusive
  quem entra depois ou reconecta) usam o mesmo tema. A superfície muda; perguntas, cartas, botões e
  janelas continuam em papel claro, com a tinta escura. Cores fixas viraram tokens.
- **Eu também vou jogar**: o administrador entra como jogador por um link secreto (QR Code no
  console), responde, vota e pontua pelas mesmas regras, sem lançar tomates. Os controles
  continuam no computador. Abrir o link em outro aparelho assume o mesmo jogador, sem duplicar. Se
  ele ainda não entrou, **Começar partida** avisa antes e deixa voltar ou começar assim mesmo.
- **Entrada com a partida em andamento**: quem chega espera numa tela própria e entra na próxima
  pergunta (ou na próxima partida, quando não há mais perguntas para abrir), sem respostas, cartas
  ou votos das perguntas anteriores. Com a votação no final, ela não vota nessas perguntas, e a
  votação delas não espera por ela. No modo de cartas, recebe uma mão nova sem cartas repetidas.
- **Partida rápida** na tela inicial: modo e quantidade (e, se quiser, +18 e pacotes); as perguntas
  saem do banco sem repetir. Só perguntas normais, a não ser que o +18 seja marcado.
- **Pacotes temáticos** no banco: Amigos, Família, Faculdade e Trabalho, com 192 perguntas novas
  (escrita, votação e cartas, normais e +18), além do banco geral. Uma pergunta pode estar em mais
  de um pacote sem repetir o texto.
- **Prêmios da partida** na lista completa: até três selos tirados de dados reais (tomates
  recebidos, unanimidade, tempo de resposta, votos sem vitória, escolhas, respostas sem voto e
  perguntas sem resposta), cada um com o critério. Empate entre três ou mais e falta de dados: o
  prêmio não aparece.
- **Placar da noite**: soma as partidas seguidas da sala, mantém quem faltou a uma partida e
  começa do zero quem chegou. Aparece no lobby, na lista completa e no console, e só zera com
  confirmação. Quem sai e volta pelo mesmo celular mantém os pontos, mesmo com outro apelido; usar o
  apelido de outra pessoa não dá os pontos dela. Quem sai antes do pódio leva os pontos que já tinha.
- **Votação direta**: terminadas as respostas, a votação já abre junto com elas, sem a etapa de só
  ler. Textos novos: "Qual foi a melhor resposta?" e "Quem você escolhe?".
- **Regras que seguem a sala**: votar na própria resposta e escolher a si mesmo aparecem conforme
  a configuração (na tela inicial, como o padrão).
- **Rever a pergunta anterior sem interrupção**: enquanto o administrador revê uma pergunta com
  **← Anterior**, a partida não segue sozinha. Ao voltar ao resultado atual, o destaque conta de
  novo, inteiro.
- **Safari**: reconexão também quando o Safari restaura a página guardada, e um teste no WebKit
  com iPhone emulado no CI. Veja `docs/teste-1.8.md`.
- **`.quizpack` versão 7**: tema, administrador jogador e pacotes, com migração dos arquivos
  anteriores. O placar da noite não vai para o arquivo da sala.

## 1.7.0 — 2026-12-29 (branch de testes `test/novos-modos-e-refinamentos`, ainda não publicada)

- **Cartões dos modos em quadrados iguais**: mesma largura, mesma altura e mesmas posições
  internas, sem inclinação, numa linha só em telas largas, 2 × 2 a partir de 1024 px e uma
  coluna no celular. O conteúdo é medido pela largura do próprio cartão e sempre cabe.
- **Regras sem a seção "Bom saber"**: o guia mostra só a abertura e as etapas.
- **Explicações do "i" mais curtas**, dizendo só o que a opção faz quando está ligada. O "i" da
  quantidade desejada também aparece no lobby.
- **Tomates presos ao alvo**: o voo acompanha o avatar a cada quadro e a mancha é desenhada
  dentro do próprio avatar, então ela fica no lugar certo ao rolar a página, ao girar o celular e
  ao mudar o tamanho da janela. Se a lista completa for aberta no meio do voo, o lançamento some.
- **Segurança**: lançamentos só com o pódio aberto na TV (com a lista completa aberta, o servidor
  recusa e os celulares mostram o aviso).
- **Estabilidade**: sem rede, o celular avisa na hora em vez de guardar a ação; logo depois de
  reconectar, uma ação recusada por falta de sessão é tentada de novo; atualizações fora de ordem
  são ignoradas; os temporizadores dos tomates são limpos ao sair da tela.
- **Telas**: botões verdes mais escuros (contraste acima de 4,5:1), textos de pelo menos 14 px no
  lobby e na lista, áreas de toque maiores no logotipo e avatares do pódio que crescem no tablet.
- **Auditoria**: partidas completas nos quatro modos com sessões independentes, testes de
  segurança com pedidos forjados, seis tamanhos de tela, acessibilidade e estabilidade. Veja
  `docs/auditoria-1.7.md`.

## 1.6.0 — 2026-12-29 (branch de testes `test/novos-modos-e-refinamentos`, ainda não publicada)

- **Cartões dos modos quase quadrados** na tela inicial: duas colunas na maioria das telas, uma
  no celular e as quatro lado a lado só em telas bem largas, sem palavras uma embaixo da outra.
  Cada botão **Configurar** com a cor do seu modo: Tradicional vermelho, Quem é Mais Provável?
  azul, Cartas Sem Filtro roxo e Personalizado verde.
- **Entenda as regras** como um pequeno guia: a abertura em destaque, as etapas numeradas em
  blocos ligados por uma linha e as observações numa seção **Bom saber**. Os textos são os
  mesmos. O botão **Entendi** ficou verde.
- **A página de trás não rola com uma janela aberta** (todas as janelas e o quadro de desenho),
  inclusive com janelas uma sobre a outra; ao fechar, ela volta exatamente para onde estava.
- **Configurações da sala em grupos** (Sala, Respostas, Votação e Cartas de resposta), com as
  opções lado a lado quando cabem e uma coluna no celular. **Todas** as opções têm o "i", agora
  menor, que abre por clique, toque ou mouse e nunca sai da tela.
- **Votação anônima**, em todos os modos: nenhuma tela recebe quem já votou (ou já escolheu
  alguém), só a contagem. Independente das respostas anônimas. A pontuação não muda.
- **Perguntas do banco com o texto travado**: não dá para mudar o texto, o tipo nem a
  classificação, mas elas sobem, descem e saem da lista. O servidor recusa perguntas do banco
  alteradas. As escritas à mão continuam editáveis.
- **Trocar de modo pede confirmação** quando já há perguntas: as perguntas saem da montagem só
  depois de confirmar; Cancelar ou o X deixam tudo como estava.
- **A quantidade desejada vale o tempo todo**: ao diminuir, saem primeiro as perguntas do banco;
  se for preciso tirar perguntas escritas à mão, o jogo mostra quais e pede confirmação. O
  servidor recusa listas maiores do que a quantidade.
- **Tomates na hora**: tocar em alguém do pódio já lança, sem preparar e sem esperar o anterior.
  Vários tomates voam ao mesmo tempo, cada um com a sua mancha. O próprio celular anima antes da
  resposta do servidor e desfaz o lançamento se ele for recusado. Limite contra abuso: até 8
  lançamentos a cada 2 segundos por jogador.
- **Cores dos botões com significado**: verde para seguir e confirmar, azul para navegar,
  vermelho só para o que apaga, encerra ou não tem volta.
- Arquivo `.quizpack` versão 6 (com a votação anônima). Arquivos da versão 5 continuam sendo
  importados: perguntas do banco que tinham sido alteradas viram perguntas próprias, e a
  quantidade desejada acompanha a lista, para nada se perder.

## 1.5.0 — 2026-12-28 (branch de testes `test/novos-modos-e-refinamentos`, ainda não publicada)

- **Bancos de perguntas** dos três tipos (Escrita, Cartas e Votação), separados do baralho de
  cartas de resposta: 72 perguntas normais e 72 +18 em cada um (432 no total), originais, com ids
  estáveis. Janela **Banco de perguntas** com filtro Normais, +18 e Todas, busca e botão **+**
  para adicionar; a pergunta adicionada fica marcada e não entra duas vezes.
- **Nova pergunta** pelo botão **+**: no Personalizado, primeiro se escolhe o tipo (Escrita,
  Cartas ou Votação). Cada pergunta tem classificação **Normal** ou **+18**.
- **Modo Personalizado**: mistura os três tipos na mesma partida. O tipo de cada pergunta aparece
  em texto e ícone (não só por cor) na TV, no console e nos celulares; as mãos de cartas só são
  entregues quando chega uma pergunta de cartas.
- **Quantidade desejada** e **Completar com o banco**: janela com X, escolha entre somente
  normais, somente +18 ou as duas, e (no Personalizado) os tipos. Fechar não adiciona nada; se o
  banco não tiver perguntas suficientes, o aviso diz quantas existem e o botão adiciona só essas.
- **Ordem das perguntas**: na ordem da lista, embaralhar só as do banco ou embaralhar todas,
  sorteada no servidor ao começar a partida, sem repetir.
- **Permitir votar em si mesmo** (perguntas de votação, ligada por padrão) e **Permitir votar na
  própria resposta** (escrita e cartas, desligada por padrão), conferidas no servidor.
- **Tomates no pódio**: depois da apresentação, os jogadores pegam um tomate no celular e tocam em
  alguém do pódio. Todas as telas veem o lançamento com trajetória em arco, rotação e
  perspectiva, e uma mancha que escorre e some. Itens especiais raros (cerca de 4%: ovo, chinelo
  ou cocô de desenho) são sorteados pelo servidor. Só jogadores lançam, só com o pódio aberto,
  com intervalo mínimo entre lançamentos; o administrador e a TV assistem.
- **Pódio e Lista completa**: no celular, dá para alternar entre os dois a qualquer momento; o
  console tem **Ver lista completa** e **Voltar ao pódio** (sem repetir a apresentação).
- Janelas com botão **X** para fechar.
- Arquivo `.quizpack` versão 5: modo, tipo e classificação de cada pergunta, ordem, embaralhamento,
  quantidade desejada e as regras de voto. Arquivos das versões 1 a 4 continuam sendo importados.

## 1.4.0 — 2026-12-22 (branch de testes `test/novos-modos-e-refinamentos`, ainda não publicada)

- **Respostas anônimas** no modo Tradicional: nova opção da sala. Durante a revelação e a
  votação, ninguém vê quem escreveu cada resposta (nem o administrador); os autores aparecem no
  resultado de cada pergunta. O voto vai por uma chave sorteada da resposta, então o celular nem
  recebe o autor antes da hora. As respostas mantêm a mesma posição quando os autores aparecem.
- **Nenhum texto alinhado à esquerda ou à direita**: frases curtas, títulos e rótulos ficam no
  centro; textos corridos (regras, avisos, dicas, pontuação) ficam justificados, com a última
  linha no centro.
- **Entenda as regras**: as explicações longas dos modos saíram das telas e foram para uma janela,
  em texto e em tópicos (Como funciona e Bom saber). O botão aparece na tela inicial, na criação
  da sala, no lobby do administrador e no lobby do celular.
- Criação da sala centralizada e mais limpa: as explicações de cada opção ficam no "i".
- Lobby do administrador com o resumo da sala em etiquetas curtas, no lugar de uma frase longa.
- Menu do administrador centralizado; em telas menores, as ferramentas ficam em **Mais opções** e a
  ação principal continua à mão.
- Tela da TV: pergunta, respostas e controles centralizados; os cartões de resposta se dividem em
  linhas equilibradas conforme a quantidade; no lobby, os jogadores cabem na tela junto com o QR
  Code, também em TVs de 720p.
- Cartões de resposta com o autor em cima e a resposta embaixo, centralizados.
- Textos neutros de gênero no resultado do Quem é Mais Provável? ("foi a pessoa mais escolhida").
- Arquivo `.quizpack` versão 4 (com a opção de respostas anônimas); arquivos das versões 1 a 3
  continuam sendo importados, com os autores visíveis, como antes.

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
