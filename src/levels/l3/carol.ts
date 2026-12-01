// "The Carol Lock": phrase generation and the lock's try/cooldown rules. Pure logic, no DOM.

export const BELL_COUNT = 5;
/** Bell names, low to high (a C-major pentatonic). */
export const BELL_NAMES = ['C', 'D', 'E', 'G', 'A'];
export const BELL_FREQ = [523.25, 587.33, 659.25, 783.99, 880.0];
export const BELL_COLORS = ['#d8283c', '#ff8a1f', '#ffd447', '#4ee07a', '#4fa3ff'];

/** A random 4–5 note phrase over the five bells, never three of the same bell in a row. */
export function generatePhrase(rand: () => number = Math.random): number[] {
  const len = 4 + Math.floor(rand() * 2);
  const out: number[] = [];
  while (out.length < len) {
    const n = Math.floor(rand() * BELL_COUNT);
    if (out.length >= 2 && out[out.length - 1] === n && out[out.length - 2] === n) continue;
    out.push(n);
  }
  return out;
}

export type StrikeResult = 'ok' | 'solved' | 'wrong' | 'locked' | 'cooldown' | 'done';

/**
 * Three tries; each wrong bell costs one and clears the input. Out of tries the
 * lock sulks for `cooldownFrames` game frames, then the tries come back.
 */
export class CarolLock {
  entered: number[] = [];
  triesLeft: number;
  cooldown = 0;
  solved = false;

  constructor(readonly phrase: number[], readonly maxTries = 3, readonly cooldownFrames = 20 * 60) {
    this.triesLeft = maxTries;
  }

  strike(bell: number): StrikeResult {
    if (this.solved) return 'done';
    if (this.cooldown > 0) return 'cooldown';
    if (this.phrase[this.entered.length] !== bell) {
      this.entered = [];
      this.triesLeft--;
      if (this.triesLeft <= 0) { this.cooldown = this.cooldownFrames; return 'locked'; }
      return 'wrong';
    }
    this.entered.push(bell);
    if (this.entered.length === this.phrase.length) { this.solved = true; return 'solved'; }
    return 'ok';
  }

  /** Advance one game frame. */
  tick(): void {
    if (this.cooldown > 0 && --this.cooldown === 0) { this.triesLeft = this.maxTries; this.entered = []; }
  }
}
