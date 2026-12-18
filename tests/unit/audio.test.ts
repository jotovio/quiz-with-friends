import { describe, expect, it } from 'vitest';
import { AudioManager } from '../../client/src/audio/AudioManager';
import { countdownSlot, isRoomSpeaker } from '../../client/src/audio/rules';

/** AudioContext de mentira: só anota quantos sons começaram e quantos foram parados. */
function fakeContext() {
  const stats = { started: 0, stopped: 0, contexts: 0 };
  const param = () => ({
    value: 0,
    setValueAtTime: () => undefined,
    exponentialRampToValueAtTime: () => undefined,
    linearRampToValueAtTime: () => undefined,
    setTargetAtTime: () => undefined,
  });
  const node = () => ({ connect: (target: unknown) => target ?? node() });
  const source = () => ({
    ...node(),
    frequency: param(),
    type: 'sine',
    buffer: null,
    loop: false,
    start: () => {
      stats.started += 1;
    },
    stop: (when?: number) => {
      if (when === undefined) stats.stopped += 1;
    },
  });
  class FakeContext {
    state = 'running';
    currentTime = 0;
    sampleRate = 8_000;
    destination = node();
    constructor() {
      stats.contexts += 1;
    }
    createGain = () => ({ ...node(), gain: param() });
    createOscillator = source;
    createBufferSource = source;
    createBiquadFilter = () => ({ ...node(), type: 'lowpass', frequency: param(), Q: param() });
    createBuffer = (_channels: number, length: number) => ({
      sampleRate: 8_000,
      getChannelData: () => new Float32Array(length),
    });
    resume = () => Promise.resolve();
    addEventListener = () => undefined;
  }
  return { Context: FakeContext as unknown as typeof AudioContext, stats };
}

describe('gerenciador de áudio', () => {
  it('não toca nada antes de o navegador liberar o som (primeiro toque)', () => {
    const { Context, stats } = fakeContext();
    const manager = new AudioManager(Context);
    expect(manager.play('tick')).toBe(false);
    expect(stats.contexts).toBe(0);
    manager.unlock();
    expect(manager.play('tick')).toBe(true);
    expect(stats.started).toBeGreaterThan(0);
  });

  it('um evento com chave toca uma vez só', () => {
    const { Context } = fakeContext();
    const manager = new AudioManager(Context);
    manager.unlock();
    expect(manager.play('questionStart', { key: 'inicio:1' })).toBe(true);
    expect(manager.play('questionStart', { key: 'inicio:1' })).toBe(false);
    expect(manager.play('questionStart', { key: 'inicio:2' })).toBe(true);
    manager.markPlayed('inicio:3');
    expect(manager.play('questionStart', { key: 'inicio:3' })).toBe(false);
  });

  it('no mudo não toca, e desligar o som para o que estava tocando', () => {
    const { Context, stats } = fakeContext();
    const manager = new AudioManager(Context);
    manager.unlock();
    manager.play('drumRoll', { channel: 'podio' });
    manager.setMuted(true);
    expect(stats.stopped).toBeGreaterThan(0);
    expect(manager.play('tick')).toBe(false);
    expect(manager.getSnapshot().muted).toBe(true);
    manager.setMuted(false);
    expect(manager.play('tick')).toBe(true);
  });

  it('um som novo no mesmo canal corta o anterior', () => {
    const { Context, stats } = fakeContext();
    const manager = new AudioManager(Context);
    manager.unlock();
    manager.play('drumRoll', { channel: 'podio' });
    expect(stats.stopped).toBe(0);
    manager.play('victory', { channel: 'podio' });
    expect(stats.stopped).toBeGreaterThan(0);
  });

  it('volume fica entre 0 e 1', () => {
    const { Context } = fakeContext();
    const manager = new AudioManager(Context);
    manager.setVolume(3);
    expect(manager.getSnapshot().volume).toBe(1);
    manager.setVolume(-1);
    expect(manager.getSnapshot().volume).toBe(0);
  });

  it('sem Web Audio no navegador, tudo vira silêncio sem erro', () => {
    const manager = new AudioManager(undefined);
    manager.unlock();
    expect(manager.getSnapshot().supported).toBe(false);
    expect(manager.play('victory')).toBe(false);
  });
});

describe('regras dos sons da sala', () => {
  it('a TV toca os sons da sala; o console só quando a TV não está aberta', () => {
    expect(isRoomSpeaker('display', true)).toBe(true);
    expect(isRoomSpeaker('host', true)).toBe(false);
    expect(isRoomSpeaker('host', false)).toBe(true);
    expect(isRoomSpeaker('player', false)).toBe(false);
  });

  it('contagem: um tic por segundo nos últimos 10 s, dois por segundo nos últimos 5, nada no zero', () => {
    expect(countdownSlot(12_000)).toBeNull();
    expect(countdownSlot(9_400)).toEqual({ slot: 's10', urgent: false });
    expect(countdownSlot(5_200)).toEqual({ slot: 's6', urgent: false });
    expect(countdownSlot(4_800)).toEqual({ slot: 'h10', urgent: true });
    expect(countdownSlot(4_400)).toEqual({ slot: 'h9', urgent: true });
    expect(countdownSlot(0)).toBeNull();
    // Últimos 10 s: 5 trechos de um segundo e 10 de meio segundo.
    const slots = new Set<string>();
    for (let ms = 10_000; ms > 0; ms -= 10) {
      const slot = countdownSlot(ms);
      if (slot) slots.add(slot.slot);
    }
    expect(slots.size).toBe(15);
  });
});
