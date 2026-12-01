// A playable level: tile grid, decor, entity spawns and tile rendering.
import { generateLevel, type Decor, W, H } from './levelgen';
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
  readonly decor: Decor[][];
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

  constructor(id: string, variant = 0) {
    this.id = id;
    this.info = LEVELS[id] || LEVELS['1'];
    const gen = generateLevel(id, variant);
    this.grid = gen.grid;
    this.decor = gen.decor;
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

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, frame: number): void {
    if (!this.layer) this.buildLayer();
    ctx.drawImage(this.layer!, Math.floor(camX), Math.floor(camY), vw, vh, 0, 0, vw, vh);
    // Dynamic tiles: hidden platforms, zappers, lifts, crumbling shake.
    const tx0 = Math.floor(camX / TILE), tx1 = Math.ceil((camX + vw) / TILE);
    const ty0 = Math.floor(camY / TILE), ty1 = Math.ceil((camY + vh) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const ch = this.tile(tx, ty);
      const x = tx * TILE - Math.floor(camX), y = ty * TILE - Math.floor(camY);
      if (ch === 'S' && this.playerTools.has('goggles')) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        for (let i = 0; i < 16; i += 4) ctx.fillRect(x + i, y, 2, 3);
        ctx.fillStyle = 'rgba(160,220,255,0.35)';
        ctx.fillRect(x, y + 3, 16, 2);
      } else if (ch === 'e') {
        const on = zapperOn(frame, tx);
        ctx.fillStyle = '#4a4a5a';
        ctx.fillRect(x + 7, y, 2, 16);
        if (on) {
          const cols = ['#ff3b3b', '#ffd447', '#4ee07a', '#4fa3ff'];
          for (let i = 0; i < 4; i++) { ctx.fillStyle = cols[(i + (frame >> 3)) % 4]; ctx.fillRect(x + 5, y + 2 + i * 4, 6, 3); }
          ctx.fillStyle = 'rgba(182,255,59,0.35)';
          ctx.fillRect(x + 2, y, 12, 16);
        }
      } else if (ch === 'w') {
        ctx.fillStyle = 'rgba(200,240,255,0.5)';
        for (let i = 0; i < 3; i++) {
          const yy = (y + 16 - ((frame * 2 + i * 6 + tx * 5) % 16));
          ctx.fillRect(x + 3 + i * 4, yy, 1, 4);
        }
      } else if (ch === 'c' && this.isCrumbling(tx, ty)) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(x + ((frame >> 1) % 2), y, 16, 5);
      }
    }
  }

  private buildLayer(): void {
    const c = document.createElement('canvas');
    c.width = this.widthPx; c.height = this.heightPx;
    this.layer = c;
    const g = c.getContext('2d')!;
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) this.paintCell(g, tx, ty);
  }

  private repaint(tx: number, ty: number): void {
    if (!this.layer) return;
    const g = this.layer.getContext('2d')!;
    for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (x >= 0 && y >= 0 && x < W && y < H) this.paintCell(g, x, y);
  }

  private paintCell(g: CanvasRenderingContext2D, tx: number, ty: number): void {
    const x = tx * TILE, y = ty * TILE;
    g.fillStyle = ty >= 14 ? this.theme.under : skyRow(this.theme.sky, ty);
    g.fillRect(x, y, TILE, TILE);
    const d = this.decor[ty][tx];
    const ch = this.grid[ty][tx];
    if (d && (ch === '.' || !tileDef(ch).solid)) {
      const inset = Math.max(0, Math.round(-d[1] * 16 / 12));
      g.fillStyle = d[0];
      g.fillRect(x + inset, y + inset, TILE - inset * 2, TILE - inset * 2);
    }
    paintTile(g, ch, x, y, tx, ty, this);
  }
}

export function zapperOn(frame: number, tx: number): boolean {
  return ((frame + tx * 13) % 180) < 90;
}

function skyRow(base: string, ty: number): string {
  // Slightly darker towards the top for a soft gradient.
  const f = 1 - Math.max(0, 6 - ty) * 0.04;
  const n = parseInt(base.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), gg = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return `rgb(${r},${gg},${b})`;
}

function hash(tx: number, ty: number): number {
  let h = (tx * 374761393 + ty * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function paintTile(g: CanvasRenderingContext2D, ch: string, x: number, y: number, tx: number, ty: number, lv: Level): void {
  const th = lv.theme;
  const above = lv.tile(tx, ty - 1);
  const exposed = !tileDef(above).solid;
  const px = (c: string, dx: number, dy: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x + dx, y + dy, w, h); };
  switch (ch) {
    case '#': {
      px(th.dirt, 0, 0, 16, 16);
      for (let i = 0; i < 4; i++) px('rgba(0,0,0,0.18)', Math.floor(hash(tx, ty + i) * 15), Math.floor(hash(tx + i, ty) * 15), 2, 1);
      if (exposed) {
        px('#eef4ff', 0, 0, 16, 5);
        px('#cfe0ff', 0, 4, 16, 1);
        for (let i = 0; i < 16; i += 3) if (hash(tx * 3 + i, ty) > 0.5) px('#eef4ff', i, 5, 2, 2);
      }
      break;
    }
    case '=': {
      const base = ty >= 14 ? th.deep : th.stone;
      px(base, 0, 0, 16, 16);
      px('rgba(0,0,0,0.22)', 0, 7, 16, 1);
      px('rgba(0,0,0,0.22)', 0, 15, 16, 1);
      px('rgba(0,0,0,0.22)', (ty % 2) ? 4 : 11, 0, 1, 7);
      px('rgba(0,0,0,0.22)', (ty % 2) ? 11 : 4, 8, 1, 7);
      px('rgba(255,255,255,0.12)', 0, 0, 16, 1);
      if (exposed && ty < 14 && lv.id !== '3') px('#eef4ff', 0, 0, 16, 3);
      break;
    }
    case '~':
      px('#9fe3ff', 0, 0, 16, 16); px('#d8f6ff', 0, 0, 16, 3); px('#6cc6ee', 0, 12, 16, 4);
      px('#ffffff', 2 + Math.floor(hash(tx, ty) * 8), 5, 4, 1);
      break;
    case 'I':
      px('#5fc3f0', 0, 0, 16, 16); px('#9fe3ff', 1, 1, 14, 14); px('#5fc3f0', 3, 3, 10, 10);
      px('#ffffff', 2, 2, 5, 1); px('#ffffff', 2, 2, 1, 4);
      break;
    case 'C':
      for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j += 4) px(((i + j) >> 2) % 2 ? '#f4f8ff' : '#e2445a', i, j, 1, 4);
      px('#5a1a26', 6, 2, 1, 4); px('#5a1a26', 7, 5, 1, 3); px('#5a1a26', 8, 8, 1, 4); px('#5a1a26', 9, 11, 1, 3);
      break;
    case 'D':
      px('#9a9a9a', 0, 0, 16, 16); px('#6e6e85', 1, 1, 14, 14);
      px('#f4f8ff', 3, 5, 1, 5); px('#f4f8ff', 4, 9, 1, 1); px('#f4f8ff', 5, 5, 1, 5); // v
      px('#f4f8ff', 8, 5, 4, 1); px('#f4f8ff', 11, 6, 1, 4); // 7
      break;
    case '!':
      px('#7a2a00', 0, 0, 16, 16);
      for (let i = 0; i < 16; i += 4) { px('#ff6a00', i, 4 + ((i >> 2) % 2) * 3, 3, 12); px('#ffd447', i + 1, 8 + ((i >> 2) % 2) * 2, 1, 6); }
      break;
    case 'Y':
      px('#3a2a10', 0, 0, 16, 16);
      for (let i = 1; i < 16; i += 4) px('#ffb000', i, 0, 2, 16);
      px('#b07800', 0, 7, 16, 2);
      break;
    case 'R':
      px('#8a5a35', 0, 0, 16, 16); px('#5a3620', 0, 0, 1, 16); px('#5a3620', 7, 0, 1, 16); px('#5a3620', 15, 0, 1, 16);
      px('#9a9a9a', 3, 3, 2, 2); px('#9a9a9a', 11, 11, 2, 2);
      break;
    case '-':
      px('#b07a48', 0, 1, 16, 4); px('#5a3620', 0, 5, 16, 1); px('#eef4ff', 0, 0, 16, 2);
      break;
    case 'c':
      px('#d9a066', 0, 1, 16, 5); px('#a0683c', 0, 5, 16, 1);
      px('#5a3620', 3, 2, 2, 1); px('#5a3620', 9, 3, 2, 1); px('#5a3620', 13, 2, 1, 1);
      break;
    case 'L':
      px('#1b6b38', 3, 0, 2, 16); px('#1b6b38', 11, 0, 2, 16);
      px('#2fa84f', 3, 3, 10, 2); px('#2fa84f', 3, 11, 10, 2);
      px('#d8283c', 4 + (ty % 2) * 7, 6, 2, 2); px('#ffd447', 11 - (ty % 2) * 7, 14, 2, 2);
      break;
    case '^':
      for (let i = 0; i < 4; i++) {
        const bx = i * 4;
        px('#cfe9ff', bx, 10, 4, 6); px('#cfe9ff', bx + 1, 6, 2, 4); px('#ffffff', bx + 1, 6, 1, 6);
      }
      break;
    case 'T':
      px('#ff8a1f', 0, 2, 16, 14); px('#d8283c', 7, 2, 2, 14); px('#d8283c', 0, 8, 16, 2);
      px('#ffd447', 5, 0, 3, 2); px('#ffd447', 9, 0, 3, 2);
      break;
    case 'U':
      g.strokeStyle = 'rgba(0,229,192,0.6)'; g.setLineDash([2, 2]); g.strokeRect(x + 0.5, y + 0.5, 15, 15); g.setLineDash([]);
      break;
    case 'W':
      px('rgba(60,140,255,0.6)', 0, 0, 16, 16);
      if (!tileDef(above).water) { px('#bfe0ff', 0, 0, 16, 1); px('#bfe0ff', (tx * 5) % 12, 2, 4, 1); }
      break;
    case 'w':
      px('rgba(160,220,255,0.18)', 0, 0, 16, 16);
      break;
  }
}
