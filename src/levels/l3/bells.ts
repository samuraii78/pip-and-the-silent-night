// The Carol Lock bells and the bell tower, played through the game's effects bus so
// they sit at the same level as other sounds (and respect M, mute).
import { isMuted as audioMuted } from '../../engine/audio';
import { engine } from '../../audio/engine';
import { BELL_FREQ } from './carol';

export function isMuted(): boolean { return audioMuted(); }

/** A soft bell: fundamental plus a quiet inharmonic partial, long decay. */
function bell(freq: number, at: number, dur = 0.9, vol = 0.22): void {
  const bus = engine.sfxBus();
  if (!bus) return;
  const c = bus.ctx;
  const now = c.currentTime + at;
  for (const [mul, v] of [[1, vol], [2.76, vol * 0.35], [5.4, vol * 0.12]] as const) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mul;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(v, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur / mul ** 0.3);
    o.connect(g).connect(bus.out);
    o.start(now);
    o.stop(now + dur + 0.05);
  }
}

export function playBell(i: number, at = 0): void { bell(BELL_FREQ[i], at); }

/** A sour little clunk for a wrong note. */
export function playSour(): void {
  bell(BELL_FREQ[0] * 0.53, 0, 0.35, 0.18);
  bell(BELL_FREQ[0] * 0.56, 0.02, 0.35, 0.15);
}

/** The big tower bell: low and long. */
export function playTowerBell(): void {
  bell(196, 0, 2.2, 0.32);
  bell(196 * 1.5, 0.01, 1.6, 0.14);
}
