import { SOUND_LENGTH, SYNTHS, type SoundName } from './sounds';

/*
 * Gerenciador único de áudio. Todo som do jogo passa por aqui, o que garante:
 * - um volume geral e um botão de mudo, lembrados no aparelho;
 * - nada de som repetido: cada evento tem uma chave e toca uma vez só por aparelho
 *   (as chaves "persistentes" sobrevivem a recarregar a página);
 * - canais exclusivos: um som novo no mesmo canal (por exemplo, o pódio) corta o anterior;
 * - respeito à política de reprodução automática dos navegadores: o áudio só liga depois
 *   do primeiro toque ou tecla na página. Antes disso, os sons são simplesmente pulados,
 *   e a tela mostra um botão para ativar.
 */

export interface AudioSettings {
  volume: number;
  muted: boolean;
}

export interface AudioSnapshot extends AudioSettings {
  /** O navegador já deixou tocar (houve um toque ou tecla na página). */
  unlocked: boolean;
  /** O navegador tem Web Audio. */
  supported: boolean;
}

export interface PlayOptions {
  /** Evento único: a mesma chave nunca toca duas vezes neste aparelho. */
  key?: string;
  /** Guarda a chave na sessão da aba, para não repetir depois de recarregar. */
  persistKey?: boolean;
  /** Canal exclusivo: tocar outro som no mesmo canal interrompe o anterior. */
  channel?: string;
  /** Atraso em ms antes de começar. */
  delayMs?: number;
}

const SETTINGS_KEY = 'qwf:som';
const PLAYED_KEY = 'qwf:sons-tocados';
const DEFAULTS: AudioSettings = { volume: 0.8, muted: false };
const MAX_PERSISTED = 300;

function loadSettings(): AudioSettings {
  try {
    const raw = JSON.parse(
      localStorage.getItem(SETTINGS_KEY) ?? 'null',
    ) as Partial<AudioSettings> | null;
    const volume =
      typeof raw?.volume === 'number' ? Math.min(1, Math.max(0, raw.volume)) : DEFAULTS.volume;
    return { volume, muted: raw?.muted === true };
  } catch {
    return { ...DEFAULTS };
  }
}

function loadPlayed(): string[] {
  try {
    const raw = JSON.parse(sessionStorage.getItem(PLAYED_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

type AudioContextClass = typeof AudioContext;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private settings: AudioSettings = loadSettings();
  private played = new Set<string>(loadPlayed());
  private persisted: string[] = loadPlayed();
  private channels = new Map<string, AudioScheduledSourceNode[]>();
  private listeners = new Set<() => void>();
  private snapshot: AudioSnapshot;
  /** Quantos sons já tocaram (usado nos testes de ponta a ponta). */
  private log: Array<{ sound: SoundName; at: number }> = [];

  constructor(private readonly Context: AudioContextClass | undefined = globalThis.AudioContext) {
    this.snapshot = this.buildSnapshot();
    if (typeof window !== 'undefined') {
      const unlock = () => this.unlock();
      window.addEventListener('pointerdown', unlock, { capture: true });
      window.addEventListener('keydown', unlock, { capture: true });
      (window as unknown as { __qwfAudioLog?: () => unknown }).__qwfAudioLog = () => [...this.log];
    }
  }

  private buildSnapshot(): AudioSnapshot {
    return {
      ...this.settings,
      unlocked: this.ctx?.state === 'running',
      supported: this.Context !== undefined,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) listener();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): AudioSnapshot => this.snapshot;

  /** Liga o áudio. Precisa ser chamado num toque ou tecla (regras dos navegadores). */
  unlock(): void {
    if (!this.Context) return;
    if (!this.ctx) {
      this.ctx = new this.Context();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.applyVolume();
      this.ctx.addEventListener('statechange', () => this.emit());
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().then(() => this.emit());
    this.emit();
  }

  setVolume(volume: number): void {
    this.settings = { ...this.settings, volume: Math.min(1, Math.max(0, volume)) };
    this.save();
  }

  setMuted(muted: boolean): void {
    this.settings = { ...this.settings, muted };
    if (muted) for (const channel of [...this.channels.keys()]) this.stop(channel);
    this.save();
  }

  private save(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Sem armazenamento: vale só para esta aba.
    }
    this.applyVolume();
    this.emit();
  }

  private applyVolume(): void {
    if (!this.ctx || !this.master) return;
    const target = this.settings.muted ? 0 : this.settings.volume ** 2;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  /** Marca um evento como já tocado, sem tocar (por exemplo, quando já passou da hora). */
  markPlayed(key: string, persist = false): void {
    if (this.played.has(key)) return;
    this.played.add(key);
    if (persist) {
      this.persisted = [...this.persisted, key].slice(-MAX_PERSISTED);
      try {
        sessionStorage.setItem(PLAYED_KEY, JSON.stringify(this.persisted));
      } catch {
        // Sem armazenamento: a proteção vale só enquanto a aba estiver aberta.
      }
    }
  }

  hasPlayed(key: string): boolean {
    return this.played.has(key);
  }

  /** Toca um som. Devolve false quando não tocou (repetido, mudo ou áudio bloqueado). */
  play(sound: SoundName, options: PlayOptions = {}): boolean {
    if (options.key) {
      if (this.played.has(options.key)) return false;
      this.markPlayed(options.key, options.persistKey);
    }
    const ctx = this.ctx;
    if (!ctx || !this.master || ctx.state !== 'running' || this.settings.muted) return false;

    if (options.channel) this.stop(options.channel);
    const when = ctx.currentTime + Math.max(0, options.delayMs ?? 0) / 1_000;
    const nodes = SYNTHS[sound](ctx, this.master, when);
    this.log.push({ sound, at: Date.now() + (options.delayMs ?? 0) });
    if (options.channel) {
      const channel = options.channel;
      this.channels.set(channel, nodes);
      const total = (options.delayMs ?? 0) + SOUND_LENGTH[sound] * 1_000 + 200;
      setTimeout(() => {
        if (this.channels.get(channel) === nodes) this.channels.delete(channel);
      }, total);
    }
    return true;
  }

  /** Para o que estiver tocando (ou agendado) num canal. */
  stop(channel: string): void {
    const nodes = this.channels.get(channel);
    if (!nodes) return;
    this.channels.delete(channel);
    for (const node of nodes) {
      try {
        node.stop();
      } catch {
        // Já tinha parado.
      }
    }
  }
}

/** O gerenciador da aba. */
export const audio = new AudioManager();
