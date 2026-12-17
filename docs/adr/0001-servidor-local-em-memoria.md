# ADR 0001 — Servidor local, com o estado em memória

- **Status:** aceita
- **Data:** 2026-12-17

## Contexto

O jogo é jogado por grupos de amigos na mesma sala. O administrador quer hospedar a partida no
próprio computador, sem contas, sem banco de dados e sem nada salvo depois que a partida acaba.

## Decisão

- Um processo Node.js, iniciado pelo administrador, serve o front-end e mantém a partida.
- O estado da partida fica **na memória** desse processo. Fechar o servidor apaga tudo.
- A comunicação em tempo real usa **Socket.IO** (reconexão automática e confirmação de
  mensagens).
- O servidor escuta em `0.0.0.0` e detecta o IP do computador na rede local para montar o
  endereço e o QR Code, ignorando adaptadores de Docker, VPN e máquinas virtuais.
- Cada servidor hospeda **uma sala por vez**.

## Consequências

- Sem custo de hospedagem e sem latência de internet; funciona até sem internet, desde que haja
  Wi-Fi. Por isso as fontes ficam dentro do projeto, e não no Google Fonts.
- Como o Node executa um evento por vez, as regras do jogo podem alterar o estado sem travas,
  desde que cada alteração seja feita sem pausas assíncronas no meio.
- Se o servidor cair no meio do jogo, a partida em andamento se perde. Isso é aceitável para o
  uso pretendido.
- Redes que isolam aparelhos (visitantes, faculdades, empresas) impedem o jogo; a alternativa
  documentada é o roteador do celular.
