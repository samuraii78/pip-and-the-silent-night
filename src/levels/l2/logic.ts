// Pure puzzle logic for level 2 (no DOM, no Game): valve order, dependency
// order for the server farm, crate stack order, module grouping. Unit-tested in
// tests/level2.test.ts.

export type Rng = () => number;

export function shuffle<T>(arr: readonly T[], rng: Rng = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Small deterministic RNG for tests (mulberry32). */
export function seeded(seed: number): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- Flooded Vault

export interface ValveResult {
  ok: boolean;
  /** Output lines for the terminal; "!" prefix marks an error line. */
  lines: string[];
  done: boolean;
}

/** Three valves that must be opened in a per-run order. A wrong valve closes them all again. */
export class ValvePuzzle {
  readonly order: number[];
  opened: number[] = [];
  mistakes = 0;

  constructor(rng: Rng = Math.random, count = 3) {
    this.order = shuffle(Array.from({ length: count }, (_, i) => i + 1), rng);
  }

  get done(): boolean { return this.opened.length === this.order.length; }

  /** Water level in percent: 100 when every valve is shut, 0 when drained. */
  get water(): number { return Math.round(100 * (1 - this.opened.length / this.order.length)); }

  open(valve: number): ValveResult {
    if (this.done) return { ok: true, lines: ['Vault already drained. Enjoy the puddles.'], done: true };
    if (this.opened.includes(valve)) return { ok: false, lines: [`Valve ${valve} is already open.`], done: false };
    const expected = this.order[this.opened.length];
    if (valve === expected) {
      this.opened.push(valve);
      if (this.done) return { ok: true, lines: [`✓ valve ${valve} open. Drain pumps engaged!`, 'Water level falling... falling... gone.'], done: true };
      return { ok: true, lines: [`✓ valve ${valve} open. ${this.opened.length === 1 ? 'Drain pressure rising.' : 'Water level falling.'}`], done: false };
    }
    this.mistakes++;
    this.opened = [];
    return {
      ok: false,
      done: false,
      lines: [`!✗ Pipe ${valve}: permission denied.`, `!Valve ${expected} would have worked there. The water creeps back up; all valves closed.`]
    };
  }
}

// ---------------------------------------------------------- Patch the Server Farm

export interface FarmModule {
  name: string;
  from: number;
  to: number;
  /** Index (in the chain) of the module this one needs first, or -1. */
  needs: number;
  updated: boolean;
}

export const MODULE_POOL = [
  'snowflake-core', 'frost-utils', 'jingle-api', 'sleigh-router', 'cocoa-cache', 'tinsel-ui',
  'reindeer-auth', 'chimney-cdn', 'elf-logger', 'gift-wrap', 'mistletoe-db', 'north-star-dns'
];

/** Three modules in a dependency chain (chain[0] has no dependency, chain[i] needs chain[i-1]). */
export class ServerFarmPuzzle {
  readonly chain: FarmModule[];
  /** Display order (shuffled). */
  readonly list: FarmModule[];
  mistakes = 0;

  constructor(rng: Rng = Math.random) {
    const names = shuffle(MODULE_POOL, rng).slice(0, 3);
    this.chain = names.map((name, i) => {
      const from = 1 + Math.floor(rng() * 8);
      return { name, from, to: from + 2 + Math.floor(rng() * 3), needs: i - 1, updated: false };
    });
    let list = shuffle(this.chain, rng);
    // Never show the answer in order.
    if (list.every((m, i) => m === this.chain[i])) list = [list[1], list[2], list[0]];
    this.list = list;
  }

  get done(): boolean { return this.chain.every(m => m.updated); }

  describe(m: FarmModule): string {
    const dep = m.needs >= 0 ? this.chain[m.needs] : null;
    return `${m.name} v${m.updated ? m.to : m.from}${m.updated ? ' ✓' : ` → v${m.to}`}${dep && !m.updated ? ` · needs ${dep.name} v${dep.to}` : ''}`;
  }

  update(name: string): ValveResult {
    const m = this.chain.find(c => c.name === name);
    if (!m) return { ok: false, lines: [`!${name}: package not found.`], done: this.done };
    if (m.updated) return { ok: false, lines: [`${m.name} is already on v${m.to}.`], done: this.done };
    const dep = m.needs >= 0 ? this.chain[m.needs] : null;
    if (dep && !dep.updated) {
      this.mistakes++;
      return { ok: false, done: false, lines: [`!✗ ${m.name} v${m.to} needs ${dep.name} v${dep.to}, which is still on v${dep.from}.`, '!Update that one first?'] };
    }
    m.updated = true;
    return { ok: true, done: this.done, lines: [`✓ ${m.name} v${m.from} → v${m.to}.${this.done ? ' All green!' : ''}`] };
  }
}

// ------------------------------------------------------------ Dependency Stack

/** Result of placing a crate with `version` on a stack that already holds `stack`. */
export function stackAccepts(stack: readonly number[], version: number): boolean {
  return version === stack.length + 1;
}

export function stackHint(stack: readonly number[], version: number): string {
  const need = stack.length + 1;
  if (stack.length === 0) return `v${version} needs v${version - 1} underneath. Start with v1.`;
  return `v${version} can't sit on v${stack[stack.length - 1]}: it needs v${version - 1}. Next up is v${need}.`;
}

export interface CrateSpot { version: number; side: -1 | 1; slot: number }

/**
 * Random but always solvable crate layout. Crates sit on both sides of the
 * stack; pushing only moves them towards the stack, so on each side the crate
 * nearest the stack (slot 0) must hold the lowest version on that side.
 */
export function crateLayout(rng: Rng = Math.random, count = 4): CrateSpot[] {
  const versions = shuffle(Array.from({ length: count }, (_, i) => i + 1), rng);
  const leftCount = 1 + Math.floor(rng() * (count - 1));
  const left = versions.slice(0, leftCount).sort((a, b) => a - b);
  const right = versions.slice(leftCount).sort((a, b) => a - b);
  return [
    ...left.map((version, slot) => ({ version, side: -1 as const, slot })),
    ...right.map((version, slot) => ({ version, side: 1 as const, slot }))
  ];
}

/** True if pushing crates towards the stack (nearest first on each side) can build v1..vN. */
export function layoutSolvable(spots: readonly CrateSpot[]): boolean {
  const queues = [-1, 1].map(side => spots.filter(s => s.side === side).sort((a, b) => a.slot - b.slot).map(s => s.version));
  for (let next = 1; next <= spots.length; next++) {
    const q = queues.find(q => q[0] === next);
    if (!q) return false;
    q.shift();
  }
  return true;
}

// ------------------------------------------------------------------ Modules

/** Group 'D' tiles into modules (4-connected). Returns tile lists. */
export function findModules(grid: readonly (readonly string[])[], ch = 'D'): [number, number][][] {
  const seen = new Set<string>();
  const groups: [number, number][][] = [];
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) {
    if (grid[y][x] !== ch || seen.has(x + ',' + y)) continue;
    const g: [number, number][] = [];
    const q: [number, number][] = [[x, y]];
    seen.add(x + ',' + y);
    while (q.length) {
      const [cx, cy] = q.pop()!;
      g.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy, k = nx + ',' + ny;
        if (ny < 0 || ny >= grid.length || nx < 0 || nx >= grid[ny].length || seen.has(k) || grid[ny][nx] !== ch) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    groups.push(g.sort((a, b) => a[1] - b[1] || a[0] - b[0]));
  }
  return groups;
}
