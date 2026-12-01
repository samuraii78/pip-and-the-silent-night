import { describe, it, expect } from 'vitest';
import { generateWiring, isSolved, poweredTiles, rotateMask, rotateTile, renderWiring, N, E, S, Wd } from '../src/levels/l3/wiring';
import { CarolLock, generatePhrase, BELL_COUNT } from '../src/levels/l3/carol';
import { rng, generateLevel, W, H } from '../src/world/levelgen';

describe('L3 wiring grid', () => {
  it('rotates masks clockwise', () => {
    expect(rotateMask(N)).toBe(E);
    expect(rotateMask(Wd)).toBe(N);
    expect(rotateMask(E | Wd)).toBe(N | S);
    expect(rotateMask(rotateMask(rotateMask(rotateMask(N | E))))).toBe(N | E);
  });

  it('deals a fresh, unsolved but solvable grid every time', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const g = generateWiring(rng(seed));
      expect(g.tiles.length).toBe(g.cols * g.rows);
      expect(isSolved(g)).toBe(false);
      // The stored solution powers the winch...
      expect(isSolved({ ...g, tiles: [...g.solution] })).toBe(true);
      // ...and every scrambled tile is a rotation of its solution tile, so the menu can reach it.
      g.tiles.forEach((m, i) => {
        const spins = [m, rotateMask(m), rotateMask(rotateMask(m)), rotateMask(rotateMask(rotateMask(m)))];
        expect(spins).toContain(g.solution[i]);
      });
    }
  });

  it('is solvable by rotating tiles one click at a time', () => {
    const g = generateWiring(rng(77));
    for (let i = 0; i < g.tiles.length; i++) while (g.tiles[i] !== g.solution[i]) rotateTile(g, i);
    expect(isSolved(g)).toBe(true);
    expect(renderWiring(g).join('\n')).toContain('WINCH ✓');
  });

  it('reports powered tiles from the source only', () => {
    const g = { cols: 2, rows: 1, srcRow: 0, sinkRow: 0, tiles: [E | Wd, N | S], solution: [E | Wd, E | Wd] };
    expect([...poweredTiles(g)]).toEqual([0]);
    expect(isSolved(g)).toBe(false);
    g.tiles[1] = E | Wd;
    expect(isSolved(g)).toBe(true);
  });
});

describe('L3 carol lock', () => {
  it('makes 4–5 note phrases over five bells', () => {
    for (let seed = 1; seed < 300; seed++) {
      const p = generatePhrase(rng(seed));
      expect(p.length).toBeGreaterThanOrEqual(4);
      expect(p.length).toBeLessThanOrEqual(5);
      for (const n of p) { expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThan(BELL_COUNT); }
    }
  });

  it('opens on the right phrase', () => {
    const lock = new CarolLock([0, 2, 4, 1]);
    expect(lock.strike(0)).toBe('ok');
    expect(lock.strike(2)).toBe('ok');
    expect(lock.strike(4)).toBe('ok');
    expect(lock.strike(1)).toBe('solved');
    expect(lock.strike(1)).toBe('done');
  });

  it('allows three tries, then cools down for 20 s of game frames', () => {
    const lock = new CarolLock([3, 3, 1, 0]);
    expect(lock.strike(3)).toBe('ok');
    expect(lock.strike(2)).toBe('wrong');
    expect(lock.entered).toEqual([]);
    expect(lock.triesLeft).toBe(2);
    expect(lock.strike(0)).toBe('wrong');
    expect(lock.strike(0)).toBe('locked');
    expect(lock.strike(3)).toBe('cooldown');
    for (let i = 0; i < 20 * 60 - 1; i++) lock.tick();
    expect(lock.strike(3)).toBe('cooldown');
    lock.tick();
    expect(lock.triesLeft).toBe(3);
    for (const n of [3, 3, 1]) expect(lock.strike(n)).toBe('ok');
    expect(lock.strike(0)).toBe('solved');
  });
});

describe('L3 map assumptions', () => {
  const SOLID = new Set(['#', '=', '~', '!', 'R']);
  function reach(g: string[][]): Set<string> {
    const seen = new Set(['2,11']);
    const q: [number, number][] = [[2, 11]];
    while (q.length) {
      const [x, y] = q.shift()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(nx + ',' + ny) || SOLID.has(g[ny][nx])) continue;
        seen.add(nx + ',' + ny); q.push([nx, ny]);
      }
    }
    return seen;
  }
  for (const variant of [0, 1, 2, 3, 5, 7, 11, 29, 42]) {
    it(`variant ${variant}: fuses, 4+ gifts, arena and cage reachable without the pass or the bridge`, () => {
      const g = generateLevel('3', variant).grid;
      const r = reach(g);
      let gifts = 0, fuses = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (g[y][x] === 'G' && r.has(x + ',' + y)) gifts++;
        if (g[y][x] === '%') { expect(r.has(x + ',' + y), `fuse ${x},${y}`).toBe(true); fuses++; }
      }
      expect(fuses).toBe(3);
      expect(gifts).toBeGreaterThanOrEqual(4);
      expect(r.has('94,11')).toBe(true);
      expect(r.has('88,2')).toBe(true); // bell tower
    });
  }
});
