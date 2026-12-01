// Per-frame art: animated tiles (firewall, zapper, water, lift, cookies,
// hidden platforms), blinking fairy lights / LEDs / flames, and additive light
// pools. Everything is pre-rendered into small sprites once; each frame only
// blits the ones on screen.
import { Bitmap, type RGB, ramp, mix, hash2, vnoise, bayer, css } from './bitmap';
import { ACC, type Palette } from './palette';
import { T } from './tiles';
import type { Light, Anim } from './decor';

export function toCanvas(b: Bitmap): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = b.w; c.height = b.h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(b.w, b.h);
  new Uint32Array(img.data.buffer).set(b.data);
  g.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------------ glow

const glowCache = new Map<string, HTMLCanvasElement>();

/** Radial light pool with banded, dithered falloff (2x pixels), radius r in world units. */
export function glowSprite(color: RGB, r: number): HTMLCanvasElement {
  const key = color + ':' + r;
  let c = glowCache.get(key);
  if (c) return c;
  const R = r * 2;
  const b = new Bitmap(0, 0, R * 2, R * 2);
  for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) {
    const d = Math.hypot(x + 0.5 - R, y + 0.5 - R) / R;
    if (d >= 1) continue;
    // Hard-edged concentric bands read as pixel-art light, not blur.
    const a = Math.pow(1 - d, 1.4);
    const q = Math.ceil(a * 6) / 6;
    b.blend(x, y, color, q * q * 0.9);
  }
  c = toCanvas(b);
  glowCache.set(key, c);
  return c;
}

// ------------------------------------------------------------------ tile sprites

export interface Sprites {
  fire: HTMLCanvasElement[][]; // [variant up|down<<1][frame]
  zapOn: HTMLCanvasElement[][]; // [variant][frame]
  zapOff: HTMLCanvasElement[];
  waterTop: HTMLCanvasElement[];
  waterBody: HTMLCanvasElement[];
  lift: HTMLCanvasElement[];
  cookie: HTMLCanvasElement[]; // [l|r<<1]
  cookieCrack: HTMLCanvasElement[];
  holo: HTMLCanvasElement[]; // [l|r<<1]
  flame: HTMLCanvasElement[];
}

function fireTile(p: Palette, f: number, up: boolean, down: boolean): Bitmap {
  const b = new Bitmap(0, 0, T, T);
  const fire = ACC.fire;
  for (let v = 0; v < T; v++) for (let u = 0; u < T; u++) {
    // Rising flame noise; hotter at the bottom of the column.
    const n = vnoise(u * 1.3, v + f * 4, 7, 300) * 0.7 + vnoise(u * 2, v + f * 7, 4, 301) * 0.3;
    const heat = n * 0.9 + (down ? 0.2 : (v / T) * 0.3) + 0.1;
    b.set(u, v, ramp(fire, heat, u + f, v));
  }
  // Iron grate frame + bars in front of the flames.
  const s = ACC.steel;
  for (let v = 0; v < T; v++) {
    for (const bx of [10, 21]) { b.set(bx - 1, v, p.outline); b.set(bx, v, s[3]); b.set(bx + 1, v, s[2]); b.set(bx + 2, v, p.outline); }
    for (let k = 0; k < 3; k++) { b.set(k, v, k === 2 ? s[3] : p.outline); b.set(T - 1 - k, v, k === 2 ? s[1] : p.outline); }
  }
  if (!up) { b.rect(0, 0, T, 4, p.outline); b.rect(2, 1, T - 4, 2, s[3]); b.rect(2, 1, T - 4, 1, s[4]);
    // Card-reader light: wants the Security Pass.
    b.rect(13, 5, 6, 5, p.outline); b.rect(14, 6, 4, 3, 0xff3b3b); b.set(14, 6, 0xffb0b0);
  }
  if (!down) { b.rect(0, T - 4, T, 4, p.outline); b.rect(2, T - 3, T - 4, 2, s[2]); }
  return b;
}

function zapTile(p: Palette, f: number, on: boolean, up: boolean, down: boolean): Bitmap {
  const b = new Bitmap(0, 0, T, T);
  const lime = [0x2a5a10, 0x5aa020, 0xb6ff3b, 0xeaffb0, 0xffffff];
  if (on) {
    // Glow column.
    for (let v = 0; v < T; v++) for (let u = 6; u < 26; u++) { const a = (1 - Math.abs(u - 15.5) / 10) * 0.35; if (a > bayer(u, v) * 0.35) b.blend(u, v, lime[2], a); }
    // Two jagged arcs.
    for (let k = 0; k < 2; k++) {
      let x = 16;
      for (let v = 0; v < T; v++) {
        const h = hash2(v >> 1, f * 2 + k, 310);
        x += h < 0.33 ? -2 : h > 0.66 ? 2 : 0;
        x = Math.max(8, Math.min(23, x));
        b.set(x, v, k ? lime[3] : 0xffffff); b.set(x + 1, v, lime[2]);
      }
    }
  } else {
    for (let v = 2; v < T; v += 4) b.blend(16, v, lime[1], 0.6);
  }
  const s = ACC.steel, d = ACC.danger;
  const cap = (y: number, flip: boolean) => {
    b.rect(8, y, 16, 8, p.outline);
    b.rect(9, y + 1, 14, 6, s[2]); b.rect(9, flip ? y + 6 : y + 1, 14, 1, s[4]);
    // Hazard stripes.
    for (let i = 0; i < 14; i++) b.set(9 + i, flip ? y + 2 : y + 5, ((i >> 1) & 1) ? 0xffd447 : 0x1a1420);
    b.rect(14, flip ? y - 3 : y + 8, 4, 3, s[1]);
    b.set(12, flip ? y + 4 : y + 3, on ? lime[3] : d[3]);
  };
  if (!up) cap(0, false);
  if (!down) cap(T - 8, true);
  return b;
}

function waterTile(f: number, top: boolean): Bitmap {
  const b = new Bitmap(0, 0, T, T);
  const deep = [0x061830, 0x0a2448, 0x10365e, 0x184a78, 0x2a6a9a];
  for (let v = 0; v < T; v++) for (let u = 0; u < T; u++) {
    const caustic = Math.abs(Math.sin((u + f * 2) * 0.35 + Math.sin((v + f) * 0.3) * 1.5)) < 0.12 ? 0.2 : 0;
    const t = 0.5 - (top ? v / T * 0.3 : 0.25) + caustic + (vnoise(u, v + f * 2, 8, 320) - 0.5) * 0.15;
    b.blend(u, v, ramp(deep, t, u, v), 0.86);
  }
  if (top) {
    for (let u = 0; u < T; u++) {
      const w = Math.round(Math.sin((u + f * 4) * 0.39) * 1.5 + 2);
      for (let v = 0; v < w + 3; v++) {
        if (v < w) { b.clear(u, v); continue; }
        b.set(u, v, v === w ? 0xffffff : v === w + 1 ? 0xbfe8ff : 0x5aa8e0);
      }
    }
    // Floating ice chunk.
    const ix = (8 + f * 2) % (T + 10) - 5;
    b.rect(ix, 4, 8, 3, 0xd8f4ff); b.rect(ix, 6, 8, 1, 0x7ab8e0);
  }
  return b;
}

function liftTile(f: number, id: string): Bitmap {
  const b = new Bitmap(0, 0, T, T);
  const c = id === '1' ? 0x6affc8 : 0xbfefff;
  // Soft column with bright rails at the sides, so the updraft reads as a shape.
  for (let v = 0; v < T; v++) for (let u = 3; u < 29; u++) {
    const edge = u === 3 || u === 28;
    const wave = ((v + f * 2 + (u >> 3) * 5) & 15) < 2;
    b.blend(u, v, c, edge ? 0.4 : wave ? 0.16 : 0.09);
  }
  for (let k = 0; k < 4; k++) {
    const u = 6 + k * 6, v0 = ((T - ((f * 2 + k * 9) % T)) + T) % T, len = 6 + (k % 2) * 4;
    for (let j = 0; j < len; j++) b.blend(u, (v0 + j) % T, 0xffffff, 0.8 - j / len * 0.6);
  }
  const sp = (f * 3 + 5) % T;
  b.set(16, T - 1 - sp, 0xffffff); b.blend(15, T - 1 - sp, c, 0.6); b.blend(17, T - 1 - sp, c, 0.6);
  return b;
}

function cookieTile(p: Palette, l: boolean, r: boolean, cracked: boolean): Bitmap {
  const b = new Bitmap(0, -2, T, T + 2);
  const ck = ACC.cookie;
  const H = 13;
  for (let v = 0; v < H; v++) for (let u = 0; u < T; u++) {
    if ((l && u + v < 3) || (r && 31 - u + v < 3) || (l && u + (H - 1 - v) < 3) || (r && 31 - u + (H - 1 - v) < 3)) continue;
    if ((l && u < 2) || (r && u > 29) || v >= H - 2) { b.set(u, v, p.outline); continue; }
    // Wavy icing on top.
    const ice = 4 + Math.round(Math.sin(u * 0.7) * 1.2) + ((u * 7) % 11 === 0 ? 2 : 0);
    if (v < ice) { b.set(u, v, v === 0 ? 0xffffff : v === ice - 1 ? ACC.icing[0] : ACC.icing[1]); continue; }
    let t = 0.65 - (v - ice) * 0.04 + (hash2(u >> 1, v >> 1, 330) - 0.5) * 0.15;
    if (hash2(u, v, 331) > 0.94) t = 0.15; // chocolate chip / dot
    b.set(u, v, ramp(ck, t, u, v));
  }
  for (let u = l ? 1 : 0; u < (r ? 31 : 32); u++) b.set(u, -1, p.outline);
  // Sprinkles.
  for (const [u, c] of [[6, 0xff4a5a], [15, 0x4ee07a], [24, 0xffd447]] as [number, number][]) b.set(u, 2, c);
  // Bite-mark notch shows it will give way.
  for (let k = 0; k < 4; k++) b.set(12 + k, H - 3, p.outline);
  if (cracked) {
    let x = 9;
    for (let v = 3; v < H - 2; v++) { b.set(x, v, 0x2a1208); b.set(x + 1, v, ck[5]); x += (v & 1) ? 1 : 0; }
    x = 22;
    for (let v = 4; v < H - 2; v++) { b.set(x, v, 0x2a1208); x -= (v & 1) ? 1 : 0; }
  }
  return b;
}

function holoTile(l: boolean, r: boolean): Bitmap {
  const b = new Bitmap(0, 0, T, T);
  const c = 0x7ff0ff;
  for (let v = 0; v < 11; v++) for (let u = 0; u < T; u++) {
    const edge = v === 0 || v === 10 || (l && u === 0) || (r && u === 31);
    if (edge) b.blend(u, v, 0xffffff, 0.9);
    else if (v % 3 === 0) b.blend(u, v, c, 0.55);
    else b.blend(u, v, c, 0.22);
  }
  return b;
}

function flameFrame(f: number): Bitmap {
  const b = new Bitmap(0, 0, 10, 16);
  for (let v = 0; v < 16; v++) for (let u = 0; u < 10; u++) {
    const sway = Math.sin(f * 1.7 + v * 0.4) * (1 - v / 16) * 1.5;
    const hw = (v / 16) * 4 + 0.5 - (v > 12 ? (v - 12) * 0.6 : 0);
    const dx = Math.abs(u + 0.5 - 5 - sway);
    if (dx > hw) continue;
    const heat = 1 - dx / (hw + 0.5) * 0.6 - (1 - v / 16) * 0.4;
    b.set(u, v, ramp(ACC.fire, heat + 0.15, u, v));
  }
  return b;
}

export function buildSprites(p: Palette, id: string): Sprites {
  const fire: HTMLCanvasElement[][] = [], zapOn: HTMLCanvasElement[][] = [];
  for (let vnt = 0; vnt < 4; vnt++) {
    const up = !!(vnt & 1), down = !!(vnt & 2);
    fire.push(Array.from({ length: 8 }, (_, f) => toCanvas(fireTile(p, f, up, down))));
    zapOn.push(Array.from({ length: 4 }, (_, f) => toCanvas(zapTile(p, f, true, up, down))));
  }
  const zapOff = [0, 1, 2, 3].map((vnt) => toCanvas(zapTile(p, 0, false, !!(vnt & 1), !!(vnt & 2))));
  return {
    fire, zapOn, zapOff,
    waterTop: Array.from({ length: 16 }, (_, f) => toCanvas(waterTile(f, true))),
    waterBody: Array.from({ length: 16 }, (_, f) => toCanvas(waterTile(f, false))),
    lift: Array.from({ length: 16 }, (_, f) => toCanvas(liftTile(f, id))),
    cookie: [0, 1, 2, 3].map((v) => toCanvas(cookieTile(p, !!(v & 1), !!(v & 2), false))),
    cookieCrack: [0, 1, 2, 3].map((v) => toCanvas(cookieTile(p, !!(v & 1), !!(v & 2), true))),
    holo: [0, 1, 2, 3].map((v) => toCanvas(holoTile(!!(v & 1), !!(v & 2)))),
    flame: Array.from({ length: 6 }, (_, f) => toCanvas(flameFrame(f)))
  };
}

// ------------------------------------------------------------------ per-frame drawing

/** Fill a rectangle given in layer px while the context is in world units (scale 2). */
function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c; ctx.fillRect(x / 2, y / 2, w / 2, h / 2);
}

const BULB = [0xff3b3b, 0xffd447, 0x4ee07a, 0x4fa3ff];

export function drawLadderBulbs(ctx: CanvasRenderingContext2D, X: number, Y: number, ty: number, frame: number): void {
  const spots: [number, number][] = [[9, 16], [16, 17], [23, 16]];
  spots.forEach(([u, v], i) => {
    const ci = (i + ty) % 4;
    const on = ((frame >> 5) + i + ty) % 3 !== 0;
    const c = BULB[ci];
    px(ctx, X + u - 1, Y + v, 3, 3, css(on ? c : mix(c, 0x000000, 0.55)));
    if (on) px(ctx, X + u, Y + v, 1, 1, '#ffffff');
  });
}

export function drawAnims(ctx: CanvasRenderingContext2D, anims: Anim[], sp: Sprites, x0: number, y0: number, x1: number, y1: number, frame: number): void {
  for (const a of anims) {
    if (a.x < x0 - 20 || a.x > x1 + 20 || a.y < y0 - 20 || a.y > y1 + 20) continue;
    switch (a.kind) {
      case 'bulb': {
        const on = ((frame >> 5) + a.seed) % 3 !== 0;
        px(ctx, a.x - 1, a.y, 3, 4, css(on ? a.color : mix(a.color, 0x000000, 0.6)));
        if (on) px(ctx, a.x, a.y + 1, 1, 1, '#ffffff');
        px(ctx, a.x, a.y - 1, 1, 1, '#1e3a28');
        break;
      }
      case 'led': {
        const on = hash2(a.seed, (frame + a.seed * 7) >> 4, 9) > 0.3;
        px(ctx, a.x, a.y, 2, 2, css(on ? a.color : mix(a.color, 0x000000, 0.75)));
        break;
      }
      case 'flame': {
        const f = ((frame >> 2) + a.seed) % sp.flame.length;
        ctx.drawImage(sp.flame[f], (a.x - 5) / 2, (a.y - 16) / 2, 5, 8);
        break;
      }
      case 'candle': {
        const h = 3 + ((frame >> 3) + a.seed) % 2;
        px(ctx, a.x - 1, a.y - h, 2, h, '#ffb83a');
        px(ctx, a.x - 1, a.y - h + 1, 1, 1, '#fff6c0');
        break;
      }
      case 'shimmer': {
        const yy = a.y + ((frame * 1.5 + a.seed * 37) % 300);
        px(ctx, a.x, yy, 2, 6, 'rgba(255,255,255,0.45)');
        px(ctx, a.x, yy + 2, 2, 2, 'rgba(255,255,255,0.8)');
        break;
      }
    }
  }
}

export function drawLights(ctx: CanvasRenderingContext2D, lights: Light[], x0: number, y0: number, x1: number, y1: number, frame: number): void {
  const prevOp = ctx.globalCompositeOperation, prevA = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    if (l.x + l.r < x0 || l.x - l.r > x1 || l.y + l.r < y0 || l.y - l.r > y1) continue;
    const fl = l.flicker ? 1 - l.flicker * 0.35 * hash2(Math.floor(l.x), frame >> 2, 7) : 1;
    ctx.globalAlpha = l.a * fl;
    ctx.drawImage(glowSprite(l.color, l.r), Math.round(l.x * 2) / 2 - l.r, Math.round(l.y * 2) / 2 - l.r, l.r * 2, l.r * 2);
  }
  ctx.globalCompositeOperation = prevOp;
  ctx.globalAlpha = prevA;
}
