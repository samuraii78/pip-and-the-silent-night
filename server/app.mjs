// HTTP API for the shared Nice List (high scores + best times).
//
//   GET  /api/health
//   GET  /api/scores?category=any|full&limit=50   top scores
//   GET  /api/times?category=any|full&limit=50    fastest finished, verified runs (with splits)
//   POST /api/runs/start                          -> { token, issuedAt, best }
//   POST /api/runs                                submit a finished run with its token
//   DELETE /api/runs/:id                          moderation (Authorization: Bearer ADMIN_TOKEN)
import http from 'node:http';
import crypto from 'node:crypto';
import { signToken } from './token.mjs';
import { checkSubmission, DEFAULT_LIMITS } from './validate.mjs';
import { RateLimiter } from './ratelimit.mjs';

export const DEFAULT_RATE_LIMITS = {
  read: { limit: 120, windowMs: 60_000 },
  start: { limit: 30, windowMs: 10 * 60_000 },
  submit: { limit: 10, windowMs: 10 * 60_000 }
};

const MAX_BODY = 4096;
const MAX_LIMIT = 50;

/**
 * @param {object} o
 * @param {import('./store.mjs').JsonStore} o.store  any Store implementation
 * @param {string} o.secret                          token signing secret
 * @param {string[]} [o.allowedOrigins]              CORS allow-list ('*' for any); empty = same-origin only
 * @param {boolean} [o.trustProxy]                   take the client IP from X-Forwarded-For
 * @param {string} [o.adminToken]                    enables DELETE /api/runs/:id
 * @param {object} [o.limits]                        see DEFAULT_LIMITS in validate.mjs
 * @param {object} [o.rateLimits]                    see DEFAULT_RATE_LIMITS
 * @param {() => number} [o.now]
 */
export function createApp(o) {
  const { store, secret, allowedOrigins = [], trustProxy = false, adminToken = '', now = () => Date.now() } = o;
  if (!secret) throw new Error('createApp: a token secret is required');
  const limits = { ...DEFAULT_LIMITS, ...o.limits };
  const limiter = new RateLimiter({ ...DEFAULT_RATE_LIMITS, ...o.rateLimits }, now);

  const clientIp = req => {
    if (trustProxy) {
      const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      if (xff) return xff;
    }
    return req.socket.remoteAddress || 'unknown';
  };
  const ipHash = ip => crypto.createHmac('sha256', secret).update('ip:' + ip).digest('hex').slice(0, 16);

  function cors(req, res) {
    const origin = req.headers.origin;
    if (!origin || allowedOrigins.length === 0) return;
    if (allowedOrigins.includes('*')) res.setHeader('access-control-allow-origin', '*');
    else if (allowedOrigins.includes(origin)) { res.setHeader('access-control-allow-origin', origin); res.setHeader('vary', 'Origin'); }
    else return;
    res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
    res.setHeader('access-control-allow-headers', 'content-type');
    res.setHeader('access-control-max-age', '600');
  }

  function send(res, code, body, extra = {}) {
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra });
    res.end(JSON.stringify(body));
  }

  function readJson(req) {
    return new Promise((resolve, reject) => {
      const type = String(req.headers['content-type'] || '');
      if (!type.startsWith('application/json')) return reject(Object.assign(new Error('Send JSON (content-type: application/json).'), { status: 415 }));
      const tooBig = () => Object.assign(new Error('Request body too large.'), { status: 413 });
      if (Number(req.headers['content-length']) > MAX_BODY) { req.resume(); return reject(tooBig()); }
      let size = 0;
      const chunks = [];
      req.on('data', c => {
        size += c.length;
        if (size > 64 * MAX_BODY) req.destroy(); // a chunked flood: just hang up
        else if (size <= MAX_BODY) chunks.push(c);
      });
      req.on('end', () => {
        if (size > MAX_BODY) return reject(tooBig());
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null')); }
        catch { reject(Object.assign(new Error('Invalid JSON.'), { status: 400 })); }
      });
      req.on('error', reject);
    });
  }

  const category = url => (url.searchParams.get('category') === 'full' ? 'full' : 'any');
  const limitOf = url => Math.max(1, Math.min(MAX_LIMIT, Number(url.searchParams.get('limit')) || MAX_LIMIT));

  async function handle(req, res) {
    const url = new URL(req.url || '/', 'http://localhost');
    const p = url.pathname;
    cors(req, res);
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    const ip = clientIp(req);
    const limited = bucket => {
      const wait = limiter.take(bucket, ip);
      if (wait) send(res, 429, { error: 'Whoa, too fast! Give the elves a moment and try again.', code: 'rate_limited' }, { 'retry-after': String(wait) });
      return wait > 0;
    };

    if (req.method === 'GET' && p === '/api/health') return send(res, 200, { ok: true, store: store.kind });

    if (req.method === 'GET' && (p === '/api/scores' || p === '/api/times')) {
      if (limited('read')) return;
      const cat = category(url);
      const list = p === '/api/scores' ? await store.topScores(cat, limitOf(url)) : await store.topTimes(cat, limitOf(url));
      return send(res, 200, list.map((r, i) => ({ rank: i + 1, ...r })));
    }

    if (req.method === 'POST' && p === '/api/runs/start') {
      if (limited('start')) return;
      const t = signToken(secret, now());
      const best = await store.bestTime('any');
      return send(res, 201, { token: t.token, issuedAt: new Date(t.iat).toISOString(), best: best && { initials: best.initials, totalMs: best.totalMs, splits: best.splits } });
    }

    if (req.method === 'POST' && p === '/api/runs') {
      if (limited('submit')) return;
      const body = await readJson(req);
      const r = checkSubmission(body, { secret, now: now(), limits });
      if (!r.ok) return send(res, r.status, { error: r.error, code: r.code, field: r.field });
      const added = await store.addRun({ ...r.entry, ipHash: ipHash(ip) }, r.rid, r.expiresAt);
      if (!added) return send(res, 409, { error: 'This run was already submitted.', code: 'token_used', field: 'token' });
      const ranks = await store.ranks(added.id);
      return send(res, 201, { id: added.id, ...r.entry, ranks });
    }

    const del = p.match(/^\/api\/runs\/(\d+)$/);
    if (req.method === 'DELETE' && del) {
      const auth = String(req.headers.authorization || '');
      const ok = adminToken && auth.length === adminToken.length + 7 && crypto.timingSafeEqual(Buffer.from(auth), Buffer.from('Bearer ' + adminToken));
      if (!ok) return send(res, 403, { error: 'Forbidden.', code: 'forbidden' });
      return (await store.removeRun(Number(del[1]))) ? send(res, 200, { ok: true }) : send(res, 404, { error: 'No such run.', code: 'not_found' });
    }

    send(res, 404, { error: 'Not found.', code: 'not_found' });
  }

  return http.createServer((req, res) => {
    handle(req, res).catch(err => {
      if (res.headersSent) return res.end();
      const status = err && err.status ? err.status : 500;
      if (status === 500) console.error('[leaderboard]', err);
      send(res, status, { error: status === 500 ? 'Something went wrong on the server.' : err.message, code: status === 500 ? 'server_error' : 'bad_request' });
    });
  });
}
