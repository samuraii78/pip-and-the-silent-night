// Run tokens: `base64url(payload).base64url(HMAC-SHA256(payload))`.
// The payload carries a random run id and the server time the run started,
// so a submission can be checked against real elapsed time without the
// server keeping per-run state until the run is submitted.
import crypto from 'node:crypto';

const b64 = buf => Buffer.from(buf).toString('base64url');

function mac(secret, data) {
  return crypto.createHmac('sha256', secret).update(data).digest();
}

/** Issue a token for a run starting at `now` (ms since epoch). */
export function signToken(secret, now = Date.now()) {
  const payload = { v: 1, rid: b64(crypto.randomBytes(12)), iat: now };
  const body = b64(JSON.stringify(payload));
  return { token: `${body}.${b64(mac(secret, body))}`, ...payload };
}

/** Returns the payload, or null when the token is malformed or forged. */
export function verifyToken(secret, token) {
  if (typeof token !== 'string' || token.length > 256) return null;
  const [body, sig, extra] = token.split('.');
  if (!body || !sig || extra !== undefined) return null;
  const want = mac(secret, body);
  let got;
  try { got = Buffer.from(sig, 'base64url'); } catch { return null; }
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (p.v !== 1 || typeof p.rid !== 'string' || !Number.isFinite(p.iat)) return null;
    return p;
  } catch { return null; }
}
