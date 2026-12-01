// Fixed-window rate limiter keyed by "bucket:ip". In-memory, so it is per
// process: fine for one small Node service; use the platform's limiter (or a
// shared store) if the API is scaled out.
export class RateLimiter {
  /** @param {Record<string, {limit: number, windowMs: number}>} buckets */
  constructor(buckets, now = () => Date.now()) {
    this.buckets = buckets;
    this.now = now;
    this.hits = new Map();
    this.lastSweep = 0;
  }

  /** Returns 0 when allowed, otherwise the seconds to wait. */
  take(bucket, ip) {
    const cfg = this.buckets[bucket];
    if (!cfg) return 0;
    const t = this.now();
    if (t - this.lastSweep > 60000) this.sweep(t);
    const key = bucket + ':' + ip;
    let h = this.hits.get(key);
    if (!h || h.resetAt <= t) { h = { count: 0, resetAt: t + cfg.windowMs }; this.hits.set(key, h); }
    if (h.count >= cfg.limit) return Math.max(1, Math.ceil((h.resetAt - t) / 1000));
    h.count++;
    return 0;
  }

  sweep(t) {
    this.lastSweep = t;
    for (const [k, h] of this.hits) if (h.resetAt <= t) this.hits.delete(k);
  }
}
