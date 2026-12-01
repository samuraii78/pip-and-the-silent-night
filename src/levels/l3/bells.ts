// Tiny WebAudio helper for the Carol Lock bells and the bell tower. Respects the
// game's mute toggle (M).
import { toggleMute } from '../../engine/audio';
import { BELL_FREQ } from './carol';

let ctx: AudioContext | null = null;

/** audio.ts keeps its mute flag private; flipping it twice reads it without changing it. */
export function isMuted(): boolean {
  const flipped = toggleMute();
  toggleMute();
  return !flipped;
}

function audio(): AudioContext | null {
  if (isMuted()) return null;
  try { ctx = ctx || new AudioContext(); return ctx; } catch { return null; }
}

/** A soft bell: fundamental plus a quiet inharmonic partial, long decay. */
function bell(freq: number, at: number, dur = 0.9, vol = 0.07): void {
  const c = audio();
  if (!c) return;
  const now = c.currentTime + at;
  for (const [mul, v] of [[1, vol], [2.76, vol * 0.35], [5.4, vol * 0.12]] as const) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mul;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(v, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur / mul ** 0.3);
    o.connect(g).connect(c.destination);
    o.start(now);
    o.stop(now + dur + 0.05);
  }
}

export function playBell(i: number, at = 0): void { bell(BELL_FREQ[i], at); }

/** A sour little clunk for a wrong note. */
export function playSour(): void {
  bell(BELL_FREQ[0] * 0.53, 0, 0.35, 0.06);
  bell(BELL_FREQ[0] * 0.56, 0.02, 0.35, 0.05);
}

/** The big tower bell: low and long. */
export function playTowerBell(): void {
  bell(196, 0, 2.2, 0.12);
  bell(196 * 1.5, 0.01, 1.6, 0.05);
}
