// Parallax backgrounds drawn behind the tile layer. Every layer is
// pre-rendered once per level; per frame we only blit them with an offset
// (factor x camera) and animate the aurora and a few twinkling stars.
import { PixBuf, ramp, hash2, vnoise, fbm, bayer, mix, type RGB } from './pixbuf';
import type { Scene } from '../world/levelgen';

interface Layer { canvas: HTMLCanvasElement; f: number }

const T = 16;

/** Ground camera height used to align far layers with the play field. */
const CAM_GROUND = 82;

export class Background {
  private layers: Layer[] = [];
  private aurora: HTMLCanvasElement | null = null;
  private auroraF = 0.08;
  private twinkles: [number, number, number][] = [];
  private skyF = 0.08;

  constructor(readonly id: string, scene: Scene, readonly levelW: number, readonly levelH: number, readonly vw: number, readonly vh: number) {
    if (id === '2') this.buildCave(scene);
    else this.buildSky(scene);
  }

  private size(f: number): [number, number] {
    return [Math.ceil(this.vw + (this.levelW - this.vw) * f) + 2, Math.ceil(this.vh + (this.levelH - this.vh) * f) + 2];
  }

  /** Map a level x (px) into layer coordinates so it lines up when centred on screen. */
  private lx(x: number, f: number): number { return Math.round(this.vw / 2 + (x - this.vw / 2) * f); }
  /** Map a level y (px) into layer coordinates, aligned at camera height c0. */
  private ly(y: number, f: number, c0 = CAM_GROUND): number { return Math.round(y - c0 + c0 * f); }

  // ---------- open sky (Peppermint Woods, Humbug Keep) ----------

  private buildSky(scene: Scene): void {
    const keep = this.id === '3';
    const f = this.skyF;
    const [w, h] = this.size(f);
    const b = new PixBuf(0, 0, w, h);
    const SKY: RGB[] = keep
      ? [0x07040c, 0x0e0818, 0x170d24, 0x221330, 0x2e1a3c, 0x44224a, 0x5c2c4e]
      : [0x05081a, 0x0a1028, 0x101838, 0x172248, 0x1f2c5a, 0x2a3a6e, 0x3a4c82];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = y / (h * 0.78);
      b.set(x, y, ramp(SKY, Math.min(1, t * t * 0.9 + 0.05), x, y, 1.2));
    }
    // Stars: the design's star positions plus a field of faint ones.
    const star = (x: number, y: number, k: number) => {
      const br = hash2(x, y, 3);
      if (br > 0.85) { b.set(x, y, 0xffffff); b.blend(x - 1, y, 0xbcd0ff, 0.5); b.blend(x + 1, y, 0xbcd0ff, 0.5); b.blend(x, y - 1, 0xbcd0ff, 0.5); b.blend(x, y + 1, 0xbcd0ff, 0.5); }
      else b.set(x, y, mix(0x8090c0, 0xffffff, br));
      if (k % 3 === 0) this.twinkles.push([x, y, k * 17]);
    };
    scene.stars.forEach(([sx, sy], k) => star(this.lx(sx * T + 5 + (k % 7), f), sy * T + 6 + (k * 5) % 9, k));
    for (let k = 0; k < 260; k++) {
      const x = Math.floor(hash2(k, 1, 11) * w), y = Math.floor(Math.pow(hash2(k, 2, 11), 1.6) * h * 0.7);
      b.set(x, y, mix(0x303a68, 0xc0c8f0, hash2(k, 3, 11) * hash2(k, 4, 11)));
    }
    // Moon with a dithered halo.
    const mx = Math.round(w * (keep ? 0.62 : 0.78)), my = keep ? 34 : 26, mr = keep ? 13 : 9;
    for (let y = my - mr * 4; y <= my + mr * 4; y++) for (let x = mx - mr * 4; x <= mx + mr * 4; x++) {
      const d = Math.hypot(x - mx, y - my);
      if (d <= mr) {
        const sh = ((x - mx) + (y - my)) / mr;
        const crater = vnoise(x, y, 4, 5) > 0.66 ? -0.12 : 0;
        const moon: RGB[] = keep ? [0x8a6a70, 0xc8a8a0, 0xecd4c0, 0xfff0e0] : [0x8a94b8, 0xc4cce4, 0xe8eefb, 0xffffff];
        b.set(x, y, ramp(moon, 0.9 - Math.max(0, sh) * 0.15 + crater, x, y, 0.6));
      } else {
        const a = Math.max(0, 1 - (d - mr) / (mr * 3));
        if (bayer(x, y) < a * a) b.blend(x, y, keep ? 0xd0a0b0 : 0xa0b4ff, 0.18);
      }
    }
    this.layers.push({ canvas: b.toCanvas(), f });
    if (scene.aurora) this.buildAurora(w);
    if (keep) { this.buildMountains(0.22, [[8, 10, 5], [30, 14, 6], [58, 12, 7], [80, 13, 5]], 0x180e22, 0x2c1c3a, false); this.buildTowers(scene); }
    else {
      this.buildMountains(0.16, [[24, 12, 6], [55, 14, 7], [86, 12, 6]], 0x1a2450, 0x3a4a80, true, true);
      this.buildMountains(0.3, scene.objs.filter(o => o.kind === 'mountain').map(o => [o.x, o.w || 10, o.h || 7]), 0x1e2858, 0x3a4878, true);
      this.buildHills();
    }
  }

  private buildAurora(w: number): void {
    const h = 72;
    const b = new PixBuf(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const c = 30 + Math.sin(x / 47) * 12 + Math.sin(x / 19 + 1) * 5;
      const ray = 0.35 + vnoise(x, 0, 5, 7) * 0.45 + vnoise(x, 0, 23, 8) * 0.4;
      for (let y = 0; y < h; y++) {
        const d = y - c;
        let a = d > 0 ? Math.max(0, 1 - d / 5) : Math.max(0, 1 + d / 30);
        a *= ray;
        if (a <= 0.02) continue;
        const col = d > -4 ? 0x50f0b0 : d > -14 ? 0x40c8b8 : 0x6a70e0;
        const q = Math.floor((a * 4 + bayer(x, y) - 0.5)) / 4;
        if (q > 0) b.blend(x, y, col, q * 0.55);
      }
    }
    this.aurora = b.toCanvas();
  }

  private buildMountains(f: number, peaks: number[][], body: RGB, rim: RGB, snowy: boolean, hazy = false): void {
    const [w, h] = this.size(f);
    const b = new PixBuf(0, 0, w, h);
    const baseY = this.ly(12 * T, f);
    // Ridge height per column: max over peaks of a noisy triangle.
    const ridge = new Float32Array(w).fill(-1);
    const peakAt = new Int32Array(w).fill(0);
    peaks.forEach(([cx, hw, ht], k) => {
      const px = this.lx(cx * T + 8, f), hwp = hw * T * (hazy ? 1.4 : 1), hp = ht * T * (hazy ? 0.75 : 1);
      for (let x = Math.max(0, Math.floor(px - hwp * 1.3)); x < Math.min(w, px + hwp * 1.3); x++) {
        const t = Math.abs(x - px) / hwp;
        let y = hp * Math.max(0, 1 - t) + (fbm(x, k * 50, 18, 3 + k) - 0.5) * hp * 0.22 * (1 - Math.min(1, t));
        y += (vnoise(x, k, 5, 9) - 0.5) * 4;
        if (y > ridge[x]) { ridge[x] = y; peakAt[x] = px; }
      }
    });
    for (let x = 0; x < w; x++) {
      const top = ridge[x] > 0 ? baseY - ridge[x] : baseY + 4;
      for (let y = Math.floor(top); y < h; y++) {
        const fromTop = y - top;
        const peakH = ridge[x];
        const lit = x < peakAt[x];
        let col: RGB;
        if (hazy) {
          col = mix(body, rim, 0.3 + (lit ? 0.15 : 0) - Math.min(1, fromTop / 80) * 0.3);
          if (snowy && fromTop < peakH * 0.35 + (vnoise(x, y, 6, 2) - 0.5) * 10) col = mix(col, 0x8a9ad0, lit ? 0.5 : 0.25);
        } else {
          const gully = vnoise(x * 2.2, y * 0.35, 6, 4) < 0.22;
          let v = (lit ? 0.42 : 0.24) + (fbm(x, y, 7, 5) - 0.5) * 0.3 - Math.min(1, fromTop / 140) * 0.3;
          if (gully) v -= 0.08;
          const ROCK: RGB[] = [mix(body, 0x000000, 0.4), body, mix(body, rim, 0.5), rim];
          col = ramp(ROCK, v, x, y);
          const snowLine = peakH * 0.5 + (vnoise(x, 0, 7, 6) - 0.5) * 18 + (gully ? -10 : 0);
          if (snowy && fromTop < snowLine) {
            const SN: RGB[] = [0x222a58, 0x38467a, 0x56689c, 0x7a8cbc, 0xa2b2d8];
            col = ramp(SN, (lit ? 0.68 : 0.26) - fromTop / 300 + (gully ? -0.25 : 0), x, y);
          }
          if (fromTop < 1) col = snowy ? (lit ? 0xd8e2f8 : 0x8a9ad0) : mix(body, rim, 0.7);
        }
        if (y > baseY - 6) col = mix(col, hazy ? body : mix(body, 0x000000, 0.3), Math.min(1, (y - baseY + 6) / 20));
        b.set(x, y, col);
      }
    }
    this.layers.push({ canvas: b.toCanvas(), f });
  }

  private buildHills(): void {
    const f = 0.5;
    const [w, h] = this.size(f);
    const b = new PixBuf(0, 0, w, h);
    const baseY = this.ly(12 * T, f);
    const HILL: RGB[] = [0x1a2246, 0x26305c, 0x34427a, 0x4a5a96, 0x6878b4];
    const tops = new Int32Array(w);
    for (let x = 0; x < w; x++) {
      const top = baseY - 26 - Math.round(Math.sin(x / 60) * 10 + vnoise(x, 0, 30, 4) * 14);
      tops[x] = top;
      for (let y = top; y < h; y++) {
        const v = 0.7 - (y - top) / 60 + (vnoise(x, y, 8, 5) - 0.5) * 0.2;
        b.set(x, y, ramp(HILL, y === top ? 0.95 : v, x, y));
      }
    }
    // Silhouette pines on the hills.
    for (let k = 0; k < w / 9; k++) {
      const x = Math.floor(hash2(k, 1, 21) * w), hgt = 10 + Math.floor(hash2(k, 2, 21) * 18);
      const by = tops[Math.min(w - 1, x)] + 4;
      for (let j = 0; j < hgt; j++) {
        const half = Math.floor(j * 0.33) + ((j % 4) === 3 ? 1 : 0);
        for (let i = -half; i <= half; i++) b.set(x + i, by - hgt + j, j < 2 || (i === -half && j % 4 < 2) ? 0x6878b4 : 0x121a38);
      }
      b.set(x, by, 0x121a38);
    }
    this.layers.push({ canvas: b.toCanvas(), f });
  }

  private buildTowers(scene: Scene): void {
    const f = 0.45;
    const [w, h] = this.size(f);
    const b = new PixBuf(0, 0, w, h);
    const ST: RGB[] = [0x0c0814, 0x160f22, 0x221830, 0x30223f, 0x40304f];
    const wallTop = this.ly(5 * T + 4, f, 0);
    // Curtain wall with crenellations across the whole layer.
    for (let x = 0; x < w; x++) for (let y = wallTop - ((x % 12) < 6 ? 6 : 0); y < h; y++) {
      const v = 0.35 + (vnoise(x, y, 6, 3) - 0.5) * 0.2 + ((y - wallTop) % 9 === 0 ? -0.15 : 0);
      b.set(x, y, ramp(ST, v, x, y));
    }
    for (let x = 0; x < w; x += 37) if (hash2(x, 0, 4) > 0.5) { b.rect(x, wallTop + 10, 2, 3, 0xffb040); b.set(x, wallTop + 10, 0xffe0a0); }
    const towers = scene.objs.filter(o => o.kind === 'tower');
    const tallest = towers.reduce((m, o) => ((o.h || 0) > (m.h || 0) ? o : m), towers[0]);
    for (const t of towers) {
      const cx = this.lx(t.x * T + 16, f), th = (t.h || 3) * T + 24, top = wallTop - th;
      const r = 11;
      for (let y = top; y < wallTop + 2; y++) for (let x = cx - r; x <= cx + r; x++) {
        const rel = (x - cx) / r;
        const v = 0.55 - rel * 0.35 - Math.abs(rel) * Math.abs(rel) * 0.2 + (vnoise(x, y, 4, 7) - 0.5) * 0.2 + ((y - top) % 8 === 0 ? -0.15 : 0);
        b.set(x, y, ramp(ST, v, x, y));
      }
      // Crenellations, conical roof with a red pennant.
      for (let x = cx - r - 1; x <= cx + r + 1; x++) { b.set(x, top, ST[3]); if (((x - cx + 20) % 5) < 3) { b.set(x, top - 1, ST[3]); b.set(x, top - 2, ST[4]); } }
      const roofH = 22;
      for (let j = 0; j < roofH; j++) {
        const half = Math.round((j / roofH) * (r + 2));
        for (let i = -half; i <= half; i++) {
          const rel = i / Math.max(1, half);
          b.set(cx + i, top - 3 - roofH + j, ramp([0x2a0810, 0x5a0c1c, 0x8e1328, 0xc0223a], 0.7 - rel * 0.4 - j / 80, cx + i, top - roofH + j));
        }
      }
      const fy = top - 3 - roofH;
      for (let j = 0; j < 7; j++) b.set(cx, fy - j, ST[4]);
      b.rect(cx + 1, fy - 7, 5, 1, 0xd8283c); b.rect(cx + 1, fy - 6, 3, 1, 0xa01a2a);
      // Lit windows.
      for (let k = 0; k < (t.h || 3); k++) {
        const wy = top + 10 + k * 14;
        if (wy > wallTop - 6) break;
        const wx = cx - 2 + (k & 1 ? 3 : -3);
        const lit = hash2(t.x, k, 9) > 0.35;
        b.rect(wx, wy, 3, 5, lit ? 0xffa040 : 0x0a0610); if (lit) { b.set(wx + 1, wy, 0xffe0a0); b.blend(wx - 1, wy + 2, 0xffa040, 0.3); b.blend(wx + 3, wy + 2, 0xffa040, 0.3); }
        b.rect(wx, wy - 1, 3, 1, ST[0]);
      }
      // Bell tower: open belfry with a bronze bell.
      if (t === tallest) {
        const by = top + 6;
        b.rect(cx - 6, by, 13, 12, 0x08050c);
        b.rect(cx - 3, by + 3, 7, 6, 0xb07800); b.rect(cx - 4, by + 8, 9, 2, 0xd8a020); b.set(cx - 2, by + 4, 0xffe080); b.set(cx, by + 10, 0x5a3a08);
        b.rect(cx - 7, by - 1, 15, 1, ST[4]);
      }
    }
    this.layers.push({ canvas: b.toCanvas(), f });
  }

  // ---------- cave (Frostbite Caverns) ----------

  private buildCave(scene: Scene): void {
    const f0 = this.skyF;
    const [w0, h0] = this.size(f0);
    const b0 = new PixBuf(0, 0, w0, h0);
    const DEEP: RGB[] = [0x020508, 0x050b10, 0x08121a, 0x0c1a24, 0x12232f];
    for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) {
      const v = 0.35 + (fbm(x, y, 24, 2) - 0.5) * 0.6 + Math.sin(y / 30) * 0.05;
      b0.set(x, y, ramp(DEEP, v, x, y));
    }
    scene.stars.forEach(([sx, sy], k) => {
      const x = this.lx(sx * T + (k % 9), f0), y = sy * T + (k * 7) % 12;
      b0.set(x, y, 0x7fe6ff); b0.blend(x + 1, y, 0x7fe6ff, 0.3); b0.blend(x - 1, y, 0x7fe6ff, 0.3);
      if (k % 2 === 0) this.twinkles.push([x, y, k * 23]);
    });
    this.layers.push({ canvas: b0.toCanvas(), f: f0 });
    // Far cave wall with hanging rock and columns.
    for (const [f, dark, light, seed] of [[0.3, 0x08131c, 0x1a3040, 3], [0.55, 0x050c12, 0x10202c, 9]] as [number, RGB, RGB, number][]) {
      const [w, h] = this.size(f);
      const b = new PixBuf(0, 0, w, h);
      const R: RGB[] = [mix(dark, 0, 0.3), dark, mix(dark, light, 0.5), light];
      const floorY = this.ly(12 * T, f);
      for (let x = 0; x < w; x++) {
        // Ceiling hangs down with stalactite teeth; floor rises with stalagmites.
        const teeth = Math.pow(Math.max(0, vnoise(x, 0, 7, seed) - 0.3), 2) * 70 + vnoise(x, 0, 40, seed + 1) * 20;
        const ceil = 8 + teeth * (f > 0.4 ? 1.2 : 0.8);
        const mounds = Math.pow(Math.max(0, vnoise(x, 9, 9, seed + 2) - 0.45), 2) * 90 + vnoise(x, 3, 50, seed + 3) * 18;
        const floor = floorY - mounds * (f > 0.4 ? 1 : 0.8);
        const column = vnoise(x, 5, 60, seed + 4) > 0.78 && f < 0.4;
        for (let y = 0; y < h; y++) {
          if (!(y < ceil || y > floor || column)) continue;
          const edge = Math.min(Math.abs(y - ceil), Math.abs(y - floor));
          let v = 0.4 + (fbm(x, y, 10, seed) - 0.5) * 0.5 + (edge < 2 ? 0.25 : 0);
          if (column) v -= 0.1;
          b.set(x, y, ramp(R, v, x, y));
        }
        // Faint crystal glints in the far wall.
        if (f < 0.4 && hash2(x, 0, seed) > 0.985) { const y = Math.floor(ceil + 4 + hash2(x, 1, seed) * 30); b.set(x, y, 0x5fc3f0); b.set(x, y + 1, 0x2f86bf); }
      }
      this.layers.push({ canvas: b.toCanvas(), f });
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, frame: number): void {
    for (let i = 0; i < this.layers.length; i++) {
      const L = this.layers[i];
      ctx.drawImage(L.canvas, -Math.round(camX * L.f), -Math.round(camY * L.f));
      if (i === 0) this.drawSkyFx(ctx, camX, camY, frame);
    }
  }

  private drawSkyFx(ctx: CanvasRenderingContext2D, camX: number, camY: number, frame: number): void {
    const ox = -Math.round(camX * this.skyF), oy = -Math.round(camY * this.skyF);
    // Twinkling stars.
    for (const [x, y, ph] of this.twinkles) {
      const sx = x + ox, sy = y + oy;
      if (sx < 0 || sy < 0 || sx > this.vw || sy > this.vh) continue;
      const t = (frame + ph) % 150;
      if (t < 12) {
        ctx.fillStyle = this.id === '2' ? '#bff4ff' : '#ffffff';
        ctx.fillRect(sx, sy, 1, 1);
        if (t > 3 && t < 9) { ctx.globalAlpha = 0.6; ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3); ctx.globalAlpha = 1; }
      }
    }
    // Aurora: curtain slices that sway and breathe.
    if (this.aurora && oy > -90) {
      const a = this.aurora;
      const prev = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      const sliceW = 4;
      const startX = Math.max(0, Math.floor(-ox / sliceW) * sliceW);
      for (let x = startX; x < a.width && x + ox < this.vw; x += sliceW) {
        const dy = Math.round(Math.sin(frame / 70 + x / 40) * 3 + Math.sin(frame / 43 + x / 13) * 1.5);
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(frame / 90 + x / 60);
        ctx.drawImage(a, x, 0, sliceW, a.height, x + ox, 4 + dy + oy, sliceW, a.height);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = prev;
    }
  }
}
