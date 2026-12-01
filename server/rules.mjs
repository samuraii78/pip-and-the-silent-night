// Game rules the leaderboard checks submissions against. Plain JS so the
// API runs on bare Node; tests/leaderboard-rules.test.ts keeps these numbers
// in sync with src/world/level.ts (par times) and the generated levels
// (gift and ticket counts).

/** Score formula (design board 06 · Progression, plus boss and respawn). */
export const SCORE = {
  gift: 500,
  enemy: 100,
  dust: 10,
  ticketClosed: 1000,
  ticketBreached: -250,
  noHit: 2000,
  underParPerSecond: 20,
  boss: 3000,
  respawn: -500
};

/**
 * Per-level allowances. `gifts` and `tickets` are what the level can hold
 * (with a little room for bosses or level scripts that spawn extras), the
 * others are generous caps: enemies respawn (phantoms, eggs) and in-level
 * dust also comes from chests, tickets and enemy drops. Bonus-round payouts
 * are counted separately (BONUS_DUST_PER_LEVEL).
 * The ceiling is there to stop absurd numbers, not to judge good play.
 */
export const LEVEL_RULES = {
  '1': { name: 'Peppermint Woods', parSeconds: 120, gifts: 8, tickets: 4, enemies: 60, dust: 400 },
  '2': { name: 'Frostbite Caverns', parSeconds: 150, gifts: 8, tickets: 5, enemies: 60, dust: 400 },
  '3': { name: 'Humbug Keep', parSeconds: 180, gifts: 7, tickets: 16, enemies: 60, dust: 400 }
};

/**
 * Bonus rounds (Economy, src/game/catalog.ts BONUS_ROUNDS): each of the five
 * rounds pays its maxDust at most once per level per run, scored at 10 per
 * dust: 60 + 50 + 50 + 60 + 40 = 260 dust per level.
 */
export const BONUS_DUST_PER_LEVEL = 60 + 50 + 50 + 60 + 40;

export const LEVEL_IDS = Object.keys(LEVEL_RULES);

/** A level split must be at least this share of par to be believable. */
export const MIN_SPLIT_SHARE = 0.25;

export function minSplitMs(levelId) {
  const r = LEVEL_RULES[levelId];
  return r ? Math.ceil(r.parSeconds * 1000 * MIN_SPLIT_SHARE) : Infinity;
}

/** Under-par bonus exactly as Game.completeLevel computes it. */
export function underParBonus(levelId, splitMs) {
  const par = LEVEL_RULES[levelId].parSeconds * 1000;
  return splitMs < par ? Math.floor((par - splitMs) / 1000) * SCORE.underParPerSecond : 0;
}

/** Highest score a level can possibly add, given how long it took. */
export function maxLevelScore(levelId, splitMs) {
  const r = LEVEL_RULES[levelId];
  return r.gifts * SCORE.gift
    + r.tickets * SCORE.ticketClosed
    + r.enemies * SCORE.enemy
    + r.dust * SCORE.dust
    + BONUS_DUST_PER_LEVEL * SCORE.dust
    + SCORE.boss
    + SCORE.noHit
    + underParBonus(levelId, splitMs);
}

/** Score ceiling for a run with these splits ({levelId: ms}). */
export function maxRunScore(splits) {
  let total = 0;
  for (const [id, ms] of Object.entries(splits)) if (LEVEL_RULES[id]) total += maxLevelScore(id, ms);
  return total;
}
