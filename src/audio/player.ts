// Plays one compiled song on a Synth: lookahead scheduling by AudioContext time,
// per-channel buses with pan and reverb send, and named layers that can be
// crossfaded (cave surface/underground, Baron phases).
import type { CompiledSong, NoteEvent } from './song';
import type { Synth, Out } from './synth';

interface StepHit { ch: number; ev: NoteEvent }

const byStepCache = new WeakMap<CompiledSong, (StepHit[] | null)[]>();
function stepTable(song: CompiledSong): (StepHit[] | null)[] {
  let t = byStepCache.get(song);
  if (t) return t;
  t = new Array(song.steps).fill(null);
  song.channels.forEach((c, ch) => {
    for (const ev of c.events) (t![ev.step] ||= []).push({ ch, ev });
  });
  byStepCache.set(song, t);
  return t;
}

export class SongPlayer {
  readonly song: CompiledSong;
  readonly out: GainNode;
  startTime: number;
  /** Has anything been scheduled yet? */
  private begun = false;
  private synth: Synth;
  private outs: Out[] = [];
  private layerGain = new Map<string, GainNode>();
  private layerWet = new Map<string, GainNode>();
  private wetOut: GainNode | null = null;
  private table: (StepHit[] | null)[];
  private step = 0;
  private loopIndex = 0;
  private stopped = false;
  /** Notes scheduled so far (debug/tests). */
  scheduled = 0;

  constructor(synth: Synth, song: CompiledSong, dest: AudioNode, reverb: AudioNode | null, startTime: number, fadeIn = 0) {
    const ctx = synth.ctx;
    this.synth = synth;
    this.song = song;
    this.startTime = startTime;
    this.table = stepTable(song);
    this.out = ctx.createGain();
    if (reverb) { this.wetOut = ctx.createGain(); this.wetOut.connect(reverb); }
    if (fadeIn > 0) {
      for (const g of [this.out, this.wetOut]) {
        if (!g) continue;
        g.gain.setValueAtTime(0, startTime);
        g.gain.linearRampToValueAtTime(1, startTime + fadeIn);
      }
    }
    this.out.connect(dest);
    const quiet = song.song.quietLayers || [];
    for (const name of song.layers) {
      const level = quiet.includes(name) ? 0 : 1;
      const g = ctx.createGain();
      g.gain.value = level;
      g.connect(this.out);
      this.layerGain.set(name, g);
      if (this.wetOut) {
        const w = ctx.createGain();
        w.gain.value = level;
        w.connect(this.wetOut);
        this.layerWet.set(name, w);
      }
    }
    for (const c of song.channels) {
      const vol = ctx.createGain();
      vol.gain.value = c.vol;
      let node: AudioNode = vol;
      if (c.pan && typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner();
        p.pan.value = c.pan;
        vol.connect(p);
        node = p;
      }
      node.connect(this.layerGain.get(c.layer)!);
      const wet = this.layerWet.get(c.layer);
      if (wet && c.rev > 0) {
        const s = ctx.createGain();
        s.gain.value = c.rev;
        node.connect(s).connect(wet);
      }
      this.outs.push({ dry: vol, rev: null, revAmt: 0 });
    }
  }

  get done(): boolean { return this.stopped; }
  get position(): number { return this.step; }
  get loops(): number { return this.loopIndex; }
  hasLayer(name: string): boolean { return this.layerGain.has(name); }

  /** Fade a layer to `level` over `secs`. */
  setLayer(name: string, level: number, at: number, secs = 1.5): void {
    const g = this.layerGain.get(name);
    if (!g) return;
    ramp(g.gain, level, at, secs);
    const w = this.layerWet.get(name);
    if (w) ramp(w.gain, level, at, secs);
  }

  layerLevel(name: string): number { return this.layerGain.get(name)?.gain.value ?? 0; }

  /** Schedule every note that starts before `until` (AudioContext time). */
  scheduleUntil(until: number, now = -Infinity): void {
    if (this.stopped) return;
    // First pass running late (e.g. the AudioContext's clock jumped while it woke up on the
    // first key press): start from now rather than dropping the opening notes as late.
    if (!this.begun) { this.begun = true; if (now > this.startTime - 0.01) this.startTime = now + 0.03; }
    const s = this.song;
    const dur = s.stepDur;
    const swing = s.song.swing || 0;
    for (;;) {
      const absStep = this.loopIndex * s.steps + this.step;
      const t0 = this.startTime + absStep * dur;
      if (t0 >= until) return;
      const hits = this.table[this.step];
      // If the scheduler stalled (tab in the background), skip late notes instead of bunching them up.
      if (hits && t0 >= now - 0.02) {
        const t = t0 + (swing && this.step % 4 === 2 ? swing * dur * 2 : 0);
        for (let i = 0; i < hits.length; i++) {
          const { ch, ev } = hits[i];
          const c = s.channels[ch];
          const out = this.outs[ch];
          if (c.inst === 'drums') {
            for (let k = 0; k < ev.drum.length; k++) this.synth.drum(ev.drum[k], t, ev.vel, out);
          } else {
            const len = ev.len * dur * c.gate;
            for (let k = 0; k < ev.midi.length; k++) this.synth.note(c.inst, ev.midi[k], t, len, ev.vel, out);
          }
          this.scheduled++;
        }
      }
      this.step++;
      if (this.step >= s.steps) {
        if (!s.song.loop) { this.stopped = true; return; }
        this.step = 0;
        this.loopIndex++;
      }
    }
  }

  /** Fade out and disconnect. */
  stop(at: number, fade = 0.8): void {
    this.stopped = true;
    ramp(this.out.gain, 0, at, fade);
    if (this.wetOut) ramp(this.wetOut.gain, 0, at, fade);
    const out = this.out, wet = this.wetOut;
    if (typeof window !== 'undefined') window.setTimeout(() => { try { out.disconnect(); wet?.disconnect(); } catch { /* already gone */ } }, (fade + 2) * 1000);
  }
}

export function ramp(p: AudioParam, to: number, at: number, secs: number): void {
  p.cancelScheduledValues(at);
  p.setValueAtTime(p.value, at);
  p.linearRampToValueAtTime(to, at + Math.max(0.005, secs));
}
