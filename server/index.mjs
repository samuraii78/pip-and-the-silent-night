// Leaderboard API for local development: high scores and best times in a JSON file.
// Run with `npm run dev` (together with the game) or `npm run dev:api` on its own.
// The Online Leaderboard milestone hardens this for production (validation,
// rate limits, run verification, hosting).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.API_PORT || process.env.PORT || 8420);
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const FILE = path.join(DIR, 'scores.json');

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return []; }
}
function save(list) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(list, null, 2));
}

/** Basic sanity checks so obviously fake entries are rejected. */
export function validate(e) {
  if (!e || typeof e !== 'object') return 'bad body';
  if (typeof e.initials !== 'string' || !/^[A-Z]{3}$/.test(e.initials)) return 'initials must be 3 letters A-Z';
  if (!Number.isInteger(e.score) || e.score < 0 || e.score > 200000) return 'score out of range';
  if (!Number.isInteger(e.totalMs) || e.totalMs < 60000 || e.totalMs > 6 * 3600000) return 'time out of range';
  if (!['any', 'full'].includes(e.category)) return 'bad category';
  if (!e.splits || typeof e.splits !== 'object') return 'missing splits';
  const sum = Object.values(e.splits).reduce((a, b) => a + (Number(b) || 0), 0);
  if (Math.abs(sum - e.totalMs) > 2000) return 'splits do not add up';
  return null;
}

function send(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/api/scores') {
    return send(res, 200, load().sort((a, b) => b.score - a.score).slice(0, 50));
  }
  if (req.method === 'GET' && url.pathname === '/api/times') {
    return send(res, 200, load().sort((a, b) => a.totalMs - b.totalMs).slice(0, 50));
  }
  if (req.method === 'POST' && url.pathname === '/api/scores') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 10000) req.destroy(); });
    req.on('end', () => {
      let e;
      try { e = JSON.parse(body); } catch { return send(res, 400, { error: 'invalid json' }); }
      const err = validate(e);
      if (err) return send(res, 400, { error: err });
      const entry = { initials: e.initials, score: e.score, totalMs: e.totalMs, splits: e.splits, category: e.category, at: new Date().toISOString() };
      const list = load();
      list.push(entry);
      save(list);
      send(res, 201, entry);
    });
    return;
  }
  send(res, 404, { error: 'not found' });
});

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  server.listen(PORT, () => console.log(`Leaderboard API on http://localhost:${PORT}`));
}
export default server;
