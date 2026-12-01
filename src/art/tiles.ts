// Tile art at 2x (32 layer px per tile). Every function paints one cell into a
// Bitmap that may cover only part of the level; pixels outside it are clipped,
// so a region repaint produces exactly the same pixels as a full paint.
//
// Depth hierarchy:
//   - foreground terrain and interactive tiles: widest ramps, 2 px dark outline
//     on exposed edges, bright rim / snow on standable tops;
//   - back walls (underground and inside buildings): narrow dark ramps, no
//     outlines, ambient occlusion where they meet solid tiles;
//   - open sky cells stay transparent so the parallax background shows.
import { Bitmap, type RGB, ramp, mix, scale, hash2, vnoise, fbm, cellular, bayer } from './bitmap';
import { ACC, type Palette } from './palette';
import { tileDef } from '../world/tiles';

/** Layer pixels per tile. */
export const T = 32;
/** First underground row (tile units). */
export const UNDER_ROW = 14;

/** Back-wall kind of a cell, fixed from the level's original layout. */
export const Back = { Sky: 0, Under: 1, Inside: 2, Hall: 3 } as const;
export type Back = 0 | 1 | 2 | 3;

export interface TileSource {
  readonly id: string;
  readonly pal: Palette;
  tile(tx: number, ty: number): string;
  backKind(tx: number, ty: number): Back;
  /** Per-cell texture samples (they never depend on neighbours), so repaints skip the noise. */
  readonly texCache: Map<number, Float32Array>;
}

/** Texture samples of a cell for a material, computed once per level. */
function cellTex(src: TileSource, key: number, tx: number, ty: number, fn: (x: number, y: number) => number): Float32Array {
  const k = (ty * 128 + tx) * 16 + key;
  let a = src.texCache.get(k);
  if (!a) {
    a = new Float32Array(T * T);
    const X = tx * T, Y = ty * T;
    for (let v = 0; v < T; v++) for (let u = 0; u < T; u++) a[v * T + u] = fn(X + u, Y + v);
    src.texCache.set(k, a);
  }
  return a;
}

/** Tiles drawn every frame by fx.ts instead of being baked into the layer. */
export const DYNAMIC = new Set(['!', 'e', 'W', 'w', 'S', 'c']);

const solidAt = (s: TileSource, tx: number, ty: number) => !!tileDef(s.tile(tx, ty)).solid;
const isTerrain = (ch: string) => ch === '#' || ch === '=' || ch === '~';
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Pixel loop over the part of cell (X, Y) that lies inside buf. */
function eachPx(buf: Bitmap, X: number, Y: number, fn: (u: number, v: number, x: number, y: number) => void, pad = 0): void {
  const xa = Math.max(X - pad, buf.x0), xb = Math.min(X + T + pad, buf.x1);
  const ya = Math.max(Y - pad, buf.y0), yb = Math.min(Y + T + pad, buf.y1);
  for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) fn(x - X, y - Y, x, y);
}

// ------------------------------------------------------------------ materials

/** Material sample: tone 0..1, MORTAR for joints/cracks, ACCENT for crystal veins. */
const MORTAR = -1, ACCENT = 2;
type Mat = (x: number, y: number) => number;

function blocks(x: number, y: number, bw: number, bh: number, off: number, mortar: number, seed: number): number {
  const row = Math.floor(y / bh);
  const xo = x + (row & 1) * off;
  const col = Math.floor(xo / bw);
  const lx = xo - col * bw, ly = y - row * bh;
  if (lx < mortar || ly < mortar) return MORTAR;
  let t = 0.5 + (hash2(col, row, seed) - 0.5) * 0.34 + (fbm(x, y, 7, seed) - 0.5) * 0.3;
  if (ly === mortar) t += 0.26; else if (ly === mortar + 1) t += 0.1;
  if (lx === mortar) t += 0.12;
  if (ly === bh - 1) t -= 0.2;
  if (lx === bw - 1) t -= 0.14;
  // Chips and pits.
  const h = hash2(x >> 1, y >> 1, seed + 3);
  if (h > 0.975) t -= 0.28; else if (h < 0.012) t += 0.18;
  return t;
}

function soil(x: number, y: number): number {
  let t = 0.34 + 0.42 * fbm(x, y, 12, 1) + 0.07 * Math.sin(y * 0.42 + vnoise(x, y, 30, 2) * 6);
  const cx = Math.floor(x / 9), cy = Math.floor(y / 9), h = hash2(cx, cy, 3);
  if (h > 0.74) {
    const px = (cx + 0.25 + 0.5 * hash2(cx, cy, 4)) * 9, py = (cy + 0.25 + 0.5 * hash2(cx, cy, 5)) * 9;
    const r = 1.6 + (h - 0.74) * 8;
    const dx = x + 0.5 - px, dy = y + 0.5 - py, dd = Math.hypot(dx, dy) / r;
    if (dd < 1) return dd > 0.78 ? 0.08 : 0.62 - (dx + dy) / r * 0.22;
  }
  if (hash2(x, y, 6) > 0.965) t -= 0.25;
  return t;
}

function rocky(x: number, y: number, cell: number, seed: number, crack: number): number {
  const [d1, d2, id, ox, oy] = cellular(x, y, cell, seed);
  if (d2 - d1 < crack) return MORTAR;
  // Rounded stones: lit towards the upper left of each stone, shadowed bottom right.
  const lit = -(ox + oy) / cell * 0.42;
  return 0.42 + (id - 0.5) * 0.28 + lit + (fbm(x, y, 5, seed) - 0.5) * 0.18 - (d2 - d1 < crack + 1 ? (ox + oy > 0 ? 0.16 : -0.1) : 0);
}

function materialFor(src: TileSource, ch: string, ty: number): { mat: Mat; ramp: RGB[]; key: number } {
  const r = materialFor0(src, ch, ty);
  return { ...r, key: ch === '~' ? 1 : ch === '#' ? 2 : ty >= UNDER_ROW ? 3 : 4 };
}

function materialFor0(src: TileSource, ch: string, ty: number): { mat: Mat; ramp: RGB[] } {
  const p = src.pal;
  if (ch === '~') return { mat: (x, y) => ice(x, y), ramp: p.ice };
  const under = ty >= UNDER_ROW;
  if (ch === '#') {
    if (p.ground_style === 'snow') return { mat: soil, ramp: p.ground };
    if (p.ground_style === 'icerock') return { mat: (x, y) => rocky(x, y, 15, 21, 1.3), ramp: p.ground };
    return { mat: (x, y) => rocky(x, y, 11, 31, 1.5), ramp: p.ground };
  }
  if (!under) {
    if (p.block_style === 'stone') return { mat: (x, y) => blocks(x, y, 16, 16, 8, 2, 41), ramp: p.block };
    if (p.block_style === 'castle') return { mat: (x, y) => blocks(x, y, 16, 8, 8, 1, 43), ramp: p.block };
    return { mat: (x, y) => rocky(x, y, 15, 45, 1.3), ramp: p.block };
  }
  if (p.rock_style === 'earth') return {
    mat: (x, y) => { const r = rocky(x, y, 14, 51, 1.3); return r === MORTAR ? r : r * 0.8 + 0.06 * Math.sin(y * 0.3 + vnoise(x, y, 40, 52) * 5) + 0.1; },
    ramp: p.rock
  };
  if (p.rock_style === 'crystal') return {
    mat: (x, y) => {
      const v = Math.abs(vnoise(x, y, 22, 61) - 0.5);
      if (v < 0.014 && hash2(x >> 3, y >> 3, 62) > 0.8) return ACCENT;
      return rocky(x, y, 16, 63, 1.2);
    },
    ramp: p.rock
  };
  return { mat: (x, y) => blocks(x, y, 32, 16, 16, 2, 71), ramp: p.rock };
}

function ice(x: number, y: number): number {
  let t = 0.5 + (fbm(x, y, 14, 81) - 0.5) * 0.3;
  if (((x + y * 2) % 37 + 37) % 37 < 2 && vnoise(x, y, 18, 82) > 0.55) return 1.05;
  if (Math.abs(vnoise(x, y, 11, 83) - 0.5) < 0.022) t = 0.85;
  return t;
}

// ------------------------------------------------------------------ back walls

export function paintBack(buf: Bitmap, src: TileSource, tx: number, ty: number): void {
  const kind = src.backKind(tx, ty);
  if (kind === Back.Sky || kind === Back.Hall) return;
  if (solidAt(src, tx, ty) && isTerrain(src.tile(tx, ty)) && !needsBack(src, tx, ty)) return;
  const p = src.pal, X = tx * T, Y = ty * T;
  const r = kind === Back.Inside ? p.inside : p.back;
  // Solid neighbours for ambient occlusion.
  const solids: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && solidAt(src, tx + dx, ty + dy)) solids.push(dx, dy);
  const style = p.rock_style;
  const tex = cellTex(src, kind === Back.Inside ? 5 : 6, tx, ty, (x, y) => {
    let t: number;
    if (kind === Back.Inside || style === 'dungeon') {
      const b = blocks(x, y, kind === Back.Inside ? 16 : 32, kind === Back.Inside ? 8 : 16, kind === Back.Inside ? 8 : 16, 1, 91);
      t = b === MORTAR ? 0.08 : 0.35 + (b - 0.5) * 0.4;
    } else if (style === 'earth') {
      t = 0.45 + 0.22 * (fbm(x, y, 16, 93) - 0.5) + 0.1 * Math.sin(y * 0.22 + vnoise(x, y, 50, 94) * 5);
    } else {
      t = 0.42 + 0.25 * (fbm(x, y, 20, 97) - 0.5) + 0.08 * Math.sin(x * 0.05 + vnoise(x, y, 40, 98) * 6);
    }
    return t;
  });
  eachPx(buf, X, Y, (u, v, x, y) => {
    let t = tex[v * T + u];
    // Ambient occlusion: darker where the wall meets solid tiles.
    let d = 99;
    for (let i = 0; i < solids.length; i += 2) {
      const rx = solids[i] * T, ry = solids[i + 1] * T;
      const ex = Math.max(rx - (u + 0.5), 0, u + 0.5 - (rx + T)), ey = Math.max(ry - (v + 0.5), 0, v + 0.5 - (ry + T));
      d = Math.min(d, Math.hypot(ex, ey));
    }
    const ao = clamp01(1 - d / 22);
    t = t * (1 - 0.85 * ao * ao) + 0.1 * (1 - ao);
    buf.set(x, y, ramp(r, t, x, y));
  });
}

/** Solid terrain still needs a back behind its rounded corners. */
function needsBack(src: TileSource, tx: number, ty: number): boolean {
  const o = (dx: number, dy: number) => !solidAt(src, tx + dx, ty + dy);
  return (o(0, -1) || o(0, 1)) && (o(-1, 0) || o(1, 0));
}

// ------------------------------------------------------------------ terrain

/** Thickness of the standable top finish (snow, frost, rim) for a column. */
function capDepth(src: TileSource, ch: string, ty: number, x: number): { d: number; kind: 'snow' | 'frost' | 'rim' | 'ice' | 'moss' } {
  const p = src.pal;
  const under = ty >= UNDER_ROW;
  if (ch === '~') return { d: 3, kind: 'ice' };
  if (under) return p.rock_style === 'crystal' ? { d: 4 + Math.round(vnoise(x, 0, 6, 101) * 2), kind: 'frost' } : { d: 5, kind: p.rock_style === 'earth' ? 'moss' : 'rim' };
  if (p.ground_style === 'cobble' && (src.backKind(Math.floor(x / T), ty - 1) === Back.Hall)) return { d: 5, kind: 'rim' };
  if (p.ground_style === 'icerock') return { d: 4 + Math.round(vnoise(x, 0, 8, 102) * 2), kind: 'frost' };
  return { d: 6 + Math.round(vnoise(x, 0, 7, 103) * 4), kind: 'snow' };
}

export function paintTerrain(buf: Bitmap, src: TileSource, ch: string, tx: number, ty: number): void {
  const p = src.pal, X = tx * T, Y = ty * T;
  const so = (dx: number, dy: number) => solidAt(src, tx + dx, ty + dy);
  const oT = !so(0, -1), oB = !so(0, 1), oL = !so(-1, 0), oR = !so(1, 0);
  const opens: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !so(dx, dy)) opens.push(dx * T, dy * T);
  const { mat, ramp: rp, key } = materialFor(src, ch, ty);
  const tex = cellTex(src, key, tx, ty, mat);
  const under = ty >= UNDER_ROW;
  const caps = oT ? Array.from({ length: T }, (_, u) => capDepth(src, ch, ty, X + u)) : null;
  const depthSpan = under ? 28 : 34;
  const outline = p.outline;
  eachPx(buf, X, Y, (u, v, x, y) => {
    // Rounded outer corners.
    if ((oT && oL && u + v < 3) || (oT && oR && 31 - u + v < 3) || (oB && oL && u + 31 - v < 3) || (oB && oR && 62 - u - v < 3)) return;
    let d = 99;
    for (let i = 0; i < opens.length; i += 2) {
      const rx = opens[i], ry = opens[i + 1];
      const ex = Math.max(rx - (u + 0.5), 0, u + 0.5 - (rx + T)), ey = Math.max(ry - (v + 0.5), 0, v + 0.5 - (ry + T));
      const dd = ex * ex + ey * ey;
      if (dd < d * d) d = Math.sqrt(dd);
    }
    const sideLine = (oL && u < 2) || (oR && u > 29) || (oB && v > 29);
    if (caps) {
      const cap = caps[u];
      let cd = cap.d;
      if (cap.kind === 'snow') { if (oL && u < 5) cd += 6 - u; if (oR && u > 26) cd += u - 25; }
      if (v < cd) {
        if (sideLine) { buf.set(x, y, outline); return; }
        buf.set(x, y, capColor(p, cap.kind, u, v, cd, x, y));
        return;
      }
    }
    if (sideLine || d < 2) { buf.set(x, y, outline); return; }
    const m = tex[v * T + u];
    const dep = clamp01((d - 3) / depthSpan);
    if (m === MORTAR) { buf.set(x, y, under ? mix(rp[1], outline, dep * 0.8) : mix(p.mortar, outline, dep * 0.7)); return; }
    if (m === ACCENT) { buf.set(x, y, dep > 0.35 ? mix(p.ice[2], p.rock[2], 0.5) : (hash2(x, y, 7) > 0.6 ? p.ice[6] : p.ice[4])); return; }
    let lt = 0;
    if (oT) lt += 0.24 * clamp01(1 - (v - 6) / 14);
    if (oL) lt += 0.12 * clamp01(1 - u / 10);
    if (oR) lt -= 0.14 * clamp01(1 - (31 - u) / 10);
    if (oB) lt -= 0.2 * clamp01(1 - (31 - v) / 10);
    let t = (0.16 + 0.66 * m + lt) * (1 - 0.7 * dep);
    // Contact shadow under the snow / rim.
    if (caps && v < caps[u].d + 3) t *= 0.72;
    buf.set(x, y, ramp(rp, t, x, y));
  });
  if (oT) {
    // Crisp dark line above the walkable top so it separates from decor behind.
    for (let u = oL ? 1 : 0; u < (oR ? 31 : 32); u++) { buf.set(X + u, Y - 1, outline); if (u > (oL ? 1 : 0) && u < (oR ? 30 : 32)) buf.blend(X + u, Y - 2, outline, 0.55); }
    // Sparkles in the snow.
    const cap = capDepth(src, ch, ty, X);
    if (cap.kind === 'snow' || cap.kind === 'ice' || cap.kind === 'frost') for (let k = 0; k < 3; k++) {
      const u = 3 + Math.floor(hash2(tx, ty, 110 + k) * 26), v = 2 + Math.floor(hash2(tx, ty, 120 + k) * 3);
      if (hash2(tx, ty, 130 + k) > 0.45) buf.set(X + u, Y + v, 0xffffff);
    }
  }
  // Icicles under exposed bottoms in the cold levels.
  if (oB && (ch === '~' || (!under && src.id !== '3') || (under && p.rock_style === 'crystal'))) icicles(buf, src, X, Y + T, tx, ty, ch === '~' ? 4 : 3);
  // Roots poking out of earthy ceilings.
  if (oB && under && p.rock_style === 'earth') roots(buf, X, Y + T, tx, ty);
}

function capColor(p: Palette, kind: string, u: number, v: number, cd: number, x: number, y: number): RGB {
  if (kind === 'snow') {
    if (v < 2) return v === 0 && hash2(x, y, 140) > 0.92 ? p.snow[5] : 0xffffff;
    const t = 0.92 - (v / cd) * 0.5 - (u > 24 ? 0.06 : 0) + (vnoise(x, y, 5, 141) - 0.5) * 0.14;
    return v === cd - 1 ? p.snow[2] : ramp(p.snow, t, x, y);
  }
  if (kind === 'frost') return v < 1 ? 0xffffff : v === cd - 1 ? p.snow[3] : ramp(p.snow, 0.85 - v * 0.06, x, y);
  if (kind === 'ice') return v < 1 ? 0xffffff : p.ice[6];
  if (kind === 'moss') {
    // Frosted earth lip on cave floors in the Woods.
    return v < 1 ? 0xeee6f6 : v < 2 ? 0xc4b8d4 : v < 3 ? (hash2(x, 0, 142) > 0.4 ? 0x9c8cac : p.rock[5]) : p.rock[5];
  }
  // Stone rim: warm/cool rim light on top edges.
  // A clear lit lip (2 px) fading into the stone, so floors read against same-coloured walls.
  return v < 2 ? mix(p.rim, 0xffffff, 0.35 - v * 0.15) : v < 3 ? mix(p.rim, p.block[5], 0.5) : v < 4 ? p.block[5] : p.block[4];
}

function icicles(buf: Bitmap, src: TileSource, X: number, Y: number, tx: number, ty: number, n: number): void {
  const p = src.pal;
  for (let k = 0; k < n; k++) {
    if (hash2(tx, ty, 150 + k) < 0.35) continue;
    const u = 3 + Math.floor(hash2(tx, ty, 160 + k) * 25);
    const len = 4 + Math.floor(hash2(tx, ty, 170 + k) * 9);
    const w = len > 8 ? 3 : 2;
    for (let j = 0; j < len; j++) {
      const ww = Math.max(1, Math.round(w * (1 - j / len) + 0.4));
      for (let i = 0; i < ww; i++) buf.set(X + u + i, Y + j, i === 0 ? p.ice[6] : i === ww - 1 && ww > 1 ? p.ice[3] : p.ice[5]);
    }
    buf.set(X + u - 1, Y, p.outline); buf.set(X + u + w, Y, p.outline);
    buf.set(X + u + Math.floor(w / 2), Y + len, p.ice[2]);
  }
}

function roots(buf: Bitmap, X: number, Y: number, tx: number, ty: number): void {
  for (let k = 0; k < 2; k++) {
    if (hash2(tx, ty, 180 + k) < 0.45) continue;
    let x = X + 4 + Math.floor(hash2(tx, ty, 185 + k) * 24);
    const len = 6 + Math.floor(hash2(tx, ty, 190 + k) * 12);
    for (let j = 0; j < len; j++) {
      if (hash2(tx + j, ty, 195 + k) > 0.7) x += hash2(tx, ty + j, 196 + k) > 0.5 ? 1 : -1;
      buf.set(x, Y + j, j < len - 3 ? 0x4a2c24 : 0x34201e);
      if (j < len / 2) buf.set(x + 1, Y + j, 0x2a1818);
    }
  }
}

// ------------------------------------------------------------------ interactive tiles

/** Paint the foreground art of one cell (anything that isn't dynamic). */
export function paintTileArt(buf: Bitmap, src: TileSource, tx: number, ty: number): void {
  const ch = src.tile(tx, ty);
  if (ch === '.' || DYNAMIC.has(ch)) return;
  if (isTerrain(ch)) { paintTerrain(buf, src, ch, tx, ty); return; }
  const X = tx * T, Y = ty * T;
  if (!buf.touches(X - 4, Y - 4, T + 8, T + 20)) return;
  switch (ch) {
    case 'C': return candyBrick(buf, src, X, Y, tx, ty);
    case 'I': return iceBlock(buf, src, X, Y, tx, ty);
    case 'D': return moduleBlock(buf, src, X, Y, tx, ty);
    case 'Y': return goldGate(buf, src, X, Y, tx, ty);
    case 'R': return drawbridge(buf, src, X, Y, tx, ty);
    case 'T': return spring(buf, src, X, Y);
    case 'L': return ladder(buf, src, X, Y, tx, ty);
    case '-': return ledge(buf, src, X, Y, tx, ty);
    case '^': return spikes(buf, src, X, Y, tx, ty);
    case 'U': return ghost(buf, X, Y, tx, ty, src);
  }
}

/** Dark 2 px frame + 1 px inner bevel used by all block tiles. */
function frame(buf: Bitmap, p: Palette, X: number, Y: number, hi: RGB, lo: RGB): void {
  for (let i = 0; i < T; i++) for (let k = 0; k < 2; k++) {
    buf.set(X + i, Y + k, p.outline); buf.set(X + i, Y + T - 1 - k, p.outline);
    buf.set(X + k, Y + i, p.outline); buf.set(X + T - 1 - k, Y + i, p.outline);
  }
  for (let i = 2; i < T - 2; i++) { buf.set(X + i, Y + 2, hi); buf.set(X + 2, Y + i, hi); buf.set(X + i, Y + T - 3, lo); buf.set(X + T - 3, Y + i, lo); }
}

/** Jagged crack from (x, y), dark core with a light lip, deterministic. */
function crack(buf: Bitmap, x: number, y: number, len: number, seed: number, dark: RGB, light: RGB, dir = 1): void {
  let cx = x, cy = y;
  for (let i = 0; i < len; i++) {
    buf.set(cx, cy, dark);
    buf.set(cx + 1, cy, light);
    const h = hash2(seed, i, 200);
    if (h < 0.35) cx -= dir; else if (h > 0.65) cx += dir;
    cy++;
    if (i === Math.floor(len / 2) && hash2(seed, 0, 201) > 0.3) {
      // Branch.
      let bx = cx, by = cy;
      for (let j = 0; j < len / 3; j++) { buf.set(bx, by, dark); bx += dir; if (hash2(seed, j, 202) > 0.5) by++; }
    }
  }
}

function candyBrick(buf: Bitmap, src: TileSource, X: number, Y: number, tx: number, ty: number): void {
  const p = src.pal;
  eachPx(buf, X, Y, (u, v, x, y) => {
    const stripe = ((u + v + (tx + ty) * 3) >> 3) & 1;
    const shade = clamp01(0.62 + (16 - u) * 0.01 + (16 - v) * 0.012 + (fbm(x, y, 5, 210) - 0.5) * 0.18);
    buf.set(x, y, stripe ? ramp(ACC.candyRed, shade, x, y) : ramp(ACC.candyWhite, shade, x, y));
  });
  // Glossy highlight streak.
  for (let i = 0; i < 9; i++) { buf.set(X + 5 + i, Y + 5, 0xffffff); if (i < 4) buf.set(X + 5, Y + 6 + i, 0xffffff); }
  frame(buf, p, X, Y, 0xffd6dc, 0x6a1022);
  // Cracks say "hit me with the hammer".
  const s = tx * 7 + ty * 13;
  crack(buf, X + 10 + Math.floor(hash2(tx, ty, 211) * 8), Y + 3, 13, s, 0x3a0a16, 0xffb0b8, 1);
  crack(buf, X + 20 + Math.floor(hash2(tx, ty, 212) * 6), Y + 16, 13, s + 1, 0x3a0a16, 0xffb0b8, -1);
  // Chipped corner.
  buf.set(X + 28, Y + 2, p.outline); buf.set(X + 29, Y + 3, p.outline); buf.set(X + 28, Y + 3, 0x6a1022);
}

function iceBlock(buf: Bitmap, src: TileSource, X: number, Y: number, tx: number, ty: number): void {
  const p = src.pal, r = p.ice;
  eachPx(buf, X, Y, (u, v, x, y) => {
    // Faceted cube: bright top-left bevel, deep core, dark bottom-right bevel.
    const edge = Math.min(u, v, 31 - u, 31 - v);
    let t: number;
    if (edge < 6) t = (u < v ? (u < 31 - v ? 0.82 : 0.38) : (v < 31 - u ? 0.92 : 0.45));
    else t = 0.58 + (fbm(x, y, 9, 220) - 0.5) * 0.25 - (u + v) * 0.004;
    if (edge === 6 && (u <= v) === (u <= 31 - v)) t += 0.15;
    buf.set(x, y, ramp(r, t, x, y));
  });
  // Facet diagonals.
  for (let i = 2; i < 6; i++) { buf.set(X + i, Y + i, r[6]); buf.set(X + 31 - i, Y + 31 - i, r[2]); buf.set(X + 31 - i, Y + i, r[4]); buf.set(X + i, Y + 31 - i, r[4]); }
  // Glints and trapped bubbles.
  for (let i = 0; i < 6; i++) buf.set(X + 8 + i, Y + 8, 0xffffff);
  for (let i = 0; i < 3; i++) buf.set(X + 8, Y + 9 + i, 0xffffff);
  buf.set(X + 20, Y + 19, r[7]); buf.set(X + 22, Y + 22, r[6]); buf.set(X + 17, Y + 23, r[6]);
  crack(buf, X + 14 + Math.floor(hash2(tx, ty, 221) * 6), Y + 7, 16, tx * 5 + ty, r[1], r[7], hash2(tx, ty, 222) > 0.5 ? 1 : -1);
  // Melt drips on the bottom edge: warm torch hint.
  for (const u of [9, 21]) { buf.set(X + u, Y + 29, r[7]); buf.set(X + u, Y + 30, r[6]); }
  for (let i = 0; i < T; i++) for (let k = 0; k < 2; k++) {
    buf.set(X + i, Y + k, p.outline); buf.set(X + i, Y + T - 1 - k, p.outline);
    buf.set(X + k, Y + i, p.outline); buf.set(X + T - 1 - k, Y + i, p.outline);
  }
}

const DIGITS: Record<string, string[]> = {
  v: ['1.1', '1.1', '1.1', '1.1', '.1.'],
  '7': ['111', '..1', '.1.', '.1.', '.1.']
};

function moduleBlock(buf: Bitmap, src: TileSource, X: number, Y: number, tx: number, ty: number): void {
  const p = src.pal, g = ACC.grey;
  eachPx(buf, X, Y, (u, v, x, y) => {
    let t = 0.55 + (16 - v) * 0.008 + (hash2(x, y >> 1, 230) - 0.5) * 0.06;
    if (v === 11 || v === 21) t = 0.2; else if (v === 12 || v === 22) t = 0.85;
    buf.set(x, y, ramp(g, t, x, y));
  });
  frame(buf, p, X, Y, g[5], g[1]);
  // Rivets.
  for (const [a, b] of [[5, 5], [26, 5], [5, 26], [26, 26]]) { buf.set(X + a, Y + b, g[5]); buf.set(X + a + 1, Y + b + 1, g[0]); buf.set(X + a + 1, Y + b, g[3]); }
  // "v7" label plate.
  buf.rect(X + 8, Y + 4, 16, 9, 0x1a1e2e);
  const glyph = (gl: string[], ox: number) => gl.forEach((row, j) => [...row].forEach((c, i) => { if (c === '1') buf.set(X + ox + i, Y + 6 + j, 0xdfe6f8); }));
  glyph(DIGITS.v, 10); glyph(DIGITS['7'], 16);
  // Hex bolt: this one wants the wrench.
  const cx = X + 16, cy = Y + 19;
  for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) if (Math.abs(i) + Math.abs(j) * 0.6 <= 4) buf.set(cx + i, cy + j, Math.abs(i) + Math.abs(j) * 0.6 > 3 ? g[0] : j < 0 ? g[5] : g[3]);
  buf.rect(cx - 1, cy - 1, 2, 2, g[1]);
  // Amber status LED (outdated).
  buf.set(X + 24, Y + 16, 0xffb000); buf.set(X + 25, Y + 16, 0xffe070); buf.set(X + 24, Y + 17, 0xc07000); buf.set(X + 25, Y + 17, 0xffb000);
  // Scuffs.
  if (hash2(tx, ty, 231) > 0.4) crack(buf, X + 6, Y + 14, 6, tx + ty * 3, g[1], g[4]);
}

function goldGate(buf: Bitmap, src: TileSource, X: number, Y: number, tx: number, ty: number): void {
  const p = src.pal, gd = ACC.gold;
  const up = src.tile(tx, ty - 1) === 'Y', dn = src.tile(tx, ty + 1) === 'Y';
  buf.rect(X, Y, T, T, 0x140c08);
  for (const bx of [3, 11, 19, 27]) {
    for (let v = 0; v < T; v++) {
      buf.set(X + bx - 1, Y + v, p.outline);
      buf.set(X + bx, Y + v, gd[5]); buf.set(X + bx + 1, Y + v, gd[4]); buf.set(X + bx + 2, Y + v, gd[2]);
      buf.set(X + bx + 3, Y + v, p.outline);
    }
  }
  for (const by of [13]) for (let u = 0; u < T; u++) {
    buf.set(X + u, Y + by - 1, p.outline); buf.set(X + u, Y + by, gd[5]); buf.set(X + u, Y + by + 1, gd[3]); buf.set(X + u, Y + by + 2, gd[2]); buf.set(X + u, Y + by + 3, p.outline);
  }
  if (!up) { buf.rect(X, Y, T, 3, p.outline); buf.rect(X + 1, Y + 1, T - 2, 1, gd[3]); }
  if (!dn) for (const bx of [3, 11, 19, 27]) { buf.set(X + bx, Y + 29, gd[5]); buf.set(X + bx + 1, Y + 30, gd[3]); buf.rect(X + bx, Y + 31, 3, 1, p.outline); }
  // Keyhole plate in the middle of the gate.
  if (!up) { buf.rect(X + 12, Y + 10, 8, 10, p.outline); buf.rect(X + 13, Y + 11, 6, 8, gd[4]); buf.rect(X + 15, Y + 13, 2, 4, p.outline); }
}

function drawbridge(buf: Bitmap, src: TileSource, X: number, Y: number, tx: number, ty: number): void {
  const p = src.pal, w = p.wood;
  eachPx(buf, X, Y, (u, v, x, y) => {
    const plank = Math.floor(u / 8);
    const lu = u - plank * 8;
    if (lu === 0) { buf.set(x, y, w[0]); return; }
    const grain = Math.sin((y + hash2(plank, tx, 240) * 40) * 0.5 + vnoise(x, y, 6, 241) * 3) * 0.08;
    buf.set(x, y, ramp(w, 0.5 + grain + (lu === 1 ? 0.2 : lu === 7 ? -0.15 : 0) + (hash2(plank, tx, 242) - 0.5) * 0.2, x, y));
  });
  // Iron bands with rivets.
  for (const by of [5, 23]) {
    buf.rect(X, Y + by, T, 4, ACC.steel[1]); buf.rect(X, Y + by, T, 1, ACC.steel[3]);
    for (let u = 4; u < T; u += 8) { buf.set(X + u, Y + by + 1, ACC.steel[4]); buf.set(X + u, Y + by + 2, ACC.steel[0]); }
  }
  for (let v = 0; v < T; v++) for (let k = 0; k < 2; k++) { buf.set(X + k, Y + v, p.outline); buf.set(X + T - 1 - k, Y + v, p.outline); }
  if (src.tile(tx, ty - 1) !== 'R') buf.rect(X, Y, T, 2, p.outline);
  if (src.tile(tx, ty + 1) !== 'R') buf.rect(X, Y + T - 2, T, 2, p.outline);
  // Power plate: yellow bolt (needs the generator).
  if (src.tile(tx, ty - 1) !== 'R') {
    buf.rect(X + 10, Y + 11, 12, 10, p.outline); buf.rect(X + 11, Y + 12, 10, 8, 0x2a2440);
    const bolt = [[16, 13], [15, 14], [14, 15], [15, 15], [16, 15], [17, 15], [16, 16], [15, 17], [14, 18]];
    for (const [a, b] of bolt) buf.set(X + a, Y + b, 0xffd447);
  }
}

function spring(buf: Bitmap, src: TileSource, X: number, Y: number): void {
  const p = src.pal, s = ACC.steel, r = ACC.candyRed;
  // Base plate.
  buf.rect(X + 1, Y + 24, 30, 8, p.outline);
  buf.rect(X + 3, Y + 25, 26, 5, s[2]); buf.rect(X + 3, Y + 25, 26, 1, s[4]); buf.rect(X + 3, Y + 29, 26, 1, s[1]);
  // Coil.
  for (let v = 12; v < 24; v++) {
    const ph = (v - 12) % 4;
    const off = ph < 2 ? ph : 4 - ph;
    buf.rect(X + 7 + off * 2, Y + v, 18 - off * 0, 1, p.outline);
    buf.rect(X + 8 + off * 2, Y + v, 16 - off * 2, 1, ph === 0 ? s[5] : ph === 2 ? s[1] : s[3]);
  }
  // Pad: red with white bow-stripe and bright rim.
  buf.rect(X, Y + 2, T, 11, p.outline);
  buf.rect(X + 2, Y + 3, 28, 8, r[2]); buf.rect(X + 2, Y + 3, 28, 2, r[4]); buf.rect(X + 2, Y + 10, 28, 1, r[1]);
  buf.rect(X + 14, Y + 3, 4, 8, 0xf4f8ff); buf.rect(X + 14, Y + 3, 4, 1, 0xffffff);
  // Up chevrons.
  for (const cx of [7, 24]) for (let i = 0; i < 3; i++) { buf.set(X + cx - i, Y + 5 + i, 0xffd447); buf.set(X + cx + i, Y + 5 + i, 0xffd447); }
  buf.rect(X + 1, Y + 1, 30, 1, p.outline);
}

function ladder(buf: Bitmap, src: TileSource, X: number, Y: number, tx: number, ty: number): void {
  const p = src.pal, w = p.wood, r = ACC.candyRed;
  const top = src.tile(tx, ty - 1) !== 'L';
  // Wooden rungs.
  for (const ry of [6, 22]) {
    buf.rect(X + 5, Y + ry - 1, 22, 5, p.outline);
    buf.rect(X + 6, Y + ry, 20, 3, w[3]); buf.rect(X + 6, Y + ry, 20, 1, w[5]); buf.rect(X + 6, Y + ry + 2, 20, 1, w[1]);
  }
  // Candy-cane rails.
  for (const rx of [3, 25]) {
    for (let v = 0; v < T; v++) {
      const y = Y + v;
      if (top && v < 2) continue;
      buf.set(X + rx - 1, y, p.outline); buf.set(X + rx + 4, y, p.outline);
      for (let i = 0; i < 4; i++) {
        const st = ((v + ty * T + i + rx) >> 2) & 1;
        const lit = i === 0 ? 0.95 : i === 3 ? 0.35 : 0.7;
        buf.set(X + rx + i, y, st ? ramp(r, lit, X + rx + i, y) : ramp(ACC.candyWhite, lit, X + rx + i, y));
      }
    }
    if (top) { buf.rect(X + rx - 1, Y + 1, 6, 1, p.outline); buf.rect(X + rx, Y + 2, 4, 1, 0xffffff); }
  }
  // Garland wire (bulbs blink in fx.ts).
  for (let u = 6; u < 26; u++) buf.set(X + u, Y + 14 + Math.round(Math.sin((u - 6) / 20 * Math.PI) * 3), 0x1e5a32);
}

/** Positions of the fairy-light bulbs on a ladder cell (layer px offsets). */
export const LADDER_BULBS: [number, number][] = [[9, 16], [16, 17], [23, 16]];

function ledge(buf: Bitmap, src: TileSource, X: number, Y: number, tx: number, ty: number): void {
  const p = src.pal;
  const l = src.tile(tx - 1, ty) !== '-', r = src.tile(tx + 1, ty) !== '-';
  const style = src.id === '2' ? 'ice' : src.id === '3' ? 'stone' : 'wood';
  const H = 11;
  eachPx(buf, X, Y, (u, v, x, y) => {
    if (v >= H) return;
    if ((l && u + v < 2) || (r && 31 - u + v < 2)) return;
    const edge = (l && u < 2) || (r && u > 29) || v >= H - 2;
    if (edge) { buf.set(x, y, p.outline); return; }
    if (style === 'wood') {
      if (v < 4) { buf.set(x, y, v < 1 ? 0xffffff : ramp(p.snow, 0.9 - v * 0.08 + (vnoise(x, y, 5, 250) - 0.5) * 0.2, x, y)); return; }
      const grain = Math.sin(x * 0.35 + vnoise(x, y, 8, 251) * 4) * 0.08 + (((x >> 4) + tx) % 3 === 0 && (x & 15) === 0 ? -0.4 : 0);
      buf.set(x, y, ramp(p.wood, 0.62 - (v - 4) * 0.06 + grain, x, y));
    } else if (style === 'ice') {
      buf.set(x, y, v < 1 ? 0xffffff : v < 3 ? p.ice[6] : ramp(p.ice, 0.7 - v * 0.05 + (((x + v * 2) % 19) < 2 ? 0.25 : 0), x, y));
    } else {
      const b = blocks(x, y, 16, 9, 0, 1, 252);
      buf.set(x, y, v < 1 ? mix(p.rim, p.block[5], 0.4) : v < 2 ? p.block[5] : b === MORTAR ? p.mortar : ramp(p.block, 0.3 + b * 0.5 - v * 0.02, x, y));
    }
  });
  for (let u = l ? 1 : 0; u < (r ? 31 : 32); u++) buf.set(X + u, Y - 1, p.outline);
  // Supports at the run ends / icicles under ice shelves.
  if (style === 'ice') { icicles(buf, src, X, Y + H, tx, ty, 3); return; }
  const brace = (bx: number, dir: number) => {
    for (let i = 0; i < 8; i++) {
      buf.set(X + bx + i * dir, Y + H + i, p.outline); buf.set(X + bx + (i + 1) * dir, Y + H + i, style === 'wood' ? p.wood[2] : p.block[2]);
      buf.set(X + bx + (i + 2) * dir, Y + H + i, p.outline);
    }
  };
  if (l) brace(4, 1);
  if (r) brace(27, -1);
}

function spikes(buf: Bitmap, src: TileSource, X: number, Y: number, tx: number, ty: number): void {
  const p = src.pal, s = ACC.steel, d = ACC.danger;
  // Danger base strip: same red language in every level.
  buf.rect(X, Y + 26, T, 6, p.outline);
  for (let u = 0; u < T; u++) { buf.set(X + u, Y + 27, d[3]); buf.set(X + u, Y + 28, d[2]); buf.set(X + u, Y + 29, ((u + tx * 2) >> 2) & 1 ? d[1] : 0xffd447); buf.set(X + u, Y + 30, d[0]); }
  for (let k = 0; k < 4; k++) {
    const bx = X + k * 8, h = 17 + Math.floor(hash2(tx, k, 260) * 5);
    const top = Y + 27 - h;
    for (let j = 0; j < h; j++) {
      const half = Math.max(0, Math.floor((j / h) * 4.2));
      const y = top + j;
      buf.set(bx + 3 - half - 1, y, p.outline); buf.set(bx + 4 + half + 1, y, p.outline);
      for (let i = -half; i <= half + 1; i++) {
        const left = i <= 0;
        buf.set(bx + 3 + i, y, j < 3 ? (j === 0 ? 0xffd6d6 : d[4]) : left ? (i === 0 ? s[5] : s[4]) : (i === half + 1 ? s[1] : s[2]));
      }
    }
    buf.set(bx + 3, top - 1, p.outline); buf.set(bx + 4, top - 1, p.outline);
  }
}

function ghost(buf: Bitmap, X: number, Y: number, tx: number, ty: number, src: TileSource): void {
  // Dashed outline of something that isn't there yet (puzzle bridge).
  const c = 0x3ff0e0;
  const n = (dx: number, dy: number) => src.tile(tx + dx, ty + dy) === 'U';
  buf.rectA(X + 1, Y + 1, T - 2, T - 2, c, 0.1);
  for (let i = 0; i < T; i++) {
    if ((i >> 2) & 1) continue;
    if (!n(0, -1)) { buf.blend(X + i, Y + 1, c, 0.85); buf.blend(X + i, Y + 2, c, 0.4); }
    if (!n(0, 1)) buf.blend(X + i, Y + T - 2, c, 0.85);
    if (!n(-1, 0)) buf.blend(X + 1, Y + i, c, 0.85);
    if (!n(1, 0)) buf.blend(X + T - 2, Y + i, c, 0.85);
  }
}

// ------------------------------------------------------------------ helpers for other modules

export { solidAt, isTerrain, scale, bayer };
