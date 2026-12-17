import { useEffect } from 'react';

/**
 * Mantém a tela acesa enquanto a página estiver aberta, para a TV ou o
 * notebook do console não apagarem no meio da partida. O navegador só permite
 * isso em conexões seguras (como o localhost do computador do jogo); onde não
 * for possível, nada acontece.
 */
export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let active = true;

    const request = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock
        .request('screen')
        .then((sentinel) => {
          if (active) lock = sentinel;
          else void sentinel.release();
        })
        .catch(() => undefined);
    };

    // O navegador solta a trava quando a aba fica em segundo plano; ao voltar, pedimos de novo.
    document.addEventListener('visibilitychange', request);
    request();

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}
