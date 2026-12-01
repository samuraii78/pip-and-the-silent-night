// Movement feel: simulates Pip's real update() on a stub level (no DOM) and checks the
// numbers the maps are designed around, so tuning engine/feel.ts can't silently break them.
import { describe, it, expect, beforeEach } from 'vitest';
import { Player } from '../src/entities/player';
import { input, type Action } from '../src/engine/input';
import { RunState } from '../src/game/state';
import { TILE, tileDef } from '../src/world/tiles';
import * as F from '../src/engine/feel';
import type { Game } from '../src/game/game';

const COLS = 80, ROWS = 40, FLOOR = 30;

/** A walled box with a floor at row FLOOR; extra tiles placed with set(). */
function makeWorld() {
  const grid: string[][] = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => (y >= FLOOR || x === 0 || x === COLS - 1 ? '#' : '.')));
  const level = {
    id: 't',
    heightPx: ROWS * TILE,
    widthPx: COLS * TILE,
    tile: (tx: number, ty: number) => (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS ? '#' : grid[ty][tx]),
    isSolidTile(tx: number, ty: number) { const d = tileDef(this.tile(tx, ty)); return !!d.solid; },
    setTile: (tx: number, ty: number, ch: string) => { grid[ty][tx] = ch; },
    touchCrumble() {}
  };
  return { grid, level, set: (tx: number, ty: number, ch = '#') => { grid[ty][tx] = ch; } };
}

function makeGame(level: unknown, tools: string[] = []): Game {
  const state = new RunState();
  for (const t of tools) state.tools.add(t as never);
  const g = {
    level, state, entities: [], frame: 0, scene: 'play', shake: 0, freeze: 0,
    sfx() {}, burst() {}, dust() {}, sparks() {}, pop() {}, hitStop() {}, toast() {}, spawn() {}, hurtPlayer() {}
  };
  return g as unknown as Game;
}

const held = new Set<Action>();
function press(a: Action, down: boolean) { if (down) held.add(a); else held.delete(a); input.simulate(a, down); }
function releaseAll() { for (const a of [...held]) press(a, false); input.endFrame(); }

function step(p: Player, g: Game, n = 1, each?: (f: number) => void) {
  for (let i = 0; i < n; i++) { (g as { frame: number }).frame++; p.update(g); input.endFrame(); each?.(i); }
}

/** Pip standing on the floor at tile column tx. */
function spawn(g: Game, tx = 10): Player {
  const p = new Player(tx * TILE + 3, FLOOR * TILE - 14);
  step(p, g, 3); // settle
  expect(p.onGround).toBe(true);
  return p;
}

const tiles = (u: number) => u / TILE;

describe('movement feel (engine/feel.ts)', () => {
  beforeEach(() => releaseAll());

  it('reaches top speed in ~6 frames and stops in ~3 on normal ground', () => {
    const { level } = makeWorld();
    const g = makeGame(level);
    const p = spawn(g);
    press('right', true);
    let frames = 0;
    while (p.vx < F.RUN_MAX && frames < 30) { step(p, g); frames++; }
    expect(frames).toBeLessThanOrEqual(7);
    step(p, g, 10);
    press('right', false);
    const x0 = p.x;
    frames = 0;
    while (p.vx !== 0 && frames < 30) { step(p, g); frames++; }
    expect(frames).toBeLessThanOrEqual(3);
    expect(p.x - x0).toBeLessThan(5);
  });

  it('is slippery on ice', () => {
    const { level, set } = makeWorld();
    for (let x = 1; x < COLS - 1; x++) set(x, FLOOR, '~');
    const g = makeGame(level);
    const p = spawn(g);
    press('right', true); step(p, g, 60); press('right', false);
    let frames = 0;
    while (p.vx !== 0 && frames < 300) { step(p, g); frames++; }
    expect(frames).toBeGreaterThan(40);
  });

  function jumpHeight(tools: string[], doubleAtApex: boolean, holdFrames = 999): number {
    const { level } = makeWorld();
    const g = makeGame(level, tools);
    const p = spawn(g);
    const y0 = p.y;
    let minY = p.y, f = 0, didDouble = false;
    press('jump', true);
    step(p, g, 1);
    while (f++ < 200) {
      if (f >= holdFrames) press('jump', false);
      if (doubleAtApex && !didDouble && p.vy >= 0) { press('jump', false); step(p, g); press('jump', true); didDouble = true; }
      step(p, g);
      minY = Math.min(minY, p.y);
      if (p.onGround) break;
    }
    return tiles(y0 - minY);
  }

  it('single jump held reaches about 3.2 tiles, never 4 (tool-gated walls stay gated)', () => {
    const h = jumpHeight([], false);
    expect(h).toBeGreaterThanOrEqual(3.1);
    expect(h).toBeLessThanOrEqual(3.45);
  });

  it('a tapped jump is short (variable height)', () => {
    const h = jumpHeight([], false, 1);
    expect(h).toBeLessThan(1.6);
    expect(h).toBeGreaterThan(0.6);
  });

  it('double jump (Jingle Boots) at the apex reaches about 5.5 tiles', () => {
    const h = jumpHeight(['boots'], true);
    expect(h).toBeGreaterThanOrEqual(5.25);
    expect(h).toBeLessThanOrEqual(5.8);
  });

  it('running jump covers at least 4.5 tiles horizontally', () => {
    const { level } = makeWorld();
    const g = makeGame(level);
    const p = spawn(g, 4);
    press('right', true);
    step(p, g, 20);
    expect(p.vx).toBeCloseTo(F.RUN_MAX, 5);
    const x0 = p.x, y0 = p.y;
    press('jump', true);
    step(p, g);
    let f = 0;
    while (!p.onGround && f++ < 200) step(p, g);
    expect(p.y).toBe(y0);
    expect(tiles(p.x - x0)).toBeGreaterThanOrEqual(4.5);
  });

  it('falls faster than it rises, caps at max fall, and Down fast-falls', () => {
    const { level } = makeWorld();
    const g = makeGame(level);
    const p = new Player(10 * TILE, 2 * TILE);
    step(p, g, 40);
    expect(p.vy).toBeCloseTo(F.MAX_FALL, 5);
    press('down', true);
    step(p, g, 10);
    expect(p.vy).toBeCloseTo(F.FAST_FALL, 5);
    expect(F.GRAVITY_FALL).toBeGreaterThan(F.GRAVITY_UP);
  });

  it('coyote time: a jump just after walking off a ledge still works', () => {
    const { level, set } = makeWorld();
    // Raised ledge row FLOOR-3 from column 2 to 10, Pip walks off its right edge.
    for (let x = 2; x <= 10; x++) set(x, FLOOR - 3);
    const g = makeGame(level);
    const p = new Player(8 * TILE, (FLOOR - 3) * TILE - 14);
    step(p, g, 2);
    expect(p.onGround).toBe(true);
    press('right', true);
    let f = 0;
    while (p.onGround && f++ < 60) step(p, g);
    step(p, g, F.COYOTE - 2);
    expect(p.onGround).toBe(false);
    press('jump', true); step(p, g);
    expect(p.vy).toBeLessThan(-4);
  });

  it('jump buffering: a press shortly before landing jumps on touchdown', () => {
    const { level } = makeWorld();
    const g = makeGame(level);
    const p = new Player(10 * TILE, (FLOOR - 4) * TILE);
    let f = 0;
    while (p.bottom < FLOOR * TILE - 10 && f++ < 100) step(p, g);
    press('jump', true); step(p, g); // pressed ~2-3 frames early
    let jumped = false;
    for (let i = 0; i < F.JUMP_BUFFER + 2 && !jumped; i++) { step(p, g); if (p.vy < -4) jumped = true; }
    expect(jumped).toBe(true);
  });

  it('springs launch about 7 tiles whether or not jump is held', () => {
    for (const hold of [false, true]) {
      const { level, set } = makeWorld();
      set(10, FLOOR - 1, 'T');
      const g = makeGame(level);
      const p = new Player(10 * TILE + 3, (FLOOR - 3) * TILE);
      if (hold) press('jump', true);
      let f = 0, launched = false, top = Infinity, launchY = 0;
      while (f++ < 200) {
        step(p, g);
        if (!launched && p.vy < -6) { launched = true; launchY = p.y; }
        if (launched) top = Math.min(top, p.y);
        if (launched && p.vy > 0) break;
      }
      releaseAll();
      expect(launched).toBe(true);
      const h = tiles(launchY - top);
      expect(h).toBeGreaterThanOrEqual(6.6);
      expect(h).toBeLessThanOrEqual(7.8);
    }
  });

  it('corner correction: clipping a ceiling corner by a few units slides past it', () => {
    const { level, set } = makeWorld();
    set(11, FLOOR - 3); // block above, Pip's head overlaps its left 3 units
    const g = makeGame(level);
    const p = spawn(g, 10);
    p.x = 11 * TILE - p.w + 3;
    step(p, g);
    press('jump', true);
    let minY = p.y;
    for (let i = 0; i < 40; i++) { step(p, g); minY = Math.min(minY, p.y); }
    expect(minY).toBeLessThan((FLOOR - 3) * TILE); // got past the block's bottom
    expect(p.x + p.w).toBeLessThanOrEqual(11 * TILE);
  });

  it('corner correction: barely missing a ledge top pops Pip onto it', () => {
    const { level, set } = makeWorld();
    for (let x = 12; x < 20; x++) set(x, FLOOR - 1); // a 1-tile step at column 12
    const g = makeGame(level);
    const p = new Player(12 * TILE - 10 - 0.5, (FLOOR - 1) * TILE - 14 + 2); // feet 2 units below the step's top
    p.vy = -0.5; p.vx = 1.5; p.onGround = false;
    press('right', true);
    step(p, g, 2);
    expect(p.x).toBeGreaterThan(12 * TILE - 10);
    expect(p.bottom).toBeLessThanOrEqual((FLOOR - 1) * TILE);
  });

  it('a stomp bounces higher with jump held', () => {
    const { level } = makeWorld();
    const g = makeGame(level);
    const p = spawn(g);
    p.bounce(g); const low = p.vy;
    press('jump', true);
    p.bounce(g); const high = p.vy;
    expect(high).toBeLessThan(low);
  });
});
