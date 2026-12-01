import { describe, it, expect, beforeEach, afterEach } from 'vitest';
// @ts-expect-error plain JS module
import { makeTmpDir, removeDir } from './helpers/tmpdir.mjs';
// @ts-expect-error plain JS module
import { createApp, openStore, checkShape, signToken, verifyToken } from '../server/index.mjs';
// @ts-expect-error plain JS module
import { maxRunScore, maxLevelScore, BONUS_DUST_PER_LEVEL } from '../server/rules.mjs';
// @ts-expect-error plain JS module
import { RateLimiter } from '../server/ratelimit.mjs';

interface Server { listen(port: number, host: string, cb: () => void): void; close(cb: (err?: unknown) => void): void; address(): { port: number } }
const b64url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const SECRET = 'test-secret-test-secret-test-secret';
const MIN = 60_000;
const splits = { '1': 100_000, '2': 130_000, '3': 170_000 };
const run = { initials: 'PIP', score: 12_000, totalMs: 400_000, splits, category: 'any' };

describe('submission shape', () => {
  it('accepts a sane run', () => expect(checkShape(run)).toBeNull());
  it('rejects bad initials', () => expect(checkShape({ ...run, initials: 'pi' })?.field).toBe('initials'));
  it('kindly rejects rude initials', () => expect(checkShape({ ...run, initials: 'ASS' })?.error).toMatch(/Nice List nice/));
  it('rejects splits that do not add up', () => expect(checkShape({ ...run, totalMs: 900_000 })?.code).toBe('splits_sum'));
  it('rejects impossible scores', () => expect(checkShape({ ...run, score: 9_999_999 })?.code).toBe('score_ceiling'));
  it('rejects a level faster than a quarter of par', () => {
    const s = { '1': 20_000, '2': 130_000, '3': 170_000 };
    expect(checkShape({ ...run, splits: s, totalMs: 320_000 })?.code).toBe('split_too_fast');
  });
  it('rejects skipped levels', () => expect(checkShape({ ...run, splits: { '1': 100_000, '3': 300_000 } })?.code).toBe('splits'));
  it('rejects unknown levels and junk values', () => {
    expect(checkShape({ ...run, splits: { ...splits, '4': 1 } })).toBeTruthy();
    expect(checkShape({ ...run, splits: { ...splits, '2': 'fast' } })).toBeTruthy();
    expect(checkShape({ ...run, score: 1.5 })).toBeTruthy();
    expect(checkShape([])).toBeTruthy();
  });
  it('requires 100% runs to finish', () => {
    expect(checkShape({ ...run, category: 'full', splits: { '1': 100_000 }, totalMs: 100_000 })?.code).toBe('category');
  });
  it('ceiling includes every bonus round paying out once per level', () => {
    expect(BONUS_DUST_PER_LEVEL).toBe(260);
    expect(maxLevelScore('1', 120_000)).toBeGreaterThanOrEqual(8 * 500 + 4 * 1000 + 3000 + 2000 + 260 * 10);
  });
  it('ceiling grows with time saved under par', () => {
    expect(maxRunScore({ '1': 40_000 })).toBeGreaterThan(maxRunScore({ '1': 119_000 }));
  });
});

describe('run tokens', () => {
  it('round-trips and rejects tampering', () => {
    const t = signToken(SECRET, 1000);
    expect(verifyToken(SECRET, t.token)?.iat).toBe(1000);
    expect(verifyToken('other-secret', t.token)).toBeNull();
    const [body, sig] = t.token.split('.');
    const forged = b64url(JSON.stringify({ v: 1, rid: 'x', iat: 0 }));
    expect(verifyToken(SECRET, `${forged}.${sig}`)).toBeNull();
    expect(verifyToken(SECRET, body)).toBeNull();
  });
});

describe('rate limiter', () => {
  it('blocks after the limit and resets after the window', () => {
    let t = 0;
    const rl = new RateLimiter({ x: { limit: 2, windowMs: 1000 } }, () => t);
    expect(rl.take('x', 'a')).toBe(0);
    expect(rl.take('x', 'a')).toBe(0);
    expect(rl.take('x', 'a')).toBeGreaterThan(0);
    expect(rl.take('x', 'b')).toBe(0);
    t = 1001;
    expect(rl.take('x', 'a')).toBe(0);
  });
});

for (const kind of ['sqlite', 'json'] as const) {
  describe(`API (${kind} store)`, () => {
    let server: Server;
    let base: string;
    let clock: number;
    let dir: string;
    let store: { close(): Promise<void> };

    async function start(opts: Record<string, unknown> = {}) {
      dir = makeTmpDir();
      store = await openStore({ kind, dataDir: kind === 'sqlite' ? ':memory:' : dir });
      server = createApp({ store, secret: SECRET, now: () => clock, ...opts });
      await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
      base = `http://127.0.0.1:${server.address().port}`;
    }

    beforeEach(async () => { clock = Date.UTC(2026, 11, 24, 18); await start(); });
    afterEach(async () => {
      await new Promise(r => server.close(r));
      await store.close();
      removeDir(dir);
    });

    const post = (p: string, body?: unknown, headers: Record<string, string> = {}) =>
      fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const get = async (p: string) => (await fetch(base + p)).json();

    async function play(entry: Record<string, unknown>, wallMs = (entry.totalMs as number) + 2 * MIN) {
      const s = await (await post('/api/runs/start')).json();
      clock += wallMs;
      return post('/api/runs', { ...entry, token: s.token });
    }

    it('starts a run with a signed token and no best yet', async () => {
      const r = await post('/api/runs/start');
      expect(r.status).toBe(201);
      const j = await r.json();
      expect(verifyToken(SECRET, j.token)?.iat).toBe(clock);
      expect(j.best).toBeNull();
    });

    it('accepts a run, ranks it, and lists it on both boards', async () => {
      const r = await play(run);
      expect(r.status).toBe(201);
      const j = await r.json();
      expect(j.timeVerified).toBe(true);
      expect(j.ranks.scores.any).toBe(1);
      expect(j.ranks.times.any).toBe(1);
      const scores = await get('/api/scores');
      expect(scores[0]).toMatchObject({ rank: 1, initials: 'PIP', score: 12_000, splits });
      expect(scores[0].ipHash).toBeUndefined();
      expect((await get('/api/times'))[0].totalMs).toBe(400_000);
      expect(await get('/api/times?category=full')).toEqual([]);
      const s = await (await post('/api/runs/start')).json();
      expect(s.best).toMatchObject({ initials: 'PIP', totalMs: 400_000, splits });
    });

    it('sorts scores and times and filters 100%', async () => {
      await play({ ...run, initials: 'AAA', score: 5_000 });
      await play({ ...run, initials: 'BBB', score: 20_000, category: 'full', totalMs: 420_000, splits: { ...splits, '3': 190_000 } });
      await play({ ...run, initials: 'CCC', score: 9_000, totalMs: 380_000, splits: { ...splits, '3': 150_000 } });
      expect((await get('/api/scores')).map((e: { initials: string }) => e.initials)).toEqual(['BBB', 'CCC', 'AAA']);
      expect((await get('/api/times')).map((e: { initials: string }) => e.initials)).toEqual(['CCC', 'AAA', 'BBB']);
      expect((await get('/api/scores?category=full')).map((e: { initials: string }) => e.initials)).toEqual(['BBB']);
      expect((await get('/api/scores?limit=1')).length).toBe(1);
    });

    it('requires a valid, unused token', async () => {
      expect((await post('/api/runs', run)).status).toBe(400);
      expect((await post('/api/runs', { ...run, token: 'abc.def' })).status).toBe(400);
      const s = await (await post('/api/runs/start')).json();
      clock += 10 * MIN;
      expect((await post('/api/runs', { ...run, token: s.token })).status).toBe(201);
      const again = await post('/api/runs', { ...run, token: s.token });
      expect(again.status).toBe(409);
      expect((await again.json()).code).toBe('token_used');
    });

    it('rejects a run that claims more play time than really passed', async () => {
      const r = await play(run, 60_000);
      expect(r.status).toBe(400);
      expect((await r.json()).code).toBe('time_vs_clock');
    });

    it('keeps a run with lots of off-clock time on scores but not on best times', async () => {
      const r = await play(run, run.totalMs + 3 * 3600_000);
      expect(r.status).toBe(201);
      expect((await r.json()).timeVerified).toBe(false);
      expect((await get('/api/scores')).length).toBe(1);
      expect((await get('/api/times')).length).toBe(0);
    });

    it('treats a late token as score-only', async () => {
      const r = await play({ ...run, tokenAtMs: run.totalMs }, 1000);
      expect(r.status).toBe(201);
      expect((await r.json()).timeVerified).toBe(false);
    });

    it('expires old tokens', async () => {
      const r = await play(run, 49 * 3600_000);
      expect((await r.json()).code).toBe('token_expired');
    });

    it('rejects rude initials kindly, with the field', async () => {
      const r = await play({ ...run, initials: 'FUK' });
      expect(r.status).toBe(400);
      expect(await r.json()).toMatchObject({ field: 'initials', code: 'initials' });
    });

    it('validates request bodies', async () => {
      const bad = await fetch(base + '/api/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' });
      expect(bad.status).toBe(400);
      const big = await post('/api/runs', { pad: 'x'.repeat(10_000) });
      expect(big.status).toBe(413);
      const text = await fetch(base + '/api/runs', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' });
      expect(text.status).toBe(415);
      expect((await fetch(base + '/api/nope')).status).toBe(404);
    });

    it('rate-limits per IP', async () => {
      await new Promise(r => server.close(r));
      await store.close();
      await start({ rateLimits: { start: { limit: 2, windowMs: 60_000 } } });
      expect((await post('/api/runs/start')).status).toBe(201);
      expect((await post('/api/runs/start')).status).toBe(201);
      const r = await post('/api/runs/start');
      expect(r.status).toBe(429);
      expect(r.headers.get('retry-after')).toBeTruthy();
    });

    it('sends CORS headers only for allowed origins', async () => {
      await new Promise(r => server.close(r));
      await store.close();
      await start({ allowedOrigins: ['https://pip.example'] });
      const ok = await fetch(base + '/api/scores', { headers: { origin: 'https://pip.example' } });
      expect(ok.headers.get('access-control-allow-origin')).toBe('https://pip.example');
      const no = await fetch(base + '/api/scores', { headers: { origin: 'https://evil.example' } });
      expect(no.headers.get('access-control-allow-origin')).toBeNull();
      const pre = await fetch(base + '/api/runs', { method: 'OPTIONS', headers: { origin: 'https://pip.example' } });
      expect(pre.status).toBe(204);
    });

    it('lets an admin remove a run', async () => {
      await new Promise(r => server.close(r));
      await store.close();
      await start({ adminToken: 'letmein-letmein' });
      const { id } = await (await play(run)).json();
      expect((await fetch(`${base}/api/runs/${id}`, { method: 'DELETE' })).status).toBe(403);
      const del = await fetch(`${base}/api/runs/${id}`, { method: 'DELETE', headers: { authorization: 'Bearer letmein-letmein' } });
      expect(del.status).toBe(200);
      expect(await get('/api/scores')).toEqual([]);
    });
  });
}
