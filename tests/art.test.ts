import { describe, it, expect } from 'vitest';
import { generateLevel, SCENE, rng } from '../src/world/levelgen';
import { TILES } from '../src/world/tiles';
import { WorldArt } from '../src/art/world';
import { paintRegion, repaintRect } from '../src/art/paint';
import { Bitmap } from '../src/art/bitmap';
import { T } from '../src/art/tiles';

/** Copy a region bitmap into a full-level bitmap (what putImageData does on the layer). */
function blit(dst: Bitmap, src: Bitmap): void {
  for (let j = 0; j < src.h; j++) dst.data.set(src.data.subarray(j * src.w, (j + 1) * src.w), (src.y0 - dst.y0 + j) * dst.w + (src.x0 - dst.x0));
}

function tileGrid(id: string) {
  const gen = generateLevel(id, 0);
  // Entity markers become empty cells, as Level does when it spawns them.
  const grid = gen.grid.map((row) => row.map((ch) => (ch === '.' || TILES[ch] ? ch : '.')));
  return { grid, decor: gen.decor };
}

/** Find the first cell holding one of `chars`, scanning rows top-down. */
function find(grid: string[][], chars: string, minRow = 0): [number, number] {
  for (let y = minRow; y < grid.length; y++) for (let x = 0; x < grid[0].length; x++) if (chars.includes(grid[y][x])) return [x, y];
  throw new Error('no ' + chars);
}

describe('world art', () => {
  for (const id of ['1', '2', '3']) {
    it(`level ${id}: repainting regions after setTile matches a full repaint`, () => {
      const { grid, decor } = tileGrid(id);
      const art = new WorldArt(id, grid, decor, SCENE[id], [{ x0: 600, x1: 700, y: 60 }]);
      const live = art.paintAll();
      expect(live.w).toBe(96 * T);
      expect(live.h).toBe(26 * T);
      // Breakables smashed, ground dug, a gate closed and a bridge built: what gameplay does.
      const changes: [number, number, string][] = [];
      const brk = find(grid, 'CI!D');
      changes.push([brk[0], brk[1], '.']);
      const g = find(grid, '#', 12); changes.push([g[0] + 20, g[1], '.']);
      const u = find(grid, '=', 16); changes.push([u[0] + 7, u[1], '.']);
      changes.push([40, 10, '=']);
      changes.push([50, 18, '-']);
      changes.push([0, 0, '~']);
      changes.push([95, 25, '.']);
      // Plus a spread of random edits with every tile kind.
      const R = rng(1234 + Number(id));
      const kinds = ['.', '#', '=', '~', 'C', 'I', 'D', '!', 'Y', 'R', '-', 'c', 'L', '^', 'T', 'w', 'S', 'U', 'W', 'e'];
      for (let i = 0; i < 40; i++) changes.push([Math.floor(R() * 96), Math.floor(R() * 26), kinds[Math.floor(R() * kinds.length)]]);
      for (const [tx, ty, ch] of changes) {
        grid[ty][tx] = ch;
        const [a, b, c, d] = repaintRect(tx, ty);
        blit(live, paintRegion(art.src, art.decor.placed, a, b, c, d));
      }
      const fresh = art.paintAll();
      let diff = 0;
      for (let i = 0; i < fresh.data.length; i++) if (fresh.data[i] !== live.data[i]) diff++;
      if (diff) { const where: string[] = []; for (let i = 0; i < fresh.data.length && where.length < 8; i++) if (fresh.data[i] !== live.data[i]) where.push(`${(i % live.w)},${Math.floor(i / live.w)}`); console.log(id, where.join(" "), JSON.stringify(changes)); }
      expect(diff).toBe(0);
    });
  }

  it('foreground ground is opaque and open sky is transparent', () => {
    const { grid, decor } = tileGrid('1');
    const art = new WorldArt('1', grid, decor, SCENE['1'], []);
    const b = art.paintAll();
    // Middle of the ground row is painted; high sky (row 0) away from props shows the parallax.
    expect(b.alpha(30 * T + 16, 12 * T + 16)).toBe(255);
    expect(b.alpha(60 * T + 5, 5)).toBe(0);
    // Underground back walls are opaque.
    expect(b.alpha(5 * T + 16, 25 * T + 16)).toBe(255);
  });
});
