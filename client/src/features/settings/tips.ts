import { LIMITS } from '../../../../shared/game/limits';

/*
 * Explicações das opções da sala (o botão "i" ao lado de cada uma): uma ou duas frases curtas,
 * dizendo o que a opção faz quando está ligada. Sem explicar os dois estados.
 */
export const TIPS = {
  roomName: 'O nome que aparece na TV e nos celulares.',
  hostName: 'Como você aparece para a turma. Você comanda a partida pelo computador.',
  hostPlays:
    'Você também responde, vota e pontua pelo celular. Os controles continuam no computador.',
  theme: 'A aparência da partida: TV, celulares e este console usam o mesmo tema.',
  packs: 'Assuntos das perguntas sorteadas do banco. Sem nenhum marcado, vale o banco inteiro.',
  maxPlayers: `Quantas pessoas podem entrar pelo celular (de ${LIMITS.minPlayers} a ${LIMITS.maxPlayersCap}).`,
  timeLimit: 'Tempo para cada pergunta. Quando ele acaba, a pergunta fecha sozinha.',
  autoAdvance: 'Fecha a pergunta e segue o jogo assim que todos responderem.',
  allowEditAnswer: 'Permite trocar o que foi enviado até a pergunta fechar.',
  anonymousAnswers: 'Esconde quem escreveu cada resposta até o fim da votação daquela pergunta.',
  anonymousVotes: 'Oculta a identidade de quem já votou: as telas mostram só quantos votaram.',
  selfVote: 'Permite que cada um escolha o próprio nome nas perguntas de votação.',
  ownAnswer: 'Permite votar na própria resposta, e esse voto também vale pontos.',
  votingTiming: {
    each: {
      likely: 'O resultado aparece logo depois de cada situação.',
      other: 'As respostas aparecem e todos votam logo depois de cada pergunta.',
    },
    end: {
      likely: 'Os resultados aparecem todos juntos, no final.',
      other: 'Todos respondem tudo primeiro; as votações ficam para o final.',
    },
  },
  cardRating: {
    normal: 'Só cartas leves, para qualquer turma.',
    adult: 'Inclui cartas +18, com humor pesado e palavrões. Só para adultos.',
  },
  resetEach: 'No fim de cada pergunta, as cartas da mão saem e cada um recebe três novas.',
  resetLimit: 'Quantas vezes cada um pode trocar a mão inteira por três cartas novas.',
  target: 'Quantas perguntas a partida vai ter. A lista nunca passa desse número.',
  shuffle: 'Sorteia a ordem das perguntas quando a partida começa.',
} as const;
