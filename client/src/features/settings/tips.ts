import { LIMITS } from '../../../../shared/game/limits';

/*
 * Explicações das opções da sala (o botão "i" ao lado de cada uma): para que serve,
 * o que acontece ligada e desligada e como muda a partida. Curtas e sem termos técnicos.
 */
export const TIPS = {
  roomName:
    'O nome aparece na TV e nos celulares, para a turma saber que entrou na sala certa. Ele também dá nome ao arquivo quando você exporta a sala.',
  hostName:
    'É como você aparece para a turma. Você comanda a partida pelo computador (abre as votações, passa as perguntas) e não responde às perguntas.',
  maxPlayers: `Quantas pessoas podem entrar pelo celular, de ${LIMITS.minPlayers} a ${LIMITS.maxPlayersCap}. Com a sala cheia, quem tentar entrar recebe um aviso.`,
  timeLimit:
    'Com um limite, cada pergunta fecha sozinha quando o tempo acaba, e quem não respondeu fica sem resposta nela. Sem limite, a pergunta fica aberta até todos responderem ou até você fechá-la.',
  autoAdvance:
    'Ligada: quando todo mundo responde, a pergunta fecha sozinha e o jogo segue. Desligada: a pergunta fica aberta até você fechá-la no console (ou até o tempo acabar).',
  allowEditAnswer:
    'Ligada: até a pergunta fechar, cada um pode trocar o que já enviou. Desligada: o primeiro envio é o que vale.',
  anonymousAnswers:
    'Durante a revelação e a votação, as respostas aparecem sem o nome de quem escreveu. Os autores só aparecem no resultado de cada pergunta, quando a votação dela termina.',
  anonymousVotes:
    'Ligada: nenhuma tela mostra quem já votou (ou já escolheu alguém), só quantos votaram; os resultados aparecem normalmente. Desligada: as telas mostram quem já votou, mas nunca em quem. Em nenhum caso alguém vê em quem cada pessoa votou.',
  selfVote:
    'Nas perguntas de votação, cada jogador pode escolher o próprio nome. Desligada, o próprio nome aparece desabilitado.',
  ownAnswer:
    'Nas perguntas de escrita e de cartas, cada jogador pode votar na própria resposta, e esse voto conta pontos. Desligada, a própria resposta não pode ser escolhida.',
  votingTiming: {
    each: {
      likely: 'O resultado de cada situação aparece logo depois que todos escolherem.',
      other: 'Depois de cada pergunta, as respostas aparecem e todos votam antes da próxima.',
    },
    end: {
      likely:
        'Todas as situações primeiro; os resultados aparecem no final, na ordem das perguntas.',
      other: 'Todas as perguntas primeiro; as votações acontecem no final, na ordem das perguntas.',
    },
  },
  cardRating: {
    normal:
      'Cartas leves, para jogar com qualquer turma. Nenhuma carta +18 entra nesta modalidade.',
    adult:
      'Só para adultos: humor pesado, sexo, palavrões e assuntos sombrios, misturados com as cartas normais.',
  },
  resetEach:
    'Quando ativada, esta opção faz com que as cartas utilizadas ou mantidas na mão sejam descartadas ao final de cada pergunta e os jogadores recebam três novas cartas aleatórias. Quando desativada, as cartas permanecem na mão e novas cartas são adicionadas ao longo da partida.',
  resetLimit:
    'Reiniciar a mão troca todas as cartas por três novas. As cartas também acumulam: duas novas a cada pergunta.',
  target:
    'Quantas perguntas você quer na partida. Com a meta definida, o botão "Completar com o banco" sorteia as que faltam, sem repetir, e a lista nunca passa dela: se você diminuir a meta, as perguntas que sobram saem da lista (primeiro as do banco). Deixe em branco para não ter meta.',
  shuffle:
    'A ordem é sorteada quando a partida começa (de novo a cada "Jogar de novo"). "Só as do banco" deixa as perguntas que você escreveu nos lugares em que estão.',
} as const;
