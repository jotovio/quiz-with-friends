# QuizWithFriends

Jogo de perguntas e votação para jogar com amigos na mesma sala. O administrador escolhe o modo,
cria as perguntas e roda o jogo no próprio computador; os amigos entram pelo celular, conectados
ao mesmo Wi-Fi, respondem ao mesmo tempo e votam na melhor resposta.

Nada fica salvo: quando o servidor é fechado, a partida inteira é apagada.

> Versão **1.8.0** (em avaliação na branch `test/novos-modos-e-refinamentos`; a `main` continua
> na 1.2.0). A partida funciona do começo ao fim nos quatro modos e foi testada com a sala cheia
> (20 jogadores simulados), quedas de conexão, páginas recarregadas em todas as fases e verificação de
> acessibilidade. Guia completo em [`docs/guia-de-uso.md`](docs/guia-de-uso.md).

### Novidades da 1.8.0

- **Temas visuais**: Caderno, Quadro-negro, Papel Kraft e Planta Azul, escolhidos na criação da sala.
- **Eu também vou jogar**: o administrador joga pelo celular e continua comandando pelo computador.
- **Quem chega no meio** entra na próxima pergunta; **partida rápida** na tela inicial.
- **Pacotes temáticos** (Amigos, Família, Faculdade, Trabalho), **prêmios** e **placar da noite**.
- **Votação direta** com "Qual foi a melhor resposta?" e regras que seguem a configuração.
- Detalhes e como repetir os testes em [`docs/teste-1.8.md`](docs/teste-1.8.md).

### Novidades da 1.7.0

- **Cartões dos modos** em quadrados iguais e alinhados.
- **Regras** mais enxutas e **explicações do "i"** mais curtas.
- **Tomates** que ficam no alvo ao rolar a página ou girar o celular.
- **Auditoria** completa: partidas nos quatro modos, segurança, telas e estabilidade
  ([como repetir os testes](docs/auditoria-1.7.md)).

### Novidades da 1.6.0

- **Tela inicial** com cartões quase quadrados e um botão de cada cor.
- **Regras** apresentadas como um guia, e a página de trás não rola com janelas abertas.
- **Configurações em grupos**, todas com o "i" explicando cada opção.
- **Votação anônima** em todos os modos.
- **Perguntas do banco** com o texto travado, **troca de modo** com confirmação e a
  **quantidade desejada** respeitada.
- **Tomates na hora**, vários de uma vez.

### Novidades da 1.5.0

- **Banco de perguntas** com 432 perguntas originais (normais e +18) para os três tipos.
- **Modo Personalizado**: escrita, cartas e votação misturadas na mesma partida.
- **Completar com o banco** até a quantidade desejada, e **embaralhar** a ordem das perguntas.
- Regras **votar em si mesmo** e **votar na própria resposta**.
- **Tomates no pódio**, lançados pelo celular e vistos em tempo real em todas as telas.

### Novidades da 1.4.0

- **Respostas anônimas** no modo Tradicional: os autores só aparecem no resultado de cada pergunta.
- **Textos centralizados ou justificados**, nunca encostados num canto.
- **Entenda as regras**: as explicações de cada modo ficam numa janela, e as telas ficam mais limpas.
- **Menu do administrador** centralizado, com **Mais opções** em telas menores.
- **TV e celular** reorganizados para caber melhor em cada tamanho de tela.

### Novidades da 1.3.0

- **Três modos de jogo**, escolhidos na tela inicial:
  - **Tradicional**: cada um escreve a sua resposta.
  - **Quem é Mais Provável?**: as respostas são as pessoas da roda (vale escolher a si mesmo).
  - **Cartas Sem Filtro**: cada um responde com uma carta da própria mão, sem saber quem jogou o
    quê até o fim da votação. Modalidades Normal e +18.
- **Votação a cada pergunta** ou **somente no final**, em qualquer modo.
- **Destaque do vencedor** de cada pergunta, com os votos e os empates.
- **Rever votação**: o administrador revê todas as perguntas, com respostas, autores e votos.
- **Lobby da TV** com o QR Code bem maior e os jogadores numa fileira embaixo.
- **Editor de personagem** reorganizado, com novos personagens, cores e acessórios de rosto.

### Novidades da 1.2.0

- **Quadro de desenho na sala de espera**: quem quiser desenha junto com os outros, ao vivo, e
  só consegue apagar os próprios traços. Os outros veem os desenhos no fundo da tela.
- **Menu fixo do administrador** no pé da tela, com o botão **Editar perguntas** em destaque.
- **Tela de entrada** reorganizada, com o QR Code maior.
- **Mais personagens, cores e acessórios**.
- **Pódio** com dois círculos de luz na vez do campeão.

### Novidades da 1.1.0

- **Exportar e importar a sala** em arquivo `.quizpack`, para preparar as perguntas antes da festa.
- **Quebras de linha** nas perguntas.
- **Tempo para responder**: sem limite, de 15 s a 2 min ou personalizado. O computador do jogo é
  quem fecha a pergunta quando o tempo acaba.
- **Abertura animada de cada pergunta**, com as transições Cobrir e Transformar, igual em todas
  as telas.
- **Sons sintetizados**: abertura, contagem dos últimos segundos na TV, resposta enviada e voto.
  Têm controle de volume e mudo.
- **Pódio com luzes e holofotes**: 3º lugar, 2º, rufar de tambor e o campeão com festa. No fim, o
  ranking completo e o resultado de cada um.

## Requisitos

- Node.js **22.12 ou mais novo** (confira com `node -v`).
- Computador e celulares conectados **no mesmo Wi-Fi**.

## Como jogar (hospedar uma partida)

```bash
npm install      # só na primeira vez
npm run jogar    # gera a versão otimizada e inicia o servidor
```

O terminal mostra o endereço na rede local e um QR Code, e o navegador abre sozinho na página
do jogo. Depois:

1. No computador, escolha o modo de jogo na tela inicial e clique em **Configurar**. Escreva as
   perguntas, ajuste as opções (por exemplo, votação a cada pergunta ou somente no final) e
   confirme. A sala só pode ser criada no computador que está rodando o jogo.
2. O console mostra o QR Code e o código. Os amigos escaneiam pelo celular, escolhem apelido e
   avatar e aparecem no lobby na hora.
3. Para usar uma TV, clique em **Abrir tela da TV** e arraste a janela para ela.
4. Com pelo menos 2 jogadores, clique em **Começar partida**.
5. Cada um responde pelo celular. Para seguir, clique em **Próxima pergunta**; com a opção **Avançar
   sozinho quando todos responderem**, a pergunta avança sem você. Na última, o botão vira **Encerrar respostas**.
6. Clique em **Começar a revelação**. A TV mostra as respostas da primeira pergunta, com o autor de
   cada uma, e a votação já abre junto. Com a votação encerrada, **← Anterior** e **Seguinte →**
   mostram as perguntas já reveladas.
7. Cada um escolhe pelo celular a melhor resposta (por padrão, não dá para votar na própria). A votação fecha sozinha quando todos votam, ou em **Encerrar
   votação**. Os pontos ficam escondidos até o final: cada voto vale 10 pontos, e a resposta mais
   votada de cada pergunta ganha 3 pontos de bônus. Se duas empatarem no topo, cada uma ganha 2;
   com três ou mais empatadas, ninguém ganha bônus naquela pergunta.
8. Depois da última pergunta, **Ver o pódio** revela o 3º, o 2º e o campeão. Em seguida,
   **Ver lista completa** mostra todos na TV, e cada celular mostra o resultado da pessoa.
   No menu do administrador, **Rever votação** mostra de novo cada pergunta, com as respostas,
   os autores, os votos, o vencedor e os empates.
9. **Jogar de novo** volta para o lobby com as mesmas pessoas. Dá para editar as perguntas
   no console antes de começar.

Para encerrar tudo, pressione `Ctrl+C` no terminal.

Opções úteis:

| Comando                          | Para que serve                                                   |
| -------------------------------- | ---------------------------------------------------------------- |
| `npm start`                      | Inicia sem gerar a versão de novo (depois de um `npm run build`) |
| `npm start -- --port 3100`       | Usa outra porta, se a 3000 estiver ocupada                       |
| `npm start -- --no-open`         | Não abre o navegador automaticamente                             |
| `HOST_IP=192.168.0.20 npm start` | Força um IP, se a detecção escolher a rede errada (Linux)        |

Os passos acima são os do modo Tradicional com votação no final. Os outros modos e a votação a
cada pergunta estão no [guia de uso](docs/guia-de-uso.md#modos-de-jogo).

## Rodar a versão de testes (1.8.0)

A versão nova fica na branch `test/novos-modos-e-refinamentos`, separada da `main`:

```bash
git fetch origin
git switch test/novos-modos-e-refinamentos
npm install
npm run jogar
```

Para voltar à versão principal, use `git switch main` e rode `npm run jogar` de novo.

## Se os celulares não conseguirem entrar

1. **Confira o Wi-Fi.** Celulares e computador precisam estar na mesma rede, e não na rede de
   dados móveis.
2. **Firewall do Windows.** Na primeira vez que o servidor iniciar, o Windows pergunta se o
   Node.js pode se comunicar na rede. Marque **Redes privadas** e clique em **Permitir**. Se a
   janela foi fechada sem permitir, procure por "Permitir um aplicativo pelo Firewall do
   Windows" e libere o Node.js em redes privadas. Confira também se o Wi-Fi está marcado como
   rede **Privada** nas configurações de rede.
3. **Firewall do Linux Mint.** Normalmente não bloqueia. Se você ativou o firewall (`ufw`),
   libere a porta: `sudo ufw allow 3000/tcp`.
4. **Redes que isolam aparelhos.** Wi-Fi de visitantes, de faculdades e de empresas costuma
   impedir que os aparelhos conversem entre si. Nesse caso, use o roteador do celular do
   administrador.

## Desenvolvimento

```bash
npm run dev      # front-end com recarga automática + servidor do jogo
npm run format:check # formatação (o CI exige)
npm run check    # lint, tipos, testes e build
npm run test:e2e # abre o console e vários "celulares" no navegador e testa a sala de verdade
```

Na primeira vez, o `test:e2e` precisa do navegador do Playwright: `npx playwright install chromium`.
As fotos das telas ficam em `test-results/telas/`.

No modo de desenvolvimento, o endereço continua sendo `http://<ip-do-computador>:3000`, então
dá para testar pelo celular enquanto programa.

| Pasta     | Conteúdo                                           |
| --------- | -------------------------------------------------- |
| `client/` | Front-end em React (Vite + Tailwind CSS)           |
| `server/` | Servidor do jogo em Node.js com Socket.IO          |
| `shared/` | Tipos dos eventos e regras usadas pelos dois lados |
| `tests/`  | Testes unitários e de integração (Vitest)          |
| `docs/`   | Estado do projeto, arquitetura, guias e decisões   |
