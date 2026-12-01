// Keeps server/rules.mjs in step with the game: par times must match
// LEVELS, and the gift/ticket allowances must cover every maze variant.
import { describe, it, expect } from 'vitest';
import { generateLevel, W, H } from '../src/world/levelgen';
import { LEVELS } from '../src/world/level';
// @ts-expect-error plain JS module
import { LEVEL_RULES, minSplitMs } from '../server/rules.mjs';

describe('leaderboard rules', () => {
  it('cover the same levels with the same par times', () => {
    expect(Object.keys(LEVEL_RULES)).toEqual(Object.keys(LEVELS));
    for (const id of Object.keys(LEVELS)) {
      expect(LEVEL_RULES[id].parSeconds).toBe(LEVELS[id].parSeconds);
      expect(minSplitMs(id)).toBe(LEVELS[id].parSeconds * 250);
    }
  });

  it('allow at least every gift and ticket in every maze variant', () => {
    for (const id of Object.keys(LEVELS)) {
      for (let v = 0; v < 10; v++) {
        const g = generateLevel(id, v).grid;
        let gifts = 0, tickets = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (g[y][x] === 'G') gifts++;
          if (g[y][x] === '?') tickets++;
        }
        expect(LEVEL_RULES[id].gifts, `level ${id} variant ${v} gifts`).toBeGreaterThanOrEqual(gifts);
        expect(LEVEL_RULES[id].tickets, `level ${id} variant ${v} tickets`).toBeGreaterThanOrEqual(tickets);
      }
    }
  });
});
