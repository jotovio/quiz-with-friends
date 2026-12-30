import type { AvatarChoice } from '../avatars/catalog';
import type { CardRating } from '../cards/catalog';

/**
 * Modos de jogo. Todos usam as mesmas fases; muda o jeito de responder, que é o tipo
 * de cada pergunta (QuestionKind):
 * classic: todas as perguntas são de escrita;
 * cards: todas são de cartas;
 * likely ("Quem é mais provável?"): todas são de votação;
 * custom (Personalizado): cada pergunta tem o seu tipo, e a partida mistura os três.
 */
export type GameMode = 'classic' | 'likely' | 'cards' | 'custom';

/**
 * Tipo de uma pergunta, que define a mecânica dela:
 * write: resposta escrita, depois votação na melhor resposta;
 * cards: uma carta da própria mão, depois votação na melhor;
 * vote: a resposta é um jogador da sala, e a própria escolha já é o voto (não há etapa
 * separada de votação).
 */
export type QuestionKind = 'write' | 'cards' | 'vote';

/** Classificação de conteúdo de uma pergunta (e das cartas): normal ou +18. */
export type ContentRating = 'normal' | 'adult';

/**
 * Embaralhar a ordem das perguntas a cada partida:
 * off: na ordem da lista; bank: só as do banco trocam de lugar entre si (as escritas pelo
 * administrador ficam onde estão); all: todas.
 */
export type ShuffleOrder = 'off' | 'bank' | 'all';

/**
 * Quando a votação acontece:
 * end: todas as perguntas são respondidas e depois vêm os resultados, na ordem;
 * each: cada pergunta é respondida e votada antes da próxima.
 */
export type VotingTiming = 'end' | 'each';

/**
 * Fases da partida:
 * lobby → answering (uma vez por pergunta) → answers_closed →
 * [voting → vote_closed] (uma vez por pergunta) → podium → ranking → finished
 * Com votação a cada pergunta, o trecho entre colchetes vem logo depois de cada pergunta.
 * As respostas aparecem já com a votação aberta. Nas perguntas de votação (vote), voting não
 * existe: a pergunta vai direto ao resultado. "revealing" (só ler, sem votar) ficou apenas
 * para compatibilidade: a partida não entra mais nessa fase.
 */
export type Phase =
  | 'lobby'
  | 'answering'
  | 'answers_closed'
  | 'revealing'
  | 'voting'
  | 'vote_closed'
  | 'podium'
  | 'ranking'
  | 'finished';

/** Temas visuais da partida: a mesma identidade de papel, com outra superfície. */
export type ThemeId = 'notebook' | 'chalkboard' | 'kraft' | 'blueprint';

/** Pacotes temáticos do banco de perguntas (veja shared/questions/packs.ts). */
export type PackId = 'geral' | 'amigos' | 'familia' | 'faculdade' | 'trabalho';

export interface GameSettings {
  maxPlayers: number;
  /** Avança sozinho quando todos responderem a pergunta atual. */
  autoAdvance: boolean;
  /** Permite trocar a resposta enquanto a pergunta ainda está aberta. */
  allowEditAnswer: boolean;
  /** Tempo para responder cada pergunta, em segundos; null é sem limite. */
  answerTimeLimitSec: number | null;
  /** Votação depois de cada pergunta ou só no final. */
  votingTiming: VotingTiming;
  /** Cartas Sem Filtro: modalidade do baralho. */
  cardRating: CardRating;
  /** Cartas Sem Filtro: descarta a mão e entrega três cartas novas a cada pergunta. */
  resetHandEachQuestion: boolean;
  /** Cartas Sem Filtro: quantas vezes cada jogador pode reiniciar a mão (null: sem limite). */
  handResetLimit: number | null;
  /**
   * Tradicional: respostas anônimas. Ninguém vê quem escreveu cada resposta até o resultado
   * da votação daquela pergunta. (No Cartas Sem Filtro, as cartas são sempre anônimas.)
   */
  anonymousAnswers: boolean;
  /** Votação anônima: nenhuma tela recebe quem já votou ou escolheu, só quantos. */
  anonymousVotes: boolean;
  /** Perguntas de votação: o jogador pode escolher a si mesmo. */
  allowSelfVote: boolean;
  /** Perguntas de escrita e de cartas: o jogador pode votar na própria resposta. */
  allowOwnAnswerVote: boolean;
  /** Embaralhar a ordem das perguntas quando a partida começa. */
  shuffleOrder: ShuffleOrder;
  /**
   * Quantidade de perguntas desejada na montagem (null: sem meta). Serve para completar a
   * lista com o banco; a partida usa as perguntas que estiverem na lista.
   */
  questionTarget: number | null;
  /** Tema visual da partida: TV, celulares e console seguem o mesmo. */
  theme: ThemeId;
  /** O administrador também joga, como jogador da sala (pelo celular ou por outra aba). */
  hostPlays: boolean;
  /** Pacotes do banco usados para sortear e completar perguntas (vazio: todos). */
  packs: PackId[];
}

export interface Question {
  id: string;
  text: string;
  kind: QuestionKind;
  rating: ContentRating;
  /** Identificador no banco de perguntas; ausente nas perguntas escritas pelo administrador. */
  bankId?: string;
}

/** O que chega para criar ou editar uma pergunta (o tipo é obrigatório só no Personalizado). */
export interface QuestionInput {
  text: string;
  kind?: QuestionKind;
  rating?: ContentRating;
  bankId?: string;
}

/**
 * active: jogando; waiting: chegou com a partida em andamento e entra na próxima pergunta
 * (ou na próxima partida); left: saiu por conta própria; kicked: removido pelo administrador.
 */
export type PlayerStatus = 'active' | 'waiting' | 'left' | 'kicked';

export interface Player {
  id: string;
  name: string;
  nameKey: string;
  /**
   * A pessoa por trás do jogador, para o placar da noite: o id do primeiro jogador dela na
   * sala. Quem sai e volta pelo mesmo aparelho ganha outro id, mas continua a mesma pessoa.
   */
  personId: string;
  avatar: AvatarChoice;
  status: PlayerStatus;
  connected: boolean;
  joinedAt: number;
  /** É o administrador, jogando como jogador (só um por sala). */
  isHost?: boolean;
  /**
   * Primeira pergunta em que o jogador participa (quem entrou no meio da partida). As
   * perguntas anteriores não contam para ele: nem como opção, nem como resposta em falta.
   */
  firstQuestion?: number;
}

/** Uma linha do placar da noite: os pontos de várias partidas somados. */
export interface NightEntry {
  /** Identifica a pessoa entre partidas (Player.personId); o apelido pode mudar ou repetir. */
  key: string;
  /** Jogador atual (ou o mais recente) dessa pessoa. */
  playerId: string;
  name: string;
  avatar: AvatarChoice;
  points: number;
  /** De quantas partidas da noite a pessoa participou. */
  matches: number;
}

/** Placar da noite: soma as partidas jogadas em sequência na mesma sala. */
export interface NightScore {
  /** Partidas somadas. */
  matches: number;
  /** Última partida (GameState.round) já somada, para não somar a mesma duas vezes. */
  countedRound: number;
  entries: NightEntry[];
}

/**
 * Por que um jogador ficou sem resposta:
 * timeout: o tempo acabou; disconnected: estava sem conexão quando a pergunta fechou;
 * closed: o administrador fechou a pergunta antes de ele responder.
 */
export type MissedReason = 'timeout' | 'disconnected' | 'closed';

export interface Answer {
  playerId: string;
  /** null quando o jogador não respondeu a tempo. No modo cards, o texto da carta. */
  text: string | null;
  /** Modo cards: carta jogada. */
  cardId?: string;
  /** Modo likely: jogador escolhido. */
  choiceId?: string;
  /** Tradicional: identificador sorteado da resposta, usado na votação anônima. */
  revealId?: string;
  status: 'submitted' | 'missed';
  missedReason?: MissedReason;
  at: number;
}

/** Tempo da pergunta em andamento, pelo relógio do servidor. */
export interface AnswerWindow {
  /** Quando a pergunta libera as respostas (depois da transição de abertura). */
  opensAt: number;
  /** Quando o tempo acaba; null quando não há limite. */
  deadline: number | null;
}

/** Baralho e mãos do modo Cartas Sem Filtro. Só o servidor conhece este objeto inteiro. */
export interface CardState {
  /** Monte de compra; a próxima carta é a última da lista. */
  deck: string[];
  /** Cartas já usadas ou descartadas, que voltam embaralhadas quando o monte acaba. */
  discard: string[];
  /** Mão de cada jogador. Uma carta nunca está em duas mãos (nem na mão e no monte). */
  hands: Record<string, string[]>;
  /** Quantas vezes cada jogador já reiniciou a mão. */
  resetsUsed: Record<string, number>;
}

export interface GameState {
  mode: GameMode;
  roomCode: string;
  roomName: string;
  hostName: string;
  settings: GameSettings;
  questions: Question[];
  players: Player[];
  phase: Phase;
  /** Pergunta da rodada atual: a que está sendo respondida, revelada ou votada. */
  questionIndex: number;
  /** Pergunta exibida na revelação; pode ser anterior à atual quando o administrador volta. */
  viewIndex: number;
  /** answers[questionId][playerId] */
  answers: Record<string, Record<string, Answer>>;
  /** votes[questionId][voterId] = id do autor da resposta escolhida */
  votes: Record<string, Record<string, string>>;
  /**
   * Quando a etapa atual começou (mudança de fase ou de pergunta), pelo relógio do servidor.
   * Voltar da revisão de uma pergunta anterior para o resultado atual também conta como começo.
   * Animações, contagens e o pódio partem deste horário, para que todos os aparelhos fiquem
   * no mesmo ponto, inclusive quem recarrega a página no meio.
   */
  phaseStartedAt: number;
  /** Duração da abertura de cada pergunta (transição), em ms. */
  questionIntroMs: number;
  /** Janela de respostas da pergunta atual; null fora da fase de respostas. */
  answerWindow: AnswerWindow | null;
  /** Baralho e mãos (quando a partida tem perguntas de cartas, depois que ela começa). */
  cards: CardState | null;
  /** Cresce a cada partida iniciada (start_game); separa os eventos de uma partida e da outra. */
  round: number;
  /** Quando cada pergunta abriu as respostas (relógio do servidor), para os prêmios. */
  openedAt: Record<string, number>;
  /** Lançamentos recebidos por jogador na partida atual, contados quando a lista abre. */
  throwTally: Record<string, number>;
  /** Placar da noite: continua entre as partidas e só zera quando o administrador pede. */
  night: NightScore;
  /** Cresce a cada mudança; serve para descartar comandos e eventos antigos. */
  version: number;
  createdAt: number;
  updatedAt: number;
}

export type Actor =
  { role: 'host' } | { role: 'player'; playerId: string } | { role: 'guest' } | { role: 'system' };

export type HostCommand =
  | ({ type: 'add_question'; questionId: string } & QuestionInput)
  | ({ type: 'edit_question'; questionId: string } & QuestionInput)
  | { type: 'remove_question'; questionId: string }
  | { type: 'move_question'; questionId: string; toIndex: number }
  | { type: 'update_settings'; settings: Partial<GameSettings> }
  | { type: 'kick_player'; playerId: string }
  | { type: 'start_game' }
  | { type: 'close_question' }
  | { type: 'start_reveal' }
  | { type: 'open_voting' }
  | { type: 'close_voting' }
  | { type: 'next_reveal' }
  | { type: 'view_question'; index: number }
  | { type: 'show_ranking' }
  /** Volta da lista completa para o pódio, já montado (sem repetir a apresentação). */
  | { type: 'show_podium' }
  | { type: 'finish_game' }
  /** Volta para o lobby com as mesmas pessoas e perguntas, para jogar de novo. */
  | { type: 'restart_game' }
  /** Zera o placar da noite (começa uma noite nova). */
  | { type: 'reset_night' };

export type PlayerCommand =
  | { type: 'update_avatar'; avatar: AvatarChoice }
  | { type: 'leave' }
  /** Resposta: texto (classic), carta (cards) ou jogador escolhido (likely). */
  | { type: 'submit_answer'; text?: string; cardId?: string; choiceId?: string }
  /**
   * Voto pelo autor; no modo cards, pela carta; com respostas anônimas, pelo identificador
   * sorteado da resposta (os autores ficam escondidos).
   */
  | { type: 'cast_vote'; authorId?: string; cardId?: string; answerId?: string }
  /** Cards: descarta a mão e recebe três cartas novas. */
  | { type: 'reset_hand' };

/** Objetos que dá para lançar no pódio. Quase sempre um tomate; os outros são raros. */
export type ThrowItem = 'tomato' | 'egg' | 'slipper' | 'poop';

/**
 * Um lançamento no pódio. Não faz parte do estado da partida: o servidor valida, sorteia o
 * objeto e envia o mesmo evento para todos os aparelhos, que animam cada um no seu layout.
 */
export interface ThrowEvent {
  /** Identificador único (evita animar o mesmo lançamento duas vezes). */
  id: string;
  /** Quem lançou. */
  byId: string;
  /** Jogador do pódio que recebeu o lançamento. */
  targetId: string;
  item: ThrowItem;
  /** Partida em que aconteceu (GameState.round), para descartar eventos de partidas antigas. */
  round: number;
  /** Quando o lançamento começou, pelo relógio do servidor. */
  at: number;
}

export type GuestCommand = {
  type: 'join';
  playerId: string;
  name: string;
  avatar: AvatarChoice;
  /**
   * Entrada do próprio administrador como jogador. Só o servidor marca isto, depois de
   * conferir o código secreto do link do administrador.
   */
  asHost?: boolean;
  /** Pessoa que está voltando à sala (só o servidor informa, pela credencial do aparelho). */
  personId?: string;
};

export type SystemCommand =
  | { type: 'set_connection'; playerId: string; connected: boolean }
  /** O tempo da pergunta indicada acabou. Repetir não tem efeito. */
  | { type: 'expire_question'; questionIndex: number }
  /** Terminou o destaque do resultado da pergunta indicada: segue em frente. */
  | { type: 'advance_after_result'; questionIndex: number; viewIndex: number }
  /** Lançamentos recebidos por jogador na partida, contados pelo servidor. */
  | { type: 'tally_throws'; counts: Record<string, number> };

export type Command = HostCommand | PlayerCommand | GuestCommand | SystemCommand;

export type GameErrorCode =
  | 'forbidden'
  | 'wrong_phase'
  | 'stale_version'
  | 'invalid_input'
  | 'not_found'
  | 'room_full'
  | 'name_taken'
  | 'game_started'
  | 'not_enough_players'
  | 'no_questions'
  | 'too_many_questions'
  | 'already_answered'
  | 'already_voted'
  | 'cannot_vote'
  | 'time_up'
  | 'not_in_hand'
  | 'no_resets_left'
  | 'rate_limited';

export interface GameError {
  code: GameErrorCode;
  message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: GameError };
