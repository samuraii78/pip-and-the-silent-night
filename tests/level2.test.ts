import { describe, it, expect } from 'vitest';
import { ValvePuzzle, ServerFarmPuzzle, crateLayout, layoutSolvable, stackAccepts, stackHint, findModules, seeded } from '../src/levels/l2/logic';
import { generateLevel, W, H } from '../src/world/levelgen';
import { TILES } from '../src/world/tiles';

describe('Flooded Vault valves', () => {
  it('order is a permutation of 1..3 and varies between runs', () => {
    const orders = new Set<string>();
    for (let s = 1; s < 40; s++) {
      const p = new ValvePuzzle(seeded(s));
      expect([...p.order].sort()).toEqual([1, 2, 3]);
      orders.add(p.order.join(''));
    }
    expect(orders.size).toBeGreaterThan(3);
  });

  it('opens in the right order and drains', () => {
    const p = new ValvePuzzle(seeded(7));
    expect(p.water).toBe(100);
    for (const v of p.order.slice(0, 2)) expect(p.open(v).ok).toBe(true);
    expect(p.water).toBe(33);
    const last = p.open(p.order[2]);
    expect(last.done).toBe(true);
    expect(p.water).toBe(0);
  });

  it('a wrong valve resets progress and hints at the valve that would have worked', () => {
    const p = new ValvePuzzle(seeded(3));
    p.open(p.order[0]);
    const wrong = p.order[2];
    const r = p.open(wrong);
    expect(r.ok).toBe(false);
    expect(p.opened).toEqual([]);
    expect(p.water).toBe(100);
    expect(r.lines.join(' ')).toContain(`Valve ${p.order[1]} would have worked`);
    expect(r.lines[0].startsWith('!')).toBe(true);
  });

  it('opening an already open valve is harmless', () => {
    const p = new ValvePuzzle(seeded(5));
    p.open(p.order[0]);
    expect(p.open(p.order[0]).ok).toBe(false);
    expect(p.opened).toEqual([p.order[0]]);
  });
});

describe('Server farm dependency order', () => {
  it('builds a 3-module chain with distinct names and newer target versions', () => {
    for (let s = 1; s < 30; s++) {
      const p = new ServerFarmPuzzle(seeded(s));
      expect(new Set(p.chain.map(m => m.name)).size).toBe(3);
      p.chain.forEach((m, i) => { expect(m.needs).toBe(i - 1); expect(m.to).toBeGreaterThan(m.from); });
      expect(p.list.every((m, i) => m === p.chain[i])).toBe(false);
    }
  });

  it('refuses a module whose dependency is outdated, accepts dependency order', () => {
    const p = new ServerFarmPuzzle(seeded(11));
    const r = p.update(p.chain[2].name);
    expect(r.ok).toBe(false);
    expect(r.lines[0]).toContain(`needs ${p.chain[1].name}`);
    expect(p.chain[2].updated).toBe(false);
    expect(p.update(p.chain[0].name).ok).toBe(true);
    expect(p.update(p.chain[1].name).ok).toBe(true);
    const done = p.update(p.chain[2].name);
    expect(done.ok && done.done).toBe(true);
  });
});

describe('Dependency Stack', () => {
  it('accepts only the next version', () => {
    expect(stackAccepts([], 1)).toBe(true);
    expect(stackAccepts([], 2)).toBe(false);
    expect(stackAccepts([1, 2], 3)).toBe(true);
    expect(stackAccepts([1, 2], 4)).toBe(false);
    expect(stackHint([1, 2], 4)).toContain('needs v3');
  });

  it('random crate layouts are always solvable by pushing towards the stack', () => {
    for (let s = 1; s < 200; s++) {
      const l = crateLayout(seeded(s));
      expect(l.map(c => c.version).sort()).toEqual([1, 2, 3, 4]);
      expect(l.some(c => c.side < 0) && l.some(c => c.side > 0)).toBe(true);
      expect(layoutSolvable(l)).toBe(true);
    }
  });

  it('detects unsolvable layouts', () => {
    expect(layoutSolvable([{ version: 2, side: -1, slot: 0 }, { version: 1, side: -1, slot: 1 }])).toBe(false);
  });
});

// ---------------------------------------------------------------- map checks

const BREAK_HT = new Set(['C', 'I']); // hammer + torch only
function reach(grid: string[][], pass: (ch: string) => boolean): Set<string> {
  let start: [number, number] = [0, 0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid[y][x] === 'P') start = [x, y];
  const seen = new Set([start.join(',')]);
  const q = [start];
  while (q.length) {
    const [x, y] = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(k) || !pass(grid[ny][nx])) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return seen;
}
const gifts = (grid: string[][]) => { const g: string[] = []; grid.forEach((r, y) => r.forEach((c, x) => { if (c === 'G') g.push(x + ',' + y); })); return g; };

describe('level 2 map', () => {
  for (const variant of [0, 1, 2, 5, 7, 42]) {
    it(`variant ${variant}: 5 gifts reachable with hammer + torch only, without draining the vault or the wrench`, () => {
      const { grid } = generateLevel('2', variant);
      // Not passable: wrench modules ('D'), water ('W'), lever gates etc.
      const pass = (ch: string) => (!TILES[ch]?.solid || BREAK_HT.has(ch) || ch === 'T') && ch !== 'W' && ch !== 'D';
      const r = reach(grid, pass);
      const got = gifts(grid).filter(k => r.has(k)).length;
      expect(got).toBeGreaterThanOrEqual(5);
    });

    it(`variant ${variant}: once the vault is drained every gift but module-locked ones is reachable`, () => {
      const { grid } = generateLevel('2', variant);
      const pass = (ch: string) => (!TILES[ch]?.solid || BREAK_HT.has(ch) || ch === 'T') && ch !== 'D';
      const r = reach(grid, pass);
      expect(gifts(grid).filter(k => r.has(k)).length).toBe(7);
    });

    it(`variant ${variant}: has a heater module, three puzzle stations and two 'Z' markers`, () => {
      const { grid } = generateLevel('2', variant);
      const mods = findModules(grid);
      expect(mods.length).toBeGreaterThanOrEqual(1);
      const count = (c: string) => grid.flat().filter(ch => ch === c).length;
      expect(count('p')).toBe(3);
      expect(count('Z')).toBe(2);
      expect(count('U')).toBe(6);
    });
  }

  it('groups D tiles into connected modules', () => {
    const g = ['..D..', '..D.D', '.....'].map(r => r.split(''));
    const m = findModules(g);
    expect(m.length).toBe(2);
    expect(m[0]).toEqual([[2, 0], [2, 1]]);
  });
});

describe('Level 2 ways up', () => {
  // Play-test: the ladder and the wind tunnel ended under solid ice, so the sky route was unreachable.
  const solid = (ch: string | undefined) => !!ch && !!TILES[ch]?.solid;
  for (const seed of [1, 2, 3, 4, 5]) {
    const grid = generateLevel('2', seed).grid;
    it(`no ladder or wind column is capped by a solid tile (maze ${seed})`, () => {
      for (let y = 1; y < 14; y++) for (let x = 0; x < W; x++) {
        const ch = grid[y][x];
        if ((ch === 'L' || ch === 'w') && grid[y - 1][x] !== ch) expect(solid(grid[y - 1][x]), `${ch} at ${x},${y}`).toBe(false);
      }
    });
  }
});
