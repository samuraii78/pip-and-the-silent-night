// Tile textures. Every tile is painted pixel by pixel into a PixBuf in world
// coordinates, so noise, strata and brick courses run seamlessly across tiles.
// Shading model: soft light from the top-left, shadow to the bottom-right,
// rims and outlines only on edges that face open space (edge-aware autotiling).
import { PixBuf, ramp, hash2, vnoise, fbm, bayer, mix, scale, type RGB } from './pixbuf';
import { palette, type Palette } from './palette';
import { TILE, tileDef } from '../world/tiles';

export interface TileSource {
  readonly id: string;
  tile(tx: number, ty: number): string;
  /** Inside a building (no snow, flagstone floors). */
  indoor(tx: number, ty: number): boolean;
}

/** Top row of the underground (rows at or below this are "inside the ground"). */
export const GROUND_ROW = 12;
export const DEEP_ROW = 14;

const open = (ch: string) => !tileDef(ch).solid;
const isTerrain = (ch: string) => ch === '#' || ch === '=' || ch === '~';

interface Ctx {
  b: PixBuf; s: TileSource; p: Palette; tx: number; ty: number; x: number; y: number;
  up: boolean; down: boolean; left: boolean; right: boolean;
  ul: boolean; ur: boolean; dl: boolean; dr: boolean;
}

function ctxFor(b: PixBuf, s: TileSource, tx: number, ty: number): Ctx {
  const o = (dx: number, dy: number) => open(s.tile(tx + dx, ty + dy));
  return {
    b, s, p: palette(s.id), tx, ty, x: tx * TILE, y: ty * TILE,
    up: o(0, -1), down: o(0, 1), left: o(-1, 0), right: o(1, 0),
    ul: o(-1, -1), ur: o(1, -1), dl: o(-1, 1), dr: o(1, 1)
  };
}

/** Bevel term for a pixel of a solid tile: + near lit open edges, - near shadowed ones. */
function bevel(c: Ctx, lx: number, ly: number, w = 3): number {
  let v = 0;
  if (c.up && ly < w) v += 0.22 * (1 - ly / w);
  if (c.left && lx < w) v += 0.12 * (1 - lx / w);
  if (c.down && ly > 15 - w) v -= 0.25 * (1 - (15 - ly) / w);
  if (c.right && lx > 15 - w) v -= 0.16 * (1 - (15 - lx) / w);
  return v;
}

/** True for pixels cut away to round outer corners. */
function cornerCut(c: Ctx, lx: number, ly: number, r = 1): boolean {
  if (c.up && c.left && c.ul && lx + ly < r) return true;
  if (c.up && c.right && c.ur && (15 - lx) + ly < r) return true;
  if (c.down && c.left && c.dl && lx + (15 - ly) < r) return true;
  if (c.down && c.right && c.dr && (15 - lx) + (15 - ly) < r) return true;
  return false;
}

/** Dark outline on the open bottom/right, rim light on the open top/left. */
function outline(c: Ctx, lx: number, ly: number, col: RGB, dark: RGB, rim: RGB): RGB {
  if (c.down && ly === 15) return dark;
  if (c.right && lx === 15) return mix(col, dark, 0.6);
  if (c.up && ly === 0) return mix(col, rim, 0.45);
  if (c.left && lx === 0) return mix(col, rim, 0.2);
  return col;
}

// ---------------------------------------------------------------------------
// Back walls behind empty cells.
// ---------------------------------------------------------------------------

export function paintBack(b: PixBuf, s: TileSource, tx: number, ty: number): void {
  const x = tx * TILE, y = ty * TILE;
  if (ty < GROUND_ROW) { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) b.clear(x + i, y + j); return; }
  const p = palette(s.id);
  const sol = (dx: number, dy: number) => !open(s.tile(tx + dx, ty + dy)) ? 1 : 0;
  const n = sol(0, -1), so = sol(0, 1), w = sol(-1, 0), e = sol(1, 0);
  const nw = sol(-1, -1), ne = sol(1, -1), sw = sol(-1, 1), se = sol(1, 1);
  const depth = Math.min(1, Math.max(0, (y - GROUND_ROW * 16) / 200));
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    let v = 0.55 - depth * 0.25;
    if (p.under === 'dungeon') {
      // Large dim masonry blocks.
      const course = Math.floor(wy / 10), off = (course & 1) * 12;
      const bx = (wx + off) % 24, by = wy % 10;
      const tone = hash2(Math.floor((wx + off) / 24), course, 41);
      v += (tone - 0.5) * 0.25 + (fbm(wx, wy, 6, 5) - 0.5) * 0.3;
      if (bx === 0 || by === 0) v -= 0.18;
    } else {
      const strata = Math.sin((wy + vnoise(wx, 0, 30, 9) * 14) / 5) * 0.08;
      v += (fbm(wx, wy, 10, 3) - 0.5) * 0.5 + strata;
      const ridge = Math.abs(vnoise(wx, wy, 14, 21) - 0.5);
      if (ridge < 0.025) v -= 0.3;
    }
    // Ambient occlusion: darken towards solid neighbours (contact shadow).
    let ao = 0;
    const d = (t: number) => Math.max(0, 1 - t / 6);
    if (n) ao = Math.max(ao, d(j) * 1.1);
    if (so) ao = Math.max(ao, d(15 - j) * 0.6);
    if (w) ao = Math.max(ao, d(i) * 0.8);
    if (e) ao = Math.max(ao, d(15 - i) * 0.8);
    if (nw && !n && !w) ao = Math.max(ao, d(Math.max(i, j)) * 0.7);
    if (ne && !n && !e) ao = Math.max(ao, d(Math.max(15 - i, j)) * 0.7);
    if (sw && !so && !w) ao = Math.max(ao, d(Math.max(i, 15 - j)) * 0.4);
    if (se && !so && !e) ao = Math.max(ao, d(Math.max(15 - i, 15 - j)) * 0.4);
    v -= ao * 0.45;
    b.set(wx, wy, ramp(p.back, v, wx, wy));
  }
}

// ---------------------------------------------------------------------------
// Snow, icicles.
// ---------------------------------------------------------------------------

/** Snow cap on top of a tile; drapes over open side edges. `top` is the y of the surface. */
function snowCap(c: Ctx, top: number, x0 = 0, x1 = 16, base = 4): void {
  const { b, p, x } = c;
  const sideL = x0 === 0 && c.left, sideR = x1 === 16 && c.right;
  for (let i = x0; i < x1; i++) {
    const wx = x + i;
    let th = base + Math.round(vnoise(wx, 0, 7, 11) * 3);
    // Drape: thicker and rounded towards open sides.
    if (sideL && i < 3) th += 3 - i;
    if (sideR && i > 12) th += i - 12;
    for (let j = 0; j < th; j++) {
      const wy = top + j;
      let v = 0.92 - (j / th) * 0.45;
      if (j === 0) v = 1;
      if (j === th - 1) v = 0.38;
      if (sideL && i === 0 && j > 1) v -= 0.2;
      if (sideR && i === 15) v -= 0.35;
      v += (vnoise(wx, wy, 3, 17) - 0.5) * 0.18;
      let col = ramp(p.snow, v, wx, wy);
      if (j <= 1 && hash2(wx, wy, 23) > 0.94) col = 0xffffff;
      b.set(wx, wy, col);
    }
    // Shadow cast by the snow onto the material below.
    b.shade(wx, top + th, 0.62);
    b.shade(wx, top + th + 1, 0.85);
    // Small lumps rising above the surface.
    if (vnoise(wx, 3, 5, 29) > 0.62) b.set(wx, top - 1, ramp(p.snow, 0.9, wx, top - 1));
  }
  // Overhang spilling into open neighbours.
  if (sideL) { b.set(x - 1, top + 1, p.snow[3]); b.set(x - 1, top + 2, p.snow[2]); b.set(x - 1, top, p.snow[4]); }
  if (sideR) { b.set(x + 16, top + 1, p.snow[2]); b.set(x + 16, top + 2, p.snow[1]); b.set(x + 16, top, p.snow[3]); }
}

/** Icicles hanging below y (into the cell beneath). */
function icicles(c: Ctx, y: number, density = 0.72, maxLen = 6): void {
  const { b, p, x } = c;
  for (let i = 1; i < 15; i++) {
    const h = hash2(x + i, y, 31);
    if (h < density) continue;
    if (hash2(x + i - 1, y, 31) >= density) continue; // keep them apart
    const len = 2 + Math.floor(hash2(x + i, y, 37) * (maxLen - 1));
    for (let j = 0; j < len; j++) {
      const t = j / len;
      b.set(x + i, y + j, ramp(p.ice, 0.85 - t * 0.5, x + i, y + j, 0.6));
      if (j < len * 0.5) b.set(x + i + 1, y + j, ramp(p.ice, 0.45 - t * 0.3, x + i + 1, y + j, 0.6));
    }
    b.set(x + i, y + len, 0xffffff);
  }
}

// ---------------------------------------------------------------------------
// Terrain.
// ---------------------------------------------------------------------------

function solidAbove(c: Ctx): number {
  let n = 0;
  for (let k = 1; k <= 3; k++) { if (open(c.s.tile(c.tx, c.ty - k))) break; n++; }
  return n;
}

function paintEarth(c: Ctx): void {
  const { b, p, x, y } = c;
  const above = solidAbove(c);
  const roots = p.under === 'roots';
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    if (cornerCut(c, i, j, 2)) continue;
    const sy = wy + (vnoise(wx, 0, 24, 3) - 0.5) * 7;
    const band = Math.floor(sy / 5);
    let v = 0.55 + (hash2(band, 0, 5) - 0.5) * 0.28;
    v += (fbm(wx, wy, 8, 1) - 0.5) * 0.42;
    v -= Math.min(1, (above * 16 + j) / 40) * 0.28;
    v += bevel(c, i, j, 4);
    let col = ramp(p.earth, v, wx, wy);
    // Pebbles: small rounded stones with a lit top-left.
    const cx = Math.floor(wx / 6), cy = Math.floor(wy / 5);
    const ph = hash2(cx, cy, 7);
    if (ph > 0.86) {
      const px = cx * 6 + 1 + Math.floor(hash2(cx, cy, 8) * 3), py = cy * 5 + 1 + Math.floor(hash2(cx, cy, 9) * 2);
      const dx = wx - px, dy = wy - py;
      if (dx >= 0 && dx < 3 && dy >= 0 && dy < 2 && !(dx === 2 && dy === 1)) {
        const pv = 0.55 + (dx === 0 && dy === 0 ? 0.3 : 0) - (dy === 1 ? 0.15 : 0) + (ph - 0.9);
        col = ramp(hash2(cx, cy, 10) > 0.5 ? p.brick : p.earth, hash2(cx, cy, 10) > 0.5 ? pv - 0.1 : pv + 0.3, wx, wy, 0.4);
      } else if (dx >= 0 && dx < 3 && dy === 2) col = scale(col, 0.7);
    }
    b.set(wx, wy, outline(c, i, j, col, p.earth[0], p.earth[5]));
  }
  // Roots: thin dark tendrils wandering down from the surface.
  if (roots && above <= 1) {
    const n = 1 + Math.floor(hash2(c.tx, c.ty, 51) * 2);
    for (let k = 0; k < n; k++) {
      let rx = x + 2 + Math.floor(hash2(c.tx, c.ty, 52 + k) * 12), ry = y + (above ? 0 : 6);
      const dir = hash2(c.tx, c.ty, 60 + k) > 0.5 ? 1 : -1;
      const len = 5 + Math.floor(hash2(c.tx, c.ty, 70 + k) * 8);
      for (let s = 0; s < len; s++) {
        if (rx < x || rx > x + 15 || ry > y + 15) break;
        b.set(rx, ry, 0x24140c); b.set(rx, ry - 1, mix(0x24140c, p.earth[3], 0.5));
        ry++;
        if (hash2(rx, ry, 77) > 0.55) rx += dir;
      }
    }
  }
  if (c.up) topFinish(c);
  else if (c.p.floor === 'snow' && c.down && c.ty < GROUND_ROW) icicles(c, y + 16);
}

/** What sits on an exposed top surface: snow outdoors, flagstones indoors. */
function topFinish(c: Ctx): void {
  if (c.s.indoor(c.tx, c.ty) || c.p.floor === 'flag' && c.ty >= DEEP_ROW) { flagstone(c); return; }
  if (c.ty >= DEEP_ROW) { tunnelFloor(c); return; }
  snowCap(c, c.y);
}

function flagstone(c: Ctx): void {
  const { b, p, x, y } = c;
  for (let i = 0; i < 16; i++) {
    const wx = x + i;
    const slab = Math.floor((wx + 5) / 13);
    const tone = hash2(slab, c.ty, 91);
    for (let j = 0; j < 4; j++) {
      const wy = y + j;
      let v = 0.62 + (tone - 0.5) * 0.25 - j * 0.09 + (vnoise(wx, wy, 3, 93) - 0.5) * 0.15;
      if (j === 0) v += 0.25;
      let col = ramp(p.brick, v, wx, wy);
      if ((wx + 5) % 13 === 0) col = p.mortar;
      if (j === 3) col = p.mortar;
      if (j === 0) col = mix(col, p.rim, 0.25);
      b.set(wx, wy, col);
    }
  }
}

function tunnelFloor(c: Ctx): void {
  const { b, p, x, y } = c;
  for (let i = 0; i < 16; i++) {
    const wx = x + i;
    const th = 1 + Math.round(vnoise(wx, y, 6, 97) * 2);
    for (let j = 0; j < th; j++) {
      const top = p.under === 'crystal' ? p.ice : p.rock;
      const v = p.under === 'crystal' ? 0.55 - j * 0.15 : 0.95 - j * 0.2;
      b.set(wx, y + j, ramp(top, v, wx, y + j));
    }
    if (p.under === 'roots' && hash2(wx, y, 99) > 0.86) b.set(wx, y - 1, hash2(wx, y, 98) > 0.5 ? 0x3d6b3a : 0x2a4a2a); // moss tufts
  }
}

function paintBrick(c: Ctx): void {
  const { b, p, x, y } = c;
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    if (cornerCut(c, i, j, 1)) continue;
    const course = Math.floor(wy / 8);
    const L = 12 + Math.floor(hash2(course, 0, 3) * 3) * 2;
    const off = Math.floor(hash2(course, 0, 4) * L);
    const bx = (wx + off) % L, by = wy % 8;
    const id = Math.floor((wx + off) / L);
    const tone = hash2(id, course, 5);
    let col: RGB;
    if (bx === 0 || by === 0) col = p.mortar;
    else {
      let v = 0.5 + (tone - 0.5) * 0.34 + (fbm(wx, wy, 4, 6) - 0.5) * 0.3;
      if (by === 1) v += 0.2; else if (by === 7) v -= 0.2;
      if (bx === 1) v += 0.1; else if (bx === L - 1) v -= 0.14;
      v += bevel(c, i, j, 3) * 0.7;
      col = ramp(p.brick, v, wx, wy);
      // Chipped corners and pits.
      if (bx + by <= 2 && hash2(id, course, 8) > 0.6) col = p.mortar;
      else if (hash2(wx, wy, 9) > 0.975) { col = p.mortar; b.set(wx + 1, wy + 1, p.brick[4]); }
      // Hairline crack on some bricks.
      if (tone > 0.88) {
        const cxp = 3 + Math.floor(hash2(id, course, 11) * (L - 6));
        if (bx === cxp + (by >> 1) - 1 && by > 1 && by < 7) col = p.mortar;
      }
    }
    b.set(wx, wy, outline(c, i, j, col, p.mortar, p.brick[5]));
  }
  if (c.up && !c.s.indoor(c.tx, c.ty)) snowCap(c, y, 0, 16, 3);
  if (c.down && c.p.floor === 'snow' && !c.s.indoor(c.tx, c.ty)) icicles(c, y + 16, 0.8, 5);
}

function paintRock(c: Ctx): void {
  const { b, p, x, y, s } = c;
  if (p.under === 'dungeon') { paintDungeon(c); return; }
  const depth = Math.min(1, Math.max(0, (y - DEEP_ROW * 16) / 180));
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    if (cornerCut(c, i, j, 2)) continue;
    const sy = wy * 1.0 + (vnoise(wx, 0, 40, 13) - 0.5) * 10;
    let v = 0.68 - depth * 0.3;
    v += Math.sin(sy / 6) * 0.07 + (hash2(Math.floor(sy / 6), 0, 14) - 0.5) * 0.12;
    v += (fbm(wx, wy * 1.4, 11, 15) - 0.5) * 0.45;
    const ridge = Math.abs(vnoise(wx, wy, 13, 16) - 0.5);
    if (ridge < 0.02) v -= 0.22; else if (ridge < 0.04) v += 0.06;
    v += bevel(c, i, j, 4);
    b.set(wx, wy, outline(c, i, j, ramp(p.rock, v, wx, wy), p.rock[0], p.rock[5]));
  }
  const interior = !c.up && !c.down && !c.left && !c.right;
  const h = hash2(c.tx, c.ty, 17);
  if (p.under === 'roots' && interior && h > 0.9 && c.ty > DEEP_ROW) fossil(b, x, y, hash2(c.tx, c.ty, 18));
  if (p.under === 'crystal' && h > 0.82) crystalVein(b, x, y, c.tx, c.ty);
  if (c.ty === 0 && s.id === '2') { /* cave ceiling: no finish */ }
  if (c.up && c.ty >= GROUND_ROW) topFinish(c);
}

function fossil(b: PixBuf, x: number, y: number, h: number): void {
  const bone = [0x6b5f50, 0x9a8c76, 0xc8bba0];
  const ox = x + 3 + Math.floor(h * 5), oy = y + 4;
  if (h < 0.5) {
    // Ammonite spiral.
    const pts = [[2, 0], [3, 0], [4, 1], [4, 2], [4, 3], [3, 4], [2, 4], [1, 4], [0, 3], [0, 2], [1, 1], [2, 1], [3, 2], [2, 3], [1, 2]];
    pts.forEach(([px, py], k) => b.set(ox + px, oy + py, bone[k < 6 ? 2 : k < 11 ? 1 : 0]));
  } else {
    // Little fish skeleton.
    for (let i = 0; i < 7; i++) b.set(ox + i, oy + 2, bone[1]);
    for (let i = 1; i < 6; i += 2) { b.set(ox + i, oy + 1, bone[0]); b.set(ox + i, oy + 3, bone[0]); }
    b.set(ox + 7, oy + 1, bone[2]); b.set(ox + 7, oy + 3, bone[2]); b.set(ox + 8, oy + 2, bone[2]);
    b.set(ox - 1, oy + 1, bone[1]); b.set(ox - 1, oy + 3, bone[1]);
  }
}

function crystalVein(b: PixBuf, x: number, y: number, tx: number, ty: number): void {
  const n = 2 + Math.floor(hash2(tx, ty, 19) * 3);
  for (let k = 0; k < n; k++) {
    const cx = x + 2 + Math.floor(hash2(tx, ty, 20 + k) * 12), cy = y + 2 + Math.floor(hash2(tx, ty, 30 + k) * 12);
    const violet = hash2(tx, ty, 40 + k) > 0.6;
    const hi = violet ? 0xd9c8ff : 0xbff4ff, mid = violet ? 0x9d7bff : 0x5fc3f0, lo = violet ? 0x4a2f8a : 0x1f5f95;
    b.set(cx, cy, hi); b.set(cx + 1, cy, mid); b.set(cx, cy + 1, mid); b.set(cx + 1, cy + 1, lo);
    if (k === 0) { b.set(cx, cy - 1, hi); b.set(cx - 1, cy + 1, lo); }
  }
}

function paintDungeon(c: Ctx): void {
  const { b, p, x, y } = c;
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    if (cornerCut(c, i, j, 1)) continue;
    const course = Math.floor(wy / 8), off = (course & 1) * 10;
    const bx = (wx + off) % 20, by = wy % 8;
    const id = Math.floor((wx + off) / 20);
    let col: RGB;
    if (bx === 0 || by === 0) col = p.mortar;
    else {
      let v = 0.58 + (hash2(id, course, 61) - 0.5) * 0.3 + (fbm(wx, wy, 5, 62) - 0.5) * 0.35;
      if (by === 1) v += 0.15; else if (by === 7) v -= 0.18;
      // Damp streaks running down the stones.
      if (hash2(wx, 0, 63) > 0.85) v -= 0.15 * vnoise(wx, wy, 6, 64);
      v += bevel(c, i, j, 3);
      col = ramp(p.rock, v, wx, wy);
      if (hash2(wx, wy, 65) > 0.985) col = 0x2e3a28; // moss speck
    }
    b.set(wx, wy, outline(c, i, j, col, p.mortar, p.rock[5]));
  }
  if (c.up) topFinish(c);
}

function paintIceFloor(c: Ctx): void {
  const { b, p, x, y } = c;
  const above = solidAbove(c);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    if (cornerCut(c, i, j, 2)) continue;
    let v = 0.62 - Math.min(1, (above * 16 + j) / 22) * 0.38;
    v += (fbm(wx, wy, 9, 71) - 0.5) * 0.3;
    if (((wx + wy * 2) % 13 + 13) % 13 < 2 && vnoise(wx, wy, 8, 72) > 0.45) v += 0.16; // diagonal sheen
    const crack = Math.abs(vnoise(wx * 1.3, wy, 10, 73) - 0.5);
    if (crack < 0.012) v += 0.14; else if (crack < 0.03) v -= 0.1;
    v += bevel(c, i, j, 3);
    let col = ramp(p.ice, v, wx, wy, 0.9);
    if (c.up && j === 0) col = 0xffffff;
    else if (c.up && j === 1) col = p.ice[5];
    else if (c.down && j === 15) col = p.ice[0];
    if (hash2(wx, wy, 74) > 0.992) col = 0xffffff;
    b.set(wx, wy, col);
  }
  // Glint stars on the surface.
  if (c.up && hash2(c.tx, c.ty, 75) > 0.6) {
    const gx = x + 2 + Math.floor(hash2(c.tx, c.ty, 76) * 12), gy = y + 3;
    b.set(gx, gy, 0xffffff); b.set(gx - 1, gy, p.ice[5]); b.set(gx + 1, gy, p.ice[5]); b.set(gx, gy - 1, p.ice[5]); b.set(gx, gy + 1, p.ice[5]);
  }
  if (c.down && c.ty < GROUND_ROW) icicles(c, y + 16, 0.6, 8);
}

// ---------------------------------------------------------------------------
// Breakables and props.
// ---------------------------------------------------------------------------

/** Generic bevelled block body: v gradient from top-left to bottom-right. */
function blockShade(i: number, j: number): number {
  let v = 0.58 - (i + j) / 30 * 0.3;
  if (i === 0 || j === 0) v = 0.95;
  else if (i === 1 || j === 1) v += 0.15;
  if (i === 15 || j === 15) v = 0.02;
  else if (i === 14 || j === 14) v -= 0.18;
  return v;
}

function paintIceBlock(c: Ctx): void {
  const { b, p, x, y } = c;
  const h = hash2(c.tx, c.ty, 81);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    let v = blockShade(i, j);
    if (i > 1 && j > 1 && i < 14 && j < 14) {
      // Translucent core: darker, cloudy centre with lighter frost near the rim.
      const dc = Math.hypot(i - 8, j - 8) / 8;
      v = 0.35 + dc * 0.3 + (fbm(wx, wy, 5, 82) - 0.5) * 0.3 - (i + j) / 60;
      if (((i - j + 32) % 9) === 0 && i + j < 18) v += 0.25; // inner sheen streak
    }
    let col = ramp(p.ice, v, wx, wy);
    if (i === 15 || j === 15) col = 0x123458;
    b.set(wx, wy, col);
  }
  // Inner crack: jagged line from a random edge point.
  let cx = 3 + Math.floor(h * 10), cy = 2;
  for (let k = 0; k < 10; k++) {
    b.set(x + cx, y + cy, 0xe8faff); b.set(x + cx + 1, y + cy, p.ice[1]);
    cy++; cx += hash2(c.tx, k, 83) > 0.5 ? 1 : -1;
    if (cx < 2 || cx > 12 || cy > 13) break;
  }
  // Glint.
  b.set(x + 4, y + 3, 0xffffff); b.set(x + 3, y + 3, p.ice[5]); b.set(x + 5, y + 3, p.ice[5]); b.set(x + 4, y + 2, p.ice[5]); b.set(x + 4, y + 4, p.ice[5]);
}

const CANDY_R: RGB[] = [0x5a0c1c, 0x8e1328, 0xc0223a, 0xe2445a, 0xf27886, 0xffb0b8];
const CANDY_W: RGB[] = [0x8a8ea8, 0xb4bad0, 0xd8deee, 0xf2f6ff, 0xffffff, 0xffffff];

function paintCandy(c: Ctx): void {
  const { b, x, y } = c;
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    const stripe = (((i + j + c.ty * 2) >> 2) & 1) === 0;
    let v = blockShade(i, j) + (vnoise(wx, wy, 4, 84) - 0.5) * 0.12;
    let col = ramp(stripe ? CANDY_R : CANDY_W, v, wx, wy);
    if (i === 15 || j === 15) col = 0x3a0c18;
    b.set(wx, wy, col);
  }
  // Glossy streak.
  for (let k = 0; k < 4; k++) b.set(x + 3 + k, y + 2, 0xffffff);
  b.set(x + 2, y + 3, 0xffffff); b.set(x + 2, y + 4, 0xffe0e4);
  // Cracks: a jagged fissure with a lit lower edge.
  const h = hash2(c.tx, c.ty, 85);
  let cx = 5 + Math.floor(h * 5), cy = 1;
  while (cy < 15) {
    b.set(x + cx, y + cy, 0x2a0810); b.set(x + cx + 1, y + cy, 0xffd0d6);
    if (hash2(cx, cy, Math.floor(h * 99)) > 0.6 && cy > 4 && cy < 12) { b.set(x + cx - 1, y + cy + 1, 0x2a0810); b.set(x + cx - 2, y + cy + 2, 0x2a0810); }
    cy++; cx += hash2(c.tx + cy, c.ty, 86) > 0.5 ? 1 : -1;
    cx = Math.max(2, Math.min(13, cx));
  }
}

const FONT: Record<string, string[]> = {
  v: ['101', '101', '101', '101', '010'],
  '7': ['111', '001', '010', '010', '010']
};

function paintModule(c: Ctx): void {
  const { b, x, y } = c;
  const M: RGB[] = [0x22242e, 0x3a3e4c, 0x575c6e, 0x767c90, 0x9aa0b2, 0xc4c8d6];
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    let v = blockShade(i, j) * 0.9 + 0.04 + (vnoise(wx, wy, 3, 87) - 0.5) * 0.1;
    if (i >= 3 && i <= 12 && j >= 3 && j <= 12) v -= 0.08; // inset panel
    if ((i === 3 || j === 3) && i >= 3 && j >= 3 && i <= 12 && j <= 12) v -= 0.25;
    if ((i === 12 || j === 12) && i >= 3 && j >= 3 && i <= 12 && j <= 12) v += 0.2;
    let col = ramp(M, v, wx, wy, 0.6);
    if (i === 15 || j === 15) col = 0x121318;
    b.set(wx, wy, col);
  }
  // Rivets.
  for (const [rx, ry] of [[1, 1], [13, 1], [1, 13], [13, 13]]) {
    b.set(x + rx, y + ry, M[5]); b.set(x + rx + 1, y + ry, M[3]); b.set(x + rx, y + ry + 1, M[3]); b.set(x + rx + 1, y + ry + 1, M[0]);
    // Rust drip.
    if (hash2(c.tx + rx, c.ty + ry, 88) > 0.55) for (let k = 2; k < 5; k++) b.blend(x + rx, y + ry + k, 0x8a4a22, 0.5 - k * 0.08);
  }
  // Label plate with "v7".
  b.rect(x + 4, y + 5, 9, 7, 0xd6d0b8); b.rect(x + 4, y + 11, 9, 1, 0x8a8470); b.rect(x + 12, y + 5, 1, 7, 0x8a8470);
  const draw = (ch: string, ox: number) => FONT[ch].forEach((row, r) => [...row].forEach((bit, k) => { if (bit === '1') b.set(x + ox + k, y + 6 + r, 0x2a2c3a); }));
  draw('v', 5); draw('7', 9);
  // Vent slits.
  for (let k = 0; k < 3; k++) b.rect(x + 4 + k * 3, y + 13, 2, 1, 0x101116);
  // Scratches.
  b.line(x + 10, y + 2, x + 12, y + 3, 0xb0b6c6, 0.6);
}

export const FIRE: RGB[] = [0x1a0602, 0x4a0e04, 0x8a1c06, 0xc83a0a, 0xff6a00, 0xff9a1f, 0xffd447, 0xfff6c0];

/** Firewall frame `f` (0..7) painted into a 16x16 area at (x, y). */
export function paintFireFrame(b: PixBuf, x: number, y: number, f: number, seed: number): void {
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const n = vnoise(i, j + f * 2, 4, seed, 4, 4) * 0.65 + vnoise(i, j + f * 4, 2, seed + 1, 8, 8) * 0.35;
    let v = n * 0.75 + (j / 15) * 0.55 - 0.1;
    // Grate bars over the fire.
    const bar = i % 5 === 0 || j === 0 || j === 15;
    if (bar) { b.set(x + i, y + j, j === 0 ? 0x6a4a3a : (i % 5 === 0 && j % 5 === 2) ? 0x8a6a50 : 0x2a1a14); continue; }
    b.set(x + i, y + j, ramp(FIRE, v, i + f, j));
  }
}

function paintGate(c: Ctx): void {
  const { b, x, y, s } = c;
  const topEnd = s.tile(c.tx, c.ty - 1) !== 'Y', botEnd = s.tile(c.tx, c.ty + 1) !== 'Y';
  const BR: RGB[] = [0x4a3008, 0x7a5410, 0xb07800, 0xe0a820, 0xffd447, 0xfff0a0];
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) b.set(x + i, y + j, ramp([0x0c0804, 0x1a1208, 0x2a1e10], 0.4 + (vnoise(x + i, y + j, 4, 89) - 0.5), x + i, y + j));
  for (let k = 0; k < 4; k++) {
    const bx = x + 1 + k * 4;
    for (let j = 0; j < 16; j++) {
      if (topEnd && j < 2) continue;
      const shade = [0.95, 0.65, 0.35];
      for (let i = 0; i < 3; i++) b.set(bx + i, y + j, ramp(BR, shade[i] - (j / 60), bx + i, y + j, 0.5));
    }
    if (topEnd) { b.set(bx + 1, y, BR[5]); b.set(bx, y + 1, BR[4]); b.set(bx + 1, y + 1, BR[3]); b.set(bx + 2, y + 1, BR[2]); }
  }
  // Iron crossbar with rivets.
  const cyy = botEnd ? y + 10 : y + 4;
  b.rect(x, cyy, 16, 3, 0x3a3a46); b.rect(x, cyy, 16, 1, 0x6a6a7a); b.rect(x, cyy + 2, 16, 1, 0x1a1a22);
  for (let k = 2; k < 16; k += 4) b.set(x + k, cyy + 1, 0x9a9aaa);
  if (botEnd) { b.rect(x, y + 15, 16, 1, 0x1a1a22); }
}

const WOOD: RGB[] = [0x241408, 0x3e2410, 0x5c3a1e, 0x7e5430, 0xa07044, 0xc08e5e];

function paintDrawbridge(c: Ctx): void {
  const { b, x, y, s } = c;
  const top = s.tile(c.tx, c.ty - 1) !== 'R', bot = s.tile(c.tx, c.ty + 1) !== 'R';
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    const plank = Math.floor(i / 4 + 0.0001), pi = i % 4;
    let v = 0.5 + (hash2(plank, c.tx, 90) - 0.5) * 0.2 + (vnoise(wx * 3, wy * 0.4, 4, 91 + plank) - 0.5) * 0.35;
    if (pi === 0) v = 0.05; else if (pi === 1) v += 0.15; else if (pi === 3) v -= 0.12;
    if (hash2(wx, Math.floor(wy / 3), 92) > 0.93) v -= 0.2; // grain streak
    if (top && j === 0) v = 0.9;
    if (bot && j === 15) v = 0;
    b.set(wx, wy, ramp(WOOD, v, wx, wy));
  }
  // Iron band with rivets.
  const by = y + 6;
  b.rect(x, by, 16, 4, 0x3a3a46); b.rect(x, by, 16, 1, 0x7a7a8a); b.rect(x, by + 3, 16, 1, 0x16161c);
  for (let k = 2; k < 16; k += 4) { b.set(x + k, by + 1, 0xb0b0c0); b.set(x + k, by + 2, 0x24242c); }
  // Knot.
  const kx = x + 2 + Math.floor(hash2(c.tx, c.ty, 93) * 11), ky = y + 12;
  b.set(kx, ky, WOOD[0]); b.set(kx + 1, ky, WOOD[1]); b.set(kx, ky - 1, WOOD[4]);
}

function paintLedge(c: Ctx): void {
  const { b, x, y, s } = c;
  const L = s.tile(c.tx - 1, c.ty) !== '-', R = s.tile(c.tx + 1, c.ty) !== '-';
  for (let i = 0; i < 16; i++) {
    const wx = x + i;
    if ((L && i === 0) || (R && i === 15)) { for (let j = 1; j < 5; j++) b.set(wx, y + j, WOOD[1]); continue; }
    const joint = (wx % 16) === 7;
    for (let j = 0; j < 6; j++) {
      const wy = y + j;
      let v = j === 0 ? 0.95 : j === 1 ? 0.7 : j === 5 ? 0.05 : 0.48 - j * 0.04;
      v += (vnoise(wx * 0.5, wy * 4, 3, 94) - 0.5) * 0.3;
      let col = ramp(WOOD, v, wx, wy);
      if (joint && j > 0) col = WOOD[0];
      b.set(wx, wy, col);
    }
    if ((wx % 16) === 9 || (wx % 16) === 5) b.set(wx, y + 2, 0x9a9aa8); // nails
  }
  // Support brackets at the ends.
  if (L) for (let k = 0; k < 6; k++) { b.set(x + 1 + k, y + 6 + (5 - k), WOOD[2]); b.set(x + 2 + k, y + 6 + (5 - k), WOOD[1]); }
  if (R) for (let k = 0; k < 6; k++) { b.set(x + 14 - k, y + 6 + (5 - k), WOOD[2]); b.set(x + 13 - k, y + 6 + (5 - k), WOOD[1]); }
  if (!c.s.indoor(c.tx, c.ty) && c.ty < GROUND_ROW) {
    snowCap({ ...c, left: L, right: R }, y - 1, 0, 16, 2);
    icicles(c, y + 6, 0.8, 4);
  }
}

const COOKIE: RGB[] = [0x4a2810, 0x7a4622, 0xa86a38, 0xcf9258, 0xe8b47a, 0xf6d4a4];

function paintCookie(c: Ctx): void {
  const { b, x, y, s } = c;
  const L = s.tile(c.tx - 1, c.ty) !== 'c', R = s.tile(c.tx + 1, c.ty) !== 'c';
  for (let j = 0; j < 7; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    // Rounded ends.
    if (L && ((j === 0 || j === 6) && i < 2 || (j === 1 || j === 5) && i < 1)) continue;
    if (R && ((j === 0 || j === 6) && i > 13 || (j === 1 || j === 5) && i > 14)) continue;
    let v = j === 0 ? 0.92 : j === 6 ? 0.08 : 0.62 - j * 0.07;
    v += (fbm(wx, wy, 3, 95) - 0.5) * 0.35;
    let col = ramp(COOKIE, v, wx, wy);
    const h = hash2(wx, wy, 96);
    if (j > 1 && j < 6 && h > 0.9) { col = 0x2a1408; b.set(wx + 1, wy, 0x4a2a14); } // chocolate chip
    if (j === 1 && h > 0.6 && !(L && i < 2) && !(R && i > 13)) col = 0xfff4ea; // icing drizzle
    b.set(wx, wy, col);
  }
  // Crack.
  const cx = x + 4 + Math.floor(hash2(c.tx, c.ty, 97) * 8);
  b.set(cx, y + 1, COOKIE[0]); b.set(cx, y + 2, COOKIE[0]); b.set(cx + 1, y + 3, COOKIE[0]); b.set(cx + 1, y + 4, COOKIE[0]);
  // Crumbs below.
  for (let k = 0; k < 3; k++) if (hash2(c.tx, k, 98) > 0.4) b.set(x + 2 + Math.floor(hash2(c.tx, k, 99) * 12), y + 8 + k, COOKIE[2 + (k & 1)]);
}

export const BAUBLES: RGB[][] = [[0x8e1328, 0xd8283c, 0xff8a96], [0x9a6a10, 0xe0a820, 0xfff0a0], [0x1f4a9a, 0x3f7ae0, 0xb0d0ff], [0x5a2a8a, 0x9d5ad8, 0xe0c0ff]];

function paintLadder(c: Ctx): void {
  const { b, x, y } = c;
  const G: RGB[] = [0x0a2614, 0x123f22, 0x1b6b38, 0x2fa84f, 0x6ad888];
  // Rungs (behind the garlands).
  for (const ry of [4, 12]) {
    for (let i = 3; i < 13; i++) { b.set(x + i, y + ry, WOOD[4]); b.set(x + i, y + ry + 1, WOOD[1]); }
  }
  // Two tinsel garland rails with ragged needles.
  for (const rx of [3, 11]) {
    for (let j = 0; j < 16; j++) {
      const wy = y + j;
      const sway = Math.round(Math.sin((wy + rx * 3) / 3) * 0.6);
      for (let i = -1; i <= 2; i++) {
        const wx = x + rx + i + sway;
        const h = hash2(wx, wy, 101);
        if ((i === -1 || i === 2) && h < 0.55) continue;
        const v = (i === -1 ? 0.65 : i === 0 ? 0.75 : i === 1 ? 0.45 : 0.2) + (h - 0.5) * 0.5;
        b.set(wx, wy, ramp(G, v, wx, wy, 0.5));
      }
    }
  }
  // A bauble hanging from one rail.
  const h = hash2(c.tx, c.ty, 102);
  const bc = BAUBLES[Math.floor(h * 4)];
  const bx = x + (h > 0.5 ? 5 : 8), by = y + 7;
  b.set(bx + 1, by - 1, 0xc0c0c8);
  b.rect(bx, by, 3, 3, bc[1]); b.set(bx, by, bc[2]); b.set(bx + 2, by + 2, bc[0]); b.set(bx + 2, by, bc[1]); b.set(bx, by + 2, bc[0]);
  b.set(bx - 1, by + 1, bc[0]); b.set(bx + 3, by + 1, bc[0]); b.set(bx + 1, by + 3, bc[0]);
  // Dim fairy-light bulbs (twinkle is drawn per frame).
  for (const [lx, ly] of ladderBulbs(c.tx, c.ty)) b.set(x + lx, y + ly, 0x5a4a30);
}

/** Fairy-light bulb positions inside a ladder tile. */
export function ladderBulbs(tx: number, ty: number): [number, number][] {
  const o = Math.floor(hash2(tx, ty, 103) * 4);
  return [[3 + Math.round(Math.sin((ty * 16 + 2 + o + 9) / 3) * 0.6), 2 + o], [12 + Math.round(Math.sin((ty * 16 + 10 - o + 33) / 3) * 0.6), 10 - o]];
}

function paintSpikes(c: Ctx): void {
  const { b, p, x, y } = c;
  const hs = [9, 13, 8, 11];
  for (let k = 0; k < 4; k++) {
    const bx = x + k * 4, h = hs[(k + c.tx) % 4] - Math.floor(hash2(c.tx, k, 104) * 2);
    for (let j = 0; j < h; j++) {
      const wy = y + 15 - j, t = j / h;
      const half = Math.max(0, Math.round(2 * (1 - t)));
      for (let i = -half; i <= half - 1 + (half === 0 ? 1 : 0); i++) {
        const v = i < 0 ? 0.88 - t * 0.1 : 0.42 - t * 0.1;
        b.set(bx + 2 + i, wy, ramp(p.ice, v, bx + 2 + i, wy, 0.4));
      }
      if (half > 0) { b.set(bx + 2 - half - 1, wy, 0x1f3a5a); b.set(bx + 2 + half, wy, 0x1f3a5a); }
    }
    b.set(bx + 2, y + 15 - h, 0xffffff);
    b.set(bx + 2, y + 14 - h, 0x1f3a5a);
  }
  // Frost mound at the base.
  for (let i = 0; i < 16; i++) { b.set(x + i, y + 15, p.snow[3]); if (hash2(x + i, y, 105) > 0.5) b.set(x + i, y + 14, p.snow[4]); }
}

const PRESENT: RGB[] = [0x6a2604, 0xa4460c, 0xd86614, 0xff8a1f, 0xffb468, 0xffe0b8];
const RIBBON: RGB[] = [0x5a0818, 0x9a1428, 0xd8283c, 0xff6a7a];

function paintSpring(c: Ctx): void {
  const { b, x, y } = c;
  for (let j = 3; j < 16; j++) for (let i = 1; i < 15; i++) {
    const wx = x + i, wy = y + j;
    let v = 0.62 - (i + j) / 40 * 0.4;
    if (i === 1 || j === 3) v = 0.9; if (i === 14 || j === 15) v = 0.05;
    if (j === 6) v -= 0.3; // lid seam
    if (j < 6 && (i === 1 || i === 14)) v -= 0.05;
    let col = ramp(PRESENT, v, wx, wy, 0.7);
    // Polka dots.
    if (((i + 2) % 5 === 0) && ((j + (i % 2) * 2) % 4 === 0) && j > 6) col = PRESENT[5];
    const rib = i === 7 || i === 8 || j === 9 || j === 10;
    if (rib) col = ramp(RIBBON, i === 7 || j === 9 ? 0.75 : 0.4, wx, wy, 0);
    b.set(wx, wy, col);
  }
  // Lid overhang.
  b.rect(x, y + 3, 16, 1, PRESENT[4]); b.rect(x, y + 5, 16, 1, PRESENT[1]); b.set(x, y + 4, PRESENT[3]); b.set(x + 15, y + 4, PRESENT[1]);
  // Bow.
  const bow: [number, number, number][] = [[4, 1, 2], [5, 0, 3], [6, 1, 2], [5, 2, 1], [9, 1, 2], [10, 0, 3], [11, 1, 2], [10, 2, 1], [7, 2, 3], [8, 2, 2], [6, 2, 1], [9, 2, 1]];
  for (const [bx, by, k] of bow) b.set(x + bx, y + by, RIBBON[k]);
  // Shine.
  b.set(x + 3, y + 7, 0xffffff); b.set(x + 3, y + 8, PRESENT[5]); b.set(x + 4, y + 7, PRESENT[5]);
}

const WATER: RGB[] = [0x06122c, 0x0b1f48, 0x12306a, 0x1a4488, 0x245aa4, 0x3274c0, 0x5a9ade];

function paintWater(c: Ctx): void {
  const { b, x, y, s } = c;
  let above = 0;
  for (let k = 1; k <= 4; k++) { if (!tileDef(s.tile(c.tx, c.ty - k)).water) break; above++; }
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const wx = x + i, wy = y + j;
    const d = above * 16 + j;
    let v = 0.78 - Math.min(1, d / 56) * 0.7 + (vnoise(wx, wy, 9, 106) - 0.5) * 0.15;
    // Caustic ripples.
    const r = Math.abs(vnoise(wx, wy * 1.5, 7, 107) - 0.5);
    if (r < 0.03 && d < 40) v += 0.14;
    b.blend(wx, wy, ramp(WATER, v, wx, wy), 0.86);
  }
  if (!above) for (let i = 0; i < 16; i++) { b.set(x + i, y, 0xbfe0ff); b.blend(x + i, y + 1, 0x8ac4f4, 0.8); }
}

function paintLift(c: Ctx): void {
  const { b, x, y } = c;
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const edge = Math.min(i, 15 - i);
    const a = edge < 3 ? 0.05 + edge * 0.03 : 0.14;
    if (bayer(x + i, y + j) < 0.7) b.blend(x + i, y + j, 0xa0dcff, a);
  }
}

function paintOutline(c: Ctx): void {
  const { b, x, y } = c;
  const col = 0x00e5c0;
  for (let k = 0; k < 16; k++) {
    const on = ((k >> 1) & 1) === 0;
    if (on) { b.blend(x + k, y, col, 0.75); b.blend(x + k, y + 15, col, 0.75); b.blend(x, y + k, col, 0.75); b.blend(x + 15, y + k, col, 0.75); }
  }
  for (const [cx, cy, dx, dy] of [[0, 0, 1, 1], [15, 0, -1, 1], [0, 15, 1, -1], [15, 15, -1, -1]]) {
    b.set(x + cx, y + cy, 0x7ffff0); b.set(x + cx + dx, y + cy, 0x7ffff0); b.set(x + cx, y + cy + dy, 0x7ffff0);
  }
  for (let j = 2; j < 14; j++) for (let i = 2; i < 14; i++) if (((i + j) & 3) === 0 && bayer(i, j) < 0.25) b.blend(x + i, y + j, col, 0.18);
}

function paintZapperPole(c: Ctx): void {
  const { b, x, y, s } = c;
  const top = s.tile(c.tx, c.ty - 1) !== 'e', bot = s.tile(c.tx, c.ty + 1) !== 'e';
  for (let j = 0; j < 16; j++) { b.set(x + 7, y + j, 0x6a6a7e); b.set(x + 8, y + j, 0x34343f); }
  for (const iy of [3, 11]) {
    b.rect(x + 5, y + iy, 6, 2, 0xd0d4e4); b.rect(x + 5, y + iy + 1, 6, 1, 0x8a8ea8); b.set(x + 10, y + iy, 0xa0a4b8);
  }
  if (top) { b.rect(x + 5, y, 6, 2, 0x4a4a5a); b.rect(x + 5, y, 6, 1, 0x7a7a8e); }
  if (bot) { b.rect(x + 4, y + 14, 8, 2, 0x4a4a5a); b.rect(x + 4, y + 14, 8, 1, 0x7a7a8e); }
}

// ---------------------------------------------------------------------------

/** Paint the tile at (tx, ty) (on top of whatever background is already there). */
export function paintTileArt(b: PixBuf, s: TileSource, tx: number, ty: number): void {
  const ch = s.tile(tx, ty);
  if (ch === '.' || ch === 'S') return;
  const c = ctxFor(b, s, tx, ty);
  switch (ch) {
    case '#': paintEarth(c); break;
    case '=': if (ty >= DEEP_ROW || (s.id === '2' && ty === 0)) paintRock(c); else paintBrick(c); break;
    case '~': paintIceFloor(c); break;
    case 'I': paintIceBlock(c); break;
    case 'C': paintCandy(c); break;
    case 'D': paintModule(c); break;
    case '!': paintFireFrame(b, c.x, c.y, 0, tx * 7 + ty); break;
    case 'Y': paintGate(c); break;
    case 'R': paintDrawbridge(c); break;
    case '-': paintLedge(c); break;
    case 'c': paintCookie(c); break;
    case 'L': paintLadder(c); break;
    case '^': paintSpikes(c); break;
    case 'T': paintSpring(c); break;
    case 'W': paintWater(c); break;
    case 'w': paintLift(c); break;
    case 'U': paintOutline(c); break;
    case 'e': paintZapperPole(c); break;
  }
}

export { isTerrain };
