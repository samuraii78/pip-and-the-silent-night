// Client for the shared online leaderboard (server/index.mjs in dev).
export interface ScoreEntry {
  initials: string;
  score: number;
  totalMs: number;
  splits: Record<string, number>;
  category: 'any' | 'full';
  at?: string;
}

export async function fetchScores(): Promise<ScoreEntry[]> {
  try {
    const r = await fetch('/api/scores');
    if (!r.ok) return [];
    return (await r.json()) as ScoreEntry[];
  } catch { return []; }
}

export async function fetchTimes(): Promise<ScoreEntry[]> {
  try {
    const r = await fetch('/api/times');
    if (!r.ok) return [];
    return (await r.json()) as ScoreEntry[];
  } catch { return []; }
}

export async function submitScore(e: ScoreEntry): Promise<boolean> {
  try {
    const r = await fetch('/api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e) });
    return r.ok;
  } catch { return false; }
}
