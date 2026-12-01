// Software pixel buffer used to paint the world at 1-px resolution.
// Everything is drawn in world pixel coordinates; the buffer covers the
// rectangle [x0, x0 + w) x [y0, y0 + h) and silently clips the rest, so a
// single tile (plus neighbours) can be repainted without touching the rest.

export type RGB = number; // 0xRRGGBB

export class PixBuf {
  readonly data: Uint32Array;
  constructor(readonly x0: number, readonly y0: number, readonly w: number, readonly h: number) {
    this.data = new Uint32Array(w * h);
  }

  inside(x: number, y: number): boolean {
    const lx = x - this.x0, ly = y - this.y0;
    return lx >= 0 && ly >= 0 && lx < this.w && ly < this.h;
  }

  /** Clip a half-open x range [a, b) to the buffer (for skipping work outside it). */
  cx(a: number, b: number): [number, number] { return [Math.max(a, this.x0), Math.min(b, this.x0 + this.w)]; }
  cy(a: number, b: number): [number, number] { return [Math.max(a, this.y0), Math.min(b, this.y0 + this.h)]; }

  /** Opaque pixel. */
  set(x: number, y: number, c: RGB): void {
    const lx = x - this.x0, ly = y - this.y0;
    if (lx < 0 || ly < 0 || lx >= this.w || ly >= this.h) return;
    this.data[ly * this.w + lx] = 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff);
  }

  /** Make a pixel fully transparent. */
  clear(x: number, y: number): void {
    const lx = x - this.x0, ly = y - this.y0;
    if (lx < 0 || ly < 0 || lx >= this.w || ly >= this.h) return;
    this.data[ly * this.w + lx] = 0;
  }

  /** Source-over blend of colour c with alpha a (0..1). */
  blend(x: number, y: number, c: RGB, a: number): void {
    if (a <= 0) return;
    if (a >= 1) { this.set(x, y, c); return; }
    const lx = x - this.x0, ly = y - this.y0;
    if (lx < 0 || ly < 0 || lx >= this.w || ly >= this.h) return;
    const i = ly * this.w + lx;
    const d = this.data[i];
    const da = (d >>> 24) / 255;
    const sr = (c >> 16) & 255, sg = (c >> 8) & 255, sb = c & 255;
    const dr = d & 255, dg = (d >> 8) & 255, db = (d >> 16) & 255;
    const oa = a + da * (1 - a);
    if (oa <= 0) { this.data[i] = 0; return; }
    const k = da * (1 - a);
    const r = Math.round((sr * a + dr * k) / oa), g = Math.round((sg * a + dg * k) / oa), b = Math.round((sb * a + db * k) / oa);
    this.data[i] = ((Math.round(oa * 255) & 255) << 24) | (b << 16) | (g << 8) | r;
  }

  /** Scale the colour of an existing pixel (shadows / highlights), keeping alpha. */
  shade(x: number, y: number, f: number): void {
    const lx = x - this.x0, ly = y - this.y0;
    if (lx < 0 || ly < 0 || lx >= this.w || ly >= this.h) return;
    const i = ly * this.w + lx;
    const d = this.data[i];
    if (!(d >>> 24)) return;
    const r = Math.min(255, Math.round((d & 255) * f)), g = Math.min(255, Math.round(((d >> 8) & 255) * f)), b = Math.min(255, Math.round(((d >> 16) & 255) * f));
    this.data[i] = (d & 0xff000000) | (b << 16) | (g << 8) | r;
  }

  alpha(x: number, y: number): number {
    const lx = x - this.x0, ly = y - this.y0;
    if (lx < 0 || ly < 0 || lx >= this.w || ly >= this.h) return 0;
    return this.data[ly * this.w + lx] >>> 24;
  }

  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }

  rectA(x: number, y: number, w: number, h: number, c: RGB, a: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.blend(x + i, y + j, c, a);
  }

  /** Bresenham line. */
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1): void {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.blend(x0, y0, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  toImageData(): ImageData {
    return new ImageData(new Uint8ClampedArray(this.data.buffer as ArrayBuffer), this.w, this.h);
  }

  toCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    c.getContext('2d')!.putImageData(this.toImageData(), 0, 0);
    return c;
  }
}

// ---------- colour helpers ----------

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

// ---------- noise and dithering ----------

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold in [0, 1). */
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

/** Smooth value noise; `cell` is the lattice size in pixels. Optional periods wrap the lattice. */
export function vnoise(x: number, y: number, cell: number, seed = 0, px = 0, py = 0): number {
  const fx = x / cell, fy = y / cell;
  let ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const w = (a: number, p: number) => (p ? ((a % p) + p) % p : a);
  const x0 = w(ix, px), x1 = w(ix + 1, px), y0 = w(iy, py), y1 = w(iy + 1, py);
  const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed), c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

export function fbm(x: number, y: number, cell: number, seed = 0): number {
  return vnoise(x, y, cell, seed) * 0.6 + vnoise(x, y, cell / 2, seed + 7) * 0.28 + vnoise(x, y, cell / 4, seed + 13) * 0.12;
}

/** Pick a colour from a dark-to-light ramp with ordered dithering between steps. */
export function ramp(r: readonly RGB[], v: number, x: number, y: number, dither = 1): RGB {
  const f = v * (r.length - 1) + (bayer(x, y) - 0.5) * dither;
  const i = Math.round(f);
  return r[i < 0 ? 0 : i >= r.length ? r.length - 1 : i];
}
