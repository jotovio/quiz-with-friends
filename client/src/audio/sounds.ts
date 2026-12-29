/*
 * Sons do jogo, sintetizados com a Web Audio API: nada de arquivos de áudio, nada de
 * direitos autorais, e tudo funciona sem internet. Cada função agenda o som a partir
 * de `when` (no relógio do AudioContext) e devolve os nós que podem ser parados.
 */

export type SoundName =
  | 'questionStart'
  | 'tick'
  | 'tickUrgent'
  | 'answerSent'
  | 'voteConfirmed'
  | 'spotlight'
  | 'drumRoll'
  | 'placeReveal'
  | 'victory'
  | 'splat';

type Stoppable = AudioScheduledSourceNode;
type Synth = (ctx: BaseAudioContext, out: AudioNode, when: number) => Stoppable[];

/** Uma nota com envelope curto (ataque rápido, queda exponencial). */
function note(
  ctx: BaseAudioContext,
  out: AudioNode,
  when: number,
  frequency: number,
  duration: number,
  options: { type?: OscillatorType; gain?: number; glideTo?: number } = {},
): Stoppable {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(frequency, when);
  if (options.glideTo) osc.frequency.exponentialRampToValueAtTime(options.glideTo, when + duration);
  const peak = options.gain ?? 0.3;
  env.gain.setValueAtTime(0.0001, when);
  env.gain.exponentialRampToValueAtTime(peak, when + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(env).connect(out);
  osc.start(when);
  osc.stop(when + duration + 0.05);
  return osc;
}

let noiseBuffer: AudioBuffer | null = null;

/** Ruído branco (para tambor, palmas e o "uau" da plateia), gerado uma vez. */
function noise(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

/** Uma batida de caixa: ruído filtrado bem curto. */
function snare(ctx: BaseAudioContext, out: AudioNode, when: number, gain: number): Stoppable {
  const source = ctx.createBufferSource();
  source.buffer = noise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1_800;
  filter.Q.value = 0.8;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, when);
  env.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
  source.connect(filter).connect(env).connect(out);
  source.start(when, Math.random());
  source.stop(when + 0.12);
  return source;
}

const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1_046.5;

export const SYNTHS: Record<SoundName, Synth> = {
  // Abertura da pergunta: arpejo alegre subindo.
  questionStart: (ctx, out, when) =>
    [C5, E5, G5, C6].map((frequency, i) =>
      note(ctx, out, when + i * 0.09, frequency, 0.35, { type: 'triangle', gain: 0.22 }),
    ),

  // Contagem: "tic" discreto; nos últimos segundos, mais agudo e mais forte.
  tick: (ctx, out, when) => [note(ctx, out, when, 1_000, 0.06, { gain: 0.12 })],
  tickUrgent: (ctx, out, when) => [
    note(ctx, out, when, 1_480, 0.08, { type: 'square', gain: 0.09 }),
  ],

  // Resposta enviada: "plop" de papel colando.
  answerSent: (ctx, out, when) => [note(ctx, out, when, 420, 0.18, { gain: 0.32, glideTo: 880 })],

  // Voto confirmado: "plim-plim".
  // Tomate acertando: um "splosh" de ruído abafado com uma batida grave.
  splat: (ctx, out, when) => [
    snare(ctx, out, when, 0.35),
    note(ctx, out, when, 160, 0.18, { type: 'sine', gain: 0.3, glideTo: 60 }),
  ],

  voteConfirmed: (ctx, out, when) => [
    note(ctx, out, when, G5, 0.22, { type: 'triangle', gain: 0.25 }),
    note(ctx, out, when + 0.11, C6, 0.32, { type: 'triangle', gain: 0.25 }),
  ],

  // Holofote acendendo: "vuuum" grave subindo.
  spotlight: (ctx, out, when) => [
    note(ctx, out, when, 90, 0.7, { type: 'sawtooth', gain: 0.06, glideTo: 260 }),
  ],

  // Rufar de tambor: batidas cada vez mais rápidas e fortes, por 3,2 segundos.
  drumRoll: (ctx, out, when) => {
    const nodes: Stoppable[] = [];
    let t = 0;
    while (t < 3.2) {
      const progress = t / 3.2;
      nodes.push(snare(ctx, out, when + t, 0.12 + progress * 0.35));
      t += 0.09 - progress * 0.05;
    }
    return nodes;
  },

  // Revelação do 3º e do 2º lugar: acorde curto de "tcharam".
  placeReveal: (ctx, out, when) =>
    [C5, E5, G5].map((frequency) =>
      note(ctx, out, when, frequency, 0.6, { type: 'triangle', gain: 0.16 }),
    ),

  // Campeão: fanfarra de trompete sintetizado e a plateia gritando "êêê!" com palmas.
  victory: (ctx, out, when) => {
    const nodes: Stoppable[] = [];
    const fanfare: Array<[number, number, number]> = [
      [G5 / 2, 0, 0.16],
      [C5, 0.16, 0.16],
      [E5, 0.32, 0.16],
      [G5, 0.48, 0.5],
      [E5, 1.0, 0.16],
      [G5, 1.16, 0.9],
    ];
    for (const [frequency, start, length] of fanfare) {
      nodes.push(
        note(ctx, out, when + start, frequency, length + 0.1, { type: 'sawtooth', gain: 0.1 }),
      );
      nodes.push(
        note(ctx, out, when + start, frequency * 2, length, { type: 'square', gain: 0.03 }),
      );
    }
    // Plateia: ruído com filtro que sobe e desce, como um "êêê!".
    const crowd = ctx.createBufferSource();
    crowd.buffer = noise(ctx);
    crowd.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(700, when);
    filter.frequency.linearRampToValueAtTime(1_400, when + 0.6);
    filter.frequency.linearRampToValueAtTime(900, when + 2.6);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(0.25, when + 0.25);
    env.gain.exponentialRampToValueAtTime(0.0001, when + 2.8);
    crowd.connect(filter).connect(env).connect(out);
    crowd.start(when);
    crowd.stop(when + 3);
    nodes.push(crowd);
    // Palmas espalhadas.
    for (let i = 0; i < 26; i += 1) {
      nodes.push(snare(ctx, out, when + 0.2 + Math.random() * 2.4, 0.05 + Math.random() * 0.08));
    }
    return nodes;
  },
};

/** Quanto tempo cada som dura, em segundos (para os testes e para limpar referências). */
export const SOUND_LENGTH: Record<SoundName, number> = {
  questionStart: 0.7,
  tick: 0.1,
  tickUrgent: 0.1,
  answerSent: 0.25,
  voteConfirmed: 0.5,
  spotlight: 0.8,
  drumRoll: 3.3,
  placeReveal: 0.7,
  victory: 3.1,
  splat: 0.2,
};
