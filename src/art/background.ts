// Parallax backgrounds: a few pre-rendered strips per level, scrolled at
// 0.04-0.55x the camera. Darkest and least saturated layer of the scene,
// with dithered gradients and atmospheric haze towards the horizon.
import { Bitmap, type RGB, ramp, mix, hash2, vnoise, fbm, bayer } from './bitmap';
import { W, H } from '../world/levelgen';
import { TILE } from '../world/tiles';

export interface BgLayer { f: number; bmp: Bitmap }

const VW = 320, VH = 180;
const LW = W * TILE, LH = H * TILE;
/** World y of the ground surface. */
const GROUND = 12 * TILE;

/** Layer bitmap sized for parallax factor f (2x pixels). */
function layer(f: number): Bitmap {
  return new Bitmap(0, 0, Math.ceil((VW + (LW - VW) * f) * 2), Math.ceil((VH + (LH - VH) * f) * 2));
}
/** World x/y -> layer px for factor f, so a thing at world (wx, wy) shows there when the camera is centred on it. */
const lx = (wx: number, f: number) => (wx * f + VW / 2 * (1 - f)) * 2;
const ly = (wy: number, f: number) => (wy * f + VH / 2 * (1 - f)) * 2;

function skyGradient(b: Bitmap, top: RGB[], horizonY: number): void {
  for (let y = 0; y < b.h; y++) {
    const t = Math.min(1, y / horizonY);
    for (let x = 0; x < b.w; x++) b.set(x, y, ramp(top, t * 0.999, x, y));
  }
}

function stars(b: Bitmap, n: number, maxY: number, seed: number, tint: RGB): void {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash2(i, 1, seed) * b.w), y = Math.floor(hash2(i, 2, seed) * maxY);
    const br = hash2(i, 3, seed);
    const c = mix(tint, 0xffffff, br);
    b.blend(x, y, c, 0.35 + br * 0.5);
    if (br > 0.93) { b.blend(x - 1, y, c, 0.3); b.blend(x + 1, y, c, 0.3); b.blend(x, y - 1, c, 0.3); b.blend(x, y + 1, c, 0.3); }
  }
}

function moon(b: Bitmap, cx: number, cy: number, r: number, c: RGB): void {
  for (let j = -r * 3; j <= r * 3; j++) for (let i = -r * 3; i <= r * 3; i++) {
    const d = Math.hypot(i, j);
    if (d <= r) {
      const crater = vnoise(cx + i, cy + j, 5, 31) > 0.62 ? 0.88 : 1;
      b.set(cx + i, cy + j, mix(c, 0x8a90c0, (i + j) / (r * 4) + 0.1 + (1 - crater)));
    } else {
      const a = Math.max(0, 1 - (d - r) / (r * 2)) * 0.16;
      if (a > bayer(cx + i, cy + j) * 0.16) b.blend(cx + i, cy + j, c, a);
    }
  }
}

/** Snowy mountain at world x cx, half width hw and height h (world units). */
function mountain(b: Bitmap, f: number, cx: number, hw: number, h: number, rock: RGB[], snow: RGB[], seed: number): void {
  const px = lx(cx, f), base = ly(GROUND, f), top = ly(GROUND - h, f);
  const hwp = hw * 2 * f * 1.6 + 40;
  for (let x = Math.floor(px - hwp - 30); x < px + hwp + 30; x++) {
    const dx = (x - px) / hwp;
    const ridge = (vnoise(x, 0, 18, seed) - 0.5) * 18 + (vnoise(x, 0, 6, seed + 1) - 0.5) * 5;
    const yTop = top + Math.abs(dx) * (base - top) + ridge;
    for (let y = Math.max(0, Math.floor(yTop)); y < b.h; y++) {
      const depth = (y - yTop) / (base - top);
      const sunlit = dx < 0 ? 0.25 : -0.15;
      const snowLine = 0.25 + (vnoise(x, y, 10, seed + 2) - 0.5) * 0.2;
      // Rock gullies running down the slope.
      const gully = Math.abs(Math.sin((x - px) * 0.08 + y * 0.02 * Math.sign(dx))) < 0.15;
      const ty = (y - top) / (base - top);
      if (ty < snowLine + 0.1 && !gully) b.set(x, y, ramp(snow, 0.7 + sunlit - depth * 0.8, x, y));
      else b.set(x, y, ramp(rock, 0.45 + sunlit - ty * 0.25 + (gully ? -0.15 : 0), x, y));
      // Haze towards the base.
      if (ty > 0.6) b.tint(x, y, rock[0], Math.min(0.6, (ty - 0.6) * 1.2));
    }
  }
}

/** Row of pine silhouettes along the ground. */
function forest(b: Bitmap, f: number, col: RGB[], snowC: RGB, minH: number, maxH: number, spacing: number, seed: number): void {
  const base = ly(GROUND, f);
  for (let x = 0; x < b.w; x++) for (let y = Math.floor(base); y < b.h; y++) b.set(x, y, col[0]);
  for (let i = -2, x = 0; x < b.w + 40; i++) {
    x = i * spacing + Math.floor(hash2(i, 0, seed) * spacing * 0.8);
    const h = minH + hash2(i, 1, seed) * (maxH - minH), w = h * 0.42;
    for (let y = Math.floor(base - h); y < base + 2; y++) {
      const t = (y - (base - h)) / h;
      const tier = (t * 4) % 1;
      const hw = w * (0.15 + 0.85 * t) * (0.65 + tier * 0.35);
      for (let xx = Math.floor(x - hw); xx <= x + hw; xx++) {
        const edge = Math.abs(xx - x) / (hw + 0.01);
        const isSnow = tier < 0.22 && edge < 0.95 && (xx < x || tier < 0.12);
        b.set(xx, y, isSnow ? snowC : ramp(col, 0.55 - (xx - x) / (hw + 1) * 0.4, xx, y));
      }
    }
    // Trunk.
    for (let y = Math.floor(base); y < base + 4; y++) b.set(x, y, col[0]);
  }
}

function aurora(b: Bitmap, f: number): void {
  const cols = [0x2ee6a0, 0x40d8c8, 0x8a6aff];
  for (let x = 0; x < b.w; x++) {
    const wx = x / 2;
    const yc = 40 + Math.sin(wx / 34) * 18 + Math.sin(wx / 13) * 6 + vnoise(x, 0, 60, 51) * 20;
    const len = 50 + vnoise(x, 0, 30, 52) * 60;
    const intensity = 0.25 + 0.75 * Math.pow(vnoise(x, 0, 24, 53), 1.5);
    const stripe = 0.6 + 0.4 * Math.sin(x * 0.7 + vnoise(x, 0, 9, 54) * 8);
    for (let y = Math.floor(yc); y < yc + len; y++) {
      const t = (y - yc) / len;
      const a = (t < 0.15 ? t / 0.15 : Math.pow(1 - t, 1.6)) * intensity * stripe * 0.42;
      if (a < 0.02) continue;
      const c = t < 0.5 ? mix(cols[0], cols[1], t * 2) : mix(cols[1], cols[2], (t - 0.5) * 2);
      // Quantised, dithered alpha keeps it pixel-art.
      const q = Math.floor(a * 6 + bayer(x, y)) / 6;
      if (q > 0) b.blend(x, y, c, q);
    }
  }
  void f;
}

function cavePillars(b: Bitmap, f: number, col: RGB[], glint: RGB, seed: number, n: number, ceilingH: number): void {
  const ceil = ly(TILE, f), floor = ly(GROUND, f);
  for (let x = 0; x < b.w; x++) {
    // Ceiling mass and floor mass with jagged edges.
    const c = ceil + (vnoise(x, 0, 30, seed) - 0.3) * ceilingH + (vnoise(x, 0, 7, seed + 1) - 0.5) * 8;
    const fl = floor - (vnoise(x, 0, 40, seed + 2)) * ceilingH * 0.8 - (vnoise(x, 0, 9, seed + 3) - 0.5) * 6;
    for (let y = 0; y < b.h; y++) {
      if (y < c || y > fl) b.set(x, y, ramp(col, 0.35 + (fbm(x, y, 16, seed + 4) - 0.5) * 0.5, x, y));
    }
  }
  for (let i = 0; i < n; i++) {
    // Hanging stalactites and rising stalagmites.
    const x = Math.floor(hash2(i, 0, seed) * b.w), len = 20 + hash2(i, 1, seed) * ceilingH * 1.6, w = 6 + hash2(i, 2, seed) * 14;
    const down = i & 1;
    const y0 = down ? ceil : floor;
    for (let j = 0; j < len; j++) {
      const hw = w * (1 - j / len);
      const y = down ? y0 + j : y0 - j;
      for (let xx = Math.floor(x - hw); xx <= x + hw; xx++) b.set(xx, y, ramp(col, 0.4 - (xx - x) / (hw + 1) * 0.25, xx, y));
    }
  }
  for (let i = 0; i < n * 14; i++) {
    const x = Math.floor(hash2(i, 5, seed) * b.w), y = Math.floor(hash2(i, 6, seed) * b.h);
    if (b.get(x, y) >= 0 && hash2(i, 7, seed) > 0.4) { b.blend(x, y, glint, 0.7); b.blend(x + 1, y, glint, 0.3); b.blend(x, y - 1, glint, 0.25); }
  }
  // Faint far crystal veins glowing in the walls.
  for (let i = 0; i < n; i++) {
    const x0 = Math.floor(hash2(i, 8, seed) * b.w), y0 = Math.floor(hash2(i, 9, seed) * b.h);
    for (let j = 0; j < 14; j++) {
      const x = x0 + Math.round(Math.sin(j * 0.6 + i) * 3), y = y0 + j;
      if (b.get(x, y) >= 0) b.blend(x, y, glint, 0.25);
    }
  }
}

function tower(b: Bitmap, f: number, wx: number, h: number, col: RGB[], roof: RGB[], seed: number): void {
  const cx = lx(wx, f), top = ly(4 * TILE - h * TILE * 1.4, f) - 30;
  const w = 26 + (seed % 3) * 6;
  for (let y = Math.floor(top); y < b.h; y++) for (let x = Math.floor(cx - w / 2); x < cx + w / 2; x++) {
    const u = (x - (cx - w / 2)) / w;
    let t = 0.5 - (u - 0.4) * 0.6;
    if (((y - top) % 10) === 0) t -= 0.15;
    b.set(x, y, ramp(col, t, x, y));
  }
  // Crenellations.
  for (let x = Math.floor(cx - w / 2 - 3); x < cx + w / 2 + 3; x++) for (let y = Math.floor(top - 6); y < top; y++) if (((x - cx) >> 2) & 1) b.set(x, y, col[1]);
  // Conical roof and flag.
  const rh = w * 1.3;
  for (let j = 0; j < rh; j++) { const hw = (w / 2 + 4) * (j / rh); for (let x = Math.floor(cx - hw); x <= cx + hw; x++) b.set(x, Math.floor(top - 6 - rh + j), ramp(roof, 0.55 - (x - cx) / (hw + 1) * 0.35, x, j)); }
  const fy = Math.floor(top - 6 - rh);
  for (let j = 0; j < 14; j++) b.set(Math.floor(cx), fy - j, 0x2a2030);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 10 - j; i++) b.set(Math.floor(cx) + 1 + i, fy - 13 + j, j < 2 ? 0xc83a4a : 0x9a2436);
  // Lit windows.
  for (let k = 0; k < 4; k++) {
    const wy = Math.floor(top + 20 + k * 34 + hash2(seed, k, 61) * 10);
    if (hash2(seed, k, 62) < 0.35) continue;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) b.set(Math.floor(cx - 2 + i), wy + j, j < 2 && (i === 0 || i === 3) ? col[1] : 0xffb050);
  }
}

function curtainWall(b: Bitmap, f: number, col: RGB[]): void {
  const top = ly(GROUND - 70, f);
  for (let x = 0; x < b.w; x++) {
    const cren = ((x >> 4) & 1) ? 8 : 0;
    for (let y = Math.floor(top - cren); y < b.h; y++) {
      const row = Math.floor((y - top) / 10), off = (row & 1) * 10;
      const mortar = ((y - top) % 10 === 0) || ((x + off) % 20 === 0);
      b.set(x, y, mortar ? col[0] : ramp(col, 0.45 + (hash2((x + off) / 20 | 0, row, 71) - 0.5) * 0.3, x, y));
    }
  }
}

export function buildBackground(id: string, scene: any): BgLayer[] {
  const out: BgLayer[] = [];
  if (id === '1') {
    const sky = layer(0.04);
    skyGradient(sky, [0x060818, 0x0a0e26, 0x0f1534, 0x151c44, 0x1c2454, 0x252c62, 0x30346c], sky.h * 0.9);
    stars(sky, 260, sky.h * 0.75, 11, 0xc8d4ff);
    aurora(sky, 0.04);
    moon(sky, Math.floor(sky.w * 0.72), 56, 14, 0xf0f2ff);
    out.push({ f: 0.04, bmp: sky });
    const m = layer(0.15);
    for (const [cx, hw, h] of scene.mountains || []) mountain(m, 0.15, cx * TILE + 8, hw * TILE, h * TILE * 1.15, [0x141a3c, 0x1c2450, 0x262f62, 0x323c72, 0x404a80], [0x3a4880, 0x56659e, 0x7484ba, 0x96a6d2, 0xb8c6e6], 21 + cx);
    out.push({ f: 0.15, bmp: m });
    const far = layer(0.3);
    forest(far, 0.3, [0x0e1430, 0x141c3e, 0x1a244a, 0x222e58], 0x4a5888, 30, 70, 22, 31);
    out.push({ f: 0.3, bmp: far });
    const near = layer(0.55);
    forest(near, 0.55, [0x080c1e, 0x0c1228, 0x111a32, 0x16223c], 0x3a4672, 50, 110, 34, 41);
    out.push({ f: 0.55, bmp: near });
  } else if (id === '2') {
    const deep = layer(0.05);
    skyGradient(deep, [0x02060a, 0x040b12, 0x07121c, 0x0a1a26, 0x0e2230, 0x12283a], deep.h);
    stars(deep, 120, deep.h, 12, 0x4ac0e0);
    out.push({ f: 0.05, bmp: deep });
    const mid = layer(0.2);
    cavePillars(mid, 0.2, [0x081420, 0x0d1e2c, 0x12283a, 0x183448, 0x204058], 0x52c0de, 22, 26, 40);
    out.push({ f: 0.2, bmp: mid });
    const near = layer(0.45);
    cavePillars(near, 0.45, [0x03080e, 0x050d16, 0x08131e, 0x0b1926], 0x9a6ad8, 32, 24, 50);
    out.push({ f: 0.45, bmp: near });
  } else {
    const sky = layer(0.04);
    skyGradient(sky, [0x07040e, 0x0c0718, 0x120a22, 0x1a0f2e, 0x24143a, 0x301a44, 0x3c2048], sky.h * 0.92);
    stars(sky, 200, sky.h * 0.7, 13, 0xffd8f0);
    moon(sky, Math.floor(sky.w * 0.3), 50, 18, 0xffe8d0);
    out.push({ f: 0.04, bmp: sky });
    const m = layer(0.12);
    mountain(m, 0.12, 300, 300, 110, [0x120a1c, 0x1a1028, 0x221634, 0x2c1c40, 0x38244c], [0x3a2c52, 0x4e3c68, 0x66527e, 0x806c96, 0x9a88ae], 81);
    mountain(m, 0.12, 1100, 380, 140, [0x120a1c, 0x1a1028, 0x221634, 0x2c1c40, 0x38244c], [0x3a2c52, 0x4e3c68, 0x66527e, 0x806c96, 0x9a88ae], 82);
    out.push({ f: 0.12, bmp: m });
    const t = layer(0.25);
    (scene.towers || []).forEach((tw: number[], i: number) => tower(t, 0.25, tw[0] * TILE + 16, tw[1], [0x0c0814, 0x140e1e, 0x1c1428, 0x261c34, 0x30243e], [0x1a0a18, 0x2a1024, 0x3a1630, 0x4a1e3a], i));
    out.push({ f: 0.25, bmp: t });
    const wall = layer(0.5);
    curtainWall(wall, 0.5, [0x06040a, 0x0c0812, 0x110c18, 0x16101e]);
    out.push({ f: 0.5, bmp: wall });
  }
  return out;
}

export { fbm };
