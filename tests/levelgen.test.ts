import { describe, it, expect } from 'vitest';
import { generateLevel, W, H } from '../src/world/levelgen';
import { TILES } from '../src/world/tiles';

const BREAKABLE = new Set(['C', 'I', 'D', '!', 'Y', 'R']);
const passable = (ch: string) => !TILES[ch]?.solid || BREAKABLE.has(ch) || ch === 'T';

function find(g: string[][], chars: string): [number, number] | null {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (chars.includes(g[y][x])) return [x, y];
  return null;
}

function reachable(g: string[][], from: [number, number]): Set<string> {
  const seen = new Set<string>([from.join(',')]);
  const q = [from];
  while (q.length) {
    const [x, y] = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const k = nx + ',' + ny;
      if (seen.has(k) || !passable(g[ny][nx])) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return seen;
}

describe('level generator', () => {
  for (const id of ['1', '2', '3']) {
    for (const variant of [0, 1, 7, 42]) {
      it(`level ${id} variant ${variant}: start, exit and boss are connected`, () => {
        const { grid } = generateLevel(id, variant);
        expect(grid.length).toBe(H);
        expect(grid[0].length).toBe(W);
        const start = find(grid, 'P')!;
        const exit = find(grid, id === '3' ? '@' : 'X')!;
        const boss = find(grid, id === '3' ? 'B' : 'M')!;
        expect(start).toBeTruthy(); expect(exit).toBeTruthy(); expect(boss).toBeTruthy();
        const r = reachable(grid, start);
        expect(r.has(exit.join(','))).toBe(true);
        expect(r.has(boss.join(','))).toBe(true);
      });
      it(`level ${id} variant ${variant}: every gift is reachable`, () => {
        const { grid } = generateLevel(id, variant);
        const r = reachable(grid, find(grid, 'P')!);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid[y][x] === 'G') expect(r.has(x + ',' + y), `gift at ${x},${y}`).toBe(true);
      });
    }
  }
});
