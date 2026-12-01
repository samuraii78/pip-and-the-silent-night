// Level 1 (Peppermint Woods): Queen Regression, her three traps, the Riddling
// Snow Owl and the Star on the Great Tree. Everything here is registered for
// level '1' only, replacing the shared baseline boss and placeholder markers.
import { registerEntity } from '../entities/entity';
import { levelInits } from '../game/game';
import { TILE } from '../world/tiles';
import type { Level } from '../world/level';
import { QueenRegression } from './l1/queen';
import { BrickDropTrap, EggNest } from './l1/traps';
import { OwlStation, closeOwlPanel } from './l1/owl';
import { StarShard, StarStation, type ShardSpot } from './l1/star';
import { resetL1, l1 } from './l1/state';

/** Underground rows start here (the maze). */
const UNDER_ROW = 14;

/** Nearest run of 'U' tiles to (tx, ty), and whether it runs across or up. */
export function nearestBuildRun(grid: string[][], tx: number, ty: number): { tiles: [number, number][]; vertical: boolean } {
  let best: [number, number] | null = null, bd = Infinity;
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[0].length; x++) {
    if (grid[y][x] !== 'U') continue;
    const d = Math.abs(x - tx) + Math.abs(y - ty);
    if (d < bd) { bd = d; best = [x, y]; }
  }
  if (!best) return { tiles: [], vertical: false };
  const [bx, by] = best;
  const vertical = grid[by - 1]?.[bx] === 'U' || grid[by + 1]?.[bx] === 'U';
  const tiles: [number, number][] = [];
  if (vertical) {
    let y0 = by; while (grid[y0 - 1]?.[bx] === 'U') y0--;
    for (let y = y0; grid[y]?.[bx] === 'U'; y++) tiles.push([bx, y]);
  } else {
    let x0 = bx; while (grid[by][x0 - 1] === 'U') x0--;
    for (let x = x0; grid[by][x] === 'U'; x++) tiles.push([x, by]);
  }
  return { tiles, vertical };
}

/** Is this tile inside a walled hut (stone above it on the surface)? */
function inHut(lv: Level, tx: number, ty: number): boolean {
  if (ty >= UNDER_ROW) return false;
  for (let y = ty - 1; y >= Math.max(0, ty - 3); y--) if (lv.grid[y][tx] === '=') return true;
  return false;
}

// Puzzle stations: the owl sits by a horizontal outline (the bridge over the
// spike pit), the star plinth by a vertical one (the lift beside the tree).
registerEntity('p', (x, y, _c, lv) => {
  const run = nearestBuildRun(lv.grid, x / TILE, y / TILE);
  return run.vertical ? new StarStation(x, y, run.tiles) : new OwlStation(x, y, run.tiles);
}, '1');

registerEntity('+', (x, y, _c, lv) => {
  const tx = x / TILE, ty = y / TILE;
  const spot: ShardSpot = ty >= UNDER_ROW ? 'roots' : inHut(lv, tx, ty) ? 'hut' : 'treetops';
  return new StarShard(x, y, spot);
}, '1');

registerEntity('Z', (x, y, _c, lv) => (y / TILE >= UNDER_ROW ? new EggNest(x, y) : new BrickDropTrap(x, y, lv)), '1');

registerEntity('M', (x, y) => new QueenRegression(x, y), '1');

levelInits.push(g => {
  if (g.level.id !== '1') return;
  resetL1();
  closeOwlPanel();
  l1.shardsTotal = g.entities.filter(e => e instanceof StarShard).length || 4;
});
