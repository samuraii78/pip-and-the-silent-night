import { describe, it, expect } from 'vitest';
import { RIDDLES, drawRiddle, shuffledAnswers, planks } from '../src/levels/l1/riddles';
import { nearestBuildRun } from '../src/levels/level1';
import { findStack } from '../src/levels/l1/traps';
import { generateLevel, H, W } from '../src/world/levelgen';

/** Deterministic PRNG for tests. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function findAll(g: string[][], ch: string): [number, number][] {
  const out: [number, number][] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === ch) out.push([x, y]);
  return out;
}

describe('owl riddles', () => {
  it('has the twelve riddles from the design, each with one answer and two decoys', () => {
    expect(RIDDLES).toHaveLength(12);
    expect(new Set(RIDDLES.map(r => r.id)).size).toBe(12);
    for (const r of RIDDLES) {
      expect(r.d).toHaveLength(2);
      expect(r.d).not.toContain(r.a);
    }
  });

  it('never repeats a riddle within a run until the pool is used up', () => {
    for (let seed = 1; seed < 20; seed++) {
      const used = new Set<string>();
      const rng = seeded(seed);
      const ids = Array.from({ length: 12 }, () => drawRiddle(used, rng).id);
      expect(new Set(ids).size).toBe(12);
    }
  });

  it('starts over when the pool is exhausted, without asking the last riddle again', () => {
    const used = new Set(RIDDLES.map(r => r.id));
    for (let seed = 1; seed < 50; seed++) {
      const u = new Set(used);
      const r = drawRiddle(u, seeded(seed), RIDDLES, 'RD-05');
      expect(r.id).not.toBe('RD-05');
      expect(u.size).toBe(1);
    }
  });

  it('shuffles the three answers and keeps them intact', () => {
    const r = RIDDLES[0];
    const orders = new Set<string>();
    const rng = seeded(7);
    for (let i = 0; i < 60; i++) {
      const a = shuffledAnswers(r, rng);
      expect([...a].sort()).toEqual([r.a, ...r.d].sort());
      orders.add(a.join('|'));
    }
    expect(orders.size).toBe(6);
  });

  it('splits the bridge into three planks covering every tile once', () => {
    expect(planks(6)).toEqual([[0, 2], [2, 4], [4, 6]]);
    expect(planks(7)).toEqual([[0, 3], [3, 5], [5, 7]]);
    for (let n = 0; n < 20; n++) {
      const p = planks(n);
      expect(p[0][0]).toBe(0);
      expect(p[2][1]).toBe(n);
      expect(p[1][0]).toBe(p[0][1]);
      expect(p[2][0]).toBe(p[1][1]);
    }
  });
});

describe('level 1 layout hooks', () => {
  for (const variant of [0, 1, 5, 42]) {
    it(`variant ${variant}: tells the owl station from the star station`, () => {
      const { grid } = generateLevel('1', variant);
      const stations = findAll(grid, 'p');
      expect(stations).toHaveLength(2);
      const runs = stations.map(([x, y]) => nearestBuildRun(grid, x, y));
      const owl = runs.find(r => !r.vertical)!;
      const star = runs.find(r => r.vertical)!;
      expect(owl.tiles.length).toBeGreaterThanOrEqual(3);
      expect(star.tiles.length).toBeGreaterThanOrEqual(2);
      // The owl's bridge spans the spike pit.
      for (const [x, y] of owl.tiles) expect(grid[y + 1][x]).toBe('^');
    });

    it(`variant ${variant}: four star shards, a brick stack and an underground nest`, () => {
      const { grid } = generateLevel('1', variant);
      expect(findAll(grid, '+')).toHaveLength(4);
      expect(findAll(grid, '+').some(([, y]) => y >= 14)).toBe(true);
      const z = findAll(grid, 'Z');
      const sky = z.find(([, y]) => y < 14)!;
      expect(sky).toBeTruthy();
      expect(findStack(grid, sky[0], sky[1]).length).toBeGreaterThanOrEqual(4);
      expect(z.some(([, y]) => y >= 14)).toBe(true);
    });
  }
});
