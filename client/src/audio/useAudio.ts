import { useSyncExternalStore } from 'react';
import { audio, type AudioSnapshot } from './AudioManager';

/** Estado do áudio (volume, mudo, liberado pelo navegador), atualizado em tempo real. */
export function useAudio(): AudioSnapshot {
  return useSyncExternalStore(audio.subscribe, audio.getSnapshot);
}
