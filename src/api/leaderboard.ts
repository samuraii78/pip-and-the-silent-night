// Client for the shared online Nice List (server/app.mjs).
// The API lives at the same origin under /api (Vite proxies it in dev); a
// static build can point elsewhere with VITE_API_BASE at build time.

export type Category = 'any' | 'full';

export interface RunEntry {
  id: number;
  rank: number;
  initials: string;
  score: number;
  totalMs: number;
  splits: Record<string, number>;
  category: Category;
  levels: number;
  timeVerified: boolean;
  at: string;
}

export interface BestRun { initials: string; totalMs: number; splits: Record<string, number> }

export interface RunSubmission {
  initials: string;
  score: number;
  totalMs: number;
  splits: Record<string, number>;
  category: Category;
  /** Game time already on the clock when the token arrived (0 = from the start). */
  tokenAtMs?: number;
  token: string | null;
}

export interface SubmitResult {
  id: number;
  timeVerified: boolean;
  ranks: { scores: Partial<Record<Category, number>>; times: Partial<Record<Category, number>> | null } | null;
}

export type SubmitOutcome =
  | { status: 'ok'; result: SubmitResult }
  | { status: 'rejected'; error: string; code: string; field?: string }
  | { status: 'offline' };

export const API_BASE: string = String(import.meta.env?.VITE_API_BASE ?? '').replace(/\/$/, '');

async function getList(kind: 'scores' | 'times', category: Category): Promise<RunEntry[] | null> {
  try {
    const r = await fetch(`${API_BASE}/api/${kind}?category=${category}`);
    if (!r.ok) return null;
    return (await r.json()) as RunEntry[];
  } catch { return null; }
}

/** Top 50 by score. null when the server can't be reached. */
export const fetchScores = (category: Category = 'any') => getList('scores', category);
/** Fastest 50 finished, verified runs, with splits. null when unreachable. */
export const fetchTimes = (category: Category = 'any') => getList('times', category);

/** Ask the server for a run token. null when offline. */
export async function requestRunToken(): Promise<{ token: string; best: BestRun | null } | null> {
  try {
    const r = await fetch(`${API_BASE}/api/runs/start`, { method: 'POST' });
    if (!r.ok) return null;
    return (await r.json()) as { token: string; best: BestRun | null };
  } catch { return null; }
}

/** Send a finished run. Fetches a late token first if the run never got one. */
export async function submitRun(sub: RunSubmission): Promise<SubmitOutcome> {
  let body = sub;
  if (!body.token) {
    const t = await requestRunToken();
    if (!t) return { status: 'offline' };
    body = { ...body, token: t.token, tokenAtMs: body.totalMs };
  }
  let r: Response;
  try {
    r = await fetch(`${API_BASE}/api/runs`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch { return { status: 'offline' }; }
  // Server trouble or rate limiting: keep the run and try again later.
  if (r.status >= 500 || r.status === 429 || r.status === 404) return { status: 'offline' };
  let j: Record<string, unknown> = {};
  try { j = await r.json(); } catch { /* empty */ }
  if (r.ok) return { status: 'ok', result: j as unknown as SubmitResult };
  if (j.code === 'token_expired' && sub.token) return submitRun({ ...sub, token: null });
  return { status: 'rejected', error: String(j.error || 'The Nice List elves could not accept this run.'), code: String(j.code || 'rejected'), field: j.field as string | undefined };
}

// ---------------- offline queue ----------------

const QUEUE_KEY = 'pip.niceList.pending';
const QUEUE_MAX = 5;

interface Pending { sub: RunSubmission; queuedAt: number }

function storage(): Storage | null {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function readQueue(): Pending[] {
  try { return JSON.parse(storage()?.getItem(QUEUE_KEY) || '[]') as Pending[]; } catch { return []; }
}

function writeQueue(q: Pending[]): void {
  try { storage()?.setItem(QUEUE_KEY, JSON.stringify(q.slice(-QUEUE_MAX))); } catch { /* storage full or blocked */ }
}

/** Keep a run that couldn't be sent, to retry from the boards screen. */
export function queueRun(sub: RunSubmission): void { writeQueue([...readQueue(), { sub, queuedAt: Date.now() }]); }

export function pendingCount(): number { return readQueue().length; }

export interface FlushReport { sent: { sub: RunSubmission; result: SubmitResult }[]; rejected: { sub: RunSubmission; error: string }[]; left: number }

/** Try to send every queued run. Rejected runs are dropped, offline ones kept. */
export async function flushQueue(): Promise<FlushReport> {
  const report: FlushReport = { sent: [], rejected: [], left: 0 };
  const q = readQueue();
  if (!q.length) return report;
  const keep: Pending[] = [];
  for (const p of q) {
    const out = await submitRun(p.sub);
    if (out.status === 'ok') report.sent.push({ sub: p.sub, result: out.result });
    else if (out.status === 'rejected') report.rejected.push({ sub: p.sub, error: out.error });
    else keep.push(p);
  }
  // Runs queued while we were sending stay too.
  const added = readQueue().filter(p => !q.some(o => o.queuedAt === p.queuedAt && o.sub.token === p.sub.token));
  writeQueue([...keep, ...added]);
  report.left = keep.length + added.length;
  return report;
}
