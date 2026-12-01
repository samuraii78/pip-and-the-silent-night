// Region painter shared by the full layer build and the repaint after setTile.
// Pure (no DOM), so tests can check that a region repaint equals a full paint.
import { Bitmap } from './bitmap';
import { paintBack, paintTileArt, T, Back, type TileSource } from './tiles';
import type { Placed } from './decor';
import { palette, type Palette } from './palette';
import { tileDef } from '../world/tiles';
import { W, H } from '../world/levelgen';

/** Tiles a changed cell can influence: terrain looks 1 cell around (autotile, depth, AO) and overhangs 1 more. */
export const REPAINT_RADIUS = 2;

/** Back-wall kind per cell, decided once from the level's original layout. */
export function computeBackKinds(id: string, grid: string[][], scene: any): Uint8Array {
  const kinds = new Uint8Array(W * H);
  const solid = (tx: number, ty: number) => tx < 0 || tx >= W || (ty >= 0 && ty < H && !!tileDef(grid[ty][tx]).solid);
  const terrain = (tx: number, ty: number) => ty >= 0 && ty < H && tx >= 0 && tx < W && '#=~'.includes(grid[ty][tx]);
  const solidWithin = (tx: number, ty: number, dir: number, n: number) => { for (let i = 1; i <= n; i++) if (solid(tx + dir * i, ty)) return true; return false; };
  const hall = scene?.hall as number[] | undefined;
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    let k: Back = Back.Sky;
    if (hall && tx >= hall[0] && tx < hall[0] + hall[2] && ty >= 6 && ty <= hall[1]) k = Back.Hall;
    else if (ty >= 14) k = Back.Under;
    else if (ty >= 12 && solidWithin(tx, ty, -1, 10) && solidWithin(tx, ty, 1, 10)) k = Back.Under;
    else if (ty < 12 && (terrain(tx, ty - 1) || terrain(tx, ty - 2)) && solidWithin(tx, ty, -1, 4) && solidWithin(tx, ty, 1, 4)) k = Back.Inside;
    kinds[ty * W + tx] = k;
  }
  return kinds;
}

/** TileSource over a live grid. */
export class GridSource implements TileSource {
  readonly pal: Palette;
  readonly texCache = new Map<number, Float32Array>();
  constructor(readonly id: string, readonly grid: string[][], readonly kinds: Uint8Array) { this.pal = palette(id); }
  tile(tx: number, ty: number): string {
    if (tx < 0 || tx >= W) return '=';
    if (ty < 0 || ty >= H) return '.';
    return this.grid[ty][tx];
  }
  backKind(tx: number, ty: number): Back {
    if (tx < 0 || tx >= W || ty < 0 || ty >= H) return Back.Sky;
    return this.kinds[ty * W + tx] as Back;
  }
}

/** Paint back walls, decor and tiles for the inclusive tile rectangle into a fresh bitmap. */
export function paintRegion(src: TileSource, placed: Placed[], tx0: number, ty0: number, tx1: number, ty1: number): Bitmap {
  const buf = paintBackRegion(src, placed, tx0, ty0, tx1, ty1);
  paintTilesOver(buf, src);
  return buf;
}

/** Back walls and placed decor only: everything that never changes during play. */
export function paintBackRegion(src: TileSource, placed: Placed[], tx0: number, ty0: number, tx1: number, ty1: number): Bitmap {
  tx0 = Math.max(0, tx0); ty0 = Math.max(0, ty0); tx1 = Math.min(W - 1, tx1); ty1 = Math.min(H - 1, ty1);
  const buf = new Bitmap(tx0 * T, ty0 * T, (tx1 - tx0 + 1) * T, (ty1 - ty0 + 1) * T);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) paintBack(buf, src, tx, ty);
  for (const p of placed) if (p.x1 > buf.x0 && p.x0 < buf.x1 && p.y1 > buf.y0 && p.y0 < buf.y1) p.paint(buf);
  return buf;
}

/** Tile art over a back bitmap (one cell beyond it too, so overhangs like outlines, snow, icicles and roots are kept). */
export function paintTilesOver(buf: Bitmap, src: TileSource): void {
  const tx0 = buf.x0 / T, ty0 = buf.y0 / T, tx1 = buf.x1 / T - 1, ty1 = buf.y1 / T - 1;
  for (let ty = Math.max(0, ty0 - 1); ty <= Math.min(H - 1, ty1 + 1); ty++)
    for (let tx = Math.max(0, tx0 - 1); tx <= Math.min(W - 1, tx1 + 1); tx++) paintTileArt(buf, src, tx, ty);
}

/** Inclusive tile rectangle to repaint after (tx, ty) changed. */
export function repaintRect(tx: number, ty: number): [number, number, number, number] {
  const r = REPAINT_RADIUS;
  return [Math.max(0, tx - r), Math.max(0, ty - r), Math.min(W - 1, tx + r), Math.min(H - 1, ty + r)];
}
