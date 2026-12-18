import type { AvatarChoice } from '../avatars/catalog';

/**
 * Fases da partida, na ordem em que acontecem:
 * lobby → answering (uma vez por pergunta) → answers_closed →
 * [revealing → voting → vote_closed] (uma vez por pergunta) → podium → ranking → finished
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
  /** null quando o jogador não respondeu a tempo. */
  text: string | null;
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

export interface GameState {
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
  | { type: 'submit_answer'; text: string }
  | { type: 'cast_vote'; authorId: string };

export type GuestCommand = { type: 'join'; playerId: string; name: string; avatar: AvatarChoice };

export type SystemCommand =
  | { type: 'set_connection'; playerId: string; connected: boolean }
  /** O tempo da pergunta indicada acabou. Repetir não tem efeito. */
  | { type: 'expire_question'; questionIndex: number };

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
  | 'time_up';

export interface GameError {
  code: GameErrorCode;
  message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: GameError };
