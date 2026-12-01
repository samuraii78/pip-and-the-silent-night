// Software pixel buffer for the 2x world art (32 screen px per tile).
// A Bitmap covers the layer rectangle [x0, x0 + w) x [y0, y0 + h) in layer
// pixels and silently clips everything else, so a region of the level can be
// repainted with exactly the same code that paints the whole level.
// Pure TypeScript (no DOM), so painting is deterministic and testable in node.

export type RGB = number; // 0xRRGGBB

export class Bitmap {
  readonly data: Uint32Array;
  constructor(readonly x0: number, readonly y0: number, readonly w: number, readonly h: number) {
    this.data = new Uint32Array(w * h);
  }

  get x1(): number { return this.x0 + this.w; }
  get y1(): number { return this.y0 + this.h; }

  /** Does the rectangle [x, x + w) x [y, y + h) touch this bitmap? */
  touches(x: number, y: number, w: number, h: number): boolean {
    return x < this.x1 && x + w > this.x0 && y < this.y1 && y + h > this.y0;
  }

  private idx(x: number, y: number): number {
    const lx = x - this.x0, ly = y - this.y0;
    if (lx < 0 || ly < 0 || lx >= this.w || ly >= this.h) return -1;
    return ly * this.w + lx;
  }

  set(x: number, y: number, c: RGB): void {
    const i = this.idx(x, y);
    if (i < 0) return;
    this.data[i] = 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff);
  }

  clear(x: number, y: number): void {
    const i = this.idx(x, y);
    if (i >= 0) this.data[i] = 0;
  }

  /** Colour at (x, y), or -1 when transparent or outside. */
  get(x: number, y: number): number {
    const i = this.idx(x, y);
    if (i < 0) return -1;
    const d = this.data[i];
    if (!(d >>> 24)) return -1;
    return ((d & 255) << 16) | (d & 0xff00) | ((d >> 16) & 255);
  }

  alpha(x: number, y: number): number {
    const i = this.idx(x, y);
    return i < 0 ? 0 : this.data[i] >>> 24;
  }

  /** Source-over blend with alpha a in 0..1. */
  blend(x: number, y: number, c: RGB, a: number): void {
    if (a <= 0) return;
    if (a >= 1) { this.set(x, y, c); return; }
    const i = this.idx(x, y);
    if (i < 0) return;
    const d = this.data[i];
    const da = (d >>> 24) / 255;
    const sr = (c >> 16) & 255, sg = (c >> 8) & 255, sb = c & 255;
    const dr = d & 255, dg = (d >> 8) & 255, db = (d >> 16) & 255;
    const oa = a + da * (1 - a);
    const k = da * (1 - a);
    const r = Math.round((sr * a + dr * k) / oa), g = Math.round((sg * a + dg * k) / oa), b = Math.round((sb * a + db * k) / oa);
    this.data[i] = ((Math.round(oa * 255) & 255) << 24 >>> 0) | (b << 16) | (g << 8) | r;
  }

  /** Multiply the colour of an existing pixel (keeps alpha). */
  shade(x: number, y: number, f: number): void {
    const i = this.idx(x, y);
    if (i < 0) return;
    const d = this.data[i];
    if (!(d >>> 24)) return;
    const r = Math.min(255, Math.round((d & 255) * f)), g = Math.min(255, Math.round(((d >> 8) & 255) * f)), b = Math.min(255, Math.round(((d >> 16) & 255) * f));
    this.data[i] = (d & 0xff000000) | (b << 16) | (g << 8) | r;
  }

  /** Mix an existing opaque pixel towards c by t (keeps alpha). */
  tint(x: number, y: number, c: RGB, t: number): void {
    const cur = this.get(x, y);
    if (cur < 0) return;
    const a = this.alpha(x, y);
    const m = mix(cur, c, t);
    const i = this.idx(x, y);
    this.data[i] = ((a << 24) >>> 0) | ((m & 0xff) << 16) | (m & 0xff00) | ((m >> 16) & 0xff);
  }

  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    const xa = Math.max(x, this.x0), xb = Math.min(x + w, this.x1), ya = Math.max(y, this.y0), yb = Math.min(y + h, this.y1);
    for (let j = ya; j < yb; j++) for (let i = xa; i < xb; i++) this.set(i, j, c);
  }

  rectA(x: number, y: number, w: number, h: number, c: RGB, a: number): void {
    const xa = Math.max(x, this.x0), xb = Math.min(x + w, this.x1), ya = Math.max(y, this.y0), yb = Math.min(y + h, this.y1);
    for (let j = ya; j < yb; j++) for (let i = xa; i < xb; i++) this.blend(i, j, c, a);
  }

  /** Bresenham line. */
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1, thick = 1): void {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      if (thick === 1) this.blend(x0, y0, c, a); else this.rectA(x0, y0, thick, thick, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  /** Filled ellipse centred at (cx, cy) with radii rx, ry (pixel centres). */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1): void {
    const xa = Math.floor(cx - rx), xb = Math.ceil(cx + rx), ya = Math.floor(cy - ry), yb = Math.ceil(cy + ry);
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      if (u * u + v * v <= 1) this.blend(x, y, c, a);
    }
  }

  /** Copy another bitmap on top (source-over), offset by (dx, dy). */
  draw(src: Bitmap, dx: number, dy: number): void {
    for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
      const d = src.data[j * src.w + i];
      const a = d >>> 24;
      if (!a) continue;
      const c = ((d & 255) << 16) | (d & 0xff00) | ((d >> 16) & 255);
      this.blend(dx + src.x0 + i, dy + src.y0 + j, c, a / 255);
    }
  }
}

// ---------- colour ----------

export function mix(a: RGB, b: RGB, t: number): RGB {
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return (r << 16) | (g << 8) | bl;
}

export function scale(c: RGB, f: number): RGB {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * f));
  const b = Math.min(255, Math.round((c & 255) * f));
  return (r << 16) | (g << 8) | b;
}

export function css(c: RGB, a = 1): string {
  return a >= 1 ? '#' + c.toString(16).padStart(6, '0') : `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
}

/** Sample a dark-to-light ramp at t in 0..1 with ordered dithering between steps. */
export function ramp(r: RGB[], t: number, x: number, y: number): RGB {
  const f = (t < 0 ? 0 : t > 1 ? 1 : t) * (r.length - 1);
  const i = Math.floor(f);
  if (i >= r.length - 1) return r[r.length - 1];
  return f - i > bayer(x, y) ? r[i + 1] : r[i];
}

// ---------- noise and dithering ----------

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold in (0, 1). */
export function bayer(x: number, y: number): number {
  return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}

/** Deterministic hash of integer coordinates to [0, 1). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Smooth value noise with lattice size `cell` px. */
export function vnoise(x: number, y: number, cell: number, seed = 0): number {
  const fx = x / cell, fy = y / cell;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

/** Two-octave value noise in 0..1. */
export function fbm(x: number, y: number, cell: number, seed = 0): number {
  return vnoise(x, y, cell, seed) * 0.65 + vnoise(x, y, cell / 2.3, seed + 17) * 0.35;
}

/**
 * Cellular noise: distance to the nearest and second-nearest feature point
 * (one jittered point per `cell` square) plus the nearest cell's id hash.
 */
export function cellular(x: number, y: number, cell: number, seed = 0): [number, number, number, number, number] {
  const ix = Math.floor(x / cell), iy = Math.floor(y / cell);
  let d1 = 1e9, d2 = 1e9, id = 0, ox = 0, oy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i, cy = iy + j;
    const px = (cx + 0.15 + hash2(cx, cy, seed) * 0.7) * cell, py = (cy + 0.15 + hash2(cx, cy, seed + 5) * 0.7) * cell;
    const d = Math.hypot(x - px, y - py);
    if (d < d1) { d2 = d1; d1 = d; id = hash2(cx, cy, seed + 9); ox = x - px; oy = y - py; } else if (d < d2) d2 = d;
  }
  return [d1, d2, id, ox, oy];
}
