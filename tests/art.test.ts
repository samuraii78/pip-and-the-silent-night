import { describe, it, expect } from 'vitest';
import { generateLevel, SCENE, W, H } from '../src/world/levelgen';
import { placeDecor } from '../src/art/decor';
import { paintRegion, repaintRect } from '../src/art/paint';
import { PixBuf, ramp, hash2 } from '../src/art/pixbuf';
import type { TileSource } from '../src/art/tiles';

function source(id: string): TileSource & { grid: string[][] } {
  const gen = generateLevel(id);
  const hall = gen.scene.objs.find(o => o.kind === 'hall');
  return {
    id, grid: gen.grid,
    tile(tx, ty) { if (tx < 0 || tx >= W) return '='; if (ty < 0 || ty >= H) return '.'; return this.grid[ty][tx]; },
    indoor(tx, ty) { return !!hall && tx >= hall.x && tx < hall.x + (hall.w || 0) && ty >= 6 && ty <= 12; }
  };
}

describe('pixel buffer', () => {
  it('blends over transparent and opaque pixels', () => {
    const b = new PixBuf(10, 10, 2, 1);
    b.blend(10, 10, 0xff0000, 0.5);
    expect(b.alpha(10, 10)).toBe(128);
    b.set(11, 10, 0x000000); b.blend(11, 10, 0xffffff, 0.5);
    expect(b.data[1] & 0xff).toBeGreaterThan(120);
    b.set(99, 99, 0xffffff); // clipped, no throw
  });
  it('ramp stays inside the palette', () => {
    const r = [1, 2, 3];
    for (let i = 0; i < 64; i++) expect(r).toContain(ramp(r, hash2(i, 0) * 3 - 1, i, i * 3));
  });
});

describe('scene', () => {
  it('keeps every SCENE prop at the design position', () => {
    const s1 = generateLevel('1').scene.objs;
    expect(s1.filter(o => o.kind === 'tree').map(o => [o.x, o.y, o.h])).toEqual(SCENE['1'].trees);
    expect(s1.filter(o => o.kind === 'lamp').map(o => [o.x, o.y])).toEqual(SCENE['1'].lamps);
    const s3 = generateLevel('3').scene.objs;
    expect(s3.filter(o => o.kind === 'window').map(o => o.x)).toEqual(SCENE['3'].windows);
    expect(s3.filter(o => o.kind === 'torch').map(o => o.x)).toEqual(SCENE['3'].torches);
  });
});

describe('tile repaint', () => {
  for (const id of ['1', '2', '3']) {
    it(`level ${id}: repainting a region matches the full paint`, () => {
      const src = source(id);
      const placed = placeDecor(generateLevel(id).scene.objs, id);
      const full = paintRegion(src, placed, 0, 0, W - 1, H - 1);
      for (let k = 0; k < 40; k++) {
        const tx = Math.floor(hash2(k, 1, 5) * W), ty = Math.floor(hash2(k, 2, 5) * H);
        const [x0, y0, x1, y1] = repaintRect(tx, ty);
        const part = paintRegion(src, placed, x0, y0, x1, y1);
        for (let y = 0; y < part.h; y++) for (let x = 0; x < part.w; x++) {
          const a = part.data[y * part.w + x], b = full.data[(y + part.y0) * full.w + x + part.x0];
          if (a !== b) throw new Error(`mismatch at ${x + part.x0},${y + part.y0} (repaint of ${tx},${ty})`);
        }
      }
      expect(true).toBe(true);
    });
  }
});
