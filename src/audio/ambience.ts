// Level ambience, mixed quietly under the music: a continuous bed (wind, hum) plus
// scattered one-shots (distant bells, cave drips, torch crackle) scheduled ahead.
import type { Synth, Out } from './synth';
import { ramp } from './player';

export type AmbienceId = 'woods' | 'caves' | 'keep';

interface Bed { nodes: AudioScheduledSourceNode[]; out: GainNode }

export class Ambience {
  readonly id: AmbienceId;
  private bed: Bed;
  private nextEvent = 0;
  private nextCrackle = 0;
  /** 0..1: deeper underground means more hum, less wind. */
  private depth = 0;
  private windGain: GainNode;
  private humGain: GainNode;

  constructor(private synth: Synth, id: AmbienceId, private dest: AudioNode, private out: Out, at: number) {
    this.id = id;
    const ctx = synth.ctx;
    const bedOut = ctx.createGain();
    bedOut.gain.setValueAtTime(0, at);
    bedOut.gain.linearRampToValueAtTime(1, at + 2.5);
    bedOut.connect(dest);
    const nodes: AudioScheduledSourceNode[] = [];

    // Wind: looping noise through a wandering band-pass.
    this.windGain = ctx.createGain();
    this.windGain.gain.value = id === 'caves' ? 0.18 : 0.5;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = id === 'keep' ? 320 : id === 'caves' ? 260 : 520;
    bp.Q.value = 0.9;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = bp.frequency.value * 0.6;
    lfo.connect(lfoAmt).connect(bp.frequency);
    const gust = ctx.createOscillator();
    gust.frequency.value = 0.11;
    const gustAmt = ctx.createGain();
    gustAmt.gain.value = 0.35;
    const windVca = ctx.createGain();
    windVca.gain.value = 0.6;
    gust.connect(gustAmt).connect(windVca.gain);
    src.connect(bp).connect(windVca).connect(this.windGain).connect(bedOut);
    nodes.push(src, lfo, gust);

    // Hum: caves (machinery deep in the ice) and the keep's generator, very low.
    this.humGain = ctx.createGain();
    this.humGain.gain.value = id === 'caves' ? 0.25 : id === 'keep' ? 0.08 : 0;
    if (id !== 'woods') {
      for (const [f, v] of [[55, 0.5], [110, 0.2], [165, 0.06]] as const) {
        const o = ctx.createOscillator();
        o.frequency.value = f + (id === 'keep' ? 3 : 0);
        const g = ctx.createGain();
        g.gain.value = v * 0.12;
        o.connect(g).connect(this.humGain);
        nodes.push(o);
      }
      this.humGain.connect(bedOut);
    }
    for (const n of nodes) n.start(at);
    this.bed = { nodes, out: bedOut };
    this.nextEvent = at + 1.5;
    this.nextCrackle = at + 0.5;
  }

  setDepth(d: number, at: number): void {
    if (Math.abs(d - this.depth) < 0.01) return;
    this.depth = d;
    const ctx = this.synth.ctx;
    void ctx;
    ramp(this.windGain.gain, (this.id === 'caves' ? 0.18 : 0.5) * (1 - 0.7 * d), at, 2);
    ramp(this.humGain.gain, (this.id === 'caves' ? 0.25 : this.id === 'keep' ? 0.08 : 0) + 0.25 * d, at, 2);
  }

  /** Schedule scattered events up to `until`. */
  tick(until: number): void {
    const s = this.synth;
    const o = this.out;
    while (this.nextEvent < until) {
      const t = this.nextEvent;
      if (this.id === 'woods') {
        // Distant sleigh bells and a church bell far off.
        if (Math.random() < 0.6) { s.drum('x', t, 0.25, o); s.drum('x', t + 0.18, 0.2, o); s.drum('x', t + 0.36, 0.15, o); }
        else s.bellTone(t, [392, 523, 440][Math.floor(Math.random() * 3)], 2.5, 0.025, o);
        this.nextEvent = t + 4 + Math.random() * 6;
      } else if (this.id === 'caves') {
        // Drips: a falling sine "plip", with a softer echo.
        const f = 1400 + Math.random() * 1200;
        s.tone(t, 0.06, o, 'sine', f, f * 0.55, 0.05);
        s.tone(t + 0.21, 0.05, o, 'sine', f, f * 0.55, 0.015);
        this.nextEvent = t + 0.7 + Math.random() * 2.6 * (1 - 0.4 * this.depth);
      } else {
        // Keep: a chain clink or a far-off door thud now and then.
        if (Math.random() < 0.5) for (let i = 0; i < 3; i++) s.tone(t + i * 0.09, 0.05, o, 'square', 1900 + Math.random() * 600, 1500, 0.012);
        else s.tone(t, 0.3, o, 'sine', 70, 40, 0.12);
        this.nextEvent = t + 5 + Math.random() * 7;
      }
    }
    if (this.id === 'keep') {
      // Torch crackle: a dense trickle of tiny clicks.
      while (this.nextCrackle < until) {
        const t = this.nextCrackle;
        s.noise(t, 0.012 + Math.random() * 0.02, o, { type: 'bandpass', f: 1500 + Math.random() * 2500, q: 2, vol: 0.03 + Math.random() * 0.04 });
        this.nextCrackle = t + 0.04 + Math.random() * 0.25;
      }
    }
  }

  stop(at: number): void {
    ramp(this.bed.out.gain, 0, at, 1.5);
    for (const n of this.bed.nodes) { try { n.stop(at + 1.6); } catch { /* already stopped */ } }
  }
}

let shared: { ctx: BaseAudioContext; buf: AudioBuffer } | null = null;
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (shared && shared.ctx === ctx) return shared.buf;
  const n = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  // Pinkish noise (cheap filter) sounds more like air than white noise.
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
  }
  shared = { ctx, buf };
  return buf;
}
