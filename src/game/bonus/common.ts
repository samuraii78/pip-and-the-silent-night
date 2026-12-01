// Shared bits for the five bonus rounds: palettes per level, a seeded RNG, the
// base class each mini-game extends, and small drawing helpers.
import { drawSprite } from '../../engine/sprites';
import { rng } from '../../world/levelgen';

export const W = 320;
export const H = 192;

export interface Palette {
  name: string;
  sky: string; far: string; star: string;
  solid: string; top: string; edge: string;
  accent: string; hazard: string; deco: string;
}

/** Woods, cave and keep reskins. */
export const PALETTES: Record<string, Palette> = {
  '1': { name: 'woods', sky: '#1d2550', far: '#2a3468', star: '#f4f8ff', solid: '#c0784a', top: '#eef4ff', edge: '#8e4a2a', accent: '#ff7a8a', hazard: '#4a4a5a', deco: '#1f6b45' },
  '2': { name: 'cave', sky: '#0f2a3a', far: '#163a4e', star: '#7fe6ff', solid: '#3f5668', top: '#9fe3ff', edge: '#22394a', accent: '#7fd3ff', hazard: '#577388', deco: '#9d7bff' },
  '3': { name: 'keep', sky: '#24142e', far: '#2c1d38', star: '#c9a8ff', solid: '#4a3f5c', top: '#c9a8ff', edge: '#2e2538', accent: '#ffd447', hazard: '#1a1220', deco: '#ff8a1f' }
};

export interface Box { x: number; y: number; w: number; h: number }
export const hit = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export abstract class BonusGame {
  t = 0;
  /** Dust collected this round (before the payout cap). */
  dust = 0;
  /** Frames of invulnerability / hurt blink. */
  hurt = 0;
  done = false;
  readonly frames: number;
  readonly rand: () => number;
  /** 1 in level 1, harder in 2 and 3. */
  readonly diff: number;
  /** Short message shown in the round HUD (e.g. "Combo ×2"). */
  status = '';

  constructor(readonly levelId: string, readonly pal: Palette, seconds: number, seed: number) {
    this.frames = seconds * 60;
    this.diff = 1 + (Number(levelId) - 1) * 0.15;
    this.rand = rng(seed * 31 + Number(levelId) * 7919);
  }

  get timeLeft(): number { return Math.max(0, this.frames - this.t) / 60; }

  update(): void {
    if (this.done) return;
    this.t++;
    if (this.hurt > 0) this.hurt--;
    this.step();
    if (this.t >= this.frames) this.done = true;
  }

  /** Lose a little dust (never below zero) and blink. */
  ouch(n: number): void {
    if (this.hurt > 0) return;
    this.dust = Math.max(0, this.dust - n);
    this.hurt = 60;
  }

  protected abstract step(): void;
  abstract draw(ctx: CanvasRenderingContext2D): void;

  protected sky(ctx: CanvasRenderingContext2D, drift = 0): void {
    const p = this.pal;
    ctx.fillStyle = p.sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = p.star;
    for (let i = 0; i < 40; i++) {
      const x = ((i * 97 + 13) % W + W - (drift * (0.2 + (i % 3) * 0.1)) % W) % W;
      const y = (i * 53 + 7) % (H - 40);
      if ((i + (this.t >> 5)) % 7) ctx.fillRect(Math.round(x), y, 1, 1);
    }
  }

  protected pip(ctx: CanvasRenderingContext2D, x: number, bottom: number, flip = false, name = 'pip'): void {
    if (this.hurt > 0 && (this.hurt >> 2) % 2 === 0) return;
    drawSprite(ctx, name, x, bottom, flip);
  }

  protected mote(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    drawSprite(ctx, 'dust', x, y + 4 + Math.round(Math.sin((this.t + x) / 10)));
  }
}
