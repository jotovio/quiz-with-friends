import { useEffect, useState } from 'react';
import { bestOffset, clockSample, type ClockSample } from '../../../shared/clock';
import { socket } from './socket';

/*
 * Relógio do servidor visto daqui do aparelho. A diferença é medida ao conectar e
 * de tempos em tempos; enquanto não há medida, a hora enviada em cada atualização
 * da sala serve de estimativa grosseira.
 *
 * O relógio local usa performance.now(), que não pula se alguém mudar a hora do
 * aparelho no meio da partida.
 */

const SAMPLES_PER_SYNC = 5;
const MAX_SAMPLES = 12;
const RESYNC_MS = 30_000;
const PING_TIMEOUT_MS = 2_000;

const localNow = () => performance.timeOrigin + performance.now();

let samples: ClockSample[] = [];
let offset = 0;
let measured = false;
let syncing = false;

function ping(): Promise<ClockSample | null> {
  return new Promise((resolve) => {
    const sentAt = localNow();
    socket
      .timeout(PING_TIMEOUT_MS)
      .emit('client:ping', (error: Error | null, serverTime: number) => {
        if (error || typeof serverTime !== 'number') resolve(null);
        else resolve(clockSample(sentAt, serverTime, localNow()));
      });
  });
}

async function sync(): Promise<void> {
  if (syncing || !socket.connected) return;
  syncing = true;
  try {
    for (let i = 0; i < SAMPLES_PER_SYNC; i += 1) {
      const sample = await ping();
      if (!sample) break;
      samples = [...samples, sample].slice(-MAX_SAMPLES);
    }
    const best = bestOffset(samples);
    if (best !== null) {
      offset = best;
      measured = true;
    }
  } finally {
    syncing = false;
  }
}

socket.on('connect', () => {
  // Rede nova (ou servidor reiniciado): as medidas antigas não valem mais.
  samples = [];
  void sync();
});
socket.on('room:update', (update) => {
  if (!measured) offset = update.serverTime - localNow();
});
setInterval(() => void sync(), RESYNC_MS);
if (socket.connected) void sync();

/** Hora atual no relógio do servidor (ms desde 1970). */
export function serverNow(): number {
  return localNow() + offset;
}

/**
 * Hora do servidor atualizada a cada `intervalMs` enquanto `active` for verdadeiro.
 * Serve para desenhar contagens; quem decide quando o tempo acaba é sempre o servidor.
 */
export function useServerNow(intervalMs: number, active = true): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(serverNow());
    const first = requestAnimationFrame(tick);
    const timer = setInterval(tick, intervalMs);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(timer);
    };
  }, [intervalMs, active]);
  return now;
}
