# Milestones and sessions

Work is split into sessions that run in parallel, each on its own branch with its own pull request. The foundation (M0) is on `main`. Every session owns a set of files; touching another session's files is allowed only for small, clearly needed hooks, called out in the PR.

Design reference: https://claude.ai/artifact/CEX3uFJp1D9yQByA51dHe5 (boards 01–08).

| Session | Branch | Owns | Scope |
|---|---|---|---|
| M0 Foundation | `main` | everything below until handed off | Engine, physics, level generator, shared entities, baseline enemies and boss, HUD, dialogue, screens, terminal UI, dev API, tests |
| L1 Peppermint Woods | `level-1` | `src/levels/level1.ts`, `src/levels/l1/*` | Queen Regression fight (lays eggs) + traps (brick drop, Snow Globe freeze, nest wipe); Riddling Snow Owl (12-riddle pool, randomised, shuffled answers); Star on the Great Tree (4 shards → aurora lift); level 1 tuning |
| L2 Frostbite Caverns | `level-2` | `src/levels/level2.ts`, `src/levels/l2/*` | Grump Yeti fight + traps (icicle chandelier, wall slam, heater update); Flooded Vault terminal (randomised valve order, water level drains); Dependency Stack (push crates, v1–v4 order); Patch the Server Farm terminal; Phantoms spawning from modules; 3 s wrench update |
| L3 Humbug Keep | `level-3` | `src/levels/level3.ts`, `src/levels/l3/*` | Baron Humbug 3 phases (coal toss, ticket flood, mute field) + traps (workshop bells, monocle glint, generator shutdown); drawbridge power (3 fuses + wiring terminal); Carol Lock; finale cutscene polish |
| Economy | `economy` | `src/game/store.ts`, `src/game/bonus/*`, gadget code in `src/entities/player.ts` (updateTools only) | Five-slot stores per level, 13-tool catalogue, prices, dust carry-over; gadgets (grapple, sled, bomb, globe, shield); challenges → five bonus rounds |
| Leaderboard | `leaderboard` | `server/*`, `src/api/*`, boards in `src/game/screens.ts` | Production-ready online board: storage, validation, rate limiting, run verification, hosting plan; best times with splits and live "vs best" in the HUD |
| Art & Texturing | `art` | `src/world/level.ts` (paint functions), `src/art/*`, decor in `src/world/levelgen.ts` (`SCENE` only) | Semi-realistic pixel texturing for every tile (dithered shading, noise, light edges, depth), proper decor sprites (trees, cottages, crystals, castle), parallax backgrounds, lighting/glow |

## Rules for every session

- Read `CLAUDE.md` first.
- Keep `npm test` and `npm run typecheck` green; add tests for anything with logic.
- Never change map layouts in `levelgen.ts` (`BASE`, `MAZE`, `OPS`) without updating the design canvas; they must match.
- Register level-specific behaviour with `registerEntity(char, factory, '<levelId>')` and `levelInits`, instead of editing shared entities.
- Dialogue lines live in `src/game/script.ts` with stable IDs from the design's dialogue board. Add new lines with new IDs; don't reword existing ones without asking.
- Verify in the browser (`npm run dev`, then `?level=N&debug`) before opening the PR, and describe how to test it in the PR body.
