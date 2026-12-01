import { describe, it, expect } from 'vitest';
import { buildAll, ANIMS, CHAR_DETAIL } from '../src/sprites/index';
import { SPR, ALIAS } from '../src/engine/sprites';
import { exportSprites } from '../src/sprites/export';
import exported from '../docs/export/sprites-hd.json?raw';

const defs = buildAll();

describe('HD sprites', () => {
  it('replace every 1x sprite and alias', () => {
    for (const name of [...Object.keys(SPR), ...Object.keys(ALIAS)]) expect(defs[name], name).toBeDefined();
  });

  it('have every animation frame they reference', () => {
    for (const [base, a] of Object.entries(ANIMS)) {
      expect(a.ticks, base).toBeGreaterThan(0);
      for (const f of a.frames) expect(defs[f], `${base} -> ${f}`).toBeDefined();
    }
  });

  it('give Pip one 64x48 design canvas (drawn at the character detail scale) with feet on the same row in every grounded frame', () => {
    const k = CHAR_DETAIL;
    const pip = Object.keys(defs).filter(n => n.startsWith('pip'));
    for (const n of pip) expect([defs[n].art.dw, defs[n].art.dh], n).toEqual([64, 48]);
    for (const n of ['pip', 'pip_idle_1', 'pip_idle_2', 'pip_land', 'pip_skid', 'pip_swing', ...Array.from({ length: 8 }, (_, i) => `pip_run${i + 1}`)]) {
      expect(defs[n].art.bounds()!.y1, n).toBeGreaterThanOrEqual(Math.floor(44 * k));
      expect(defs[n].art.bounds()!.y1, n).toBeLessThanOrEqual(Math.ceil(47 * k) - 1);
    }
  });

  it('cover the frames the Feel session asks for', () => {
    for (const n of ['pip', 'pip_jump', 'pip_climb', 'pip_climb2', 'pip_fall', 'pip_land', 'pip_skid', 'pip_hurt', 'pip_swing', 'hammer', 'swoosh', 'swoosh_down',
      'pip_run1', 'pip_run2', 'pip_run3', 'pip_run4', 'pip_run5', 'pip_run6', 'pip_run7', 'pip_run8']) expect(defs[n], n).toBeDefined();
  });

  it('register bosses at the scale their callers draw them', () => {
    for (const n of Object.keys(defs).filter(k => /^(queen|grump|baron)/.test(k))) expect(defs[n].nominal, n).toBe(2);
    expect(defs.dispenser.nominal).toBe(0.5);
  });

  it('keep the design-canvas export in sync (npm run export:sprites)', () => {
    const onDisk = JSON.parse(exported);
    expect(onDisk).toEqual(JSON.parse(JSON.stringify(exportSprites())));
  });
});
