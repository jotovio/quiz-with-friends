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

/*
 * Celular que volta do bloqueio de tela. Enquanto a tela estava apagada, o
 * sistema pode ter derrubado a conexão sem avisar: o socket ainda diz que está
 * conectado, mas ninguém responde do outro lado. Por isso, ao voltar, testamos
 * com um ping rápido; sem resposta, a conexão é refeita na hora (e a sessão é
 * retomada sozinha), em vez de esperar o tempo limite normal de até 30 segundos.
 */
const PROBE_TIMEOUT_MS = 2_500;

function reconnectNow(): void {
  setStatus('conectando');
  socket.disconnect();
  socket.connect();
}

/** A página voltou a aparecer: confere se a conexão ainda responde e, se não, reconecta. */
function checkConnection(): void {
  if (!socket.connected) {
    socket.connect();
    return;
  }
  socket.timeout(PROBE_TIMEOUT_MS).emit('client:ping', (error: Error | null) => {
    if (error) reconnectNow();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkConnection();
});

// Safari do iPhone: voltar para a aba pode restaurar a página guardada na memória
// (sem visibilitychange), com a conexão antiga já morta.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) checkConnection();
});

// Voltou a internet (por exemplo, o Wi-Fi caiu e voltou): reconecta sem esperar.
window.addEventListener('online', () => {
  if (!socket.connected) socket.connect();
});

function subscribe(notify: () => void): () => void {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

/** Estado da conexão com o servidor do jogo, atualizado em tempo real. */
export function useConnection(): ConnectionStatus {
  return useSyncExternalStore(subscribe, () => status);
}
