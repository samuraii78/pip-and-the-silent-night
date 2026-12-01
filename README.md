# The Night Before Christmas

A Christmas pixel platformer. Baron Humbug has kidnapped Santa; Pip, a junior elf on the Workshop web team, fights through three levels (Peppermint Woods, Frostbite Caverns, Humbug Keep) to rescue him. Each level has sky, ground and underground routes, tools that break specific things, puzzles, customer tickets with SLA clocks, and a boss.

Design canvas (source of truth for levels, cast, tools, dialogue): https://claude.ai/artifact/CEX3uFJp1D9yQByA51dHe5

## Run it locally

Requires Node 20+.

```bash
npm install
npm run dev
```

Open http://localhost:5420. `npm run dev` starts both the game (Vite, port 5420) and the leaderboard API (port 8420, proxied at `/api`). Scores are stored in `server/data/leaderboard.db` (SQLite; a JSON file if `better-sqlite3` can't be installed). Hosting the shared board: see `docs/LEADERBOARD.md`.

### Testing shortcuts

| URL / key | What it does |
|---|---|
| `?level=2` | Jump straight into level 2 (practice run, not ranked) |
| `?debug` | Hitboxes plus debug keys: `1` `2` `3` load a level, `G` grant tools, `K` unlock the exit, `H` refill hearts |
| `?maze=5` | Reroll the underground labyrinth (same as the design canvas's mazeVariant) |
| `M` | Mute all sound |
| `N` | Music on/off (effects and ambience stay) |
| `window.pipAudio` | Audio state and offline renders, e.g. `pipAudio.state()`, `await pipAudio.render('song', 'woods', 8)` |
| `window.pip` | The running game object, for poking at state in the browser console |

### Controls (keyboard only)

Arrows or WASD move · Z or Space jump (twice with Jingle Boots) · X hammer (Down + X smashes the floor) · C cocoa torch · V gadget · Shift next gadget · E talk / use · Esc pause · M mute all sound · N music on/off (both remembered between visits).

Gadgets (bought in the level stores with pixie dust): **V** uses the selected gadget, shown bottom-left in the HUD; **Shift** cycles through the ones you own (Snow Globe, Peppermint Bomb, Tinsel Grapple, Sled Board). Near a bauble hook, V always swings with the Tinsel Grapple if you own it. The Sled Board also starts with **Down + jump** on ice. Hotfix Shield, Gingerbread Heart, Bug Swatter, Scanner Goggles, Update Wrench and Security Pass work automatically.

Stores: stand at the stall and press **E**. **Up / Down** choose · **E** or Enter buy · **Esc** leave. Bonus rounds (level-clear screen): **Up / Down** choose · Enter play; in a round, Esc quits without pay.

Humbug Keep firewalls: stand next to one with the Security Pass and press E. The Carol Lock bell keypad also takes 1–5 (or ←/→ and Enter, or the mouse); Esc leaves it.

Nice List: ← → switch board (high scores / best times, Any% / 100%) · ↑ ↓ pick a run to see its splits · R retry runs saved while offline · Enter or Esc back. Initials: type letters (or ↑ ↓ ← →), Backspace, Enter to send.

## Scripts

| Command | |
|---|---|
| `npm run dev` | Game + API with hot reload |
| `npm test` | Unit tests (level connectivity for every level and maze variant, leaderboard validation, store and bonus-round economy) |
| `npm run typecheck` | TypeScript |
| `npm run build` | Production build to `dist/` |

## Layout

```
src/
  engine/     input, audio, sprites (ported from the design), physics
  audio/      procedural music (song.ts format, tracks.ts, player.ts sequencer), sfx.ts, ambience.ts, engine.ts mixer, director.ts (reads game state)
  world/      levelgen.ts (same generator as the design canvas), tiles.ts (legend), level.ts (grid + rendering)
  entities/   entity.ts (base + registry), player.ts, common.ts (pickups, NPCs, tickets, checkpoints...), enemies.ts (+ baseline boss)
  levels/     level1.ts, level2.ts, level3.ts: per-level overrides, puzzles, traps, bosses
  game/       game.ts (loop, scenes, damage, respawn), state.ts, hud.ts, dialogue.ts, screens.ts, script.ts, terminal.ts
  api/        leaderboard client
server/       leaderboard API (SQLite store, run tokens, validation, rate limits)
tests/        vitest
docs/         MILESTONES.md, LEADERBOARD.md (threat model, hosting), audio/ (WAV previews of every track)
```

See `docs/MILESTONES.md` for what each development session owns.

Running two copies side by side (e.g. two worktrees): `WEB_PORT=5421 API_PORT=8421 npm run dev`.
