# QuizWithFriends

Jogo de perguntas e votação para jogar com amigos na mesma sala. O administrador cria as
perguntas e roda o jogo no próprio computador; os amigos entram pelo celular, conectados ao
mesmo Wi-Fi, respondem ao mesmo tempo e, no fim, votam na resposta mais engraçada.

Nada fica salvo: quando o servidor é fechado, a partida inteira é apagada.

> Estado atual: **Etapa 2 (sala e lobby)**. Já dá para criar a sala, entrar pelo celular com
> nome e avatar, ver o lobby atualizar ao vivo no console, nos celulares e na TV, e começar a
> partida. As telas de perguntas, revelação e votação chegam nas próximas etapas.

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

1. No computador, clique em **Criar sala**, escreva as perguntas e confirme. A sala só pode
   ser criada no computador que está rodando o jogo.
2. O console mostra o QR Code e o código. Os amigos escaneiam pelo celular, escolhem apelido e
   avatar e aparecem no lobby na hora.
3. Para usar uma TV, clique em **Abrir tela da TV** e arraste a janela para ela.
4. Com pelo menos 2 jogadores, clique em **Começar partida**.

Para encerrar tudo, pressione `Ctrl+C` no terminal.

Opções úteis:

| Comando                          | Para que serve                                                   |
| -------------------------------- | ---------------------------------------------------------------- |
| `npm start`                      | Inicia sem gerar a versão de novo (depois de um `npm run build`) |
| `npm start -- --port 3100`       | Usa outra porta, se a 3000 estiver ocupada                       |
| `npm start -- --no-open`         | Não abre o navegador automaticamente                             |
| `HOST_IP=192.168.0.20 npm start` | Força um IP, se a detecção escolher a rede errada (Linux)        |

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
npm run check    # formatação, lint, tipos, testes e build — o mesmo que o CI roda
npm run test:e2e # abre o console e vários "celulares" no navegador e testa a sala de verdade
```

Na primeira vez, o `test:e2e` precisa do navegador do Playwright: `npx playwright install chromium`.
As fotos das telas ficam em `test-results/telas/`.

No modo de desenvolvimento, o endereço continua sendo `http://<ip-do-computador>:3000`, então
dá para testar pelo celular enquanto programa.

| Pasta       | Conteúdo                                           |
| ----------- | -------------------------------------------------- |
| `client/`   | Front-end em React (Vite + Tailwind CSS)           |
| `server/`   | Servidor do jogo em Node.js com Socket.IO          |
| `shared/`   | Tipos dos eventos e regras usadas pelos dois lados |
| `tests/`    | Testes unitários e de integração (Vitest)          |
| `docs/adr/` | Decisões de arquitetura                            |
