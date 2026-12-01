// The world's art for one level: cached 2x static layer (back walls, decor,
// terrain, interactive tiles), parallax background, and per-frame effects.
import { W, H, type Decor } from '../world/levelgen';
import { TILE } from '../world/tiles';
import { paintRegion, paintBackRegion, paintTilesOver, repaintRect, computeBackKinds, GridSource } from './paint';
import { buildDecor, type DecorOut, type Track } from './decor';
import { buildBackground } from './background';
import { buildSprites, drawAnims, drawLights, drawLadderBulbs, toCanvas, type Sprites } from './fx';
import { T } from './tiles';
import { hash2, Bitmap } from './bitmap';

export interface LiveLevel {
  tile(tx: number, ty: number): string;
  isCrumbling(tx: number, ty: number): boolean;
  playerTools: Set<string>;
}

/** Same rule the player uses for zapper damage. */
export function zapperOn(frame: number, tx: number): boolean {
  return ((frame + tx * 13) % 180) < 90;
}

export class WorldArt {
  readonly src: GridSource;
  readonly decor: DecorOut;
  private layer: HTMLCanvasElement | null = null;
  private layerCtx: CanvasRenderingContext2D | null = null;
  private bg: { f: number; canvas: HTMLCanvasElement }[] | null = null;
  private sprites: Sprites | null = null;

  constructor(readonly id: string, grid: string[][], decorGrid: Decor[][], readonly scene: any, tracks: Track[]) {
    this.src = new GridSource(id, grid, computeBackKinds(id, grid, scene));
    this.decor = buildDecor(this.src, scene || {}, decorGrid, grid.map((r) => r.slice()), tracks);
  }

  /** Paint the whole static layer (2x). Pure; used by build and by tests. */
  paintAll() { return paintRegion(this.src, this.decor.placed, 0, 0, W - 1, H - 1); }

  private ensure(): void {
    if (this.layer) return;
    // Keep the back walls + decor: when a tile changes, only tile art is repainted over a copy of them.
    const buf = paintBackRegion(this.src, this.decor.placed, 0, 0, W - 1, H - 1);
    this.back = buf.data.slice();
    this.backW = buf.w;
    paintTilesOver(buf, this.src);
    this.layer = toCanvas(buf);
    this.layerCtx = this.layer.getContext('2d')!;
    this.bg = buildBackground(this.id, this.scene || {}).map((l) => ({ f: l.f, canvas: toCanvas(l.bmp) }));
    this.sprites = buildSprites(this.src.pal, this.id);
  }

  /** The cached layer canvas (built on first use). */
  layerCanvas(): HTMLCanvasElement { this.ensure(); return this.layer!; }

  private dirty: [number, number, number, number][] = [];
  private back: Uint32Array | null = null;
  private backW = 0;

  /** A tile changed: queue a repaint of the cells whose look depends on it (flushed once per frame). */
  repaint(tx: number, ty: number): void {
    if (this.layerCtx) this.dirty.push(repaintRect(tx, ty));
  }

  private flush(): void {
    if (!this.dirty.length) return;
    // Rows/columns of changes (bridges, gates, lift columns) become one region; scattered ones stay separate.
    let [a, b, c, d] = this.dirty[0];
    let sum = 0;
    for (const r of this.dirty) { a = Math.min(a, r[0]); b = Math.min(b, r[1]); c = Math.max(c, r[2]); d = Math.max(d, r[3]); sum += (r[2] - r[0] + 1) * (r[3] - r[1] + 1); }
    const rects = (c - a + 1) * (d - b + 1) <= sum ? [[a, b, c, d]] : this.dirty;
    this.dirty = [];
    for (const r of rects) this.paintRect(r[0], r[1], r[2], r[3]);
  }

  private paintRect(a: number, b: number, c: number, d: number): void {
    // Copy the cached back walls + decor for this region (cheap), then repaint just the tile art.
    a = Math.max(0, a); b = Math.max(0, b); c = Math.min(W - 1, c); d = Math.min(H - 1, d);
    const buf = new Bitmap(a * T, b * T, (c - a + 1) * T, (d - b + 1) * T);
    for (let y = 0; y < buf.h; y++) {
      const o = (buf.y0 + y) * this.backW + buf.x0;
      buf.data.set(this.back!.subarray(o, o + buf.w), y * buf.w);
    }
    paintTilesOver(buf, this.src);
    const img = this.layerCtx!.createImageData(buf.w, buf.h);
    new Uint32Array(img.data.buffer).set(buf.data);
    this.layerCtx!.putImageData(img, buf.x0, buf.y0);
  }

  drawBackground(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, frame: number): void {
    this.ensure();
    if (camY > 14 * TILE) return; // only underground on screen: the layer is opaque there
    for (const l of this.bg!) {
      const sx = Math.round(camX * l.f * 2), sy = Math.round(camY * l.f * 2);
      ctx.drawImage(l.canvas, sx, sy, vw * 2, vh * 2, 0, 0, vw, vh);
    }
    if (this.id !== '2') this.drawSnow(ctx, camX, camY, vw, vh, frame);
  }

  /** Gentle snowfall behind the terrain (never in front of gameplay). */
  private drawSnow(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, frame: number): void {
    ctx.fillStyle = 'rgba(220,230,255,0.55)';
    for (let i = 0; i < 70; i++) {
      const depth = 0.3 + hash2(i, 0, 5) * 0.5;
      const speed = 0.15 + depth * 0.35;
      const x = ((hash2(i, 1, 5) * (vw + 40) + Math.sin(frame / 60 + i) * 6 - camX * depth) % (vw + 40) + vw + 40) % (vw + 40) - 20;
      const y = ((hash2(i, 2, 5) * (vh + 20) + frame * speed - camY * depth) % (vh + 20) + vh + 20) % (vh + 20) - 10;
      const s = depth > 0.6 ? 1 : 0.5;
      ctx.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, s, s);
    }
  }

  drawLayer(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number): void {
    this.ensure();
    this.flush();
    ctx.drawImage(this.layer!, Math.round(camX * 2), Math.round(camY * 2), vw * 2, vh * 2, 0, 0, vw, vh);
  }

  /** Animated tiles, blinking lights and light pools for the visible area. */
  drawDynamic(ctx: CanvasRenderingContext2D, lv: LiveLevel, camX: number, camY: number, vw: number, vh: number, frame: number): void {
    this.ensure();
    const sp = this.sprites!;
    ctx.save();
    ctx.translate(-camX, -camY);
    const tx0 = Math.floor(camX / TILE), tx1 = Math.floor((camX + vw) / TILE);
    const ty0 = Math.floor(camY / TILE), ty1 = Math.floor((camY + vh) / TILE);
    const goggles = lv.playerTools.has('goggles');
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const ch = lv.tile(tx, ty);
      const x = tx * TILE, y = ty * TILE;
      const vUp = lv.tile(tx, ty - 1) === ch ? 1 : 0, vDn = lv.tile(tx, ty + 1) === ch ? 2 : 0;
      const hL = lv.tile(tx - 1, ty) === ch ? 0 : 1, hR = lv.tile(tx + 1, ty) === ch ? 0 : 2;
      switch (ch) {
        case '!': ctx.drawImage(sp.fire[vUp | vDn][((frame >> 2) + tx) % 8], x, y, 16, 16); break;
        case 'e': {
          const on = zapperOn(frame, tx);
          const warn = !on && ((frame + tx * 13) % 180) > 165 && (frame & 4);
          ctx.drawImage(on || warn ? sp.zapOn[vUp | vDn][(frame >> 2) % 4] : sp.zapOff[vUp | vDn], x, y, 16, 16);
          break;
        }
        case 'W': ctx.drawImage((lv.tile(tx, ty - 1) === 'W' ? sp.waterBody : sp.waterTop)[((frame >> 3) + tx) % 16], x, y, 16, 16); break;
        case 'w': ctx.drawImage(sp.lift[(frame >> 1) % 16], x, y, 16, 16); break;
        case 'c': {
          const crumbling = lv.isCrumbling(tx, ty);
          const jx = crumbling ? (((frame >> 1) & 1) ? 0.5 : -0.5) : 0;
          ctx.drawImage((crumbling ? sp.cookieCrack : sp.cookie)[hL | hR], x + jx, y - 1, 16, 17);
          break;
        }
        case 'S':
          if (goggles) { ctx.globalAlpha = 0.75 + 0.25 * Math.sin(frame / 8); ctx.drawImage(sp.holo[hL | hR], x, y, 16, 16); ctx.globalAlpha = 1; }
          break;
        case 'L': drawLadderBulbs(ctx, tx * T, ty * T, ty, frame); break;
      }
    }
    const X0 = camX * 2, Y0 = camY * 2, X1 = (camX + vw) * 2, Y1 = (camY + vh) * 2;
    drawAnims(ctx, this.decor.anims, sp, X0, Y0, X1, Y1, frame);
    drawLights(ctx, this.decor.lights, camX, camY, camX + vw, camY + vh, frame);
    ctx.restore();
  }
}
