// Checks for a submitted run. All game logic runs in the browser, so these
// can only reject runs that are impossible or implausible; see
// docs/LEADERBOARD.md for what they do and do not stop.
import { LEVEL_IDS, LEVEL_RULES, minSplitMs, maxRunScore } from './rules.mjs';
import { checkInitials } from './initials.mjs';
import { verifyToken } from './token.mjs';

export const DEFAULT_LIMITS = {
  /** Clock tolerance between client game time and server wall time. */
  skewMs: 5000,
  /** Menus, dialogue, pauses, stores and initials entry: off the game clock. */
  idleAllowanceMs: 30 * 60 * 1000,
  /** Tokens older than this are refused (covers offline retries). */
  tokenMaxAgeMs: 48 * 3600 * 1000,
  /** Longest believable run on the game clock. */
  maxRunMs: 6 * 3600 * 1000
};

const fail = (code, error, field, status = 400) => ({ ok: false, code, error, field, status });

/**
 * Shape checks only (no token): exported for tests and reused below.
 * Returns an error object or null.
 */
export function checkShape(e, limits = DEFAULT_LIMITS) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return fail('bad_body', 'Request body must be a JSON object.');
  const initialsErr = checkInitials(e.initials);
  if (initialsErr) return fail('initials', initialsErr, 'initials');
  if (!['any', 'full'].includes(e.category)) return fail('category', 'Category must be "any" or "full".', 'category');
  if (!Number.isInteger(e.score) || e.score < 0) return fail('score', 'Score must be a whole number of at least 0.', 'score');
  if (!Number.isInteger(e.totalMs) || e.totalMs <= 0 || e.totalMs > limits.maxRunMs) return fail('time', 'Total time is out of range.', 'totalMs');
  if (!e.splits || typeof e.splits !== 'object' || Array.isArray(e.splits)) return fail('splits', 'Splits are missing.', 'splits');
  const keys = Object.keys(e.splits);
  // Levels are played in order, so splits must be 1..n with nothing skipped.
  if (keys.length === 0 || keys.length > LEVEL_IDS.length || keys.some(k => !LEVEL_RULES[k])) return fail('splits', 'Splits must be for levels 1 to 3.', 'splits');
  for (let i = 0; i < keys.length; i++) if (!(LEVEL_IDS[i] in e.splits)) return fail('splits', 'Splits must start at level 1 with none skipped.', 'splits');
  let sum = 0;
  for (const k of keys) {
    const v = e.splits[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return fail('splits', `Split for level ${k} is not a time.`, 'splits');
    if (v < minSplitMs(k)) return fail('split_too_fast', `Level ${k} in ${(v / 1000).toFixed(1)} s is faster than the elves think possible.`, 'splits');
    sum += v;
  }
  if (Math.abs(sum - e.totalMs) > 1000) return fail('splits_sum', 'Splits do not add up to the total time.', 'splits');
  if (e.category === 'full' && keys.length !== LEVEL_IDS.length) return fail('category', '100% runs must finish every level.', 'category');
  const ceiling = maxRunScore(e.splits);
  if (e.score > ceiling) return fail('score_ceiling', `Score is above the most these levels can give (${ceiling}).`, 'score');
  if (e.tokenAtMs !== undefined && (!Number.isInteger(e.tokenAtMs) || e.tokenAtMs < 0 || e.tokenAtMs > e.totalMs)) return fail('bad_body', 'tokenAtMs is out of range.', 'tokenAtMs');
  return null;
}

/**
 * Full check of a submission against its run token.
 * On success returns { ok: true, rid, expiresAt, entry } where entry is
 * ready to store (without id, ipHash).
 */
export function checkSubmission(e, { secret, now = Date.now(), limits = DEFAULT_LIMITS }) {
  const shapeErr = checkShape(e, limits);
  if (shapeErr) return shapeErr;
  const tok = verifyToken(secret, e.token);
  if (!tok) return fail('token', 'This run has no valid run token.', 'token');
  const elapsed = now - tok.iat;
  if (elapsed < -limits.skewMs) return fail('token', 'This run token is from the future.', 'token');
  if (elapsed > limits.tokenMaxAgeMs) return fail('token_expired', 'This run token has expired.', 'token');
  // Game time on the clock since the token was issued. Normally the token
  // arrives before play starts (tokenAtMs 0); if the player was offline at
  // the start, the client says how much game time had already passed and the
  // run is not eligible for best times.
  const tokenAtMs = e.tokenAtMs ?? 0;
  const clocked = e.totalMs - tokenAtMs;
  if (clocked > elapsed + limits.skewMs) {
    return fail('time_vs_clock', 'This run claims more play time than has really passed since it started.', 'totalMs');
  }
  // Too much off-clock time (or a late token) leaves the score standing but
  // the time unverified: it goes on the high scores, not the best times.
  const timeVerified = tokenAtMs === 0 && elapsed - e.totalMs <= limits.idleAllowanceMs;
  const levels = Object.keys(e.splits).length;
  const splits = {};
  for (const k of LEVEL_IDS) if (k in e.splits) splits[k] = Math.round(e.splits[k]);
  return {
    ok: true,
    rid: tok.rid,
    expiresAt: tok.iat + limits.tokenMaxAgeMs,
    entry: {
      initials: e.initials,
      score: e.score,
      totalMs: e.totalMs,
      splits,
      category: e.category,
      levels,
      timeVerified,
      at: new Date(now).toISOString()
    }
  };
}
