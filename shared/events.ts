/**
 * Contrato dos eventos do Socket.IO, compartilhado entre cliente e servidor.
 * Toda mensagem nova do jogo deve ser declarada aqui, para que os dois lados
 * fiquem tipados e o compilador aponte qualquer divergência.
 */

export interface ServerHello {
  serverTime: number;
  version: string;
}

export interface ServerToClientEvents {
  'server:hello': (payload: ServerHello) => void;
}

export interface ClientToServerEvents {
  /** Mede a latência: o servidor responde com o horário dele. */
  'client:ping': (ack: (serverTime: number) => void) => void;
}

/** Resposta de GET /api/info. */
export interface ServerInfo {
  appName: string;
  version: string;
  port: number;
  /** Endereços para os jogadores entrarem, do mais provável para o menos provável. */
  lanUrls: string[];
}
