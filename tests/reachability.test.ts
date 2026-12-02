// Every level, in every maze variant, must be finishable with only the free tools:
// no store purchase is ever required, nothing on the main route is out of reach,
// and there is no spot Pip can get into but not out of.
import { describe, it, expect } from 'vitest';
import { generateLevel } from '../src/world/levelgen';
import { LEVELS } from '../src/world/level';
import { makeReach, near, find, key } from './reach';
import { TILES } from '../src/world/tiles';

const FREE: Record<string, string[]> = { '1': ['hammer'], '2': ['hammer', 'torch'], '3': ['hammer', 'torch', 'boots'] };
const MAZES = 16;

for (const lv of ['1', '2', '3']) {
  describe(`Level ${lv} can be finished with the free tools`, () => {
    for (let v = 0; v < MAZES; v++) {
      const g = generateLevel(lv, v).grid;
      const info = LEVELS[lv];
      const free = FREE[lv];
      const boots = free.includes('boots');
      const [start] = find(g, 'P');
      const exit = [...find(g, 'X'), ...find(g, '@')][0];
      const bosses = [...find(g, 'M'), ...find(g, 'B')];
      // Gates that open inside the level, in the order a player opens them.
      const stage = (extra: string[]) => makeReach(g, { have: new Set([...free, 'puzzle', ...extra]), boots, drained: lv === '2' })(start[0], start[1]);

      it(`maze ${v}: levers are reachable before anything they open`, () => {
        const r = stage([]);
        for (const [x, y] of find(g, 'K')) expect(near(r, x, y), `lever at ${x},${y}`).toBe(true);
      });

      it(`maze ${v}: the boss, the exit and enough gifts are reachable`, () => {
        const r = stage(['lever', 'power']);
        for (const [x, y] of bosses) expect(near(r, x, y), `boss at ${x},${y}`).toBe(true);
        expect(near(r, exit[0], exit[1]), `exit at ${exit}`).toBe(true);
        const gifts = find(g, 'G').filter(([x, y]) => near(r, x, y)).length;
        expect(gifts, 'reachable gifts').toBeGreaterThanOrEqual(info.giftsNeeded);
      });

      it(`maze ${v}: no spot Pip can enter but not leave`, () => {
        const bfs = makeReach(g, { have: new Set([...free, 'puzzle', 'lever', 'power']), boots, drained: lv === '2' });
        const all = bfs(start[0], start[1]);
        // Reverse the move graph and walk back from the start and the exit.
        const back = new Map<string, string[]>();
        for (const k of all) { const [x, y] = k.split(',').map(Number); for (const [a, b] of bfs.moves(x, y)) { const t = key(a, b); if (!back.has(t)) back.set(t, []); back.get(t)!.push(k); } }
        const good = new Set<string>([...all].filter(k => { const [x, y] = k.split(',').map(Number); return k === key(start[0], start[1]) || (Math.abs(x - exit[0]) <= 1 && Math.abs(y - exit[1]) <= 1); }));
        const q = [...good];
        while (q.length) { const k = q.pop()!; for (const p of back.get(k) || []) if (!good.has(p)) { good.add(p); q.push(p); } }
        const stuck = [...all].filter(k => !good.has(k));
        expect(stuck, 'dead ends').toEqual([]);
      });
    }
  });
}

describe('Grounded things stand on something', () => {
  // Play-test: signs, chests, a terminal and a checkpoint were left floating over thin air.
  const GROUNDED = 'nQApK%';
  for (const lv of ['1', '2', '3']) for (let v = 0; v < MAZES; v++) {
    it(`level ${lv} maze ${v}`, () => {
      const g = generateLevel(lv, v).grid;
      const bad: string[] = [];
      g.forEach((row, y) => row.forEach((c, x) => {
        if (!GROUNDED.includes(c) || y + 1 >= g.length) return;
        const d = TILES[g[y + 1][x]] || {};
        if (!(d.solid || d.oneWay || d.solidWith || d.ladder || g[y + 1][x] === 'm' || g[y + 1][x] === 'T')) bad.push(`'${c}' at ${x},${y}`);
      }));
      expect(bad).toEqual([]);
    });
  }
});
