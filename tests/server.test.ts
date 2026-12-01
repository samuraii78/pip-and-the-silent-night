import { describe, it, expect } from 'vitest';
// @ts-expect-error plain JS module
import { validate } from '../server/index.mjs';

describe('leaderboard validation', () => {
  const ok = { initials: 'PIP', score: 12000, totalMs: 400000, splits: { '1': 100000, '2': 150000, '3': 150000 }, category: 'any' };
  it('accepts a sane entry', () => expect(validate(ok)).toBeNull());
  it('rejects bad initials', () => expect(validate({ ...ok, initials: 'pi' })).toBeTruthy());
  it('rejects splits that do not add up', () => expect(validate({ ...ok, totalMs: 900000 })).toBeTruthy());
  it('rejects impossible scores', () => expect(validate({ ...ok, score: 9_999_999 })).toBeTruthy());
});
