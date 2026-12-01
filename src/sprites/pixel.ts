// A tiny procedural pixel-art kit for the HD (2x) sprites. No DOM: everything
// here works on plain pixel buffers, so sprites can be built and checked in tests.
//
// Style rules baked in:
//  - every material is a 5-tone ramp [outline, shadow, base, light, highlight],
//    hue-shifted by hand (shadows lean cool/purple, lights lean warm/yellow);
//  - shapes get a 1 px outline in the darkest tone of their own ramp (never black);
//  - light comes from the top-left.

/** [outline, shadow, base, light, highlight] */
export type Ramp = readonly [string, string, string, string, string];

export type Shade = 'sphere' | 'bevel' | 'cyl' | 'flat' | 'soft' | 0 | 1 | 2 | 3 | 4;
export interface PaintOpts {
  /** How tones are picked inside the shape (default 'sphere'). */
  shade?: Shade;
  /** true: outline everywhere around the shape; 'out': only onto empty pixels; false: none. */
  ol?: boolean | 'out';
  /** Optional explicit outline colour (default: ramp[0]). */
  olColor?: string;
  /** Only paint where the canvas already has pixels (for markings, stripes). */
  clip?: boolean;
}

export type Mask = Uint8Array;

const hex = (c: string): number => {
  let s = c.replace('#', '');
  if (s.length === 3) s = s.split('').map(ch => ch + ch).join('');
  return 0x1000000 | parseInt(s, 16);
};

/** Light direction (towards the light), normalised: top-left and a bit towards the viewer. */
const L = (() => { const v = [-0.5, -0.62, 0.6]; const n = Math.hypot(v[0], v[1], v[2]); return v.map(x => x / n); })();

export class Art {
  /**
   * Detail scale for new Art: shapes are described in "design" pixels and rasterised at
   * `detail` real pixels each. Characters use 1.5, so they come out taller with the same
   * 1-pixel outlines and pixel size as the world (a re-draw, not an upscale).
   */
  static detail = 1;
  /** Run `fn` with a detail scale for every Art it creates. */
  static withDetail<T>(s: number, fn: () => T): T { const old = Art.detail; Art.detail = s; try { return fn(); } finally { Art.detail = old; } }

  /** 0 = transparent, else 0x1RRGGBB. */
  readonly px: Uint32Array;
  /** Real pixel size (design size × s). */
  readonly w: number; readonly h: number;
  /** Design size, as passed to the constructor. */
  readonly dw: number; readonly dh: number;
  readonly s: number;
  constructor(w: number, h: number) {
    this.s = Art.detail; this.dw = w; this.dh = h;
    this.w = Math.round(w * this.s); this.h = Math.round(h * this.s);
    this.px = new Uint32Array(this.w * this.h);
  }

  inside(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  /** Real pixel read. */
  get(x: number, y: number): number { return this.inside(x, y) ? this.px[y * this.w + x] : 0; }
  /** Real pixel write. */
  setPx(x: number, y: number, c: string | number): void {
    if (!this.inside(x, y)) return;
    this.px[y * this.w + x] = typeof c === 'number' ? c : hex(c);
  }
  /** Design pixel write: one block of s×s real pixels (1 or 2 at s = 1.5). */
  set(x: number, y: number, c: string | number): void {
    x = Math.round(x); y = Math.round(y);
    const s = this.s, v = typeof c === 'number' ? c : hex(c);
    if (s === 1) { if (this.inside(x, y)) this.px[y * this.w + x] = v; return; }
    const x0 = Math.round(x * s), x1 = Math.round((x + 1) * s), y0 = Math.round(y * s), y1 = Math.round((y + 1) * s);
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) if (this.inside(xx, yy)) this.px[yy * this.w + xx] = v;
  }
  clear(x: number, y: number): void { if (this.inside(x, y)) this.px[y * this.w + x] = 0; }

  // ---------- masks ----------
  mask(): Mask { return new Uint8Array(this.w * this.h); }
  ellipseMask(cx: number, cy: number, rx: number, ry: number): Mask {
    const s = this.s; cx *= s; cy *= s; rx *= s; ry *= s;
    const m = this.mask();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) m[y * this.w + x] = 1;
    }
    return m;
  }
  rectMask(x0: number, y0: number, w: number, h: number, r = 0): Mask {
    x0 = Math.round(x0); y0 = Math.round(y0); w = Math.round(w); h = Math.round(h);
    if (this.s !== 1) { const s = this.s; const X1 = Math.round((x0 + w) * s), Y1 = Math.round((y0 + h) * s); x0 = Math.round(x0 * s); y0 = Math.round(y0 * s); w = X1 - x0; h = Y1 - y0; r = Math.round(r * s); }
    const m = this.mask();
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if (!this.inside(x, y)) continue;
      if (r > 0) {
        const cx = x < x0 + r ? x0 + r : x >= x0 + w - r ? x0 + w - r - 1 : x;
        const cy = y < y0 + r ? y0 + r : y >= y0 + h - r ? y0 + h - r - 1 : y;
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r + 0.5) continue;
      }
      m[y * this.w + x] = 1;
    }
    return m;
  }
  polyMask(pts: number[]): Mask {
    if (this.s !== 1) pts = pts.map(v => v * this.s);
    const m = this.mask();
    const n = pts.length / 2;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const px = x + 0.5, py = y + 0.5;
      let inside = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = pts[i * 2], yi = pts[i * 2 + 1], xj = pts[j * 2], yj = pts[j * 2 + 1];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) m[y * this.w + x] = 1;
    }
    return m;
  }
  /** Thick line with round ends (limbs, poles, handles). */
  capsuleMask(x0: number, y0: number, x1: number, y1: number, r: number): Mask {
    const s = this.s; x0 *= s; y0 *= s; x1 *= s; y1 *= s; r *= s;
    const m = this.mask();
    const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const px = x + 0.5, py = y + 0.5;
      const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / len2));
      const ex = px - (x0 + dx * t), ey = py - (y0 + dy * t);
      if (ex * ex + ey * ey <= r * r) m[y * this.w + x] = 1;
    }
    return m;
  }
  static union(...ms: Mask[]): Mask { const o = new Uint8Array(ms[0].length); for (const m of ms) for (let i = 0; i < o.length; i++) o[i] |= m[i]; return o; }
  static minus(a: Mask, b: Mask): Mask { const o = new Uint8Array(a); for (let i = 0; i < o.length; i++) if (b[i]) o[i] = 0; return o; }
  static and(a: Mask, b: Mask): Mask { const o = new Uint8Array(a); for (let i = 0; i < o.length; i++) o[i] &= b[i]; return o; }

  // ---------- painting ----------
  /** Paint a mask with a material ramp, shading and outline. */
  paint(m: Mask, ramp: Ramp, o: PaintOpts = {}): this {
    const shade = o.shade ?? 'sphere';
    const ol = o.ol ?? true;
    const W = this.w, H = this.h;
    const at = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x] === 1;
    // bbox for sphere/cyl
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return this;
    const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, rx = (x1 - x0 + 1) / 2, ry = (y1 - y0 + 1) / 2;
    const cols = ramp.map(hex);
    if (ol) {
      const oc = o.olColor ? hex(o.olColor) : cols[0];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (m[y * W + x]) continue;
        if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) {
          if (ol === 'out' && this.px[y * W + x]) continue;
          if (o.clip && !this.px[y * W + x]) continue;
          this.px[y * W + x] = oc;
        }
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!m[y * W + x]) continue;
      if (o.clip && !this.px[y * W + x]) continue;
      let t: number;
      if (typeof shade === 'number') t = shade;
      else if (shade === 'flat') t = 2;
      else if (shade === 'bevel') {
        if (!at(x, y + 1) || !at(x + 1, y) || !at(x, y + 2) && !at(x + 1, y + 1)) t = 1;
        else if (!at(x - 1, y) || !at(x, y - 1)) t = 3;
        else t = 2;
      } else if (shade === 'cyl') {
        // vertical cylinder: span of this row
        let a = x, b = x;
        while (at(a - 1, y)) a--;
        while (at(b + 1, y)) b++;
        const f = (x - a + 0.5) / (b - a + 1);
        t = f < 0.2 ? 3 : f > 0.72 ? 1 : 2;
        if (b - a >= 5 && f >= 0.2 && f < 0.34) t = 3;
        if (!at(x, y + 1) && t > 1) t = 1;
      } else {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        const d2 = Math.min(1, nx * nx + ny * ny);
        const nz = Math.sqrt(1 - d2);
        const I = nx * L[0] + ny * L[1] + nz * L[2];
        if (shade === 'soft') t = I > 0.5 ? 3 : I > -0.25 ? 2 : 1;
        else t = I > 0.9 ? 4 : I > 0.55 ? 3 : I > -0.02 ? 2 : 1;
      }
      this.px[y * W + x] = cols[t];
    }
    return this;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, o?: PaintOpts): this { return this.paint(this.ellipseMask(cx, cy, rx, ry), ramp, o); }
  rect(x: number, y: number, w: number, h: number, ramp: Ramp, o?: PaintOpts & { r?: number }): this { return this.paint(this.rectMask(x, y, w, h, o?.r ?? 0), ramp, { shade: 'bevel', ...o }); }
  poly(pts: number[], ramp: Ramp, o?: PaintOpts): this { return this.paint(this.polyMask(pts), ramp, { shade: 'bevel', ...o }); }
  capsule(x0: number, y0: number, x1: number, y1: number, r: number, ramp: Ramp, o?: PaintOpts): this { return this.paint(this.capsuleMask(x0, y0, x1, y1, r), ramp, { shade: 'bevel', ...o }); }

  /** Plain 1 px line (Bresenham). */
  line(x0: number, y0: number, x1: number, y1: number, c: string): this {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  }
  /** Stamp hand-drawn pixel rows; each char maps to a colour in `pal` ('.' or ' ' = skip). */
  stamp(x: number, y: number, rows: string[], pal: Record<string, string>, flip = false): this {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        const c = pal[ch];
        if (!c) continue;
        this.set(flip ? x + row.length - 1 - i : x + i, y + j, c);
      }
    });
    return this;
  }
  /** Copy another Art on top (non-transparent pixels only). */
  blit(src: Art, dx: number, dy: number, flip = false): this {
    const ox = Math.round(dx * this.s), oy = Math.round(dy * this.s);
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const c = src.px[y * src.w + x];
      if (c) this.setPx(ox + (flip ? src.w - 1 - x : x), oy + y, c);
    }
    return this;
  }
  /** Recolour every pixel of colour `from` to `to`. */
  swap(map: Record<string, string>): this {
    const m = new Map(Object.entries(map).map(([a, b]) => [hex(a), hex(b)]));
    for (let i = 0; i < this.px.length; i++) { const r = m.get(this.px[i]); if (r) this.px[i] = r; }
    return this;
  }
  clone(): Art { const a = Art.withDetail(this.s, () => new Art(this.dw, this.dh)); a.px.set(this.px); return a; }
  flipped(): Art { const a = Art.withDetail(this.s, () => new Art(this.dw, this.dh)); a.blit(this, 0, 0, true); return a; }
  /** Bounding box of opaque pixels, or null when empty. */
  bounds(): { x0: number; y0: number; x1: number; y1: number } | null {
    let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.px[y * this.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x0, y0, x1, y1 };
  }
  /**
   * Outline the silhouette (empty pixels next to opaque ones) with a darker
   * version of the neighbouring colour. Used after compositing parts.
   */
  outlineOuter(amount = 0.45): this {
    const src = new Uint32Array(this.px);
    const W = this.w, H = this.h;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (src[y * W + x]) continue;
      let n = 0;
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H && src[yy * W + xx]) { n = src[yy * W + xx]; break; }
      }
      if (n) this.px[y * W + x] = darken(n, amount);
    }
    return this;
  }
  /** RGBA bytes for ImageData. */
  rgba(): Uint8ClampedArray<ArrayBuffer> {
    const o = new Uint8ClampedArray(new ArrayBuffer(this.w * this.h * 4));
    for (let i = 0; i < this.px.length; i++) {
      const c = this.px[i];
      if (!c) continue;
      o[i * 4] = (c >> 16) & 255; o[i * 4 + 1] = (c >> 8) & 255; o[i * 4 + 2] = c & 255; o[i * 4 + 3] = 255;
    }
    return o;
  }
}

/** Darken a packed colour towards a deep purple (hue-shifted shadow, never black). */
export function darken(c: number, k: number): number {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const tr = 0x1a, tg = 0x10, tb = 0x2a;
  const f = (a: number, t: number) => Math.round(a + (t - a) * k);
  return 0x1000000 | (f(r, tr) << 16) | (f(g, tg) << 8) | f(b, tb);
}

export const art = (w: number, h: number) => new Art(w, h);
