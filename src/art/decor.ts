// Midground scenery from levelgen's SCENE, drawn as real pixel-art props at 2x.
// Decor sits behind every tile: muted, cooler and darker than the foreground,
// with no outlines, so it never competes with what you can stand on.
// Each prop records its bounding box so a region repaint can redraw only the
// props it touches. Light sources and blinking bits are returned separately and
// drawn every frame by fx.ts.
import { Bitmap, type RGB, mix, ramp, hash2, vnoise, fbm } from './bitmap';
import { T, Back, type TileSource } from './tiles';
import { ACC, type Palette } from './palette';
import { tileDef } from '../world/tiles';
import { W, H, type Decor } from '../world/levelgen';

export interface Placed { x0: number; y0: number; x1: number; y1: number; paint(buf: Bitmap): void }
/** Additive light pool, world units. */
export interface Light { x: number; y: number; r: number; color: RGB; a: number; flicker: number }
/** Small animated detail, layer px. */
export interface Anim { kind: 'bulb' | 'led' | 'flame' | 'candle' | 'shimmer'; x: number; y: number; color: RGB; seed: number }

export interface DecorOut { placed: Placed[]; lights: Light[]; anims: Anim[] }

type Pen = (buf: Bitmap, x: number, y: number, c: RGB) => void;

/** A pen that pushes colours back towards the level's haze. */
function hazePen(p: Palette, k: number): Pen {
  const cache = new Map<number, RGB>();
  return (buf, x, y, c) => {
    let m = cache.get(c);
    if (m === undefined) { m = mix(c, p.haze, k); cache.set(c, m); }
    buf.set(x, y, m);
  };
}

/** Props may spill a little past their nominal box (hooks, leaning crystals): keep a margin. */
const SPILL = 16;

function place(out: DecorOut, x0: number, y0: number, w: number, h: number, paint: (buf: Bitmap) => void): void {
  out.placed.push({ x0: x0 - SPILL, y0: y0 - SPILL, x1: x0 + w + SPILL, y1: y0 + h + SPILL, paint });
}

function light(out: DecorOut, lx: number, ly: number, r: number, color: RGB, a = 0.5, flicker = 0): void {
  out.lights.push({ x: lx / 2, y: ly / 2, r, color, a, flicker });
}

/** Pixel loop over a rectangle, clipped to the buffer. */
function each(buf: Bitmap, x0: number, y0: number, w: number, h: number, fn: (x: number, y: number) => void): void {
  const xa = Math.max(x0, buf.x0), xb = Math.min(x0 + w, buf.x1), ya = Math.max(y0, buf.y0), yb = Math.min(y0 + h, buf.y1);
  for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) fn(x, y);
}

// ------------------------------------------------------------------ level 1 props

const PINE: RGB[] = [0x07141a, 0x0c2026, 0x12302f, 0x1a4038, 0x255241, 0x33664e];
const PINE_SNOW: RGB[] = [0x3c4a7a, 0x5a6aa0, 0x7d8dc0, 0xa0b0d8];

function pine(buf: Bitmap, pen: Pen, cx: number, by: number, hgt: number, wid: number, seed: number): void {
  // Trunk.
  each(buf, cx - 4, by - 14, 8, 14, (x, y) => pen(buf, x, y, ramp([0x1a0e10, 0x2c1a18, 0x40261e], 0.8 - (x - cx + 4) * 0.12, x, y)));
  const top = by - hgt;
  const tiers = hgt > 130 ? 5 : hgt > 100 ? 4 : 3;
  const fh = hgt - 12;
  for (let k = 0; k < tiers; k++) {
    const t0 = top + Math.round(k * fh / tiers * 0.78);
    const t1 = top + Math.round((k + 1) * fh / tiers) + 2;
    const mhw = wid / 2 * (0.38 + 0.62 * (k + 1) / tiers);
    each(buf, Math.floor(cx - mhw - 2), t0, Math.ceil(mhw * 2 + 4), t1 - t0 + 6, (x, y) => {
      const dx = x + 0.5 - cx;
      const adx = Math.abs(dx);
      const f = adx / mhw;
      const yEdge = t0 + f * (t1 - t0);
      // Drooping, jagged bottom of the tier.
      const bottom = t1 + f * f * 4 + (hash2(x >> 1, k, seed) > 0.6 ? 1 : 0) - (((x >> 1) & 1) ? 1 : 0);
      if (adx > mhw || y < yEdge || y > bottom) return;
      const dEdge = y - yEdge;
      if (dEdge < 3 + (dx < 0 ? 1 : 0) && hash2(x, y, seed + 2) > 0.12) {
        pen(buf, x, y, ramp(PINE_SNOW, 0.85 - dEdge * 0.2 - (dx > 0 ? 0.35 : 0), x, y));
        return;
      }
      let t = 0.62 - dx / mhw * 0.3 - (y - t0) / (t1 - t0 + 6) * 0.35 + (vnoise(x, y * 2, 3, seed) - 0.5) * 0.3;
      if (y > bottom - 2) t -= 0.25;
      pen(buf, x, y, ramp(PINE, t, x, y));
    });
  }
}

function cottage(buf: Bitmap, pen: Pen, p: Palette, X: number, base: number, w: number, hh: number, abandoned: boolean): void {
  const wallTop = base - hh * T, roofTop = wallTop - 2 * T + 8;
  const logs = abandoned ? [0x170f12, 0x261818, 0x382420, 0x4a3026, 0x5a3c2c] : [0x24120f, 0x3e2218, 0x5c3420, 0x7a4a2a, 0x965f36];
  // Log walls.
  each(buf, X + 6, wallTop, w - 12, base - wallTop, (x, y) => {
    const ly = (y - wallTop) % 12;
    let t = 0.75 - Math.abs(ly - 4) * 0.09 + (vnoise(x * 0.4, y, 6, 300) - 0.5) * 0.2;
    if (ly === 11) t = 0.05;
    if (abandoned && hash2(x >> 2, y >> 3, 301) > 0.93) t -= 0.3;
    pen(buf, x, y, ramp(logs, t, x, y));
  });
  // Log ends at the corners.
  for (let y = wallTop + 6; y < base; y += 12) for (const ex of [X + 6, X + w - 7]) {
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (i * i + j * j <= 18) pen(buf, ex + i, y + j, i * i + j * j > 10 ? logs[1] : (i + j) % 3 === 0 ? logs[2] : logs[3]);
  }
  // Windows.
  const winY = base - 2 * T + 6;
  for (const wx of [X + T + 6, X + w - 2 * T + 6]) {
    each(buf, wx - 2, winY - 2, 24, 22, (x, y) => pen(buf, x, y, logs[0]));
    each(buf, wx, winY, 20, 18, (x, y) => {
      const u = x - wx, v = y - winY;
      if (abandoned) { pen(buf, x, y, 0x0c0a12); return; }
      if (u === 9 || u === 10 || v === 8) { pen(buf, x, y, 0x5a3020); return; }
      pen(buf, x, y, ramp([0xc07020, 0xf0a838, 0xffd870, 0xfff0b0], 0.9 - v * 0.04 - Math.abs(u - 10) * 0.02, x, y));
    });
    // Snow on the sill.
    each(buf, wx - 3, winY + 18, 26, 3, (x, y) => pen(buf, x, y, y === winY + 18 ? 0xc8d4f0 : 0x8a98c8));
    if (abandoned) {
      // Boarded up.
      for (let i = 0; i < 22; i++) { pen(buf, wx - 1 + i, winY + 3 + Math.floor(i * 0.5), logs[3]); pen(buf, wx - 1 + i, winY + 4 + Math.floor(i * 0.5), logs[2]); pen(buf, wx - 1 + i, winY + 14 - Math.floor(i * 0.5), logs[3]); pen(buf, wx - 1 + i, winY + 15 - Math.floor(i * 0.5), logs[1]); }
    }
  }
  // Door.
  const dx = X + Math.floor(w / 2) - 11, dy = base - 30;
  each(buf, dx - 2, dy - 2, 26, 32, (x, y) => pen(buf, x, y, logs[0]));
  each(buf, dx, dy, 22, 30, (x, y) => {
    const u = x - dx;
    pen(buf, x, y, abandoned ? (u > 14 ? 0x07060a : ramp(logs, 0.4 + ((u % 6) === 0 ? -0.3 : 0), x, y)) : ramp([0x3a1414, 0x6a2020, 0x8e2c28, 0xb03c30], 0.6 + ((u % 7) === 0 ? -0.4 : 0) - (y - dy) * 0.01, x, y));
  });
  if (!abandoned) {
    // Wreath with a bow.
    const wx = dx + 11, wy = dy + 10;
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const r = i * i + j * j; if (r <= 36 && r >= 12) pen(buf, wx + i, wy + j, (i + j) & 1 ? 0x1e5a32 : 0x2e7a44); }
    pen(buf, wx - 1, wy + 5, 0xd8283c); pen(buf, wx, wy + 5, 0xff4a5a); pen(buf, wx + 1, wy + 5, 0xd8283c); pen(buf, wx, wy + 6, 0xd8283c);
    pen(buf, dx + 18, dy + 16, 0xffd447);
  }
  // Roof: shingles under a thick blanket of snow, with overhang.
  const shingle = abandoned ? [0x1a1420, 0x2a2030, 0x3a2c3e, 0x4a3a4c] : [0x3a0c18, 0x5c1424, 0x7e1e2e, 0x9c2a38];
  const rh = wallTop - roofTop;
  each(buf, X - 8, roofTop, w + 16, rh + 6, (x, y) => {
    const v = y - roofTop;
    const inset = Math.round((1 - v / rh) * (w * 0.32));
    if (x < X - 8 + inset || x >= X + w + 8 - inset) return;
    const snowD = 10 + Math.round(vnoise(x, 0, 9, 302) * 6) + (v > rh - 2 ? 0 : 0);
    if (v < snowD) { pen(buf, x, y, ramp(p.snow, 0.92 - v * 0.035 - (x > X + w / 2 ? 0.12 : 0), x, y)); return; }
    if (v >= rh) {
      // Snowy eave with drips.
      const drip = hash2(x >> 1, 0, 303) > 0.7 ? 5 : 1;
      if (v - rh < drip) pen(buf, x, y, p.snow[3]); return;
    }
    const sx = (x + ((Math.floor(v / 6) & 1) * 5)) % 10;
    let t = 0.65 - (v / rh) * 0.25 + (sx === 0 ? -0.35 : 0) + ((v % 6) === 5 ? -0.3 : 0);
    if (abandoned && hash2(x >> 3, v >> 2, 304) > 0.9) t = 0;
    pen(buf, x, y, ramp(shingle, t, x, y));
  });
  // Chimney.
  const cx = X + w - 48;
  each(buf, cx, roofTop - 10, 16, 30, (x, y) => {
    const u = x - cx, v = y - roofTop + 10;
    if (v < 4) { pen(buf, x, y, p.snow[v < 1 ? 5 : 3]); return; }
    const b = ((v >> 2) + ((u >> 3) & 1)) & 1;
    pen(buf, x, y, ((v & 3) === 0 || ((u + (b ? 4 : 0)) & 7) === 0) ? 0x2a1418 : ramp([0x4a1c1c, 0x6a2a24, 0x8a3a30], 0.6 - u * 0.03, x, y));
  });
  if (!abandoned) {
    // Smoke puffs.
    for (let k = 0; k < 4; k++) {
      const sx = cx + 8 + k * 5 + Math.round(Math.sin(k) * 3), sy = roofTop - 20 - k * 14, r = 4 + k * 1.5;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r && ((i + j + k) & 1)) buf.blend(sx + i, sy + j, 0x8890b8, 0.22 - k * 0.04);
    }
  }
}

function lamp(buf: Bitmap, pen: Pen, cx: number, base: number): void {
  const iron = [0x0e0c18, 0x1c1a2c, 0x2e2c44, 0x44425e];
  each(buf, cx - 6, base - 6, 12, 6, (x, y) => pen(buf, x, y, ramp(iron, 0.7 - (x - cx + 6) * 0.06, x, y)));
  each(buf, cx - 2, base - 70, 4, 64, (x, y) => pen(buf, x, y, iron[x - cx + 2 < 1 ? 3 : x - cx + 2 < 3 ? 2 : 1]));
  // Candy stripe wrap.
  for (let y = base - 66; y < base - 10; y += 6) { pen(buf, cx - 2, y, 0x9a2a3a); pen(buf, cx - 1, y + 1, 0xb83a48); pen(buf, cx, y + 2, 0x9a2a3a); pen(buf, cx + 1, y + 3, 0x7a1a2a); }
  // Lantern head.
  const hy = base - 88;
  each(buf, cx - 8, hy, 16, 3, (x, y) => pen(buf, x, y, iron[2]));
  each(buf, cx - 6, hy + 3, 12, 14, (x, y) => {
    const u = x - cx + 6;
    pen(buf, x, y, u === 0 || u === 11 || u === 5 || u === 6 ? iron[1] : ramp([0xd08020, 0xffc040, 0xfff0a0], 0.95 - (y - hy) * 0.04, x, y));
  });
  each(buf, cx - 7, hy + 17, 14, 3, (x, y) => pen(buf, x, y, iron[2]));
  each(buf, cx - 6, hy - 3, 12, 3, (x, y) => pen(buf, x, y, 0xb8c6ec));
}

function candyFence(buf: Bitmap, pen: Pen, X: number, base: number, n: number): void {
  const r = [0x5a1424, 0x8a2034, 0xb03244], wh = [0x7a84aa, 0xa8b2d4, 0xd0d8f0];
  const stripe = (x: number, y: number, lit: number) => (((x + y) >> 2) & 1 ? ramp(r, lit, x, y) : ramp(wh, lit, x, y));
  // Rails.
  for (const ry of [base - 22, base - 12]) each(buf, X, ry, n * T, 4, (x, y) => pen(buf, x, y, y === ry ? wh[2] : y === ry + 3 ? r[0] : stripe(x, 0, 0.6)));
  // Candy-cane posts with hooked tops.
  for (let px = X + 6; px < X + n * T; px += 16) {
    each(buf, px, base - 30, 5, 30, (x, y) => pen(buf, x, y, stripe(x, y, x === px ? 0.95 : x === px + 4 ? 0.3 : 0.65)));
    for (let a = 0; a <= 8; a++) {
      const ang = Math.PI * a / 8;
      const hx = Math.round(px + 2 + 4 - Math.cos(ang) * 4), hy = Math.round(base - 30 - Math.sin(ang) * 5);
      for (let k = 0; k < 3; k++) pen(buf, hx + (k === 2 ? 1 : 0), hy + (k === 1 ? 1 : 0), stripe(hx, hy + a, 0.75));
    }
    pen(buf, px + 2, base - 31, 0xd8e0f6);
  }
}

function fossil(buf: Bitmap, cx: number, cy: number, kind: number): void {
  const bone = (a: number) => (x: number, y: number) => buf.blend(x, y, 0xb8ae98, a);
  if (kind === 0) {
    // Ammonite spiral.
    for (let i = 0; i < 70; i++) {
      const a = i * 0.28, r = 1 + i * 0.12;
      bone(0.55)(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r));
    }
  } else {
    // Fish skeleton.
    for (let i = -8; i <= 8; i++) bone(0.55)(cx + i, cy);
    for (let i = -5; i <= 6; i += 2) { const l = 4 - Math.abs(i) * 0.3; for (let j = 1; j <= l; j++) { bone(0.4)(cx + i, cy - j); bone(0.4)(cx + i, cy + j); } }
    for (let j = -3; j <= 3; j++) bone(0.6)(cx - 9 - Math.abs(j) * 0.4, cy + j);
    for (let j = -4; j <= 4; j++) bone(0.5)(cx + 9 + (4 - Math.abs(j)) * 0.5, cy + j);
  }
}

function hangingLantern(buf: Bitmap, cx: number, top: number, len: number): void {
  for (let y = top; y < top + len; y++) buf.set(cx, y, (y & 1) ? 0x2a2230 : 0x3a3044);
  const y0 = top + len;
  buf.rect(cx - 5, y0, 10, 2, 0x2a2230);
  for (let j = 0; j < 10; j++) for (let i = -4; i < 4; i++) buf.set(cx + i, y0 + 2 + j, i === -4 || i === 3 ? 0x2a2230 : ramp([0xc07020, 0xffc040, 0xfff0a0], 0.95 - j * 0.05, cx + i, y0 + j));
  buf.rect(cx - 5, y0 + 12, 10, 2, 0x2a2230);
}

// ------------------------------------------------------------------ level 2 props

function stalactite(buf: Bitmap, pen: Pen, p: Palette, cx: number, top: number, len: number, seed: number): void {
  const wTop = 12 + Math.floor(hash2(seed, 0, 400) * 10);
  each(buf, cx - wTop, top, wTop * 2, len, (x, y) => {
    const f = (y - top) / len;
    const hw = wTop * Math.pow(1 - f, 1.3) + 0.6 + Math.sin(y * 0.2 + seed) * 1.2 * (1 - f);
    const dx = x + 0.5 - cx;
    if (Math.abs(dx) > hw) return;
    const iceZone = f > 0.55;
    let t = 0.55 - dx / (hw + 1) * 0.35 + (fbm(x, y, 6, seed) - 0.5) * 0.3;
    if (Math.abs(vnoise(x, y, 9, seed + 1) - 0.5) < 0.03) t -= 0.3;
    pen(buf, x, y, iceZone ? ramp([0x183a5a, 0x2a5a80, 0x4a86aa, 0x7ab4d0, 0xb0dcf0], t + 0.15, x, y) : ramp(p.block, t * 0.8, x, y));
  });
}

function frozenFall(buf: Bitmap, pen: Pen, X: number, y0: number, y1: number): void {
  const r = [0x14324e, 0x214e74, 0x386f98, 0x5a96bc, 0x86bede, 0xb8e2f2];
  each(buf, X - 6, y0, 2 * T + 12, y1 - y0, (x, y) => {
    const v = y - y0, u = x - X;
    const bulge = v > (y1 - y0) - 40 ? ((v - (y1 - y0) + 40) / 40) * 6 : Math.sin(v * 0.05) * 2;
    if (u < -bulge || u > 2 * T + bulge) return;
    const streak = Math.sin(u * 0.9 + vnoise(x, y, 20, 410) * 6) * 0.18;
    let t = 0.5 + streak + (fbm(x, y * 0.3, 8, 411) - 0.5) * 0.3 - Math.abs(u - T) / T * 0.15;
    if ((u + Math.floor(v * 0.1)) % 11 === 0) t += 0.3;
    pen(buf, x, y, ramp(r, t, x, y));
  });
}

function crystalCluster(buf: Bitmap, pen: Pen, cx: number, base: number, seed: number, hue: 'cyan' | 'violet', down = false): void {
  const r = hue === 'cyan' ? [0x0c3046, 0x14587a, 0x2a8ab0, 0x52c0de, 0x9ae8f8, 0xe0fcff] : [0x2a1448, 0x46247a, 0x6a3cae, 0x9a6ad8, 0xc8a0f4, 0xf0e0ff];
  const n = 3 + Math.floor(hash2(seed, 1, 420) * 3);
  for (let k = 0; k < n; k++) {
    const h = 12 + Math.floor(hash2(seed, k, 421) * (k === 1 ? 26 : 16));
    const w = 3 + Math.floor(hash2(seed, k, 422) * 3);
    const lean = (hash2(seed, k, 423) - 0.5) * 0.7;
    const bx = cx + Math.round((k - n / 2) * 5 + hash2(seed, k, 424) * 3);
    for (let j = 0; j < h; j++) {
      const y = down ? base + j : base - 1 - j;
      const tip = j > h - w - 1 ? h - j : w;
      const xc = bx + Math.round(lean * j);
      for (let i = -tip; i <= tip; i++) {
        const t = i < 0 ? 0.85 : i === 0 ? 0.65 : 0.4;
        pen(buf, xc + i, y, ramp(r, t + (j / h) * 0.15, xc + i, y));
      }
    }
  }
}

function mushrooms(buf: Bitmap, pen: Pen, cx: number, base: number, seed: number): void {
  const cap = [0x2e1450, 0x5a2a8a, 0x8a4ac4, 0xb87ef0, 0xe4c8ff];
  for (let k = 0; k < 3; k++) {
    const mx = cx - 10 + k * 9 + Math.floor(hash2(seed, k, 430) * 4), h = 6 + Math.floor(hash2(seed, k, 431) * 10), r = 4 + Math.floor(hash2(seed, k, 432) * 4);
    each(buf, mx - 1, base - h, 3, h, (x, y) => pen(buf, x, y, x === mx - 1 ? 0xb0a8c8 : 0x8078a0));
    for (let j = 0; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (i * i + (j * 1.6) * (j * 1.6) > r * r * 1.1) continue;
      const y = base - h - j;
      pen(buf, mx + i, y, (i + j * 3 + k) % 5 === 0 && j > 1 ? cap[4] : ramp(cap, 0.75 - i / r * 0.25 + j / r * 0.2, mx + i, y));
    }
    each(buf, mx - r + 1, base - h + 1, r * 2 - 1, 1, (x, y) => pen(buf, x, y, 0x3a2060));
  }
}

function serverRacks(buf: Bitmap, pen: Pen, p: Palette, X: number, Y: number, n: number, rows: number, out: DecorOut): void {
  const m = [0x0a0e18, 0x141a28, 0x202838, 0x2e384c, 0x405068];
  for (let k = 0; k < n; k++) {
    const rx = X + k * T + 2, rw = T - 4, ry = Y + 6, rh = rows * T - 6;
    each(buf, rx, ry, rw, rh, (x, y) => {
      const u = x - rx, v = y - ry;
      if (u < 2 || u > rw - 3 || v < 3) { pen(buf, x, y, ramp(m, u < 2 ? 0.7 : 0.3, x, y)); return; }
      const unit = v % 10;
      if (unit === 0) { pen(buf, x, y, m[0]); return; }
      if (unit === 1) { pen(buf, x, y, m[3]); return; }
      // Vents.
      if (u > 12 && u < rw - 4 && unit > 3 && unit < 8 && (u & 1)) { pen(buf, x, y, m[0]); return; }
      pen(buf, x, y, ramp(m, 0.55 - v * 0.002, x, y));
    });
    // Frost on top.
    each(buf, rx - 1, ry - 3, rw + 2, 4, (x, y) => pen(buf, x, y, ramp(p.snow, 0.8 - (y - ry + 3) * 0.15, x, y)));
    for (let v = 5; v < rh - 4; v += 10) {
      out.anims.push({ kind: 'led', x: rx + 4, y: ry + v, color: hash2(k, v, 440) > 0.7 ? 0xffb000 : 0x4ee07a, seed: k * 31 + v });
      out.anims.push({ kind: 'led', x: rx + 7, y: ry + v, color: hash2(k, v, 441) > 0.85 ? 0xff3b3b : 0x4ee07a, seed: k * 17 + v * 3 });
    }
    // Hanging cable.
    for (let i = 0; i < 18; i++) pen(buf, rx + rw - 1 + Math.round(Math.sin(i / 18 * Math.PI) * 4), ry + rh - 18 + i, 0x1a2a40);
  }
  light(out, X + n * T / 2, Y + rows * T / 2, 44, 0x4ee07a, 0.14, 0.15);
}

// ------------------------------------------------------------------ level 3 props

function hallWall(buf: Bitmap, p: Palette, X0: number, Y0: number, X1: number, Y1: number): void {
  const r = [0x0c0812, 0x150f1e, 0x1e162a, 0x281e36, 0x322642];
  each(buf, X0, Y0, X1 - X0, Y1 - Y0, (x, y) => {
    const u = x - X0, v = y - Y0;
    // Pillars every 8 tiles with capitals and bases.
    const pu = ((u - 4 * T) % (8 * T) + 8 * T) % (8 * T);
    if (pu < 20) {
      let t = 0.7 - Math.abs(pu - 7) * 0.05;
      if (v < 10 || v > Y1 - Y0 - 10) t += 0.15;
      if ((v % 24) === 0) t -= 0.35;
      buf.set(x, y, ramp([0x120c1a, 0x221a30, 0x342844, 0x463858, 0x58486c], t, x, y));
      return;
    }
    // Vaulted ceiling shadow near the top, dimmer towards the floor-line.
    const b = blocks16(x, y);
    let t = b < 0 ? 0.05 : 0.42 + (b - 0.5) * 0.35;
    const archT = Math.max(0, 1 - v / 40);
    t *= 1 - archT * 0.6;
    buf.set(x, y, ramp(r, t, x, y));
  });
  // Arches between the pillars.
  for (let px = X0 + 4 * T + 20 - 8 * T; px < X1; px += 8 * T) {
    for (let i = 0; i < 8 * T - 20; i++) {
      const xx = px + i, f = i / (8 * T - 20);
      const ay = Y0 + 4 + Math.round(Math.sin(f * Math.PI) * 26);
      if (xx < X0 || xx >= X1) continue;
      for (let k = 0; k < 4; k++) buf.set(xx, ay + k, k === 0 ? 0x3e3052 : k === 3 ? 0x0c0812 : 0x2a2038);
    }
  }
}

function blocks16(x: number, y: number): number {
  const row = Math.floor(y / 12);
  const xo = x + (row & 1) * 12;
  const col = Math.floor(xo / 24);
  if (xo - col * 24 < 1 || y - row * 12 < 1) return -1;
  return hash2(col, row, 500) * 0.8 + 0.1 + (fbm(x, y, 8, 501) - 0.5) * 0.3;
}

function stainedGlass(buf: Bitmap, cx: number, y0: number, out: DecorOut, seed: number): void {
  const w = 22, h = 56;
  const glass = [0x2fa8d8, 0x9a5ae0, 0xd83a5a, 0xf0b428, 0x3ac080];
  const x0 = cx - w / 2;
  each(buf, x0 - 3, y0 - 3, w + 6, h + 6, (x, y) => {
    const u = x - x0, v = y - y0;
    const archR = w / 2 + 3;
    const ay = archR;
    if (v < ay && Math.hypot(u - w / 2, v - ay) > archR) return;
    buf.set(x, y, 0x0a0610);
  });
  each(buf, x0, y0, w, h, (x, y) => {
    const u = x - x0, v = y - y0;
    const archR = w / 2;
    if (v < archR && Math.hypot(u - w / 2 + 0.5, v - archR) > archR) return;
    if (u === 10 || u === 11 || v % 12 === 0 || (v < archR && Math.abs(Math.hypot(u - w / 2 + 0.5, v - archR) - 5) < 0.8)) { buf.set(x, y, 0x140c1c); return; }
    const pane = (Math.floor(v / 12) * 2 + (u > 10 ? 1 : 0) + seed) % glass.length;
    const c = glass[pane];
    buf.set(x, y, (u + v) % 9 === 0 ? mix(c, 0xffffff, 0.3) : mix(c, 0x000000, 0.15 + v / h * 0.25));
  });
  // Sill.
  buf.rect(x0 - 4, y0 + h + 3, w + 8, 3, 0x3e3052);
  light(out, cx, y0 + h / 2, 34, glass[(seed + 1) % glass.length], 0.16, 0);
}

function banner(buf: Bitmap, cx: number, y0: number): void {
  const red = [0x3a0814, 0x5c0e20, 0x80182c, 0xa02436, 0xc03442];
  buf.rect(cx - 15, y0, 30, 3, 0x5a4a20); buf.rect(cx - 15, y0, 30, 1, 0xa08a40);
  each(buf, cx - 11, y0 + 3, 22, 80, (x, y) => {
    const u = x - cx + 11, v = y - y0 - 3;
    // Swallowtail.
    if (v > 66 && Math.abs(u - 10.5) < (v - 66) * 0.8) return;
    if (u < 2 || u > 19) { buf.set(x, y, u === 0 || u === 21 ? 0x5a4a20 : 0xb09040); return; }
    const fold = Math.sin(u * 0.7) * 0.15;
    buf.set(x, y, ramp(red, 0.6 + fold - v * 0.003, x, y));
  });
  // Emblem: a gold monocle.
  for (let a = 0; a < 40; a++) { const an = a / 40 * Math.PI * 2; buf.set(Math.round(cx + Math.cos(an) * 5), Math.round(y0 + 30 + Math.sin(an) * 5), 0xd0a838); }
  for (let j = 0; j < 9; j++) buf.set(cx + 4 + (j >> 2), y0 + 35 + j, 0xb09040);
}

function torch(buf: Bitmap, cx: number, cy: number, out: DecorOut): void {
  // Iron sconce + wooden stick; the flame is animated in fx.ts.
  buf.rect(cx - 5, cy + 8, 10, 3, 0x1c1826); buf.rect(cx - 5, cy + 8, 10, 1, 0x3a3448);
  buf.rect(cx - 2, cy + 11, 4, 8, 0x241e30);
  buf.rect(cx - 2, cy - 2, 4, 11, 0x4a2c1c); buf.rect(cx - 2, cy - 2, 1, 11, 0x6a4028);
  out.anims.push({ kind: 'flame', x: cx, y: cy - 2, color: 0xff8a1f, seed: cx });
  light(out, cx, cy - 6, 34, 0xff8a1f, 0.42, 0.6);
}

function chandelier(buf: Bitmap, cx: number, top: number, y0: number, out: DecorOut): void {
  for (let y = top; y < y0; y++) { buf.set(cx, y, (y >> 1) & 1 ? 0x2a2436 : 0x4a4258); buf.set(cx + 1, y, 0x1a1624); }
  for (let i = -28; i <= 28; i++) {
    const y = y0 + Math.round((i * i) / 120);
    buf.set(cx + i, y, 0x6a5a30); buf.set(cx + i, y + 1, 0xb09040); buf.set(cx + i, y + 2, 0x4a3a20);
  }
  for (let k = -3; k <= 3; k++) {
    const x = cx + k * 9, y = y0 + Math.round((k * 9) * (k * 9) / 120) - 6;
    buf.rect(x - 1, y, 3, 6, 0xe8e0d0); buf.set(x - 1, y, 0xffffff);
    out.anims.push({ kind: 'candle', x, y: y - 1, color: 0xffc040, seed: k + 10 });
  }
  light(out, cx, y0, 50, 0xffc860, 0.4, 0.3);
}

function bellTower(buf: Bitmap, p: Palette, X: number, platY: number, w: number): void {
  const wood = [0x140a0e, 0x22121a, 0x341c22, 0x46282c];
  // Posts.
  for (const px of [X + 4, X + w * T - 12]) each(buf, px, 0, 8, platY, (x, y) => buf.set(x, y, ramp(wood, x - px < 2 ? 0.8 : 0.4, x, y)));
  // Cross braces.
  for (let i = 0; i < w * T - 16; i++) {
    const f = i / (w * T - 16);
    for (const [a, b] of [[0, 1], [1, 0]] as const) {
      const y = Math.round(10 + (a ? f : 1 - f) * (platY - 20));
      void b;
      buf.set(X + 8 + i, y, wood[2]); buf.set(X + 8 + i, y + 1, wood[1]);
    }
  }
  // Roof beam with snow.
  each(buf, X - 6, 0, w * T + 12, 8, (x, y) => buf.set(x, y, y < 3 ? p.snow[3] : ramp(wood, 0.6, x, y)));
}

function chains(buf: Bitmap, cx: number, top: number, len: number): void {
  for (let y = 0; y < len; y += 4) {
    const odd = (y >> 2) & 1;
    if (odd) { buf.set(cx, top + y, 0x4a4258); buf.set(cx, top + y + 1, 0x4a4258); buf.set(cx, top + y + 2, 0x2a2436); }
    else { buf.set(cx - 1, top + y, 0x3a3448); buf.set(cx + 1, top + y, 0x3a3448); buf.set(cx - 1, top + y + 1, 0x2a2436); buf.set(cx + 1, top + y + 1, 0x2a2436); buf.set(cx, top + y + 2, 0x4a4258); }
  }
  // Shackle at the end.
  for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; buf.set(Math.round(cx + Math.cos(an) * 3), Math.round(top + len + 3 + Math.sin(an) * 3), 0x4a4258); }
}

function cellDoor(buf: Bitmap, x0: number, y0: number, h: number): void {
  const w = 26;
  // Stone arch frame.
  each(buf, x0 - 3, y0 - 3, w + 6, h + 3, (x, y) => buf.set(x, y, ((x + y) >> 2) & 1 ? 0x2a2036 : 0x241c30));
  each(buf, x0, y0, w, h, (x, y) => buf.set(x, y, 0x050308));
  for (let bx = x0 + 2; bx < x0 + w; bx += 6) each(buf, bx, y0, 2, h, (x, y) => buf.set(x, y, x === bx ? 0x5a5070 : 0x2e2840));
  for (const by of [y0 + 4, y0 + h - 10]) each(buf, x0, by, w, 2, (x, y) => buf.set(x, y, y === by ? 0x5a5070 : 0x2e2840));
}

// ------------------------------------------------------------------ assembly

export interface Track { x0: number; x1: number; y: number }

/**
 * Build every decor prop for a level. `scene` is levelgen's SCENE entry, `decor`
 * the generated decor grid (its underground cells mark spots under ceilings).
 */
export function buildDecor(src: TileSource, scene: any, decor: Decor[][], grid0: string[][], tracks: Track[]): DecorOut {
  const out: DecorOut = { placed: [], lights: [], anims: [] };
  const p = src.pal;
  const id = src.id;
  const pen = hazePen(p, 0.22);
  const solid0 = (tx: number, ty: number) => tx < 0 || tx >= W || (ty >= 0 && ty < H && !!tileDef(grid0[ty][tx]).solid);

  if (id === '1') {
    (scene.trees || []).forEach((t: number[], i: number) => {
      const [x, b0, h] = t;
      // Stand on the first surface at or below the scene's base row (never float).
      let b = b0;
      while (b < 13 && !solid0(x, b + 1)) b++;
      const cx = x * T + 16, base = (b + 1) * T, hgt = h * T + 6, wid = (2 * Math.floor(h / 2) + 1) * T * 0.82;
      place(out, cx - wid / 2 - 4, base - hgt - 4, wid + 8, hgt + 8, (buf) => pine(buf, pen, cx, base, hgt, wid, 600 + i));
    });
    (scene.houses || []).forEach((hs: number[], i: number) => {
      const [x, b, w, hh] = hs;
      const X = x * T, base = (b + 1) * T, wpx = w * T;
      place(out, X - 10, base - (hh + 2) * T - 70, wpx + 20, (hh + 2) * T + 70, (buf) => cottage(buf, pen, p, X, base, wpx, hh, i > 0));
      if (i === 0) {
        // Warm windows and fairy lights along the eaves.
        light(out, X + T + 16, base - 2 * T + 15, 34, 0xffc040, 0.32, 0.2);
        light(out, X + wpx - 2 * T + 16, base - 2 * T + 15, 34, 0xffc040, 0.32, 0.2);
        const cols = [0xff3b3b, 0xffd447, 0x4ee07a, 0x4fa3ff];
        for (let k = 0; k < (wpx - 8) / 12; k++) out.anims.push({ kind: 'bulb', x: X + 4 + k * 12, y: base - hh * T + 4 + (k & 1), color: cols[k % 4], seed: k });
      }
    });
    (scene.fence || []).forEach((f: number[]) => place(out, f[0] * T, (f[1] + 1) * T - 40, f[2] * T, 40, (buf) => candyFence(buf, pen, f[0] * T, (f[1] + 1) * T, f[2])));
    (scene.lamps || []).forEach((l: number[]) => {
      const cx = l[0] * T + 16, base = (l[1] + 1) * T;
      place(out, cx - 10, base - 95, 20, 95, (buf) => lamp(buf, pen, cx, base));
      light(out, cx, base - 78, 40, 0xffc860, 0.4, 0.25);
    });
  }

  if (id === '2') {
    (scene.stalactites || []).forEach((s: number[], i: number) => {
      const cx = s[0] * T + 16, len = s[1] * T + 10;
      place(out, cx - 24, T, 48, len, (buf) => stalactite(buf, pen, p, cx, T, len, 700 + i));
    });
    (scene.falls || []).forEach((f: number[]) => {
      const X = f[0] * T, y0 = f[1] * T, y1 = (f[2] + 1) * T;
      place(out, X - 8, y0, 2 * T + 16, y1 - y0, (buf) => frozenFall(buf, pen, X, y0, y1));
      light(out, X + T, (y0 + y1) / 2, 80, 0x7fe6ff, 0.16, 0);
      for (let k = 0; k < 6; k++) out.anims.push({ kind: 'shimmer', x: X + 6 + k * 10, y: y0 + 10, color: 0xe0f8ff, seed: k * 7 + 1 });
    });
    (scene.crystals || []).forEach((c: number[], i: number) => {
      const cx = c[0] * T + 16, base = (c[1] + 1) * T;
      const hue = i % 3 === 2 ? 'violet' : 'cyan';
      place(out, cx - 24, base - 44, 48, 44, (buf) => crystalCluster(buf, pen, cx, base, 710 + i, hue));
      light(out, cx, base - 14, 28, hue === 'cyan' ? 0x52c0de : 0x9a6ad8, 0.3, 0.05);
    });
    (scene.mushrooms || []).forEach((m: number[], i: number) => {
      const cx = m[0] * T + 16, base = (m[1] + 1) * T;
      place(out, cx - 20, base - 28, 40, 28, (buf) => mushrooms(buf, pen, cx, base, 720 + i));
      light(out, cx, base - 14, 24, 0xb87ef0, 0.3, 0.1);
    });
    (scene.racks || []).forEach((r: number[]) => {
      const X = r[0] * T, Y = r[1] * T;
      const sub: DecorOut = { placed: [], lights: [], anims: [] };
      serverRacks(new Bitmap(0, 0, 1, 1), pen, p, X, Y, r[2], 4, sub);
      out.anims.push(...sub.anims); out.lights.push(...sub.lights);
      place(out, X - 2, Y, r[2] * T + 8, 4 * T, (buf) => serverRacks(buf, pen, p, X, Y, r[2], 4, { placed: [], lights: [], anims: [] }));
    });
  }

  if (id === '3') {
    if (scene.hall) {
      const [hx, hb, hw] = scene.hall;
      const X0 = hx * T, X1 = (hx + hw) * T, Y0 = 6 * T, Y1 = (hb + 1) * T;
      place(out, X0, Y0, X1 - X0, Y1 - Y0, (buf) => hallWall(buf, p, X0, Y0, X1, Y1));
    }
    (scene.windows || []).forEach((x: number, i: number) => {
      const cx = x * T + 16, y0 = 7 * T - 6;
      const sub: DecorOut = { placed: [], lights: [], anims: [] };
      stainedGlass(new Bitmap(0, 0, 1, 1), cx, y0, sub, i);
      out.lights.push(...sub.lights);
      place(out, cx - 16, y0 - 4, 32, 72, (buf) => stainedGlass(buf, cx, y0, { placed: [], lights: [], anims: [] }, i));
    });
    (scene.banners || []).forEach((x: number) => { const cx = x * T + 16; place(out, cx - 16, 6 * T + 2, 32, 90, (buf) => banner(buf, cx, 6 * T + 2)); });
    (scene.torches || []).forEach((x: number) => {
      const cx = x * T + 16, cy = 9 * T + 12;
      torch(new Bitmap(0, 0, 1, 1), cx, cy, out);
      place(out, cx - 6, cy - 4, 12, 24, (buf) => torch(buf, cx, cy, { placed: [], lights: [], anims: [] }));
    });
    if (scene.belltower) {
      const [bx, by, bw] = scene.belltower;
      place(out, bx * T - 8, 0, bw * T + 16, by * T, (buf) => bellTower(buf, p, bx * T, by * T, bw));
    }
    if (scene.chandelier) {
      const cx = scene.chandelier * T + 32, top = 4 * T, y0 = 6 * T + 4;
      const sub: DecorOut = { placed: [], lights: [], anims: [] };
      chandelier(new Bitmap(0, 0, 1, 1), cx, top, y0, sub);
      out.anims.push(...sub.anims); out.lights.push(...sub.lights);
      place(out, cx - 32, top, 64, y0 - top + 12, (buf) => chandelier(buf, cx, top, y0, { placed: [], lights: [], anims: [] }));
    }
  }

  // Underground props at the decor grid's "under a ceiling" cells.
  let n = 0;
  for (let ty = 14; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const d = decor[ty][tx];
    if (!d || src.backKind(tx, ty) !== Back.Under || solid0(tx, ty)) continue;
    const X = tx * T, Y = ty * T;
    const first = d[0] === scene.under?.[0];
    const k = n++;
    if (id === '1') {
      if (!first) { place(out, X, Y, T, T, (buf) => fossil(buf, X + 16, Y + 14, k & 1)); continue; }
      if (k % 4 === 1) {
        const len = 6 + (k % 3) * 3;
        place(out, X + 8, Y, 16, len + 16, (buf) => hangingLantern(buf, X + 16, Y, len));
        light(out, X + 16, Y + len + 8, 30, 0xffb040, 0.4, 0.3);
      }
    } else if (id === '2') {
      const hue = first ? 'cyan' : 'violet';
      place(out, X + 2, Y, 28, 30, (buf) => crystalCluster(buf, pen, X + 16, Y, 800 + k, hue, true));
      light(out, X + 16, Y + 10, 26, first ? 0x52c0de : 0x9a6ad8, 0.3, 0.05);
    } else {
      if (first) {
        if (k % 3 === 0 && !solid0(tx, ty + 1) && src.backKind(tx, ty + 1) === Back.Under) place(out, X + 3, Y + 6, 26, 58, (buf) => cellDoor(buf, X + 3, Y + 6, 52));
        else { const len = 10 + (k % 4) * 4; place(out, X + 10, Y, 12, len + 8, (buf) => chains(buf, X + 16, Y, len)); }
      } else {
        const cy = Y + 18;
        torch(new Bitmap(0, 0, 1, 1), X + 16, cy, out);
        place(out, X + 10, cy - 4, 12, 24, (buf) => torch(buf, X + 16, cy, { placed: [], lights: [], anims: [] }));
      }
    }
  }
  // Moving-platform tracks.
  for (const tr of tracks) {
    const x0 = Math.round(tr.x0 * 2), x1 = Math.round(tr.x1 * 2), y = Math.round(tr.y * 2);
    place(out, x0 - 6, y - 6, x1 - x0 + 12, 12, (buf) => track(buf, p, x0, x1, y));
  }
  return out;
}

function track(buf: Bitmap, p: Palette, x0: number, x1: number, y: number): void {
  const s = ACC.steel;
  for (let x = x0; x < x1; x++) { buf.set(x, y - 1, p.outline); buf.set(x, y, s[3]); buf.set(x, y + 1, s[2]); buf.set(x, y + 2, p.outline); if (((x - x0) % 12) === 0) buf.set(x, y + 1, s[0]); }
  for (const ex of [x0 - 4, x1]) { buf.rect(ex, y - 5, 4, 10, p.outline); buf.rect(ex + 1, y - 4, 2, 8, ACC.gold[3]); }
}

export { mix, fbm };
