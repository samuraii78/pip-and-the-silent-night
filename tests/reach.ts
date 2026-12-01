// Tile-level reachability for level tests: which standing spots Pip can get to,
// given the tools he has. A conservative model of the real movement:
//  - walk, fall, climb ladders, drop through one-way floors;
//  - jump up to 3 tiles (5 with the Jingle Boots' double jump, 7 off a spring),
//    drifting up to 4 tiles sideways (2 at full height); needs headroom;
//  - short hops (level or down, up to 2 tiles across) are tapped jumps and need no headroom;
//  - wind lifts carry Pip to the top of their column and a little above;
//  - moving platforms count as a platform where the map places them.
// Breakable or gated tiles are open only if their `breakBy` (or `solidWith`) is in `have`.
import { W, H } from '../src/world/levelgen';
import { TILES } from '../src/world/tiles';

export type Grid = string[][];
export interface ReachOpts { have: Set<string>; boots: boolean; /** Flooded areas drained by a puzzle count as dry. */ drained?: boolean }

export const key = (x: number, y: number) => x + ',' + y;

export function makeReach(g: Grid, o: ReachOpts) {
  const at = (x: number, y: number) => (y < 0 ? '.' : y >= H || x < 0 || x >= W ? '=' : g[y][x]);
  const def = (c: string) => TILES[c] || {};
  const solid = (c: string) => { const d = def(c); if (!d.solid) return false; return !(d.breakBy && o.have.has(d.breakBy)); };
  const platformTop = (c: string) => !!def(c).oneWay || c === 'm' || (!!def(c).solidWith && o.have.has(def(c).solidWith!));
  const blocked = (x: number, y: number) => solid(at(x, y));
  const ladder = (x: number, y: number) => !!def(at(x, y)).ladder;
  const water = (x: number, y: number) => !!def(at(x, y)).water && !o.drained;
  const hazard = (x: number, y: number) => (!!def(at(x, y)).hazard && !(def(at(x, y)).water && o.drained)) || water(x, y);
  const support = (c: string) => solid(c) || platformTop(c) || !!def(c).ladder || c === 'T';
  const stand = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H && !blocked(x, y) && !hazard(x, y) && (support(at(x, y + 1)) || ladder(x, y));
  const clearCol = (x: number, y0: number, y1: number) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) if (blocked(x, y)) return false; return true; };
  const JUMP = o.boots ? 5 : 3, SPRING = 7;

  /** Every standing spot one move away from (x, y). */
  function moves(x: number, y: number): [number, number][] {
    const out: [number, number][] = [];
    const push = (a: number, b: number) => { if (stand(a, b)) out.push([a, b]); };
    const fall = (a: number, b: number) => { while (b < H - 1 && !blocked(a, b + 1) && !stand(a, b)) b++; push(a, b); };
    for (const dx of [-1, 1]) if (!blocked(x + dx, y)) { if (stand(x + dx, y)) push(x + dx, y); else if (!hazard(x + dx, y)) fall(x + dx, y); }
    if (ladder(x, y) || ladder(x, y + 1)) { push(x, y - 1); push(x, y + 1); }
    if (ladder(x, y - 1)) push(x, y - 1);
    if (platformTop(at(x, y + 1))) fall(x, y + 1);
    if (at(x, y) === 'w' || at(x, y + 1) === 'w') {
      let t = y; while (t > 0 && (at(x, t - 1) === 'w' || at(x, t) === 'w') && !blocked(x, t - 1)) t--;
      for (let k = 0; k <= 2 && t - k >= 0 && !blocked(x, t - k); k++) for (const dx of [-1, 0, 1]) push(x + dx, t - k);
    }
    // short hops along the row, over a hazard tile
    for (const dx of [-2, 2]) { const m = x + dx / 2; if (!blocked(m, y) && !blocked(x + dx, y)) push(x + dx, y); }
    const up = at(x, y + 1) === 'T' ? SPRING : JUMP;
    for (let dy = -up; dy <= 3; dy++) {
      const maxDx = dy <= -up + 1 ? 2 : 4 + (dy > 0 ? 1 : 0);
      for (let dx = -maxDx; dx <= maxDx; dx++) {
        const tx = x + dx, ty = y + dy;
        if (!stand(tx, ty)) continue;
        // A tapped jump rises less than a tile, so short level or downward hops need no headroom.
        const tap = dy >= 0 && Math.abs(dx) <= 2;
        const apex = tap ? y : Math.min(y, ty) - (dy < 0 ? 0 : 1);
        if (!clearCol(x, y, apex) || !clearCol(tx, ty, apex)) continue;
        let ok = true;
        for (let s = Math.min(x, tx); s <= Math.max(x, tx); s++) if (blocked(s, apex)) { ok = false; break; }
        if (ok) push(tx, ty);
      }
    }
    return out;
  }

  function bfs(sx: number, sy: number): Set<string> {
    const reach = new Set<string>([key(sx, sy)]);
    const q: [number, number][] = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift()!;
      for (const [a, b] of moves(x, y)) { const k = key(a, b); if (!reach.has(k)) { reach.add(k); q.push([a, b]); } }
    }
    return reach;
  }
  bfs.moves = moves;
  return bfs;
}

/** Is any reachable standing spot within one tile of (x, y)? (Pickups and switches are touched, not stood in.) */
export function near(set: Set<string>, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (set.has(key(x + dx, y + dy))) return true;
  return false;
}

export function find(g: Grid, ch: string): [number, number][] {
  const out: [number, number][] = [];
  g.forEach((r, y) => r.forEach((c, x) => { if (c === ch) out.push([x, y]); }));
  return out;
}
