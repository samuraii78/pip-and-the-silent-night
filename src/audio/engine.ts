// The audio engine: one AudioContext, a small mixing graph, the music scheduler,
// sound-effect voices with a cap, ambience and persisted mute settings.
//
//   music players -> musicFilter -> musicDuck -> musicUser --\
//   stings ---------------------------------------^          |
//   sfx voices ----------------------------------> sfxBus ---+--> comp -> limiter -> master -> out
//   ambience ------------------------------------> ambBus ---/
//   (every bus also feeds one shared ConvolverNode reverb with a generated impulse)
//
// Never throws: if WebAudio is missing or blocked, every call is a no-op.
import { Synth, type Out } from './synth';
import { compileSong, type CompiledSong } from './song';
import { SONGS } from './tracks';
import { SongPlayer, ramp } from './player';
import { RECIPES, VOICES, type SfxName } from './sfx';
import { Ambience, type AmbienceId } from './ambience';

const MAX_SFX_VOICES = 14;
// Music is queued this far ahead, so a slow frame or a GC pause can't open a gap.
// Music is queued this far ahead on the audio thread, so a main-thread stall shorter than
// this (garbage collection, a heavy frame, a busy laptop) can never open a gap in it.
const LOOKAHEAD = 1.0;
const LOOKAHEAD_HIDDEN = 1.6;
const TICK_MS = 25;
const LEVELS = { master: 0.9, music: 0.6, sfx: 0.85, amb: 0.4 };
/** Loudness trims so quiet, frequent effects sit just above the music. */
export const SFX_GAIN: Partial<Record<SfxName, number>> = {
  jump: 3.2, dust: 2.5, talk: 4, stepSnow: 3, stepStone: 2, stepIce: 2.5, stepWood: 1.5, hammer: 2.2, splash: 2,
  zap: 2, defeat: 2.5, menuMove: 5, menuConfirm: 2.5, key: 2, blip: 6, land: 1.6, hurt: 2, cocoa: 1.4
};
const KEY_MUTED = 'pip.audio.muted';
const KEY_MUSIC = 'pip.audio.musicOff';

export interface Graph {
  ctx: BaseAudioContext;
  synth: Synth;
  musicIn: GainNode;
  musicFilter: BiquadFilterNode;
  musicDuck: GainNode;
  musicUser: GainNode;
  sfxIn: GainNode;
  ambIn: GainNode;
  reverbIn: GainNode;
  master: GainNode;
}

/** Build the mixing graph on any context (live or offline). */
export function buildGraph(ctx: BaseAudioContext): Graph {
  const synth = new Synth(ctx);
  const master = ctx.createGain();
  master.gain.value = LEVELS.master;
  // Gentle glue compressor, then a fast limiter so nothing ever clips.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.08;
  comp.connect(limiter).connect(master).connect(ctx.destination);

  const reverb = ctx.createConvolver();
  reverb.buffer = Synth.impulse(ctx);
  const reverbIn = ctx.createGain();
  const reverbOut = ctx.createGain();
  reverbOut.gain.value = 0.55;
  reverbIn.connect(reverb).connect(reverbOut).connect(comp);

  const musicIn = ctx.createGain();
  const musicFilter = ctx.createBiquadFilter();
  musicFilter.type = 'lowpass';
  musicFilter.frequency.value = 20000;
  musicFilter.Q.value = 0.5;
  const musicDuck = ctx.createGain();
  const musicUser = ctx.createGain();
  musicUser.gain.value = LEVELS.music;
  musicIn.connect(musicFilter).connect(musicDuck).connect(musicUser).connect(comp);

  const sfxIn = ctx.createGain();
  sfxIn.gain.value = LEVELS.sfx;
  sfxIn.connect(comp);
  const ambIn = ctx.createGain();
  ambIn.gain.value = LEVELS.amb;
  ambIn.connect(comp);
  return { ctx, synth, musicIn, musicFilter, musicDuck, musicUser, sfxIn, ambIn, reverbIn, master };
}

const compiled = new Map<string, CompiledSong>();
export function songData(id: string): CompiledSong | null {
  const s = SONGS[id];
  if (!s) return null;
  let c = compiled.get(id);
  if (!c) { c = compileSong(s); compiled.set(id, c); }
  return c;
}

function load(key: string): boolean {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(key) === '1'; } catch { return false; }
}
function save(key: string, v: boolean): void {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(key, v ? '1' : '0'); } catch { /* private mode */ }
}

export class AudioEngine {
  private g: Graph | null = null;
  private failed = false;
  muted = load(KEY_MUTED);
  musicOn = !load(KEY_MUSIC);
  private song: SongPlayer | null = null;
  private songId: string | null = null;
  /** A song waiting to start (after a jingle, or before audio is unlocked). */
  private pending: { id: string; at: number; fade: number } | null = null;
  private stings: SongPlayer[] = [];
  private amb: Ambience | null = null;
  private ambWanted: AmbienceId | null = null;
  private ambDepth = 0;
  private voiceEnds = new Float64Array(MAX_SFX_VOICES);
  private lastPlay = new Map<string, number>();
  private timer = 0;
  private duck = { level: 1, cutoff: 20000 };
  private layerWanted = new Map<string, number>();
  readonly errors: string[] = [];
  sfxPlayed = 0;
  sfxDropped = 0;

  get ctx(): AudioContext | null { return (this.g?.ctx as AudioContext) || null; }
  /** The effects bus (for hand-built sounds like the Carol Lock bells), or null before unlock or when muted. */
  sfxBus(): { ctx: AudioContext; out: AudioNode } | null {
    const g = this.ready();
    return g && !this.muted ? { ctx: g.ctx as AudioContext, out: g.sfxIn } : null;
  }
  get currentSong(): string | null { return this.pending && !this.song ? this.pending.id : this.songId; }

  /** Create (or resume) the AudioContext. Call from a user gesture. */
  unlock(): void {
    if (this.failed) return;
    try {
      if (!this.g) {
        const AC: typeof AudioContext | undefined = typeof window !== 'undefined'
          ? (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
        if (!AC) { this.failed = true; return; }
        const ctx = new AC({ latencyHint: 'balanced' }) // 'interactive' buffers are tiny and crackle on busy machines;
        this.g = buildGraph(ctx);
        this.applyVolumes(true);
        this.timer = window.setInterval(() => this.tick(), TICK_MS);
        // Start whatever the game asked for before the unlock.
        if (this.songId && !this.song) { const id = this.songId; this.songId = null; this.setSong(id, 0.5); }
        if (this.ambWanted) { const a = this.ambWanted; this.ambWanted = null; this.setAmbience(a); }
      }
      const ctx = this.g.ctx as AudioContext;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    } catch (e) { this.fail(e); }
  }

  private fail(e: unknown): void {
    if (this.errors.length < 20) this.errors.push(String((e as Error)?.message || e));
  }

  private ready(): Graph | null {
    const g = this.g;
    if (!g) return null;
    return (g.ctx as AudioContext).state === 'closed' ? null : g;
  }

  private applyVolumes(instant = false): void {
    const g = this.g;
    if (!g) return;
    const now = g.ctx.currentTime;
    const t = instant ? 0.005 : 0.15;
    ramp(g.master.gain, this.muted ? 0 : LEVELS.master, now, t);
    ramp(g.musicUser.gain, this.musicOn ? LEVELS.music : 0, now, instant ? 0.005 : 0.6);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    save(KEY_MUTED, this.muted);
    this.applyVolumes();
    return this.muted;
  }

  /** Returns true when music is now off (same sense as toggleMute). */
  toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    save(KEY_MUSIC, !this.musicOn);
    this.applyVolumes();
    return !this.musicOn;
  }

  // ---------------- music ----------------

  /** Switch the looping track (crossfade). Same id: no-op. `delay` waits (e.g. for a jingle). */
  setSong(id: string | null, fade = 1.2, delay = 0): void {
    if (id === this.songId && !this.pending) return;
    if (this.pending && this.pending.id === id) return;
    const g = this.ready();
    if (!g) { this.songId = id; return; }
    try {
      const now = g.ctx.currentTime;
      this.pending = null;
      // Hand over instead of crossfading: two songs in different keys and tempos playing
      // on top of each other for seconds sounds like a mess. The old one gets out of the
      // way quickly and the new one fades in as it goes.
      const out = !id ? Math.max(0.3, fade) : delay ? 0.5 : Math.min(0.7, Math.max(0.3, fade));
      const had = !!this.song;
      if (this.song) { this.song.stop(now, out); this.song = null; }
      this.songId = id;
      this.layerWanted.clear();
      if (!id) return;
      if (delay > 0) { this.pending = { id, at: now + delay, fade }; return; }
      // A level-clear or victory jingle still ringing would clash with the next song.
      this.stopStings(now, ['clear', 'fanfare'], 0.4);
      this.startSong(id, now + (had ? out * 0.75 : 0.06), Math.min(fade, 1.2));
    } catch (e) { this.fail(e); }
  }

  private startSong(id: string, at: number, fade: number): void {
    const g = this.g!;
    const data = songData(id);
    if (!data) return;
    this.song = new SongPlayer(g.synth, data, g.musicIn, g.reverbIn, at, fade);
    for (const [name, lvl] of this.layerWanted) this.song.setLayer(name, lvl, at, 0.01);
    this.song.scheduleUntil(at + LOOKAHEAD, g.ctx.currentTime);
  }

  /** Crossfade a named layer of the current song (0..1). */
  setLayer(name: string, level: number, secs = 2): void {
    if (this.layerWanted.get(name) === level) return;
    this.layerWanted.set(name, level);
    const g = this.ready();
    if (!g || !this.song) return;
    this.song.setLayer(name, level, g.ctx.currentTime, secs);
  }

  /** Fade out the playing stings with these song ids. */
  private stopStings(now: number, ids: string[], fade: number): void {
    for (let i = this.stings.length - 1; i >= 0; i--) {
      const st = this.stings[i];
      if (!ids.includes(st.song.song.id)) continue;
      st.stop(now, fade);
      this.stings.splice(i, 1);
    }
  }

  /** One-shot musical sting over (and briefly ducking) the current loop. */
  sting(id: string, duckTo = 0.25): number {
    const data = songData(id);
    const g = this.ready();
    if (!g || !data) return data?.duration ?? 0;
    try {
      const now = g.ctx.currentTime;
      const p = new SongPlayer(g.synth, data, g.musicUser, g.reverbIn, now + 0.03);
      p.scheduleUntil(now + LOOKAHEAD, now);
      this.stings.push(p);
      if (this.song && duckTo < 1) {
        const o = this.song.out.gain;
        o.cancelScheduledValues(now);
        o.setValueAtTime(o.value, now);
        o.linearRampToValueAtTime(duckTo, now + 0.08);
        o.setValueAtTime(duckTo, now + data.duration);
        o.linearRampToValueAtTime(1, now + data.duration + 1);
      }
      return data.duration;
    } catch (e) { this.fail(e); return 0; }
  }

  /** Duck and darken the music (pause screen, terminals, mute field). */
  setDuck(level: number, cutoff = 20000, secs = 0.5): void {
    if (this.duck.level === level && this.duck.cutoff === cutoff) return;
    this.duck = { level, cutoff };
    const g = this.ready();
    if (!g) return;
    const now = g.ctx.currentTime;
    ramp(g.musicDuck.gain, level, now, secs);
    const f = g.musicFilter.frequency;
    f.cancelScheduledValues(now);
    f.setValueAtTime(Math.max(40, f.value), now);
    f.exponentialRampToValueAtTime(cutoff, now + secs);
  }

  // ---------------- ambience ----------------

  setAmbience(id: AmbienceId | null): void {
    if (this.amb?.id === id || (!this.g && this.ambWanted === id)) return;
    const g = this.ready();
    if (!g) { this.ambWanted = id; return; }
    try {
      const now = g.ctx.currentTime;
      this.amb?.stop(now);
      this.amb = null;
      if (!id) return;
      this.amb = new Ambience(g.synth, id, g.ambIn, { dry: g.ambIn, rev: g.reverbIn, revAmt: 0.5 }, now + 0.05);
      this.amb.setDepth(this.ambDepth, now);
    } catch (e) { this.fail(e); }
  }

  setAmbienceDepth(d: number): void {
    this.ambDepth = d;
    const g = this.ready();
    if (g && this.amb) this.amb.setDepth(d, g.ctx.currentTime);
  }

  // ---------------- sound effects ----------------

  /** Play a sound effect. `p` is a recipe parameter (landing strength, voice pitch). */
  play(name: SfxName, p = 0, vol = 1): void {
    if (this.muted) return;
    const g = this.ready();
    if (!g) return;
    try {
      const ctx = g.ctx;
      if ((ctx as AudioContext).state !== 'running') return;
      const now = ctx.currentTime;
      // The same effect twice within 30 ms is one effect (bursts of pickups, multi-hits).
      const last = this.lastPlay.get(name) ?? -1;
      if (now - last < 0.03) return;
      // Voice cap: find a free slot; quiet effects give way first.
      let slot = -1, busy = 0;
      for (let i = 0; i < MAX_SFX_VOICES; i++) {
        if (this.voiceEnds[i] <= now) { if (slot < 0) slot = i; } else busy++;
      }
      const lowPriority = name.startsWith('step') || name === 'blip' || name === 'dust' || name === 'key';
      if (slot < 0 || (lowPriority && busy > MAX_SFX_VOICES - 4)) { this.sfxDropped++; return; }
      this.lastPlay.set(name, now);
      vol *= SFX_GAIN[name] ?? 1;
      let out: Out = { dry: g.sfxIn, rev: g.reverbIn, revAmt: 0.12 };
      if (vol !== 1) {
        const vg = ctx.createGain();
        vg.gain.value = vol;
        vg.connect(g.sfxIn);
        out = { dry: vg, rev: g.reverbIn, revAmt: 0.12 * vol };
      }
      const dur = RECIPES[name](g.synth, now + 0.005, out, p);
      this.voiceEnds[slot] = now + dur;
      this.sfxPlayed++;
    } catch (e) { this.fail(e); }
  }

  /** Dialogue voice blip for a speaker. */
  voice(who: string): void {
    const base = VOICES[who] ?? 500;
    if (!base) { this.play('blip', 300 + Math.random() * 40, 0.5); return; }
    this.play('blip', base * (0.94 + Math.random() * 0.12));
  }

  activeVoices(): number {
    const g = this.g;
    if (!g) return 0;
    const now = g.ctx.currentTime;
    let n = 0;
    for (let i = 0; i < MAX_SFX_VOICES; i++) if (this.voiceEnds[i] > now) n++;
    return n;
  }

  // ---------------- scheduler ----------------

  /**
   * Queue music and ambience `secs` ahead right now. Call just before a known main-thread
   * stall (building a level's art): the audio thread keeps playing what is queued, so the
   * stall can't open a gap in the music.
   */
  prefill(secs = 2): void {
    const g = this.ready();
    if (!g) return;
    try {
      const now = g.ctx.currentTime, until = now + secs;
      this.song?.scheduleUntil(until, now);
      for (const s of this.stings) s.scheduleUntil(until, now);
      this.amb?.tick(until);
    } catch (e) { this.fail(e); }
  }


  /** Top up the queue now (the game loop calls this every frame). */
  pump(): void { this.tick(); }

  /** Longest gap between scheduler runs so far, in ms (debug: a gap near LOOKAHEAD means a dropout). */
  maxTickGapMs = 0;
  private lastTick = 0;

  private tick(): void {
    const g = this.ready();
    if (!g) return;
    try {
      const wall = typeof performance !== 'undefined' ? performance.now() : 0;
      if (this.lastTick && !(typeof document !== 'undefined' && document.hidden)) this.maxTickGapMs = Math.max(this.maxTickGapMs, wall - this.lastTick);
      this.lastTick = wall;
      const now = g.ctx.currentTime;
      const hidden = typeof document !== 'undefined' && document.hidden;
      const until = now + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD);
      if (this.pending && this.pending.at <= until) {
        const { id, at, fade } = this.pending;
        this.pending = null;
        this.startSong(id, Math.max(at, now + 0.02), fade);
      }
      this.song?.scheduleUntil(until, now);
      for (let i = this.stings.length - 1; i >= 0; i--) {
        const s = this.stings[i];
        s.scheduleUntil(until, now);
        if (s.done && now > s.startTime + s.song.duration + 3) { s.stop(now, 0.1); this.stings.splice(i, 1); }
      }
      this.amb?.tick(until);
    } catch (e) { this.fail(e); }
  }

  /** Snapshot for tests and the browser console (window.pipAudio.state()). */
  state(): Record<string, unknown> {
    const ctx = this.g?.ctx as AudioContext | undefined;
    return {
      available: !this.failed,
      unlocked: !!ctx,
      contextState: ctx?.state ?? 'none',
      time: ctx?.currentTime ?? 0,
      muted: this.muted,
      musicOn: this.musicOn,
      song: this.currentSong,
      pendingSong: this.pending?.id ?? null,
      songStep: this.song?.position ?? 0,
      songLoops: this.song?.loops ?? 0,
      scheduledNotes: this.song?.scheduled ?? 0,
      layers: Object.fromEntries(this.song ? this.song.song.layers.map(l => [l, Number(this.song!.layerLevel(l).toFixed(2))]) : []),
      stings: this.stings.map(s => s.song.song.id),
      ambience: this.amb?.id ?? null,
      duck: { ...this.duck },
      activeVoices: this.activeVoices(),
      sfxPlayed: this.sfxPlayed,
      sfxDropped: this.sfxDropped,
      maxTickGapMs: Math.round(this.maxTickGapMs),
      underruns: (ctx as unknown as { playbackStats?: { underrunEvents?: number } } | undefined)?.playbackStats?.underrunEvents ?? null,
      errors: [...this.errors]
    };
  }
}

export const engine = new AudioEngine();

// Browsers only start audio after a user gesture: the first key press or click unlocks it.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  const unlock = () => engine.unlock();
  for (const ev of ['keydown', 'pointerdown', 'touchstart']) window.addEventListener(ev, unlock, { capture: true, passive: true });
}
