# Working on The Night Before Christmas

- TypeScript + Vite, plain Canvas 2D at 320×192 internal resolution, integer-scaled. No game engine.
- Run locally with `npm run dev` (game on :5420, leaderboard API on :8420). Use `?level=N&debug` to test a level.
- Before pushing: `npm run typecheck && npm test`, then play the change in a browser.
- Fixed 60 Hz update in `Game.update()`; never use wall-clock time in gameplay.
- Map characters are defined in `src/world/tiles.ts` (tiles) and by `registerEntity` (entities). The generator in `src/world/levelgen.ts` is a 1:1 port of the design canvas and must stay in sync with it.
- Entities extend `Entity` (`src/entities/entity.ts`). Damage goes through `damage(game, source, amount)`; return false for immune.
- Hurt the player only through `game.hurtPlayer()`; respawn only through `game.respawn()`.
- Player-facing text: dialogue in `src/game/script.ts` by ID; short feedback via `game.toast()`. Tone: cheeky and kind, never mean. No real company or client names on screen.
- Keyboard only for now. Every interaction must be reachable with the keys listed in the README.
- Each session owns the files listed in `docs/MILESTONES.md`. Keep changes to shared files minimal and mention them in the PR.
- Commit messages: imperative, short subject, body explains why.
