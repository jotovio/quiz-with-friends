# Guia de uso do QuizWithFriends

## Antes da festa

1. Instale o **Node.js 22.12 ou mais novo** no computador que vai hospedar (confira com
   `node -v`).
2. Baixe o projeto e, dentro da pasta, rode `npm install` uma vez.
3. Ligue o computador e os celulares **no mesmo Wi-Fi**.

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
estreitas, o menu ocupa duas linhas.

Em **Editar perguntas** dá para corrigir, apagar, adicionar e mudar a ordem das perguntas. As
mudanças valem na hora.

## Guardar e reaproveitar uma sala

Depois de criar a sala, o botão **Exportar sala**, no menu fixo do pé da tela, salva um arquivo
`.quizpack` com o nome da sala, as opções e as perguntas, exatamente como estão naquele momento
(com as edições, as perguntas novas e a ordem atual). Assim dá para preparar tudo com antecedência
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

| Momento           | O que fazer no console                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------- |
| Criar a sala      | **Criar sala** → nome da sala, seu nome, limite de jogadores e as perguntas                 |
| Receber os amigos | Mostre o QR Code ou o código. Quem entrar aparece na hora                                   |
| Usar uma TV       | **Abrir tela da TV** e arraste a janela para a TV (ou espelhe a tela)                       |
| Começar           | **Começar partida** (precisa de pelo menos 2 jogadores)                                     |
| Respostas         | Avança sozinho quando todos respondem, ou use **Próxima pergunta** / **Encerrar respostas** |
| Revelação         | **Começar a revelação**; **← Anterior** e **Seguinte →** para rever perguntas               |
| Votação           | **Abrir votação**; fecha sozinha quando todos votam, ou **Encerrar votação**                |
| Final             | **Ver o pódio** → **Ver ranking completo**                                                  |
| Outra rodada      | **Jogar de novo** (as mesmas pessoas voltam ao lobby; dá para editar as perguntas)          |
| Terminar          | **Encerrar sala**, ou `Ctrl+C` no terminal                                                  |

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

No fim, a TV mostra o pódio ao lado do ranking completo, e cada celular mostra o resultado de cada
um. Se quiser pular a apresentação, use **Ver ranking completo** no console.

## Pontuação

- Cada voto recebido vale **10 pontos**.
- Bônus da resposta mais votada de cada pergunta: **+3** se ela estiver sozinha no topo,
  **+2 para cada uma** se duas empatarem, e nenhum bônus com três ou mais empatadas.
- Ninguém vota na própria resposta. Quem não respondeu também vota.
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
A sala também fecha sozinha 30 minutos depois de o administrador sumir, ou 15 minutos depois do
fim da partida.
