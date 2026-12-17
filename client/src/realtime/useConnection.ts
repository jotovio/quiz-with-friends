import { useSyncExternalStore } from 'react';
import { socket } from './socket';

export type ConnectionStatus = 'conectando' | 'conectado' | 'desconectado';

/*
 * O estado da conexão fica fora do React, porque o socket pode conectar
 * antes de qualquer componente montar. Os componentes só leem esse valor.
 */
let status: ConnectionStatus = socket.connected ? 'conectado' : 'conectando';
const subscribers = new Set<() => void>();

function setStatus(next: ConnectionStatus): void {
  if (next === status) return;
  status = next;
  for (const notify of subscribers) notify();
}

socket.on('connect', () => setStatus('conectado'));
socket.on('disconnect', () => setStatus('desconectado'));
socket.io.on('reconnect_attempt', () => setStatus('conectando'));

// Celular que volta do bloqueio de tela: tenta reconectar na hora.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !socket.connected) socket.connect();
});

function subscribe(notify: () => void): () => void {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

/** Estado da conexão com o servidor do jogo, atualizado em tempo real. */
export function useConnection(): ConnectionStatus {
  return useSyncExternalStore(subscribe, () => status);
}
