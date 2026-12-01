// "Raise the Power, Lower the Bridge": the winch wiring grid. Pure logic, no DOM.
// Each tile is a 4-bit mask of its connections (N=1, E=2, S=4, W=8). Power enters
// the left column at `srcRow` from the west and must leave the right column at
// `sinkRow` to the east. The grid is generated from a random path, so a solution
// always exists; then every tile is spun to a random orientation.

export const N = 1, E = 2, S = 4, Wd = 8;

export interface WiringGrid {
  cols: number;
  rows: number;
  /** Row-major masks, cols * rows. */
  tiles: number[];
  srcRow: number;
  sinkRow: number;
  /** One known-good orientation for every tile (kept for tests and hints). */
  solution: number[];
}

/** Rotate a connection mask 90 degrees clockwise. */
export function rotateMask(m: number): number {
  return ((m << 1) | (m >> 3)) & 15;
}

const DIRS: [number, number, number, number][] = [
  // bit, dx, dy, opposite bit
  [N, 0, -1, S], [E, 1, 0, Wd], [S, 0, 1, N], [Wd, -1, 0, E]
];

/** Box-drawing glyph for a two-way tile. */
export function glyph(m: number): string {
  switch (m) {
    case N | S: return '┃';
    case E | Wd: return '━';
    case N | E: return '┗';
    case E | S: return '┏';
    case S | Wd: return '┓';
    case N | Wd: return '┛';
    default: return '·';
  }
}

/** Indices of tiles that carry power from the source. */
export function poweredTiles(g: WiringGrid): Set<number> {
  const on = new Set<number>();
  const start = g.srcRow * g.cols;
  if (!(g.tiles[start] & Wd)) return on;
  const q = [start];
  on.add(start);
  while (q.length) {
    const i = q.shift()!;
    const x = i % g.cols, y = Math.floor(i / g.cols);
    for (const [bit, dx, dy, opp] of DIRS) {
      if (!(g.tiles[i] & bit)) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= g.cols || ny >= g.rows) continue;
      const j = ny * g.cols + nx;
      if (on.has(j) || !(g.tiles[j] & opp)) continue;
      on.add(j);
      q.push(j);
    }
  }
  return on;
}

/** True when power flows from the source all the way out to the winch. */
export function isSolved(g: WiringGrid): boolean {
  const sink = g.sinkRow * g.cols + g.cols - 1;
  return poweredTiles(g).has(sink) && (g.tiles[sink] & E) !== 0;
}

export function rotateTile(g: WiringGrid, i: number): void {
  g.tiles[i] = rotateMask(g.tiles[i]);
}

/** Random simple path of cells from (0, srcRow) to (cols-1, sinkRow). */
function randomPath(cols: number, rows: number, srcRow: number, sinkRow: number, rand: () => number): number[] {
  const goal = sinkRow * cols + cols - 1;
  const path: number[] = [srcRow * cols];
  const seen = new Set(path);
  // Iterative DFS with shuffled neighbours; a 4x3 grid always has a path, so this ends quickly.
  const options: number[][] = [];
  const shuffled = (i: number) => {
    const x = i % cols, y = Math.floor(i / cols);
    const nb = DIRS.map(([, dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows).map(([a, b]) => b * cols + a);
    for (let k = nb.length - 1; k > 0; k--) { const r = Math.floor(rand() * (k + 1)); [nb[k], nb[r]] = [nb[r], nb[k]]; }
    return nb;
  };
  options.push(shuffled(path[0]));
  while (path[path.length - 1] !== goal) {
    const opts = options[options.length - 1];
    const next = opts.pop();
    if (next === undefined) { seen.delete(path.pop()!); options.pop(); continue; }
    if (seen.has(next)) continue;
    path.push(next); seen.add(next); options.push(shuffled(next));
  }
  return path;
}

function dirBetween(a: number, b: number, cols: number): number {
  const ax = a % cols, ay = Math.floor(a / cols), bx = b % cols, by = Math.floor(b / cols);
  if (bx > ax) return E;
  if (bx < ax) return Wd;
  if (by > ay) return S;
  return N;
}

const TWO_WAY = [N | S, E | Wd, N | E, E | S, S | Wd, N | Wd];

/** Deal a fresh grid. It is never already solved, and always solvable. */
export function generateWiring(rand: () => number = Math.random, cols = 4, rows = 3): WiringGrid {
  const srcRow = Math.floor(rand() * rows), sinkRow = Math.floor(rand() * rows);
  const path = randomPath(cols, rows, srcRow, sinkRow, rand);
  const solution = new Array(cols * rows).fill(0).map(() => TWO_WAY[Math.floor(rand() * TWO_WAY.length)]);
  path.forEach((cell, k) => {
    const into = k === 0 ? Wd : dirBetween(cell, path[k - 1], cols);
    const out = k === path.length - 1 ? E : dirBetween(cell, path[k + 1], cols);
    solution[cell] = into | out;
  });
  const g: WiringGrid = { cols, rows, tiles: [...solution], srcRow, sinkRow, solution };
  for (let tries = 0; tries < 50; tries++) {
    g.tiles = solution.map(m => { let r = m; const n = Math.floor(rand() * 4); for (let k = 0; k < n; k++) r = rotateMask(r); return r; });
    if (!isSolved(g)) break;
  }
  if (isSolved(g)) rotateTile(g, srcRow * cols); // vanishingly unlikely; one spin breaks the entry
  if (isSolved(g)) rotateTile(g, srcRow * cols);
  return g;
}

/** Tile name as shown in the terminal, e.g. "B2". */
export function cellName(g: WiringGrid, i: number): string {
  return String.fromCharCode(65 + (i % g.cols)) + (Math.floor(i / g.cols) + 1);
}

/** ASCII diagram for the terminal body. Powered tiles are drawn in [brackets]. */
export function renderWiring(g: WiringGrid): string[] {
  const on = poweredTiles(g);
  const out: string[] = [];
  out.push('          ' + Array.from({ length: g.cols }, (_, c) => ` ${String.fromCharCode(65 + c)} `).join(' '));
  for (let r = 0; r < g.rows; r++) {
    let row = (r === g.srcRow ? ' PWR ━━▶ ' : '         ') + (r + 1);
    for (let c = 0; c < g.cols; c++) {
      const i = r * g.cols + c;
      const ch = glyph(g.tiles[i]);
      row += on.has(i) ? `[${ch}] ` : ` ${ch}  `;
    }
    if (r === g.sinkRow) row += isSolved(g) ? '━━▶ WINCH ✓' : '··▶ WINCH';
    out.push(row);
  }
  return out;
}
