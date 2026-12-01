// Per-frame effects: additive glow sprites, animated tile frames (firewall,
// water) and small decor animations (flames, smoke, LEDs, sparkles).
// Everything here is cached sprites + a few fillRects; no canvas filters.
import { PixBuf, bayer, ramp, vnoise, css, type RGB } from './pixbuf';
import { paintFireFrame, FIRE } from './tiles';
import type { Anim, Light } from './decor';

// ---------- glow sprites ----------

const glowCache = new Map<string, HTMLCanvasElement>();

/** Pre-rendered banded, dithered radial glow (drawn additively). */
export function glowSprite(r: number, c: RGB): HTMLCanvasElement {
  const key = r + '|' + c;
  let s = glowCache.get(key);
  if (s) return s;
  const n = r * 2 + 1;
  const b = new PixBuf(0, 0, n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - r, y - r) / r;
    if (d >= 1) continue;
    const a = (1 - d) * (1 - d);
    const q = Math.floor(a * 5 + bayer(x, y) - 0.5) / 5; // 5 dithered bands
    if (q > 0) b.blend(x, y, c, Math.min(1, q));
  }
  s = b.toCanvas();
  glowCache.set(key, s);
  return s;
}

export function drawLights(ctx: CanvasRenderingContext2D, lights: Light[], camX: number, camY: number, vw: number, vh: number, frame: number): void {
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  for (const L of lights) {
    const sx = L.x - camX, sy = L.y - camY;
    if (sx + L.r < 0 || sy + L.r < 0 || sx - L.r > vw || sy - L.r > vh) continue;
    let a = L.a;
    if (L.kind === 'flicker') a *= 0.82 + 0.18 * vnoise(frame * 0.35, L.x, 1, 7);
    else if (L.kind === 'pulse') a *= 0.75 + 0.25 * Math.sin(frame / 40 + L.x * 0.1);
    ctx.globalAlpha = a;
    ctx.drawImage(glowSprite(L.r, L.c), Math.round(sx - L.r), Math.round(sy - L.r));
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = prev;
}

// ---------- animated tile atlases ----------

const FRAMES = 8;
const FIRE_VARIANTS = 3;
let fireAtlas: HTMLCanvasElement | null = null;
let waterAtlas: HTMLCanvasElement | null = null;

export function fireSeed(tx: number, ty: number): number { return (tx * 7 + ty * 3) % FIRE_VARIANTS; }

function getFire(): HTMLCanvasElement {
  if (fireAtlas) return fireAtlas;
  const b = new PixBuf(0, 0, 16 * FRAMES, 16 * FIRE_VARIANTS);
  for (let v = 0; v < FIRE_VARIANTS; v++) for (let f = 0; f < FRAMES; f++) paintFireFrame(b, f * 16, v * 16, f, 300 + v * 11);
  return (fireAtlas = b.toCanvas());
}

/** Row 0: surface shimmer frames, row 1: body caustic sparkles. */
function getWater(): HTMLCanvasElement {
  if (waterAtlas) return waterAtlas;
  const b = new PixBuf(0, 0, 16 * FRAMES, 32);
  for (let f = 0; f < FRAMES; f++) {
    const ox = f * 16;
    for (let i = 0; i < 16; i++) {
      const n = vnoise(i + f * 2, 0, 4, 5, 4, 0);
      const m = vnoise(i - f * 2 + 64, 3, 4, 9, 4, 0);
      b.set(ox + i, 0, n > 0.55 ? 0xffffff : 0xbfe0ff);
      if (m > 0.6) b.blend(ox + i, 1, 0xe8f6ff, 0.9);
      if (n > 0.7) b.blend(ox + i, 3, 0x9fd0ff, 0.5);
      if (m < 0.25) b.blend(ox + i, 2, 0x0a1f48, 0.5);
    }
    for (let k = 0; k < 3; k++) {
      const x = (k * 6 + f * (k + 1)) % 16, y = 4 + ((k * 5 + f * 2) % 11);
      b.blend(ox + x, 16 + y, 0x9fd0ff, 0.45);
    }
  }
  return (waterAtlas = b.toCanvas());
}

export function drawFireTile(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, frame: number): void {
  const f = (Math.floor(frame / 4) + tx) % FRAMES;
  ctx.drawImage(getFire(), f * 16, fireSeed(tx, ty) * 16, 16, 16, x, y, 16, 16);
}

export function drawWaterTile(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, surface: boolean, frame: number): void {
  const f = (Math.floor(frame / 6) + tx * 3) % FRAMES;
  ctx.drawImage(getWater(), f * 16, surface ? 0 : 16, 16, 16, x, y, 16, 16);
}

// ---------- decor animations ----------

const FLAME = FIRE.map(c => css(c));

/** Small flickering flame, base centred at (x, y). */
export function drawFlame(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number, phase: number, size = 1): void {
  const t = Math.floor((frame + phase) / 5);
  const h = (5 + ((t * 7 + phase) % 3)) * size;
  const sway = ((t * 3 + phase) % 3) - 1;
  ctx.fillStyle = FLAME[4]; ctx.fillRect(x - 1, y - h + 2, 3, h - 2); ctx.fillRect(x + sway, y - h, 1, 2);
  ctx.fillStyle = FLAME[6]; ctx.fillRect(x, y - h + 3, 1, h - 3); ctx.fillRect(x - 1, y - 2, 3, 2);
  ctx.fillStyle = FLAME[7]; ctx.fillRect(x, y - 3, 1, 2);
  ctx.fillStyle = FLAME[3]; ctx.fillRect(x - 2, y - 2, 1, 2); ctx.fillRect(x + 2, y - 3, 1, 2);
}

export function drawAnims(ctx: CanvasRenderingContext2D, anims: Anim[], camX: number, camY: number, vw: number, vh: number, frame: number): void {
  for (const a of anims) {
    const sx = Math.round(a.x - camX), sy = Math.round(a.y - camY);
    if (sx < -40 || sy < -60 || sx > vw + 40 || sy > vh + 260) continue;
    switch (a.kind) {
      case 'flame': drawFlame(ctx, sx + 1, sy, frame, a.phase); break;
      case 'candle': {
        const t = Math.floor((frame + a.phase) / 6) % 3;
        ctx.fillStyle = '#ffb040'; ctx.fillRect(sx, sy - 2 - (t === 1 ? 1 : 0), 2, 3);
        ctx.fillStyle = '#fff6c0'; ctx.fillRect(sx, sy - 1, 1, 1);
        break;
      }
      case 'led': {
        const on = ((frame + a.phase) % (40 + (a.phase % 90))) < 18 + (a.phase % 20);
        if (on) { ctx.fillStyle = css(a.c ?? 0x4ee07a); ctx.fillRect(sx, sy, 1, 1); ctx.globalAlpha = 0.35; ctx.fillRect(sx - 1, sy, 3, 1); ctx.globalAlpha = 1; }
        break;
      }
      case 'smoke': {
        const period = 160;
        const t = (frame + a.phase) % period;
        const p = t / period;
        const px = sx + Math.round(Math.sin(p * 6 + a.phase) * 3 + p * 10), py = sy - Math.round(p * 46);
        const r = 2 + Math.floor(p * 4);
        ctx.globalAlpha = 0.28 * (1 - p) * Math.min(1, p * 8);
        ctx.fillStyle = '#b8c2e0';
        for (let j = -r; j < r; j++) { const hw = Math.round(Math.sqrt(r * r - (j + 0.5) * (j + 0.5))); ctx.fillRect(px - hw, py + j, hw * 2, 1); }
        ctx.globalAlpha = 1;
        break;
      }
      case 'sparkle': {
        const fall = a.c || 0;
        const t = (frame + a.phase) % 200;
        if (fall > 0) {
          const y = sy + Math.round((t / 200) * fall);
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.8; ctx.fillRect(sx, y, 1, 2); ctx.globalAlpha = 1;
        } else if (t < 16) {
          const ox = (a.phase * 7) % 13 - 6, oy = (a.phase * 3) % 9 - 4;
          ctx.fillStyle = '#ffffff'; ctx.fillRect(sx + ox, sy + oy, 1, 1);
          if (t > 4 && t < 12) { ctx.globalAlpha = 0.6; ctx.fillRect(sx + ox - 1, sy + oy, 3, 1); ctx.fillRect(sx + ox, sy + oy - 1, 1, 3); ctx.globalAlpha = 1; }
        }
        break;
      }
    }
  }
}

export { ramp };
