# The Nice List: shared online leaderboard

One shared board for everyone: **high scores** and **best times**, each in two categories.

- **Any%**: every ranked run (a 100% run counts here too).
- **100%**: runs where every challenge in every level was completed.

Only runs started from the title screen ("Start run") are ranked. Level-select and `?level=N` runs are practice.

## Pieces

| Where | What |
|---|---|
| `server/app.mjs` | HTTP API (plain `node:http`, no framework) |
| `server/store.mjs` | Storage interface; SQLite (`better-sqlite3`) and a JSON-file fallback |
| `server/validate.mjs` | Submission checks |
| `server/rules.mjs` | Par times, score formula and per-level score allowances |
| `server/token.mjs` | HMAC-signed run tokens |
| `server/ratelimit.mjs` | Per-IP fixed-window rate limits |
| `server/initials.mjs` | Small, kind filter for initials |
| `src/api/leaderboard.ts` | Client: fetch boards, submit, offline queue |
| `src/api/run.ts` | The ranked run in progress: token, best splits for the HUD |
| `Game.startRun` | One-line hook: `onRunStart(this.state)` |
| `src/game/hud.ts` | "−0:04.2 vs best" under the timer |
| `src/game/screens.ts` | `victory()` (initials, submit) and `boards()` |

## API

| Method | Path | |
|---|---|---|
| GET | `/api/health` | `{ ok, store }` |
| GET | `/api/scores?category=any\|full&limit=50` | Top scores (score desc, then time). Max 50. |
| GET | `/api/times?category=any\|full&limit=50` | Fastest finished runs whose time was verified, with splits. |
| POST | `/api/runs/start` | Starts a ranked run: `{ token, issuedAt, best }`. `best` is the fastest Any% run (`initials`, `totalMs`, `splits`) for the HUD's "vs best". |
| POST | `/api/runs` | Submit `{ token, initials, score, totalMs, splits, category, tokenAtMs? }`. `201 { id, ..., timeVerified, ranks }`, `400 { error, code, field }`, `409` token already used, `429` rate limited. |
| DELETE | `/api/runs/:id` | Moderation. Needs `Authorization: Bearer $ADMIN_TOKEN`; disabled when `ADMIN_TOKEN` is unset. |

Rows in lists look like `{ rank, id, initials, score, totalMs, splits: {"1": ms, "2": ms, "3": ms}, category, levels, timeVerified, at }`.

## What the server checks

1. **Shape**: initials are three letters A–Z and pass the filter; category is `any` or `full`; score is a whole number ≥ 0; splits are for levels 1..n in order with none skipped; splits add up to `totalMs` (±1 s); `full` runs finish every level.
2. **Split sanity**: each level takes at least 25% of its par time (30 s, 37.5 s, 45 s).
3. **Score ceiling**: the score can't exceed what the levels in the run can hand out (see `server/rules.mjs`): gifts × 500, tickets × 1,000, an enemy allowance × 100, an in-level dust allowance × 10, all five bonus rounds paying out once (260 dust × 10), boss 3,000, no-hit 2,000, plus the exact under-par bonus for each split (20 per second under par). Respawns (−500) and breached tickets (−250) only lower scores, so they don't change the ceiling.
4. **Run token**: `POST /api/runs/start` returns `base64url(payload).base64url(HMAC-SHA256(payload))` with a random run id and the server time. Submitting needs a valid, unexpired (48 h) token, and each token works once.
5. **Time against the server clock**: game time only runs during play, so it can never be more than the real time since the token was issued. A run that claims more play time than has really passed (+5 s for clock skew) is **rejected**. A run with more than 30 minutes off the clock (pauses, dialogue, stores, bonus rounds, a long break, a late offline retry) is **accepted on the high scores but not on best times**; its time is marked unverified.
6. **Rate limits per IP**: 120 reads/min, 30 run starts and 10 submissions per 10 min. Bodies over 4 KB and non-JSON bodies are refused.

### Offline play

- If the token request fails when the run starts, the client retries in the background (5 s, 15 s, 30 s, 1 min, 2 min). If a token arrives late, the client sends `tokenAtMs` (game time already on the clock). The server then checks only the time after the token, and the run goes on the high scores only.
- If the submission can't reach the server (network error, 5xx, 429), the run is kept in `localStorage` (`pip.niceList.pending`, up to 5 runs). Opening the Nice List retries them, and so does **R** on that screen. A queued run that never got a token fetches one when it is retried, and counts as score-only. If a token has expired (more than 48 h), the client gets a fresh one and the run counts as score-only.
- A run the server rejects (a validation error) is dropped from the queue, and the board says why.

## Threat model: what this does and doesn't stop

All game logic runs in the browser. The server never sees the game being played, so **nothing here can prove a run is legitimate**. The checks make cheating take effort and keep obvious junk off the board. They don't stop a determined cheater.

**Stopped or made expensive**

- Posting absurd numbers straight to the API (a score of 9,999,999, a 10-second run). The ceiling and split checks reject them.
- Forging or reusing tokens. They are HMAC-signed and single-use.
- Instant fake speedruns. To post a 6:00 run you must hold a token for at least 6:00 of real time, so each forged entry costs as much wall-clock time as the run it claims.
- Editing a slow run's time down by a lot. More than 30 minutes of off-clock time takes the run off the best-times board.
- Flooding. Per-IP rate limits apply, and each submission needs its own token.
- Rude initials. A small block list catches the obvious ones, with a kind message. Anything else is handled by the admin delete.

**Not stopped (by design, documented)**

- **A scripted client that plays by the rules.** Someone can request a token, wait, and submit a believable score under the ceiling with plausible splits. Defending against this needs server-side simulation or input replays (record inputs and re-simulate the fixed 60 Hz game on the server). The deterministic fixed-step loop makes that possible later, but it isn't built.
- **Memory editing or console tweaks** (`window.pip` is exposed for testing) during a real run, within the ceiling.
- **Trimming up to 30 minutes** of real time from a run's claimed time. This is the idle allowance.
- **Late-token runs** are score-only, but a forger can always use that path to post a plausible score without waiting.
- **Distributed abuse** from many IPs. The rate limits are per process and per IP. Put a CDN or WAF in front if this becomes a problem.
- **Category honesty.** The server can't check that a 100% run really completed every challenge.

Moderation: `DELETE /api/runs/:id` with the admin token. Each stored run has a salted, truncated IP hash (`ip_hash`, never returned by the API), so a moderator can find and remove a burst of runs from one source with the `sqlite3` CLI.

## Running locally

`npm run dev` needs no setup. The API listens on `API_PORT` (default 8420) and Vite proxies `/api` to it. The data goes in `server/data/` (git-ignored):

- `leaderboard.db`: SQLite, used when `better-sqlite3` is installed. It's an optional dependency, so `npm install` doesn't fail without a compiler.
- `runs.json`: the JSON fallback (`STORE=json` forces it).
- `.dev-secret`: a random signing secret made on first run, so tokens survive restarts.

Tests: `npm test` runs `tests/server.test.ts`, which starts the real app on a random port against both stores, and `tests/leaderboard-rules.test.ts`, which keeps the rules in step with `LEVELS` and the generated maps.

## Hosting

The game is static (`npm run build` → `dist/`). The API is one small Node 20+ process with one SQLite file.

### Option A: one small Node service with a persistent volume (recommended)

Works on Fly.io, Railway, Render or a VPS.

1. Deploy the repo (or just `server/`, `package.json` and `package-lock.json`) and run `npm ci --omit=dev && npm run start:api`. `start:api` sets `NODE_ENV=production`.
2. Mount a persistent volume and set `DATA_DIR` to it (for example `/data`). Run **one instance**: SQLite and the in-memory rate limiter are per process.
3. Put it behind HTTPS, either with the platform's TLS or a reverse proxy. If the proxy sets `X-Forwarded-For`, set `TRUST_PROXY=1`. Don't set it otherwise, because clients could fake their IP.
4. Back up the database file. `sqlite3 /data/leaderboard.db ".backup /data/backup.db"` is safe while the service runs (WAL mode).

Serve the game either:

- **From the same origin** (simplest; no CORS needed). Serve `dist/` from a static host or CDN, and route `/api/*` to the Node service. Build normally.
- **From another origin.** Build with `VITE_API_BASE=https://api.example.org npm run build` and set `ALLOWED_ORIGINS=https://game.example.org` on the API.

### Option B: serverless + hosted database

`createApp()` takes any object with the store interface (`server/store.mjs`: `addRun`, `topScores`, `topTimes`, `ranks`, `bestTime`, `removeRun`, `close`). To run on serverless functions:

- Implement that interface over a hosted database (Postgres, libSQL/Turso, D1). `addRun` must mark the token's run id as used **and** insert the run atomically, in one transaction with a unique key on the run id.
- Replace the in-memory rate limiter with the platform's limiter or a shared store, because each function instance has its own memory.
- Wrap the handler with your platform's Node adapter. `createApp()` returns a `node:http` server, and its request handler can be mounted as-is wherever Node `(req, res)` handlers are supported.

### Environment variables

| Variable | Default | |
|---|---|---|
| `TOKEN_SECRET` | dev: generated in `DATA_DIR/.dev-secret` | **Required in production**, 32+ characters (`openssl rand -hex 32`). Changing it invalidates runs in progress. |
| `DATA_DIR` | `server/data` | Where the SQLite or JSON file lives. Use a persistent volume. |
| `STORE` | `auto` | `auto` (SQLite if available), `sqlite` (fail if not), or `json`. |
| `API_PORT` / `PORT` | `8420` | Listen port. |
| `HOST` | all interfaces | Listen address. |
| `ALLOWED_ORIGINS` | empty (same origin only) | Comma-separated origins allowed by CORS, or `*`. |
| `TRUST_PROXY` | off | `1` to take the client IP from `X-Forwarded-For`. |
| `ADMIN_TOKEN` | empty (moderation off) | Bearer token for `DELETE /api/runs/:id`. |
| `RUN_IDLE_ALLOWANCE_MS` | `1800000` (30 min) | Off-clock time allowed before a run's time is unverified. |
| `TOKEN_MAX_AGE_MS` | `172800000` (48 h) | How long a run token stays valid. |
| `VITE_API_BASE` (build time, client) | empty (same origin) | Base URL of the API for the static build. |
