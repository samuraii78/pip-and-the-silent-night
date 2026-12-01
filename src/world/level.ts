// A playable level: tile grid, decor, entity spawns and tile rendering.
import { generateLevel, type Scene, W, H } from './levelgen';
import { ladderBulbs, GROUND_ROW } from '../art/tiles';
import { paintRegion, repaintRect } from '../art/paint';
import { placeDecor, type Placed, type Anim, type Light } from '../art/decor';
import { Background } from '../art/background';
import { drawAnims, drawLights, drawFireTile, drawWaterTile } from '../art/fx';
import { TILE, TILES, tileDef, type ToolId } from './tiles';
import { createEntity, type Entity } from '../entities/entity';

export interface LevelInfo {
  id: string;
  name: string;
  subtitle: string;
  giftsNeeded: number;
  parSeconds: number;
  freeTool: ToolId;
  /** Tools the player is given when starting this level directly. */
  startTools: ToolId[];
}

export const LEVELS: Record<string, LevelInfo> = {
  '1': { id: '1', name: 'Peppermint Woods', subtitle: 'Bug squashing', giftsNeeded: 5, parSeconds: 120, freeTool: 'hammer', startTools: [] },
  '2': { id: '2', name: 'Frostbite Caverns', subtitle: 'Module updates', giftsNeeded: 5, parSeconds: 150, freeTool: 'torch', startTools: ['hammer'] },
  '3': { id: '3', name: 'Humbug Keep', subtitle: 'Security scanning', giftsNeeded: 4, parSeconds: 180, freeTool: 'boots', startTools: ['hammer', 'torch'] }
};

export class Level {
  readonly id: string;
  readonly info: LevelInfo;
  readonly grid: string[][];
  readonly scene: Scene;
  readonly theme: ReturnType<typeof generateLevel>['theme'];
  readonly widthPx = W * TILE;
  readonly heightPx = H * TILE;
  start = { x: 32, y: 160 };
  entities: Entity[] = [];
  /** Tools the player owns, set by the game so hidden tiles can check them. */
  playerTools: Set<string> = new Set();
  giftsTotal = 0;
  private layer: HTMLCanvasElement | null = null;
  private crumbling = new Map<string, number>();
  private restore = new Map<string, number>();
  private bg: Background | null = null;
  private placed: Placed[] = [];
  private lights: Light[] = [];
  private anims: Anim[] = [];
  private hall: [number, number] | null = null;

  constructor(id: string, variant = 0) {
    this.id = id;
    this.info = LEVELS[id] || LEVELS['1'];
    const gen = generateLevel(id, variant);
    this.grid = gen.grid;
    this.scene = gen.scene;
    this.theme = gen.theme;
    this.spawnEntities();
  }

  private spawnEntities(): void {
    const seenBoss = new Set<string>();
    for (let ty = 0; ty < H; ty++) {
      for (let tx = 0; tx < W; tx++) {
        const ch = this.grid[ty][tx];
        if (ch === '.' || TILES[ch]) continue;
        this.grid[ty][tx] = '.';
        if (ch === 'P') { this.start = { x: tx * TILE + 2, y: ty * TILE + 2 }; continue; }
        // 2x2 boss markers: spawn once at the top-left cell.
        if (ch === 'M' || ch === 'B') {
          const key = ch;
          if (seenBoss.has(key)) continue;
          seenBoss.add(key);
        }
        if (ch === 'G') this.giftsTotal++;
        const e = createEntity(ch, tx * TILE, ty * TILE, this);
        if (e) this.entities.push(e);
      }
    }
  }

  tile(tx: number, ty: number): string {
    if (tx < 0 || tx >= W) return '=';
    if (ty < 0 || ty >= H) return '.';
    return this.grid[ty][tx];
  }

  tileAtPx(px: number, py: number): string { return this.tile(Math.floor(px / TILE), Math.floor(py / TILE)); }

  isSolidTile(tx: number, ty: number, forPlayer = false): boolean {
    const d = tileDef(this.tile(tx, ty));
    if (d.solid) return true;
    if (d.solidWith && forPlayer) return this.playerTools.has(d.solidWith);
    return false;
  }

  setTile(tx: number, ty: number, ch: string): void {
    if (tx < 0 || tx >= W || ty < 0 || ty >= H) return;
    this.grid[ty][tx] = ch;
    this.repaint(tx, ty);
  }

  /** Called when something stands on a crumbling tile. */
  touchCrumble(tx: number, ty: number): void {
    const k = tx + ',' + ty;
    if (!this.crumbling.has(k)) this.crumbling.set(k, 40);
  }

  update(): void {
    for (const [k, t] of this.crumbling) {
      if (t <= 1) {
        this.crumbling.delete(k);
        const [tx, ty] = k.split(',').map(Number);
        this.setTile(tx, ty, '.');
        this.restore.set(k, 240);
      } else this.crumbling.set(k, t - 1);
    }
    for (const [k, t] of this.restore) {
      if (t <= 1) {
        this.restore.delete(k);
        const [tx, ty] = k.split(',').map(Number);
        this.setTile(tx, ty, 'c');
      } else this.restore.set(k, t - 1);
    }
  }

  isCrumbling(tx: number, ty: number): boolean { return this.crumbling.has(tx + ',' + ty); }

  // ---------- rendering ----------
  // Painting lives in src/art/*: tiles and decor are rendered pixel by pixel
  // into one cached layer (transparent where the parallax sky shows through);
  // animated tiles, decor animations and glows are drawn per frame for the
  // visible area only.

  private ensureArt(vw: number, vh: number): void {
    if (this.layer) return;
    const hallObj = this.scene.objs.find(o => o.kind === 'hall');
    this.hall = hallObj ? [hallObj.x, hallObj.x + (hallObj.w || 0) - 1] : null;
    this.placed = placeDecor(this.scene.objs, this.id);
    this.lights = this.placed.flatMap(p => p.lights);
    this.anims = this.placed.flatMap(p => p.anims);
    this.bg = new Background(this.id, this.scene, this.widthPx, this.heightPx, vw, vh);
    this.buildLayer();
  }

  /** TileSource for the art painters. */
  indoor(tx: number, ty: number): boolean {
    return !!this.hall && tx >= this.hall[0] && tx <= this.hall[1] && ty >= 6 && ty <= GROUND_ROW;
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, frame: number): void {
    this.ensureArt(vw, vh);
    const cx = Math.floor(camX), cy = Math.floor(camY);
    this.bg!.draw(ctx, cx, cy, frame);
    ctx.drawImage(this.layer!, cx, cy, vw, vh, 0, 0, vw, vh);
    // Animated tiles in view.
    const tx0 = Math.floor(cx / TILE), tx1 = Math.ceil((cx + vw) / TILE);
    const ty0 = Math.floor(cy / TILE), ty1 = Math.ceil((cy + vh) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const ch = this.tile(tx, ty);
      const x = tx * TILE - cx, y = ty * TILE - cy;
      switch (ch) {
        case '!': drawFireTile(ctx, x, y, tx, ty, frame); break;
        case 'W': drawWaterTile(ctx, x, y, tx, this.tile(tx, ty - 1) !== 'W', frame); break;
        case 'L': {
          const bulbs = ladderBulbs(tx, ty);
          for (let k = 0; k < bulbs.length; k++) {
            const ph = (Math.floor(frame / 20) + tx * 2 + ty + k * 3) % 5;
            if (ph === 0) continue;
            ctx.fillStyle = FAIRY[(tx + ty * 3 + k + Math.floor(frame / 100)) % FAIRY.length];
            ctx.fillRect(x + bulbs[k][0], y + bulbs[k][1], 1, 1);
            if (ph >= 3) { ctx.globalAlpha = 0.35; ctx.fillRect(x + bulbs[k][0] - 1, y + bulbs[k][1], 3, 1); ctx.fillRect(x + bulbs[k][0], y + bulbs[k][1] - 1, 1, 3); ctx.globalAlpha = 1; }
          }
          break;
        }
        case 'S':
          if (this.playerTools.has('goggles')) {
            ctx.fillStyle = 'rgba(160,230,255,0.28)'; ctx.fillRect(x, y + 1, 16, 4);
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            for (let i = 0; i < 16; i++) if (((i + tx * 16 + (frame >> 2)) % 6) < 3) ctx.fillRect(x + i, y, 1, 1);
            ctx.fillStyle = 'rgba(90,170,230,0.6)'; ctx.fillRect(x, y + 5, 16, 1);
          }
          break;
        case 'e':
          if (zapperOn(frame, tx)) {
            ctx.fillStyle = 'rgba(182,255,59,0.18)'; ctx.fillRect(x + 2, y, 12, 16);
            ctx.fillStyle = (frame >> 1) & 1 ? '#f0ffc0' : '#b6ff3b';
            let ax = x + 8;
            for (let j = 0; j < 16; j += 2) {
              const nx = x + 5 + Math.floor(hash01(tx * 31 + j, ty * 17 + (frame >> 1)) * 7);
              ctx.fillRect(Math.min(ax, nx), y + j, Math.abs(nx - ax) + 1, 1); ctx.fillRect(nx, y + j + 1, 1, 1);
              ax = nx;
            }
          }
          break;
        case 'w': {
          ctx.fillStyle = 'rgba(210,245,255,0.55)';
          for (let i = 0; i < 3; i++) {
            const yy = y + 16 - ((frame * 2 + i * 6 + tx * 5 + ty * 16) % 16);
            ctx.fillRect(x + 3 + i * 4 + ((frame >> 3) + i) % 2, yy, 1, 3);
          }
          break;
        }
        case 'c':
          if (this.isCrumbling(tx, ty)) {
            const dx = (frame >> 1) % 2 ? 1 : -1;
            ctx.drawImage(this.layer!, tx * TILE, ty * TILE, TILE, 8, x + dx, y, TILE, 8);
            ctx.fillStyle = '#a86a38';
            ctx.fillRect(x + ((frame * 5 + tx) % 14) + 1, y + 8 + (frame % 6), 1, 1);
          }
          break;
      }
    }
    drawAnims(ctx, this.anims, cx, cy, vw, vh, frame);
    drawLights(ctx, this.lights, cx, cy, vw, vh, frame);
  }

  private buildLayer(): void {
    const c = document.createElement('canvas');
    c.width = this.widthPx; c.height = this.heightPx;
    this.layer = c;
    const buf = paintRegion(this, this.placed, 0, 0, W - 1, H - 1);
    c.getContext('2d')!.putImageData(buf.toImageData(), 0, 0);
  }

  private repaint(tx: number, ty: number): void {
    if (!this.layer) return;
    const [x0, y0, x1, y1] = repaintRect(tx, ty);
    const buf = paintRegion(this, this.placed, x0, y0, x1, y1);
    this.layer.getContext('2d')!.putImageData(buf.toImageData(), x0 * TILE, y0 * TILE);
  }
}

const FAIRY = ['#ff3b3b', '#ffd447', '#4fa3ff', '#4ee07a', '#ff9cf0'];

function hash01(a: number, b: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function zapperOn(frame: number, tx: number): boolean {
  return ((frame + tx * 13) % 180) < 90;
}
