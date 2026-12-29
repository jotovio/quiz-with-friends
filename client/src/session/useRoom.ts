import { useEffect, useState } from 'react';
import type { Credentials, RoomUpdate, SessionEndReason } from '../../../shared/events';
import { socket } from '../realtime/socket';
import { api } from './api';

export type RoomStatus = 'loading' | 'ready' | 'missing' | 'ended';

export interface RoomState {
  status: RoomStatus;
  update: RoomUpdate | null;
  endReason: SessionEndReason | null;
}

/**
 * Liga a tela à sala usando as credenciais guardadas. A cada conexão (inclusive
 * depois de cair o Wi-Fi ou recarregar a página) a sessão é retomada sozinha,
 * e a tela recebe o estado mais recente.
 */
export function useRoom(credentials: Credentials | null): RoomState {
  const [state, setState] = useState<RoomState>({
    status: credentials ? 'loading' : 'missing',
    update: null,
    endReason: null,
  });
  const key = credentials ? JSON.stringify(credentials) : null;

  useEffect(() => {
    if (!key) return;
    const creds = JSON.parse(key) as Credentials;
    let active = true;

    const resume = () => {
      void api.resume(creds).then((result) => {
        if (active && !result.ok) {
          setState({ status: 'missing', update: null, endReason: null });
        }
      });
    };
    const onUpdate = (update: RoomUpdate) => {
      setState((previous) => {
        // Uma atualização mais antiga da mesma sala (chegando fora de ordem, por exemplo
        // depois de reconectar) nunca substitui uma mais nova.
        const current = previous.update?.view;
        if (
          current &&
          current.roomCode === update.view.roomCode &&
          current.version > update.view.version
        ) {
          return previous;
        }
        return { status: 'ready', update, endReason: null };
      });
    };
    const onEnded = (reason: SessionEndReason) => {
      setState((previous) => ({ ...previous, status: 'ended', endReason: reason }));
    };

    socket.on('connect', resume);
    socket.on('room:update', onUpdate);
    socket.on('session:ended', onEnded);
    if (socket.connected) resume();

    return () => {
      active = false;
      socket.off('connect', resume);
      socket.off('room:update', onUpdate);
      socket.off('session:ended', onEnded);
    };
  }, [key]);

  return state;
}
