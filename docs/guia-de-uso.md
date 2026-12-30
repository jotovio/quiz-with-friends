# Guia de uso do QuizWithFriends

## Antes da festa

1. Instale o **Node.js 22.12 ou mais novo** no computador que vai hospedar (confira com
   `node -v`).
2. Baixe o projeto e, dentro da pasta, rode `npm install` uma vez.
3. Ligue o computador e os celulares **no mesmo Wi-Fi**.

## Modos de jogo

Na tela inicial, escolha o modo e clique em **Configurar**. O modo fica fixo na sala depois de
criada. O botão **Entenda as regras** (na tela inicial, na criação da sala e nos lobbies do
administrador e do celular) abre as regras do modo, como um pequeno guia: a ideia do modo e as
etapas numeradas.

Enquanto a sala ainda está sendo montada, dá para trocar o modo no topo da tela. Se já houver
perguntas na lista, o jogo pergunta antes: mudar de modo tira as perguntas atuais da montagem e
recomeça a lista para o modo novo (as outras configurações continuam). **Cancelar** ou o X deixam
tudo como estava. O mesmo aviso aparece se você voltar à tela inicial e escolher outro modo com
perguntas no rascunho.

### Tradicional

Cada jogador escreve a própria resposta. Depois, as respostas aparecem com o autor e a votação já
aberta: cada um vota na que achou melhor ("Qual foi a melhor resposta?"). Por padrão, não dá para
votar na própria; a sala pode liberar, e as regras mostram o que vale na sala.

**Respostas anônimas** (opção da sala, com dica no "i"): durante a revelação e a votação, as
respostas aparecem sem o nome de quem escreveu, para ninguém votar no amigo em vez da resposta.
Nem a TV, nem o console, nem os outros celulares recebem o autor antes da hora: cada um só
reconhece a própria resposta. Quando a votação daquela pergunta termina, os autores aparecem
junto com os votos, sem as respostas trocarem de lugar.

### Personalizado

Mistura os três tipos de pergunta na mesma partida: **Escrita** (cada um escreve), **Cartas** (cada
um joga uma carta da mão) e **Votação** (cada um escolhe uma pessoa da sala). Cada pergunta da
lista tem o seu tipo, escolhido ao criar a pergunta ou mudado no seletor ao lado dela. Na TV, no
console e nos celulares, o tipo aparece em texto e com um ícone antes de cada pergunta, e a tela
muda sozinha de um tipo para o outro. As cartas de resposta só são entregues quando chega a
primeira pergunta de cartas, e as opções de cada tipo (respostas anônimas, cartas, votos) aparecem
na criação da sala só se houver pelo menos uma pergunta daquele tipo.

### Quem é Mais Provável?

Você escreve situações, como "Quem é mais provável de dormir no cinema?". No celular, as opções
são as pessoas da sala, inclusive a própria pessoa: não há campo de texto, e escolher alguém já é
o voto. Ninguém fica sabendo quem escolheu quem. O resultado mostra o mais escolhido e quantos
votos cada um recebeu. Se houver empate no topo, todos os empatados aparecem em destaque, sem
sorteio. Cada vez que alguém escolhe você vale 10 pontos, com o mesmo bônus do modo Tradicional.

### Cartas Sem Filtro

Você escreve as perguntas (dá para usar lacunas, como "O segredo de um churrasco perfeito é
______."). Cada jogador recebe três cartas sorteadas pelo computador do jogo e responde tocando
numa carta da própria mão e em **Jogar esta carta**. Só o dono vê a própria mão: nem a TV, nem o
console, nem os outros celulares recebem essas cartas, e nenhuma carta está em duas mãos ao mesmo
tempo.

As cartas aparecem na TV sem o nome de quem jogou. Os autores só aparecem quando a votação daquela
pergunta termina.

Opções do modo:

- **Modalidade das cartas**: **Normal** (cartas leves, para qualquer turma) ou **+18** (humor
  pesado, sexo, palavrões e assuntos sombrios, misturados com as cartas normais). Na Normal,
  nenhuma carta +18 entra no baralho. As cartas não usam nomes de pessoas reais, não fazem piada
  contra grupos e não envolvem menores.
- **Reiniciar cartas de resposta a cada pergunta** (dica no botão "i", que abre com o mouse, o
  teclado ou um toque):
  - ligada: no fim de cada pergunta, as cartas da mão vão para o descarte e cada um recebe três
    cartas novas;
  - desligada: as cartas continuam na mão e chegam mais duas a cada pergunta (até 15 na mão).
- **Quantas vezes cada jogador pode reiniciar a mão** (só com a opção acima desligada): nenhuma,
  1, 2, 3 vezes ou ilimitado. O botão **Reiniciar mão** troca todas as cartas da mão por três
  novas, mostra quantas vezes ainda dá para usar e trava quando acaba. O limite é conferido pelo
  computador do jogo, e não só pela tela.

Se o baralho acabar, as cartas descartadas são embaralhadas de novo. Se mesmo assim faltar carta,
cada um recebe o que der, sem nunca repetir uma carta que já está em outra mão.

## Partida rápida

Na tela inicial, **Partida rápida → Jogar agora** abre a sala em poucos toques: escolha o modo e a
quantidade de perguntas. As perguntas saem do banco, sem repetir, e o resto usa as configurações
padrão (com o avanço automático ligado). Só entram perguntas normais, a não ser que você marque
**Incluir perguntas +18**. Em **Escolher pacotes (opcional)**, dá para limitar os assuntos. Se o
banco não tiver perguntas suficientes, a janela diz quantas há. No Personalizado, os três tipos se
revezam. A criação completa continua no **Configurar** de cada modo.

## Temas visuais

Em **Aparência**, na criação da sala, escolha o tema pelas prévias: **Caderno** (o de sempre),
**Quadro-negro** (lousa verde com moldura de madeira), **Papel Kraft** (papel pardo) ou **Planta
Azul** (azul de projeto com grade). A página de criação já mostra o tema escolhido. O console, a
TV e todos os celulares usam o mesmo tema, inclusive quem entra depois ou reconecta, e o tema vai
junto no `.quizpack`. Perguntas, cartas, botões e janelas continuam em papel claro, para a leitura
ficar boa em qualquer tema.

## Eu também vou jogar

Marque **Eu também vou jogar** (grupo Sala) para participar das perguntas. No lobby, o console
mostra o cartão **Você também joga** com um QR Code só seu: escaneie com o seu celular (ou use
**Jogar neste computador (nova aba)**), escolha o apelido e o personagem. Você responde, vota e
pontua pelas mesmas regras dos outros, aparece no pódio e não lança tomates. Os controles continuam
no console. Se o celular perder a sessão, abra o link de novo: ele volta para o mesmo jogador, sem
criar outro. Durante a partida, o link fica em **Meu link de jogador** no menu. O link nunca aparece
na TV nem para os outros jogadores.

Se você clicar em **Começar partida** sem ter entrado, o console pergunta antes: **Voltar e entrar**
ou **Começar sem mim**. Começando sem você, ainda dá para entrar pelo link e jogar a partir da
próxima pergunta, se houver.

## Quem chega no meio da partida

Com a partida em andamento, quem entra pelo código ou pelo QR Code vê "Você chegou no meio da
partida!", com quem está jogando e em que pé está a partida. A pessoa começa na próxima pergunta
(ou, quando não há mais perguntas para abrir, na próxima partida), sem respostas nem cartas das
perguntas anteriores. Com a votação no final, ela só vota a partir da pergunta em que entrou; nas
anteriores, o celular avisa e a votação não espera por ela. No Cartas Sem Filtro, ela recebe uma mão
nova, sem cartas repetidas.

## Prêmios e placar da noite

Na lista completa, aparecem até três **prêmios da partida**, sempre a partir de dados reais, com o
critério escrito: **Alvo favorito dos tomates** (quem mais recebeu lançamentos no pódio, pelo menos
3), **Unanimidade** (levou todos os votos de uma pergunta), **Dedo mais rápido** (menor tempo
médio de resposta), **Quase lá** (votos sem vencer nenhuma pergunta), **Celebridade da roda** (mais
escolhido nas perguntas de votação), **Ninguém entendeu** (respostas sem nenhum voto) e **Sumiu no
mapa** (perguntas sem resposta). Empate entre duas pessoas: as duas levam; entre três ou mais, ou
sem dados suficientes, o prêmio não aparece.

O **placar da noite** soma as partidas seguidas da sala (**Jogar de novo**). Quem faltou a uma
partida mantém os pontos; quem chegou começa do zero. Quem sai da sala e volta pelo mesmo celular
(no mesmo navegador) continua com os pontos, mesmo com outro apelido; outra pessoa que use o apelido
dela começa do zero. Trocar de celular ou limpar os dados do navegador também recomeça do zero, a
não ser para o administrador, que volta pelo link dele em qualquer aparelho. Ele aparece no lobby entre as partidas, na lista completa a partir
da segunda partida e em **Placar da noite**, no menu do console, onde também dá para zerar (com
confirmação). Ele vive no computador do jogo enquanto a sala estiver aberta e não vai para o
`.quizpack`.

## Banco de perguntas

O botão **Banco de perguntas**, na criação da sala e em **Editar perguntas** no lobby, abre uma
lista pronta (no Personalizado, há uma aba por tipo). Além do banco geral (72 perguntas normais e
72 +18 de cada tipo), há os **pacotes temáticos** Amigos, Família, Faculdade e Trabalho, com
perguntas dos três tipos, normais e +18. Em **Pacotes de perguntas**, marque os assuntos que quer
(sem nenhum marcado, vale tudo); a escolha vale para o banco, para o **Completar** e fica salva na
sala. Escolha **Normais**, **+18** ou **Todas** e toque no **+** para colocar a pergunta na sala.
Ela fica marcada com ✓ e não entra duas vezes; tocar no ✓ tira a pergunta da sala.

O texto, o tipo e a classificação das perguntas do banco não podem ser mudados (aparece "Do banco ·
texto fixo"), mas elas sobem, descem e saem da lista como qualquer outra. As perguntas escritas
por você continuam editáveis. O computador do jogo também confere: uma pergunta do banco alterada
é recusada.

O botão **+ Nova pergunta** cria uma pergunta em branco (no Personalizado, primeiro escolha o
tipo). Cada pergunta tem a classificação **Normal** ou **+18**.

### Quantidade desejada e Completar com o banco

Em **Quantidade desejada**, diga quantas perguntas a partida deve ter. O botão **Completar com o
banco** abre uma janela que mostra quantas você já adicionou e pergunta o conteúdo: **Somente
perguntas normais**, **Somente perguntas +18** ou **Perguntas normais e +18** (no Personalizado,
também os tipos). O sorteio não repete nenhuma pergunta que já está na sala. Se faltar pergunta
no banco, a janela avisa quantas existem e o botão adiciona só essas. O X e o **Cancelar** fecham
sem adicionar nada.

A quantidade vale o tempo todo: a lista nunca passa dela. Se você diminuir a quantidade, as
perguntas que sobram saem da lista, primeiro as do banco (a partir do fim). Se ainda assim for
preciso tirar perguntas escritas por você, o jogo mostra quais e pede confirmação. Aumentar a
quantidade não inventa perguntas: use **Completar com o banco** de novo, sem repetir nenhuma. O
mesmo vale em **Editar perguntas**, no lobby.

### Ordem das perguntas

- **Na ordem da lista**: como está no editor.
- **Embaralhar só as do banco**: as perguntas escritas por você ficam no lugar, e as do banco
  trocam de lugar entre si.
- **Embaralhar todas**: a ordem inteira é sorteada.

O sorteio é feito pelo computador do jogo ao começar a partida, igual para todas as telas.

### Votar em si mesmo e na própria resposta

- **Permitir votar em si mesmo** (perguntas de votação, ligada por padrão): desligada, o próprio
  nome aparece bloqueado no celular.
- **Permitir votar na própria resposta** (perguntas de escrita e de cartas, desligada por padrão):
  ligada, a própria resposta vira uma opção de voto e o voto conta pontos normalmente.

As duas regras são conferidas pelo computador do jogo, e não só pela tela.

## Configurações da sala

As opções ficam em grupos: **Sala** (nome, seu nome, **Eu também vou jogar** e máximo de jogadores), **Respostas** (tempo,
avançar sozinho, trocar a resposta e respostas anônimas), **Votação** (quando votar, votação
anônima e as regras de voto) e, quando há perguntas de cartas, **Cartas de resposta**. Toda opção
tem um "i": toque nele (ou passe o mouse, no computador) para ver o que ela faz. O tema fica em
**Aparência**, logo abaixo.

### Votação anônima

Em nenhum modo alguém vê em quem cada pessoa votou: só a contagem aparece no resultado. Com a
**Votação anônima** ligada, o jogo vai além e esconde também quem já votou (ou já escolheu
alguém, nas perguntas de votação): as telas mostram só "2 de 5 já votaram", sem marcar ninguém, e
o computador do jogo nem envia essa lista para os aparelhos. A pontuação e o resultado não mudam.
Ela funciona em todos os modos e é independente das **Respostas anônimas** (que escondem quem
escreveu cada resposta).

## Quando votar

Em todos os modos, ao criar a sala:

- **Votação somente no final**: todas as perguntas primeiro; depois, as votações (ou os
  resultados, no Quem é Mais Provável?) acontecem na ordem das perguntas.
- **Votação a cada pergunta**: cada pergunta é respondida e votada antes da próxima.

Quando a votação de uma pergunta termina, a resposta mais votada cresce e brilha por alguns
segundos, com os votos de cada resposta; as outras continuam visíveis, mais apagadas. Num empate,
todas as empatadas ficam em destaque e a tela diz que foi empate. Depois do destaque, a partida
segue sozinha para a próxima pergunta (na última, o administrador abre o pódio). O administrador
também pode avançar antes, pelo botão da fase. Enquanto ele revê uma pergunta com **← Anterior**, a
partida espera; quando volta ao resultado atual com **Seguinte →**, o tempo do destaque recomeça.

## Rever votação

Depois de todas as votações (no pódio, no ranking e no fim), o menu do administrador ganha o
botão **Rever votação**. Ele mostra cada pergunta, na ordem original, com as respostas, os autores,
os votos, o vencedor e os empates. Use **← Anterior** e **Seguinte →** para navegar. É só consulta:
nada muda na partida. Como tudo fica no computador do jogo, recarregar a página não perde os
resultados.

## Quadro de desenho na sala de espera

Enquanto esperam a partida começar, os jogadores podem tocar em **Desenhar no quadro enquanto
espera**. A folha do celular vira um quadro compartilhado:

- todo mundo desenha no mesmo quadro, ao mesmo tempo, e pode rabiscar por cima do desenho dos
  outros;
- a borracha, o **Desfazer** e o **Apagar meus traços** só apagam o que você mesmo desenhou;
- quem não está desenhando, a TV e o console veem os desenhos aparecendo ao vivo, clarinhos, no
  fundo da tela;
- o quadro é apagado quando a partida começa.

## Menu do administrador

No console, os controles ficam num menu fixo no pé da tela, mesmo quando você rola a página:
conexão, som, **Editar perguntas** (enquanto a sala espera os jogadores), **Exportar sala**, **Abrir
tela da TV**, **Encerrar sala** e a ação principal do momento, como **Começar partida**. Em telas
menores, as ferramentas ficam em **Mais opções**, e a ação principal continua sempre à vista.

Em **Editar perguntas** dá para corrigir, apagar, adicionar e mudar a ordem das perguntas. As
mudanças valem na hora.

## Guardar e reaproveitar uma sala

Depois de criar a sala, o botão **Exportar sala**, no menu fixo do pé da tela, salva um arquivo
`.quizpack` com o nome da sala, as opções e as perguntas, exatamente como estão naquele momento
(com as edições, as perguntas novas e a ordem atual). O arquivo guarda também o modo, o tipo e a
classificação de cada pergunta, a ordem, o embaralhamento, a quantidade desejada e as regras de
voto. Jogadores, respostas, votos e pontos nunca vão para o arquivo. Assim dá para preparar tudo com antecedência
ou repetir a mesma brincadeira em outra festa.

Para usar o arquivo, clique em **Importar sala**, no topo da tela **Criar uma sala**, e escolha o
arquivo. O jogo mostra um resumo
antes de mudar qualquer coisa e avisa se o que está no editor vai ser substituído. A sala não é
criada sozinha: revise e clique em **Criar sala** quando quiser. Arquivos danificados ou que não
foram feitos pelo jogo são recusados, e o editor fica como estava.

## Hospedando uma partida

```bash
npm run jogar
```

O terminal mostra o endereço na rede local e um QR Code, e o navegador abre sozinho.

| Momento           | O que fazer no console                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------ |
| Criar a sala      | Escolha o modo → **Configurar** → nome da sala, seu nome, opções e as perguntas            |
| Receber os amigos | Mostre o QR Code ou o código. Quem entrar aparece na hora                                  |
| Usar uma TV       | **Abrir tela da TV** e arraste a janela para a TV (ou espelhe a tela)                      |
| Começar           | **Começar partida** (precisa de pelo menos 2 jogadores)                                    |
| Respostas         | **Próxima pergunta** / **Encerrar respostas**, ou avança sozinho se a opção estiver ligada |
| Revelação         | **Começar a revelação**: as respostas chegam com a votação aberta                          |
| Votação           | Fecha sozinha quando todos votam, ou **Encerrar votação**; depois, **← Anterior** revê     |
| Final             | **Ver o pódio** → **Ver lista completa**                                                   |
| Outra rodada      | **Jogar de novo** (as mesmas pessoas voltam ao lobby; dá para editar as perguntas)         |
| Terminar          | **Encerrar sala**, ou `Ctrl+C` no terminal                                                 |

## Abertura de cada pergunta

Cada pergunta começa com uma abertura de 3 segundos: a folha nova cobre a anterior, o número da
pergunta aparece grande e depois vai para o cabeçalho. Durante a abertura, o celular ainda não deixa
responder, e o tempo só começa a contar quando ela termina. Se o aparelho estiver com movimento
reduzido ativado, nada se mexe, mas a espera é a mesma para todos.

## Tempo para responder

Ao criar a sala, escolha o **Tempo para responder**: sem limite, uma das opções prontas (15 s a
2 min) ou um tempo personalizado entre 10 e 600 segundos.

- A contagem aparece na TV e nos celulares. Nos últimos 10 segundos ela fica vermelha.
- Quem manda no tempo é o computador do jogo. Recarregar a página ou perder a conexão não
  reinicia a contagem.
- Quando o tempo acaba, a pergunta fecha sozinha e o jogo segue para a próxima.
- Você ainda pode encerrar a pergunta antes, pelo botão do console.
- Na revelação, quem ficou sem resposta aparece separado por motivo: **Tempo esgotado**, **Sem
  conexão** ou **Não respondeu** (a pergunta foi encerrada antes).

## Som

- Os sons da sala (abertura de cada pergunta, contagem dos últimos segundos e pódio) saem da **tela
  da TV**. Se ela não estiver aberta, saem do console.
- Os celulares só tocam os próprios sons: resposta enviada e voto confirmado.
- Os navegadores só liberam som depois de um toque na página. Na TV, toque uma vez em **Ativar som**,
  no canto da tela.
- O botão de som liga e desliga, e no computador há também o controle de volume. A escolha fica
  guardada no aparelho.

## Pódio

Depois da última votação, **Ver o pódio** começa uma apresentação de uns 17 segundos na TV.
Aparece o 3º lugar e depois o 2º. Na vez do campeão, a tela escurece, dois círculos de luz passeiam
durante o rufar do tambor e se juntam no 1º lugar, que aparece com festa e papel picado. Empatados
sobem juntos no mesmo degrau.

No fim, o pódio fica aceso na TV e começa a guerra de tomates (veja abaixo). Durante a
apresentação, os celulares acompanham o pódio. Depois, cada um alterna entre **Pódio** e **Lista
completa** (com a própria colocação, os pontos e o melhor momento). No console, **Ver lista
completa** mostra o ranking na TV, e **Voltar ao pódio** volta sem repetir a apresentação. Se
quiser pular a apresentação, use **Ver lista completa**.

### Tomates no pódio

Com o pódio aberto no celular, toque em alguém do pódio: o tomate sai na hora, sem preparar e sem
esperar o anterior. Dá para jogar vários seguidos, em pessoas diferentes, e todos voam juntos. O
tomate voa em arco até o alvo em todas as telas ao mesmo tempo, e cada mancha escorre e some
sozinha em alguns segundos. A mancha fica presa ao avatar atingido: se você rolar a página, girar
o celular ou mudar o tamanho da janela, ela continua no lugar certo. De vez em quando (cerca de 4%
das vezes), o computador do jogo sorteia um item especial no lugar do tomate: um ovo, um chinelo
ou um cocô de desenho. Regras:

- só jogadores lançam; o administrador e a TV assistem;
- só dá para lançar com o pódio aberto na TV e no celular: com a **Lista completa** aberta em
  qualquer um dos dois, não (o computador do jogo também confere);
- contra exageros, cada jogador lança no máximo 8 tomates a cada 2 segundos (dá para clicar
  rápido à vontade; o excesso só não sai, com um aviso curto);
- quem recarrega a página ou perde a conexão volta ao pódio e continua lançando; lançamentos de
  quando a tela estava fechada não são reprisados.

## Pontuação

- Cada voto recebido vale **10 pontos**.
- Bônus da resposta mais votada de cada pergunta: **+3** se ela estiver sozinha no topo,
  **+2 para cada uma** se duas empatarem, e nenhum bônus com três ou mais empatadas.
- Por padrão, ninguém vota na própria resposta (dá para liberar na criação da sala). Quem não
  respondeu também vota.
- Os pontos só aparecem no pódio. Empatados no total dividem a colocação e o degrau.

## Dúvidas frequentes

**Os celulares não abrem o endereço.**
Confira se estão no mesmo Wi-Fi (e não nos dados móveis). No Windows, permita o Node.js em
**Redes privadas** no aviso do firewall e confira se o Wi-Fi está marcado como rede privada. No
Linux Mint com o firewall ligado: `sudo ufw allow 3000/tcp`. Wi-Fi de visitantes, faculdades e
empresas costuma bloquear a conversa entre aparelhos: use o roteador do celular.

**O endereço do QR Code está errado (por exemplo, de uma VPN).**
Feche a VPN ou force o IP certo: `HOST_IP=192.168.0.20 npm start` (Linux). O IP certo aparece nas
configurações de Wi-Fi do computador.

**Alguém recarregou a página ou o celular bloqueou a tela.**
Não tem problema: ao voltar, a pessoa continua de onde estava, como o mesmo jogador. O texto que
ela estava digitando também fica guardado.

**Um jogador sumiu e a pergunta não avança.**
No console, ele aparece como "sem conexão". Use **Próxima pergunta** (ou **Encerrar votação**)
para seguir sem ele. Se precisar, remova-o no lobby.

**Fechei o console sem querer.**
Abra de novo `http://localhost:3000/host` no mesmo navegador. A partida continua de onde parou;
enquanto isso, os jogadores veem o aviso de que o administrador saiu por um instante.

**A porta 3000 já está em uso.**
`npm start -- --port 3100` (e use o endereço novo que aparecer no terminal).

**O que acontece com os dados?**
Nada fica salvo. Tudo vive na memória do computador do jogo e some quando o servidor é fechado.
A sala também fecha sozinha 30 minutos depois de o administrador sumir.
