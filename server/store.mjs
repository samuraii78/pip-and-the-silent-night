// Storage behind a small async interface so the backing database can be
// swapped (SQLite here, JSON file as a zero-dependency fallback; a hosted
// Postgres/libSQL/KV store only needs the same six methods).
//
// interface Store {
//   kind: string
//   addRun(entry, rid, expiresAt): Promise<{ id } | null>   // null: run token already used
//   topScores(category, limit): Promise<Run[]>               // score desc, time asc
//   topTimes(category, limit): Promise<Run[]>                // finished, verified runs; time asc
//   ranks(id): Promise<{ scores: {any, full?}, times: {any, full?} | null } | null>
//   bestTime(category): Promise<Run | null>
//   removeRun(id): Promise<boolean>
//   close(): Promise<void>
// }
// Run = { id, initials, score, totalMs, splits, category, levels, timeVerified, at }
// category filter: 'any' = every run, 'full' = 100% runs only.
import fs from 'node:fs';
import path from 'node:path';

const FINISHED_LEVELS = 3;

const byScore = (a, b) => b.score - a.score || a.totalMs - b.totalMs || a.id - b.id;
const byTime = (a, b) => a.totalMs - b.totalMs || b.score - a.score || a.id - b.id;
const inCat = cat => r => cat !== 'full' || r.category === 'full';
const timeEligible = r => r.levels >= FINISHED_LEVELS && r.timeVerified;
const publicRun = r => ({ id: r.id, initials: r.initials, score: r.score, totalMs: r.totalMs, splits: r.splits, category: r.category, levels: r.levels, timeVerified: r.timeVerified, at: r.at });

export class JsonStore {
  kind = 'json';
  constructor(file) {
    this.file = file;
    this.data = { nextId: 1, runs: [], usedTokens: {} };
    try {
      const d = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (d && Array.isArray(d.runs)) this.data = { nextId: d.nextId || d.runs.length + 1, runs: d.runs, usedTokens: d.usedTokens || {} };
    } catch { /* new file */ }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }

  async addRun(entry, rid, expiresAt) {
    const now = Date.now();
    for (const [k, exp] of Object.entries(this.data.usedTokens)) if (exp < now) delete this.data.usedTokens[k];
    if (this.data.usedTokens[rid]) return null;
    this.data.usedTokens[rid] = expiresAt;
    const id = this.data.nextId++;
    this.data.runs.push({ ...entry, id });
    this.save();
    return { id };
  }

  async topScores(cat, limit) { return this.data.runs.filter(inCat(cat)).sort(byScore).slice(0, limit).map(publicRun); }
  async topTimes(cat, limit) { return this.data.runs.filter(inCat(cat)).filter(timeEligible).sort(byTime).slice(0, limit).map(publicRun); }
  async bestTime(cat) { return (await this.topTimes(cat, 1))[0] || null; }

  async ranks(id) {
    const r = this.data.runs.find(x => x.id === id);
    if (!r) return null;
    const rank = (list, cmp) => list.filter(x => cmp(x, r) < 0).length + 1;
    const cats = r.category === 'full' ? ['any', 'full'] : ['any'];
    const scores = {}, times = {};
    for (const c of cats) {
      scores[c] = rank(this.data.runs.filter(inCat(c)), byScore);
      if (timeEligible(r)) times[c] = rank(this.data.runs.filter(inCat(c)).filter(timeEligible), byTime);
    }
    return { scores, times: timeEligible(r) ? times : null };
  }

  async removeRun(id) {
    const n = this.data.runs.length;
    this.data.runs = this.data.runs.filter(x => x.id !== id);
    if (this.data.runs.length === n) return false;
    this.save();
    return true;
  }

  async close() {}
}

export class SqliteStore {
  kind = 'sqlite';
  constructor(Database, file) {
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
    const db = this.db = new Database(file);
    db.pragma('journal_mode = WAL');
    db.exec(`
      CREATE TABLE IF NOT EXISTS runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        initials TEXT NOT NULL,
        score INTEGER NOT NULL,
        total_ms INTEGER NOT NULL,
        splits TEXT NOT NULL,
        category TEXT NOT NULL,
        levels INTEGER NOT NULL,
        time_verified INTEGER NOT NULL,
        at TEXT NOT NULL,
        ip_hash TEXT
      );
      CREATE INDEX IF NOT EXISTS runs_score ON runs (score DESC, total_ms ASC, id ASC);
      CREATE INDEX IF NOT EXISTS runs_time ON runs (total_ms ASC, score DESC, id ASC) WHERE levels >= ${FINISHED_LEVELS} AND time_verified = 1;
      CREATE TABLE IF NOT EXISTS used_tokens (rid TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
    `);
    const CAT = `(@cat <> 'full' OR category = 'full')`;
    const TIME_OK = `levels >= ${FINISHED_LEVELS} AND time_verified = 1`;
    this.q = {
      purge: db.prepare('DELETE FROM used_tokens WHERE expires_at < ?'),
      useToken: db.prepare('INSERT OR IGNORE INTO used_tokens (rid, expires_at) VALUES (?, ?)'),
      insert: db.prepare(`INSERT INTO runs (initials, score, total_ms, splits, category, levels, time_verified, at, ip_hash)
        VALUES (@initials, @score, @totalMs, @splits, @category, @levels, @timeVerified, @at, @ipHash)`),
      scores: db.prepare(`SELECT * FROM runs WHERE ${CAT} ORDER BY score DESC, total_ms ASC, id ASC LIMIT @limit`),
      times: db.prepare(`SELECT * FROM runs WHERE ${CAT} AND ${TIME_OK} ORDER BY total_ms ASC, score DESC, id ASC LIMIT @limit`),
      get: db.prepare('SELECT * FROM runs WHERE id = ?'),
      scoreRank: db.prepare(`SELECT COUNT(*) + 1 AS n FROM runs WHERE ${CAT} AND (score > @score OR (score = @score AND (total_ms < @totalMs OR (total_ms = @totalMs AND id < @id))))`),
      timeRank: db.prepare(`SELECT COUNT(*) + 1 AS n FROM runs WHERE ${CAT} AND ${TIME_OK} AND (total_ms < @totalMs OR (total_ms = @totalMs AND (score > @score OR (score = @score AND id < @id))))`),
      remove: db.prepare('DELETE FROM runs WHERE id = ?')
    };
    this.addTx = db.transaction((entry, rid, expiresAt) => {
      this.q.purge.run(Date.now());
      if (this.q.useToken.run(rid, expiresAt).changes === 0) return null;
      const info = this.q.insert.run({ ...entry, splits: JSON.stringify(entry.splits), timeVerified: entry.timeVerified ? 1 : 0, ipHash: entry.ipHash ?? null });
      return { id: Number(info.lastInsertRowid) };
    });
  }

  static row(r) {
    return publicRun({ id: r.id, initials: r.initials, score: r.score, totalMs: r.total_ms, splits: JSON.parse(r.splits), category: r.category, levels: r.levels, timeVerified: !!r.time_verified, at: r.at });
  }

  async addRun(entry, rid, expiresAt) { return this.addTx(entry, rid, expiresAt); }
  async topScores(cat, limit) { return this.q.scores.all({ cat, limit }).map(SqliteStore.row); }
  async topTimes(cat, limit) { return this.q.times.all({ cat, limit }).map(SqliteStore.row); }
  async bestTime(cat) { return (await this.topTimes(cat, 1))[0] || null; }

  async ranks(id) {
    const raw = this.q.get.get(id);
    if (!raw) return null;
    const r = SqliteStore.row(raw);
    const cats = r.category === 'full' ? ['any', 'full'] : ['any'];
    const p = { score: r.score, totalMs: r.totalMs, id: r.id };
    const scores = {}, times = {};
    for (const cat of cats) {
      scores[cat] = this.q.scoreRank.get({ ...p, cat }).n;
      if (timeEligible(r)) times[cat] = this.q.timeRank.get({ ...p, cat }).n;
    }
    return { scores, times: timeEligible(r) ? times : null };
  }

  async removeRun(id) { return this.q.remove.run(id).changes > 0; }
  async close() { this.db.close(); }
}

/**
 * Open the configured store. kind: 'sqlite' | 'json' | 'auto' (SQLite when
 * better-sqlite3 is installed, else JSON). dataDir holds the files;
 * ':memory:' gives a throwaway SQLite database (tests).
 */
export async function openStore({ kind = 'auto', dataDir }) {
  if (kind === 'sqlite' || kind === 'auto') {
    try {
      const { default: Database } = await import('better-sqlite3');
      return new SqliteStore(Database, dataDir === ':memory:' ? ':memory:' : path.join(dataDir, 'leaderboard.db'));
    } catch (err) {
      if (kind === 'sqlite') throw err;
      console.warn('[leaderboard] better-sqlite3 not available, using the JSON file store.');
    }
  }
  return new JsonStore(path.join(dataDir, 'runs.json'));
}
