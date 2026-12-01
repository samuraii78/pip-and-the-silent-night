// Region painter shared by the full layer build and single-tile repaints.
import { PixBuf } from './pixbuf';
import { paintBack, paintTileArt, type TileSource } from './tiles';
import type { Placed } from './decor';
import { TILE } from '../world/tiles';
import { W, H } from '../world/levelgen';

/** Paint backgrounds, decor and tiles for a tile rectangle (inclusive) into a fresh buffer. */
export function paintRegion(src: TileSource, placed: Placed[], tx0: number, ty0: number, tx1: number, ty1: number): PixBuf {
  const buf = new PixBuf(tx0 * TILE, ty0 * TILE, (tx1 - tx0 + 1) * TILE, (ty1 - ty0 + 1) * TILE);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) paintBack(buf, src, tx, ty);
  const rx0 = buf.x0, ry0 = buf.y0, rx1 = buf.x0 + buf.w, ry1 = buf.y0 + buf.h;
  // Bounding boxes are padded a little: some props draw sills/overhangs just outside them.
  for (const p of placed) if (p.x1 + 6 >= rx0 && p.x0 - 6 < rx1 && p.y1 + 6 >= ry0 && p.y0 - 6 < ry1) p.paint(buf);
  // Tiles one cell beyond the region too, so their overhangs (snow, icicles) are kept.
  for (let ty = Math.max(0, ty0 - 1); ty <= Math.min(H - 1, ty1 + 1); ty++)
    for (let tx = Math.max(0, tx0 - 1); tx <= Math.min(W - 1, tx1 + 1); tx++) paintTileArt(buf, src, tx, ty);
  return buf;
}

/** Tiles whose look depends on (tx, ty): the region to repaint after a change. */
export function repaintRect(tx: number, ty: number): [number, number, number, number] {
  // Depth shading looks up to 3 tiles up, so extend downwards.
  return [Math.max(0, tx - 1), Math.max(0, ty - 1), Math.min(W - 1, tx + 1), Math.min(H - 1, ty + 3)];
}
