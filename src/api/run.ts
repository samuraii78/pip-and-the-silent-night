// The ranked run in progress: its server token and the best run to race.
// Game.startRun calls onRunStart(); the HUD reads vsBest(); the victory
// screen builds the submission with rankedSubmission().
import type { RunState } from '../game/state';
import { requestRunToken, type BestRun, type Category, type RunSubmission } from './leaderboard';

interface Session {
  state: RunState;
  token: string | null;
  tokenAtMs: number;
  best: BestRun | null;
  retry: ReturnType<typeof setTimeout> | null;
}

let session: Session | null = null;
const RETRY_MS = [5_000, 15_000, 30_000, 60_000, 120_000];

const gameMs = (s: RunState) => Math.round(s.totalMs + s.level.timeMs);

function fetchToken(sess: Session, attempt: number): void {
  void requestRunToken().then(t => {
    if (session !== sess) return;
    if (t) {
      sess.token = t.token;
      sess.tokenAtMs = attempt === 0 ? 0 : gameMs(sess.state);
      sess.best = t.best;
    } else if (attempt < RETRY_MS.length) {
      sess.retry = setTimeout(() => fetchToken(sess, attempt + 1), RETRY_MS[attempt]);
    }
  });
}

/** Hook from Game.startRun: ranked runs get a token, practice runs end the session. */
export function onRunStart(state: RunState): void {
  if (session?.retry) clearTimeout(session.retry);
  session = null;
  if (!state.fullRun) return;
  session = { state, token: null, tokenAtMs: 0, best: null, retry: null };
  fetchToken(session, 0);
}

/**
 * Live split for the HUD: current level time minus the best run's split for
 * this level (negative = still ahead). null when there is nothing to race.
 */
export function vsBest(state: RunState): number | null {
  if (!session || session.state !== state || !session.best) return null;
  const best = session.best.splits[state.levelId];
  return typeof best === 'number' ? state.level.timeMs - best : null;
}

/** The best run's splits being raced (for the victory screen), if any. */
export function raceBest(): BestRun | null { return session?.best ?? null; }

export function fullCategory(state: RunState): Category {
  const ids = Object.keys(state.splits);
  return ids.length > 0 && ids.every(k => (state.challenges[k] || []).length > 0 && state.challenges[k].every(Boolean)) ? 'full' : 'any';
}

/** Everything the server needs for this run (token may be null if never online). */
export function rankedSubmission(state: RunState, initials: string): RunSubmission {
  const own = session && session.state === state ? session : null;
  const splits: Record<string, number> = {};
  for (const [k, v] of Object.entries(state.splits)) splits[k] = Math.round(v);
  const totalMs = Object.values(splits).reduce((a, b) => a + b, 0);
  return {
    initials,
    score: Math.round(state.score),
    totalMs,
    splits,
    category: fullCategory(state),
    token: own?.token ?? null,
    tokenAtMs: own?.token ? own.tokenAtMs : undefined
  };
}

/** Forget the token once it has been used (or queued). */
export function endRankedRun(): void {
  if (session?.retry) clearTimeout(session.retry);
  session = null;
}
