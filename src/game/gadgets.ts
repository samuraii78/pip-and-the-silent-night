// Store gadgets used with V (and the sled's Down + jump), called from
// Player.updateTools. Rule: V near a bauble hook always grapples (if you own the
// Tinsel Grapple); otherwise V uses the selected gadget. Shift cycles the selection.
import { Entity, registerEntity } from '../entities/entity';
import { input } from '../engine/input';
import { drawSprite } from '../engine/sprites';
import { TILE } from '../world/tiles';
import type { Game } from './game';
import { GADGET_NAMES, currentGadget, cycleGadget } from './catalog';

/** Anything with a body: the player. */
interface Body { x: number; y: number; w: number; h: number; vx: number; vy: number; face: number; onGround: boolean; invuln: number; onIce: boolean; readonly cx: number; readonly cy: number; readonly bottom: number }

interface GadgetState {
  grapple: { hook: Hook; t: number } | null;
  sled: boolean;
  sledHits: WeakSet<Entity>;
  lastOnIce: boolean;
}

const states = new WeakMap<object, GadgetState>();
export function gadgetState(p: object): GadgetState {
  let s = states.get(p);
  if (!s) { s = { grapple: null, sled: false, sledHits: new WeakSet(), lastOnIce: false }; states.set(p, s); }
  return s;
}

const GRAPPLE_RANGE = 104;
const GRAPPLE_SPEED = 4.6;
const SLED_SPEED = 2.4; // extra px/frame on top of running speed

/** Run every frame from Player.updateTools. */
export function updateGadgets(game: Game, p: Body): void {
  const st = game.state;
  const gs = gadgetState(p);

  if (input.keyPressed('ShiftLeft') || input.keyPressed('ShiftRight')) {
    const g = cycleGadget(st);
    game.toast(g ? `Gadget: ${GADGET_NAMES[g]} (V)` : 'No gadgets yet. Visit a store!', 70);
  }

  // Sled: Down + jump on ice (or V with the sled selected while on ice).
  const wantsSled = st.has('sled') && !gs.sled && gs.lastOnIce && input.held('down') && input.pressed('jump');
  if (wantsSled) startSled(game, p, gs);

  if (input.pressed('gadget') && !gs.grapple) {
    const hook = st.has('grapple') ? nearestHook(game, p) : null;
    const g = currentGadget(st);
    if (hook) startGrapple(game, p, gs, hook);
    else if (!g) game.toast('No gadget ready. Buy one in a store.', 90);
    else if (g === 'globe') {
      st.consumables.globe--; game.freeze = 300; game.sfx('jingle');
      game.toast('Snow Globe! Everything freezes for 5 seconds.');
    } else if (g === 'bomb') {
      st.consumables.bomb--;
      game.spawn(new PeppermintBomb(p.face > 0 ? p.x + p.w : p.x - 8, p.y, p.face));
      game.sfx('jump');
    } else if (g === 'grapple') game.toast('No bauble hook in reach. Look up!', 90);
    else if (g === 'sled') {
      if (gs.sled) stopSled(gs);
      else if (p.onIce || gs.lastOnIce) startSled(game, p, gs);
      else game.toast('The sled needs ice. Down + jump on ice to ride.', 90);
    }
  }

  if (gs.grapple) updateGrapple(game, p, gs);
  if (gs.sled) updateSled(game, p, gs);
  gs.lastOnIce = p.onIce;
}

// ---------------- grapple ----------------

function nearestHook(game: Game, p: Body): Hook | null {
  let best: Hook | null = null, bd = GRAPPLE_RANGE;
  for (const e of game.entities) {
    if (!(e instanceof Hook)) continue;
    const d = Math.hypot(e.cx - p.cx, e.cy - p.cy);
    if (d < bd && e.cy < p.cy + 8) { bd = d; best = e; }
  }
  return best;
}

function startGrapple(game: Game, p: Body, gs: GadgetState, hook: Hook): void {
  gs.grapple = { hook, t: 0 };
  gs.sled = false;
  game.sfx('jingle');
}

function updateGrapple(game: Game, p: Body, gs: GadgetState): void {
  const g = gs.grapple!;
  g.t++;
  // Swing toward a point just above and past the hook.
  const tx = g.hook.cx + p.face * 6 - p.w / 2, ty = g.hook.y - p.h - 4;
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6 || g.t > 50 || input.pressed('jump') && g.t > 4) {
    gs.grapple = null;
    p.vy = -3.2; p.vx = p.face * 2;
    game.burst(g.hook.cx, g.hook.cy, '#ffd447', 8, 1.2);
    return;
  }
  const v = Math.min(GRAPPLE_SPEED, d);
  const stepX = (dx / d) * v, stepY = (dy / d) * v;
  if (Math.abs(dx) > 2) p.face = dx > 0 ? 1 : -1;
  const movedX = sweepX(game, p, stepX), movedY = sweepY(game, p, stepY);
  p.vx = 0; p.vy = -0.32; // cancel the normal fall while reeling in
  if (!movedX && !movedY && g.t > 8) { gs.grapple = null; p.vy = -1; }
}

/** Bauble hook ('o'): V within reach swings Pip up to it with the Tinsel Grapple. */
export class Hook extends Entity {
  kind = 'hook';
  layer = 0;
  constructor(x: number, y: number) { super(x + 3, y + 3); this.w = 10; this.h = 10; }
  update(): void { this.t++; }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    const p = game.player;
    const gs = p ? gadgetState(p).grapple : null;
    if (gs && gs.hook === this) {
      // Tinsel line from Pip's hand to the bauble.
      ctx.fillStyle = '#ffd447';
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const fx = p.cx + (this.cx - p.cx) * (i / n), fy = p.y + 4 + (this.cy - p.y - 4) * (i / n);
        ctx.fillStyle = i % 2 ? '#ffd447' : '#ff4fd8';
        ctx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
      }
    }
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(x + 4, y - 3, 2, 3);
    ctx.fillStyle = '#d8283c'; ctx.fillRect(x + 2, y, 6, 10); ctx.fillRect(x, y + 2, 10, 6);
    ctx.fillStyle = '#ffd447'; ctx.fillRect(x + 3, y - 1, 4, 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y + 2, 2, 2);
    // Hint ring when Pip owns the grapple and is in reach.
    if (p && game.state.has('grapple') && Math.hypot(this.cx - p.cx, this.cy - p.cy) < GRAPPLE_RANGE && this.cy < p.cy + 8 && !gs) {
      if ((game.frame >> 4) % 2) { ctx.fillStyle = '#ffd447'; ctx.fillRect(x - 2, y + 12, 14, 1); }
    }
  }
}
registerEntity('o', (x, y) => new Hook(x, y));

// ---------------- sled ----------------

function startSled(game: Game, p: Body, gs: GadgetState): void {
  gs.sled = true;
  game.spawn(new SledRide(p, gs));
  gs.grapple = null;
  gs.sledHits = new WeakSet();
  game.sfx('spring');
  game.toast('Sled Board! Wheee!', 60);
}

function stopSled(gs: GadgetState): void { gs.sled = false; }

function updateSled(game: Game, p: Body, gs: GadgetState): void {
  // The ride ends on solid ground that isn't ice.
  if (p.onGround && !p.onIce) { stopSled(gs); return; }
  if (!sweepX(game, p, p.face * SLED_SPEED)) { stopSled(gs); game.shake = 4; return; }
  if (p.onGround && game.frame % 3 === 0) game.burst(p.cx - p.face * 5, p.bottom, '#d8f6ff', 2, 0.8);
  const box = { x: p.x - 2, y: p.y, w: p.w + 4, h: p.h };
  for (const e of game.entities) {
    if (e.dead || !e.damage || !e.hostile || gs.sledHits.has(e) || !e.overlaps(box)) continue;
    gs.sledHits.add(e);
    if (e.damage(game, 'sled', 2)) { game.burst(e.cx, e.cy, '#ffffff', 10); game.sfx('hit'); p.invuln = Math.max(p.invuln, 24); }
  }
}

/** Draws the board under Pip's feet while riding (entities draw before the player). */
class SledRide extends Entity {
  kind = 'sledride';
  layer = 9;
  constructor(readonly p: Body, readonly gs: GadgetState) { super(p.x, p.y); this.w = 0; this.h = 0; }
  update(): void { if (!this.gs.sled) this.dead = true; }
  draw(ctx: CanvasRenderingContext2D): void {
    if (!this.gs.sled) return;
    drawSprite(ctx, 'sled', this.p.cx, this.p.bottom + 5, this.p.face < 0);
  }
}

/** Is Pip riding the sled right now? (for drawing) */
export function isSledding(p: object): boolean { return gadgetState(p).sled; }

// ---------------- movement helpers ----------------

function sweepX(game: Game, b: Body, dx: number): boolean {
  if (dx === 0) return true;
  const lv = game.level;
  const nx = b.x + dx;
  const edge = dx > 0 ? nx + b.w - 0.01 : nx;
  const tx = Math.floor(edge / TILE);
  for (let ty = Math.floor(b.y / TILE); ty <= Math.floor((b.y + b.h - 0.01) / TILE); ty++) {
    if (lv.isSolidTile(tx, ty, true)) { b.x = dx > 0 ? tx * TILE - b.w : (tx + 1) * TILE; return false; }
  }
  b.x = nx;
  return true;
}

function sweepY(game: Game, b: Body, dy: number): boolean {
  if (dy === 0) return true;
  const lv = game.level;
  const ny = b.y + dy;
  const edge = dy > 0 ? ny + b.h - 0.01 : ny;
  const ty = Math.floor(edge / TILE);
  for (let tx = Math.floor(b.x / TILE); tx <= Math.floor((b.x + b.w - 0.01) / TILE); tx++) {
    if (lv.isSolidTile(tx, ty, true)) { b.y = dy > 0 ? ty * TILE - b.h : (ty + 1) * TILE; return false; }
  }
  b.y = ny;
  return true;
}

// ---------------- peppermint bomb ----------------

const BOMB_RADIUS = 26;

/** Thrown with V. Bursts on walls, enemies or after a second: breaks 'C' bricks and hurts enemies nearby. */
export class PeppermintBomb extends Entity {
  kind = 'bomb';
  layer = 3;
  constructor(x: number, y: number, dir: number) { super(x, y); this.w = 8; this.h = 8; this.vx = dir * 3.2; this.vy = -2.6; }
  update(game: Game): void {
    this.t++;
    this.vy += 0.18;
    this.x += this.vx; this.y += this.vy;
    const lv = game.level;
    const hitWall = lv.isSolidTile(Math.floor(this.cx / TILE), Math.floor(this.cy / TILE));
    const hitEnemy = game.entities.some(e => e !== this && !e.dead && e.hostile && e.damage && e.overlaps(this));
    if (hitWall || hitEnemy || this.t > 70) this.explode(game);
  }
  explode(game: Game): void {
    this.dead = true;
    const lv = game.level;
    game.sfx('break'); game.shake = 6;
    game.burst(this.cx, this.cy, '#ff5a6e', 16, 2.4);
    game.burst(this.cx, this.cy, '#f4f8ff', 12, 2);
    const r = BOMB_RADIUS;
    for (let ty = Math.floor((this.cy - r) / TILE); ty <= Math.floor((this.cy + r) / TILE); ty++)
      for (let tx = Math.floor((this.cx - r) / TILE); tx <= Math.floor((this.cx + r) / TILE); tx++) {
        if (lv.tile(tx, ty) !== 'C') continue;
        // Distance from the blast to the nearest point of the tile.
        const nx = Math.max(tx * TILE, Math.min(this.cx, tx * TILE + TILE)), ny = Math.max(ty * TILE, Math.min(this.cy, ty * TILE + TILE));
        if (Math.hypot(nx - this.cx, ny - this.cy) > r) continue;
        lv.setTile(tx, ty, '.');
        game.burst(tx * TILE + 8, ty * TILE + 8, '#e2445a', 10);
      }
    const blast = { x: this.cx - r, y: this.cy - r, w: r * 2, h: r * 2 };
    for (const e of game.entities) {
      if (e === this || e.dead || !e.damage || !e.overlaps(blast)) continue;
      if (e.damage(game, 'bomb', 1)) game.burst(e.cx, e.cy, '#ffffff', 6);
    }
  }
  draw(ctx: CanvasRenderingContext2D): void {
    drawSprite(ctx, 'bomb', this.cx, this.bottom + 2);
  }
}

/** HUD helper: label for the V slot, e.g. "V Bomb ×3". */
export function gadgetLabel(game: Game): string {
  const st = game.state;
  const g = currentGadget(st);
  if (!g) return '';
  const n = g === 'globe' || g === 'bomb' ? ` ×${st.consumables[g]}` : '';
  return `V ${GADGET_NAMES[g]}${n}`;
}

