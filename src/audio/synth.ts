// Instrument voices built from plain WebAudio nodes. Works on any BaseAudioContext,
// so the same code drives live playback and OfflineAudioContext renders.
import type { Inst } from './song';

/** Where a voice sends its signal: dry bus and reverb send. */
export interface Out { dry: AudioNode; rev: AudioNode | null; revAmt: number }

export class Synth {
  readonly ctx: BaseAudioContext;
  private noiseBuf: AudioBuffer;
  private pulse25: PeriodicWave;
  private pulse12: PeriodicWave;
  private reedWave: PeriodicWave;

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    // Two seconds of white noise, shared by every noise voice.
    const n = Math.floor(ctx.sampleRate * 2);
    this.noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < n; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x3fffffff) - 1; }
    this.pulse25 = pulseWave(ctx, 0.25);
    this.pulse12 = pulseWave(ctx, 0.125);
    // Odd-heavy harmonics with a nasal formant: a cartoon bassoon.
    const real = new Float32Array(16), imag = new Float32Array(16);
    const amps = [0, 1, 0.55, 0.75, 0.3, 0.45, 0.2, 0.25, 0.1, 0.12, 0.05, 0.06, 0.03, 0.03, 0.02, 0.02];
    for (let i = 1; i < 16; i++) imag[i] = amps[i];
    this.reedWave = ctx.createPeriodicWave(real, imag);
  }

  /** Generated stereo impulse response: soft, slightly dark room/hall. */
  static impulse(ctx: BaseAudioContext, seconds = 2.4, decay = 3.2): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    let seed = 777;
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const white = seed / 0x7fffffff - 1;
        lp += (white - lp) * 0.35; // darken the tail
        const t = i / len;
        const env = Math.pow(1 - t, decay) * (i < ctx.sampleRate * 0.01 ? i / (ctx.sampleRate * 0.01) : 1);
        d[i] = lp * env * 0.6;
      }
    }
    return buf;
  }

  // ---------------- building blocks ----------------

  private connect(node: AudioNode, out: Out, revAmt = out.revAmt): void {
    node.connect(out.dry);
    if (out.rev && revAmt > 0) {
      const s = this.ctx.createGain();
      s.gain.value = revAmt;
      node.connect(s).connect(out.rev);
    }
  }

  private env(t: number, peak: number, a: number, d: number, s: number, hold: number, r: number): GainNode {
    const g = this.ctx.createGain();
    const gp = g.gain;
    gp.setValueAtTime(0, t);
    gp.linearRampToValueAtTime(peak, t + a);
    gp.setTargetAtTime(peak * s, t + a, d / 3 + 0.001);
    const end = t + Math.max(hold, a);
    gp.setValueAtTime(peak * s, end);
    gp.setTargetAtTime(0, end, r / 4 + 0.001);
    return g;
  }

  private osc(type: OscillatorType | PeriodicWave, freq: number, t: number, stop: number, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    if (type instanceof PeriodicWave) o.setPeriodicWave(type); else o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (detune) o.detune.value = detune;
    o.start(t);
    o.stop(stop);
    return o;
  }

  /** Delayed, gentle vibrato on an oscillator. */
  private vibrato(o: OscillatorNode, t: number, stop: number, depthCents: number, rate = 5.5, delay = 0.18): void {
    if (stop - t < delay + 0.05) return;
    const l = this.ctx.createOscillator();
    const lg = this.ctx.createGain();
    l.frequency.value = rate;
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(depthCents, t + delay + 0.25);
    l.connect(lg).connect(o.detune);
    l.start(t);
    l.stop(stop);
  }

  noise(t: number, dur: number, out: Out, opts: { type?: BiquadFilterType; f?: number; f2?: number; q?: number; vol?: number; attack?: number; offset?: number }): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = opts.type || 'bandpass';
    f.frequency.setValueAtTime(opts.f ?? 2000, t);
    if (opts.f2) f.frequency.exponentialRampToValueAtTime(opts.f2, t + dur);
    f.Q.value = opts.q ?? 1;
    const g = this.ctx.createGain();
    const vol = opts.vol ?? 0.3;
    const a = opts.attack ?? 0.002;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(f).connect(g);
    this.connect(g, out);
    src.start(t, opts.offset ?? (t * 7.3) % 1.5);
    src.stop(t + dur + 0.02);
  }

  /** Pitched blip with optional glide, for sound effects. */
  tone(t: number, dur: number, out: Out, type: OscillatorType | 'pulse25' | 'pulse12', f1: number, f2 = f1, vol = 0.2, attack = 0.003, curve: 'exp' | 'lin' = 'exp'): void {
    const wave = type === 'pulse25' ? this.pulse25 : type === 'pulse12' ? this.pulse12 : type;
    const o = this.osc(wave, f1, t, t + dur + 0.03);
    if (f2 !== f1) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
      else o.frequency.linearRampToValueAtTime(f2, t + dur);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g);
    this.connect(g, out);
  }

  /** Inharmonic bell: fundamental plus classic bell partials. */
  bellTone(t: number, freq: number, dur: number, vol: number, out: Out): void {
    const parts: [number, number][] = [[1, 1], [2.0, 0.5], [2.76, 0.35], [5.4, 0.15], [8.9, 0.06]];
    for (const [mul, v] of parts) {
      if (freq * mul > 16000) continue;
      const o = this.osc('sine', freq * mul, t, t + dur + 0.05);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0003, t + dur / Math.pow(mul, 0.4));
      o.connect(g);
      this.connect(g, out);
    }
  }

  // ---------------- drums ----------------

  drum(code: string, t: number, vel: number, out: Out): void {
    const v = vel;
    switch (code) {
      case 'k': { // soft round kick
        const o = this.osc('sine', 140, t, t + 0.35);
        o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.9 * v, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        o.connect(g);
        this.connect(g, out, 0);
        this.noise(t, 0.02, out, { type: 'lowpass', f: 1800, vol: 0.12 * v });
        break;
      }
      case 's': // snare: noise body plus a short tone
        this.noise(t, 0.16, out, { type: 'bandpass', f: 2600, q: 0.7, vol: 0.38 * v });
        this.tone(t, 0.08, out, 'triangle', 220, 160, 0.22 * v);
        break;
      case 'c': // clap
        for (let i = 0; i < 3; i++) this.noise(t + i * 0.011, 0.05 + i * 0.03, out, { type: 'bandpass', f: 1500, q: 1.2, vol: 0.25 * v });
        break;
      case 'h':
        this.noise(t, 0.04, out, { type: 'highpass', f: 8000, vol: 0.13 * v });
        break;
      case 'o':
        this.noise(t, 0.28, out, { type: 'highpass', f: 7000, vol: 0.12 * v });
        break;
      case 'x': // sleigh bells: a cluster of tiny jingles, filtered noise plus little rings
        for (let i = 0; i < 4; i++) {
          const dt = i * 0.009 + ((i * 37) % 5) * 0.002;
          this.noise(t + dt, 0.07, out, { type: 'bandpass', f: 7600 + i * 700, q: 6, vol: 0.12 * v });
        }
        this.tone(t, 0.09, out, 'sine', 5274, 5274, 0.018 * v);
        this.tone(t + 0.012, 0.07, out, 'sine', 6645, 6645, 0.012 * v);
        break;
      case 't': // woodblock tick
        this.tone(t, 0.05, out, 'sine', 1150, 1050, 0.18 * v);
        this.tone(t, 0.02, out, 'triangle', 2300, 2300, 0.05 * v);
        break;
    }
  }

  // ---------------- pitched instruments ----------------

  /** One note. `len` is the sounding time in seconds. Returns nothing; nodes clean themselves up. */
  note(inst: Inst, midi: number, t: number, len: number, vel: number, out: Out): void {
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const ctx = this.ctx;
    switch (inst) {
      case 'lead': case 'pulse': case 'thin': {
        const wave = inst === 'lead' ? 'square' : inst === 'pulse' ? this.pulse25 : this.pulse12;
        const stop = t + len + 0.3;
        const o = this.osc(wave, f, t, stop);
        const o2 = this.osc(wave, f, t, stop, 7); // slight chorus warmth
        this.vibrato(o, t, stop, 14);
        this.vibrato(o2, t, stop, 14);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = Math.min(6000, f * 6); lp.Q.value = 0.3;
        const g = this.env(t, 0.11 * vel, 0.006, 0.2, 0.7, len, 0.12);
        o.connect(lp); o2.connect(lp); lp.connect(g);
        this.connect(g, out);
        break;
      }
      case 'tri': case 'flute': {
        const stop = t + len + 0.35;
        const o = this.osc('triangle', f, t, stop);
        this.vibrato(o, t, stop, inst === 'flute' ? 18 : 10, 5.2, 0.15);
        const g = this.env(t, 0.26 * vel, inst === 'flute' ? 0.04 : 0.008, 0.3, 0.8, len, 0.15);
        o.connect(g);
        if (inst === 'flute') this.noise(t, Math.min(0.12, len), out, { type: 'bandpass', f: f * 2, q: 4, vol: 0.02 * vel });
        this.connect(g, out);
        break;
      }
      case 'brass': {
        const stop = t + len + 0.3;
        const o = this.osc('sawtooth', f, t, stop);
        const o2 = this.osc('sawtooth', f, t, stop, -9);
        this.vibrato(o, t, stop, 10, 5, 0.25);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.Q.value = 1.5;
        lp.frequency.setValueAtTime(f * 1.2, t);
        lp.frequency.linearRampToValueAtTime(Math.min(7000, f * 7), t + 0.05);
        lp.frequency.setTargetAtTime(Math.min(4000, f * 3.5), t + 0.06, 0.15);
        const g = this.env(t, 0.09 * vel, 0.02, 0.2, 0.75, len, 0.12);
        o.connect(lp); o2.connect(lp); lp.connect(g);
        this.connect(g, out);
        break;
      }
      case 'organ': {
        const stop = t + len + 0.15;
        const g = this.env(t, 0.06 * vel, 0.01, 0.1, 0.9, len, 0.08);
        for (const [mul, v] of [[1, 1], [2, 0.5], [3, 0.25], [0.5, 0.5]] as const) {
          const o = this.osc(mul === 1 ? 'square' : 'sine', f * mul, t, stop);
          const vg = ctx.createGain(); vg.gain.value = v;
          o.connect(vg).connect(g);
        }
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
        g.connect(lp);
        this.connect(lp, out);
        break;
      }
      case 'pad': case 'darkpad': {
        const stop = t + len + 1.4;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = inst === 'pad' ? 1800 : 700;
        lp.Q.value = 0.5;
        const g = this.env(t, 0.045 * vel, Math.min(0.6, len * 0.4), 0.5, 0.85, len, 1.2);
        for (const det of [-8, 8]) {
          const o = this.osc(inst === 'pad' ? 'sawtooth' : 'triangle', f, t, stop, det);
          o.connect(lp);
        }
        const sub = this.osc('triangle', f, t, stop);
        sub.connect(lp);
        lp.connect(g);
        this.connect(g, out);
        break;
      }
      case 'bass': {
        const o = this.osc('triangle', f, t, t + len + 0.1);
        const g = this.env(t, 0.42 * vel, 0.004, 0.25, 0.8, len, 0.05);
        o.connect(g);
        this.connect(g, out, 0);
        break;
      }
      case 'sub': {
        const o = this.osc('sine', f, t, t + len + 0.6);
        const g = this.env(t, 0.38 * vel, 0.3, 0.5, 0.9, len, 0.5);
        o.connect(g);
        this.connect(g, out, 0);
        break;
      }
      case 'bassoon': {
        const stop = t + len + 0.12;
        const o = this.osc(this.reedWave, f, t, stop);
        this.vibrato(o, t, stop, 8, 4.8, 0.2);
        const bp = ctx.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 900; bp.Q.value = 2;
        const g = this.env(t, 0.32 * vel, 0.02, 0.1, 0.75, len, 0.06);
        o.connect(bp).connect(g);
        this.connect(g, out);
        break;
      }
      case 'celesta': case 'glock': case 'crystal': {
        // Sine with a bright struck partial, fast decay; music-box and celesta colours.
        const dur = inst === 'glock' ? 0.9 : inst === 'crystal' ? 1.6 : 1.1;
        const pairs: [number, number][] = inst === 'glock' ? [[1, 1], [2.76, 0.4], [5.4, 0.12]] : inst === 'crystal' ? [[1, 1], [3, 0.25], [4.2, 0.1]] : [[1, 1], [2, 0.3], [4, 0.08]];
        for (const [mul, v] of pairs) {
          const o = this.osc('sine', f * mul, t, t + dur + 0.05);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.16 * vel * v, t + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0004, t + dur / mul);
          o.connect(g);
          this.connect(g, out);
        }
        break;
      }
      case 'bell':
        this.bellTone(t, f, 1.8, 0.09 * vel, out);
        break;
      case 'pizz': {
        const o = this.osc('triangle', f, t, t + 0.4);
        const o2 = this.osc(this.pulse25, f, t, t + 0.4);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(f * 8, t);
        lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.15);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.22 * vel, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0005, t + Math.min(0.35, len + 0.15));
        const g2 = ctx.createGain(); g2.gain.value = 0.25;
        o.connect(lp); o2.connect(g2).connect(lp); lp.connect(g);
        this.connect(g, out);
        break;
      }
      case 'keys': {
        // Soft electric-piano-ish: sine + a touch of the octave, bell-like attack.
        const dur = Math.max(0.4, len + 0.4);
        for (const [mul, v] of [[1, 1], [2, 0.18], [3.01, 0.05]] as const) {
          const o = this.osc('sine', f * mul, t, t + dur);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.11 * vel * v, t + 0.005);
          g.gain.setTargetAtTime(0.05 * vel * v, t + 0.01, 0.2);
          g.gain.setTargetAtTime(0, t + len, 0.08);
          o.connect(g);
          this.connect(g, out);
        }
        break;
      }
      case 'drums':
        break;
    }
  }
}

function pulseWave(ctx: BaseAudioContext, duty: number): PeriodicWave {
  const n = 32;
  const real = new Float32Array(n), imag = new Float32Array(n);
  for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return ctx.createPeriodicWave(real, imag);
}
