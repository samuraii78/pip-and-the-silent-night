// Tiny WebAudio blip synth for placeholder sound effects. M toggles mute.

let ctx: AudioContext | null = null;
let muted = false;

export type Sfx = 'jump' | 'jingle' | 'gift' | 'dust' | 'hit' | 'hurt' | 'break' | 'melt' | 'spring' | 'checkpoint' | 'talk' | 'boss' | 'win' | 'buy' | 'error';

const SFX: Record<Sfx, [number, number, number, OscillatorType][]> = {
  jump: [[520, 0, 0.08, 'square']],
  jingle: [[1320, 0, 0.06, 'triangle'], [1760, 0.05, 0.08, 'triangle']],
  gift: [[660, 0, 0.07, 'square'], [880, 0.07, 0.07, 'square'], [1320, 0.14, 0.12, 'square']],
  dust: [[1760, 0, 0.04, 'sine']],
  hit: [[180, 0, 0.08, 'sawtooth']],
  hurt: [[300, 0, 0.12, 'sawtooth'], [150, 0.1, 0.15, 'sawtooth']],
  break: [[120, 0, 0.1, 'square'], [90, 0.06, 0.1, 'square']],
  melt: [[400, 0, 0.15, 'sine'], [250, 0.1, 0.15, 'sine']],
  spring: [[300, 0, 0.06, 'square'], [600, 0.05, 0.1, 'square']],
  checkpoint: [[880, 0, 0.08, 'triangle'], [1175, 0.08, 0.08, 'triangle'], [1568, 0.16, 0.14, 'triangle']],
  talk: [[700, 0, 0.03, 'square']],
  boss: [[110, 0, 0.3, 'sawtooth'], [82, 0.25, 0.35, 'sawtooth']],
  win: [[523, 0, 0.12, 'square'], [659, 0.12, 0.12, 'square'], [784, 0.24, 0.12, 'square'], [1047, 0.36, 0.3, 'square']],
  buy: [[988, 0, 0.06, 'square'], [1319, 0.06, 0.1, 'square']],
  error: [[160, 0, 0.15, 'square']]
};

export function play(name: Sfx): void {
  if (muted) return;
  try {
    ctx = ctx || new AudioContext();
    const now = ctx.currentTime;
    for (const [freq, at, dur, type] of SFX[name]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.06, now + at);
      g.gain.exponentialRampToValueAtTime(0.001, now + at + dur);
      o.connect(g).connect(ctx.destination);
      o.start(now + at);
      o.stop(now + at + dur + 0.02);
    }
  } catch { /* audio unavailable */ }
}

export function toggleMute(): boolean { muted = !muted; return muted; }
