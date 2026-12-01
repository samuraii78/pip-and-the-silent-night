// Per-load state for level 2, attached to the Game (reset on every loadLevel).
import type { Game } from '../../game/game';
import { TILE } from '../../world/tiles';

export class L2State {
  /** Heater module updated: arena floor thawed (no skids, double cocoa damage). */
  thawed = false;
  chandelierHit = false;
  phantomLine = false;
  gateClosed = false;
  /** Arena geometry, filled in by the level init. */
  gate = { x: 79, top: 8, bottom: 11 };
  arenaFloor = { y: 12, x0: 79, x1: 95 };

  closeGate(game: Game): void {
    if (this.gateClosed) return;
    const lv = game.level;
    // Don't trap Pip inside the gate column.
    const p = game.player;
    const gx = this.gate.x * TILE;
    if (p.x < gx + TILE && p.x + p.w > gx && p.y + p.h > this.gate.top * TILE) return;
    this.gateClosed = true;
    for (let ty = this.gate.top; ty <= this.gate.bottom; ty++) if (lv.tile(this.gate.x, ty) === '.') lv.setTile(this.gate.x, ty, '=');
    game.shake = 8;
    game.sfx('break');
    game.burst(gx + 8, (this.gate.bottom + 1) * TILE, '#d8f6ff', 14, 1.5);
  }

  openGate(game: Game): void {
    if (!this.gateClosed) return;
    this.gateClosed = false;
    const lv = game.level;
    for (let ty = this.gate.top; ty <= this.gate.bottom; ty++) if (lv.tile(this.gate.x, ty) === '=') lv.setTile(this.gate.x, ty, '.');
    game.burst(this.gate.x * TILE + 8, (this.gate.bottom + 1) * TILE, '#d8f6ff', 10, 1.5);
  }

  /** Heater updated: the ice floor of the arena becomes packed snow. */
  thaw(game: Game): void {
    if (this.thawed) return;
    this.thawed = true;
    const lv = game.level;
    for (let tx = this.arenaFloor.x0; tx <= this.arenaFloor.x1; tx++) if (lv.tile(tx, this.arenaFloor.y) === '~') lv.setTile(tx, this.arenaFloor.y, '#');
  }
}

const states = new WeakMap<Game, L2State>();

export function l2(game: Game): L2State {
  let s = states.get(game);
  if (!s) { s = new L2State(); states.set(game, s); }
  return s;
}

export function resetL2(game: Game): L2State {
  const s = new L2State();
  states.set(game, s);
  return s;
}
