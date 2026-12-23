import type { AvatarChoice } from '../avatars/catalog';
import type { CardRating } from '../cards/catalog';

/**
 * Modos de jogo. Todos usam as mesmas fases; muda o jeito de responder:
 * classic: resposta escrita, depois votação na mais engraçada;
 * cards: uma carta da própria mão, depois votação na mais engraçada;
 * likely ("Quem é mais provável?"): a resposta é o nome de um jogador, e a própria
 * escolha já é o voto (não há etapa separada de votação).
 */
export type GameMode = 'classic' | 'likely' | 'cards';

/**
 * Quando a votação acontece:
 * end: todas as perguntas são respondidas e depois vêm os resultados, na ordem;
 * each: cada pergunta é respondida e votada antes da próxima.
 */
export type VotingTiming = 'end' | 'each';

/**
 * Fases da partida:
 * lobby → answering (uma vez por pergunta) → answers_closed →
 * [revealing → voting → vote_closed] (uma vez por pergunta) → podium → ranking → finished
 * Com votação a cada pergunta, o trecho entre colchetes vem logo depois de cada pergunta.
 * No modo likely, revealing e voting não existem: a pergunta vai direto ao resultado.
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
}

export interface Question {
  id: string;
  text: string;
}

/** active: jogando; left: saiu por conta própria; kicked: removido pelo administrador. */
export type PlayerStatus = 'active' | 'left' | 'kicked';

export interface Player {
  id: string;
  name: string;
  nameKey: string;
  avatar: AvatarChoice;
  status: PlayerStatus;
  connected: boolean;
  joinedAt: number;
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
   * Animações, contagens e o pódio partem deste horário, para que todos os aparelhos fiquem
   * no mesmo ponto, inclusive quem recarrega a página no meio.
   */
  phaseStartedAt: number;
  /** Duração da abertura de cada pergunta (transição), em ms. */
  questionIntroMs: number;
  /** Janela de respostas da pergunta atual; null fora da fase de respostas. */
  answerWindow: AnswerWindow | null;
  /** Baralho e mãos (só no modo cards, depois que a partida começa). */
  cards: CardState | null;
  /** Cresce a cada mudança; serve para descartar comandos e eventos antigos. */
  version: number;
  createdAt: number;
  updatedAt: number;
}

export type Actor =
  { role: 'host' } | { role: 'player'; playerId: string } | { role: 'guest' } | { role: 'system' };

export type HostCommand =
  | { type: 'add_question'; questionId: string; text: string }
  | { type: 'edit_question'; questionId: string; text: string }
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
  | { type: 'finish_game' }
  /** Volta para o lobby com as mesmas pessoas e perguntas, para jogar de novo. */
  | { type: 'restart_game' };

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

export type GuestCommand = { type: 'join'; playerId: string; name: string; avatar: AvatarChoice };

export type SystemCommand =
  | { type: 'set_connection'; playerId: string; connected: boolean }
  /** O tempo da pergunta indicada acabou. Repetir não tem efeito. */
  | { type: 'expire_question'; questionIndex: number }
  /** Terminou o destaque do resultado da pergunta indicada: segue em frente. */
  | { type: 'advance_after_result'; questionIndex: number; viewIndex: number };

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
  | 'no_resets_left';

export interface GameError {
  code: GameErrorCode;
  message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: GameError };
