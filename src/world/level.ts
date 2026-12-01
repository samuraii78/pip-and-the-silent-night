// A playable level: tile grid, decor, entity spawns and tile rendering.
import { generateLevel, SCENE, type Decor, W, H } from './levelgen';
import { TILE, TILES, tileDef, type ToolId } from './tiles';
import { createEntity, type Entity } from '../entities/entity';
import { WorldArt, zapperOn } from '../art/world';

export { zapperOn };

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
  /** World art (2x layer, parallax, effects); see src/art/. */
  readonly art: WorldArt;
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
    // Moving platforms sweep +-40 units around where they spawn: draw their rail.
    const tracks = this.entities.filter((e) => (e as { platform?: boolean }).platform).map((e) => ({ x0: e.x - 40, x1: e.x + e.w + 40, y: e.y + 3 }));
    this.art = new WorldArt(id, this.grid, this.decor, SCENE[id], tracks);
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

  /** Draw the world (parallax, static layer, animated tiles, lights) for the camera, in world units. */
  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, frame: number): void {
    this.art.drawBackground(ctx, camX, camY, vw, vh, frame);
    this.art.drawLayer(ctx, camX, camY, vw, vh);
    this.art.drawDynamic(ctx, this, camX, camY, vw, vh, frame);
  }

  private repaint(tx: number, ty: number): void {
    this.art.repaint(tx, ty);
  }
}
