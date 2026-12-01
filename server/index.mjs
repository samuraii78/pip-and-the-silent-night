// Leaderboard API entry point. `npm run dev` starts it next to the game with
// zero setup (SQLite or JSON file in server/data, a dev signing secret kept in
// server/data/.dev-secret). In production set the env vars documented in
// docs/LEADERBOARD.md and run `npm run start:api`.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.mjs';
import { openStore } from './store.mjs';
import { DEFAULT_LIMITS } from './validate.mjs';

export { createApp } from './app.mjs';
export { openStore } from './store.mjs';
export { checkSubmission, checkShape } from './validate.mjs';
export { signToken, verifyToken } from './token.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

function devSecret(dataDir) {
  const file = path.join(dataDir, '.dev-secret');
  try { return fs.readFileSync(file, 'utf8').trim(); } catch { /* make one */ }
  const s = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(file, s, { mode: 0o600 });
  return s;
}

export async function startFromEnv(env = process.env) {
  const prod = env.NODE_ENV === 'production';
  const dataDir = path.resolve(env.DATA_DIR || path.join(HERE, 'data'));
  let secret = env.TOKEN_SECRET || '';
  if (!secret) {
    if (prod) throw new Error('TOKEN_SECRET must be set in production (32+ random bytes, e.g. `openssl rand -hex 32`).');
    secret = devSecret(dataDir);
  }
  if (prod && secret.length < 32) throw new Error('TOKEN_SECRET is too short; use at least 32 characters.');
  const store = await openStore({ kind: env.STORE || 'auto', dataDir });
  const num = (v, d) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);
  const server = createApp({
    store,
    secret,
    allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
    trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true',
    adminToken: env.ADMIN_TOKEN || '',
    limits: {
      idleAllowanceMs: num(env.RUN_IDLE_ALLOWANCE_MS, DEFAULT_LIMITS.idleAllowanceMs),
      tokenMaxAgeMs: num(env.TOKEN_MAX_AGE_MS, DEFAULT_LIMITS.tokenMaxAgeMs)
    }
  });
  const port = Number(env.API_PORT || env.PORT || 8420);
  const host = env.HOST || undefined; // all interfaces (IPv4 + IPv6), like before
  await new Promise(r => server.listen(port, host, r));
  console.log(`Leaderboard API on http://${host || 'localhost'}:${port} (${store.kind} store in ${dataDir})`);
  const stop = () => server.close(() => store.close().then(() => process.exit(0)));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  startFromEnv().catch(err => { console.error(err.message || err); process.exit(1); });
}
