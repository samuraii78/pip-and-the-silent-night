// Grump Yeti (level 2 boss) and her arena: the ice gate, the roof icicles,
// the icicle chandelier (sky trap) and the heater gauge (underground trap marker).
import { Boss } from '../../entities/enemies';
import { Entity, type DamageSource } from '../../entities/entity';
import { moveBody, GRAVITY } from '../../engine/physics';
import { drawSprite, anim } from '../../engine/sprites';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { l2 } from './state';
import { above } from '../../sprites/index';

/** Arena geometry (tile columns). The gate closes behind Pip when the fight starts. */
export const ARENA = { gateX: 79, gateTop: 8, floorY: 12, left: 80, right: 95, wakeX: 80 };

const STUN_WALL = 120;      // 2 s
const STUN_TRAP = 270;      // 4.5 s: "a long stun"
/** Charge top speed: just under Pip's 1.8, so a well-timed dodge always works. */
const CHARGE_MAX = 1.7;
const WINDUP = 48;
/** Cocoa hits per stun before she shakes it off (so a plain fight takes three slams). */
const HITS_PER_STUN = 2;

type Mode = 'sleep' | 'idle' | 'windup' | 'charge' | 'skid' | 'stun' | 'roar';

export class GrumpYeti extends Boss {
  mode: Mode = 'sleep';
  modeT = 0;
  homeX: number; homeY: number;
  everWoke = false;
  roared = false;
  icicleTimer = 0;
  /** Pip got hurt since the fight started. */
  pipHit = false;
  private heartsSeen = -1;
  private respawnsSeen = 0;
  private wallLineShown = false;
  private fizzleCd = 0;
  private outside = 0;

  constructor(x: number, y: number) {
    super(x, y, '2');
    this.homeX = this.x; this.homeY = this.y;
    this.hostile = false;
  }

  get stunned(): boolean { return this.mode === 'stun'; }

  private setMode(m: Mode): void { this.mode = m; this.modeT = 0; }

  private wake(game: Game): void {
    this.awake = true;
    this.hostile = true;
    l2(game).closeGate(game);
    if (!this.everWoke) {
      this.everWoke = true;
      this.wokeAt = game.state.level.timeMs;
      this.heartsSeen = game.state.hearts;
      this.respawnsSeen = game.state.level.respawns;
      game.sfx('boss');
      game.say(this.info.intro.map(id => line(id)));
    } else game.toast('The Grump Yeti is up again. RRRAH.', 90);
    if (this.mode === 'sleep') this.setMode('idle');
  }

  /** Pip left the arena (respawn at an earlier checkpoint, or down the ladder): she goes back to sleep. */
  private reset(game: Game): void {
    this.awake = false;
    this.hostile = false;
    this.x = this.homeX; this.y = this.homeY; this.vx = this.vy = 0;
    this.setMode('sleep');
    l2(game).openGate(game);
  }

  private pipInArena(game: Game): boolean {
    const p = game.player;
    return p.x >= ARENA.wakeX * TILE + 2 && p.y < ARENA.floorY * TILE;
  }

  update(game: Game): void {
    this.t++;
    if (this.invuln > 0) this.invuln--;
    if (this.flash > 0) this.flash--;
    if (this.fizzleCd > 0) this.fizzleCd--;
    this.modeT++;
    const st = l2(game);
    const thawed = st.thawed;

    // Track hits on Pip during the fight (challenge: beat the Yeti without a hit).
    if (this.everWoke && !this.dead) {
      const s = game.state;
      if (s.hearts < this.heartsSeen || s.level.respawns > this.respawnsSeen) this.pipHit = true;
      this.heartsSeen = s.hearts; this.respawnsSeen = s.level.respawns;
    }

    if (!this.awake) {
      this.vx *= 0.8;
      this.physics(game);
      if (this.mode === 'stun') { if (this.modeT > STUN_TRAP) this.setMode('sleep'); }
      if (this.pipInArena(game)) this.wake(game);
      return;
    }

    // Leaving the arena resets the fight (HP is kept).
    if (!this.pipInArena(game) && game.player.x < ARENA.gateX * TILE) this.outside++;
    else if (game.player.y >= (ARENA.floorY + 1) * TILE) this.outside++;
    else this.outside = 0;
    if (this.outside > 30 && this.mode !== 'stun') { this.reset(game); return; }

    const p = game.player;
    const dir = p.cx < this.cx ? -1 : 1;
    const fric = thawed ? 0.25 : 0.03;

    switch (this.mode) {
      case 'idle':
        this.face = dir;
        this.vx = approach(this.vx, 0, fric);
        if (this.modeT > (this.hp <= 3 ? 45 : 70) && Math.abs(this.vx) < 0.3) this.setMode('windup');
        break;
      case 'windup':
        this.face = dir;
        this.vx = approach(this.vx, 0, fric);
        if (this.modeT % 6 === 0) game.burst(this.cx - this.face * 10, this.bottom, '#d8f6ff', 2, 1);
        if (this.modeT > WINDUP) { this.setMode('charge'); game.sfx('boss'); }
        break;
      case 'charge': {
        this.vx = approach(this.vx, this.face * CHARGE_MAX, 0.1);
        // Stop charging once she has run past Pip.
        const past = (p.cx - this.cx) * this.face < -30;
        if (past || this.modeT > 200) this.setMode('skid');
        break;
      }
      case 'skid':
        this.vx = approach(this.vx, 0, fric);
        if (!thawed && this.modeT % 4 === 0) game.burst(this.cx - this.face * 8, this.bottom - 1, '#bfefff', 2, 0.8);
        if (Math.abs(this.vx) < 0.05) { this.vx = 0; this.setMode('idle'); }
        break;
      case 'stun':
        this.vx = approach(this.vx, 0, 0.3);
        if (this.modeT > this.stunFor) { this.hostile = true; this.setMode(this.pendingRoar ? 'roar' : 'idle'); this.pendingRoar = false; }
        break;
      case 'roar':
        this.vx = approach(this.vx, 0, 0.3);
        if (this.modeT === 1) { game.shake = 40; game.sfx('boss'); game.toast('Pip: ' + line('L2-YE-04').text, 180); }
        if (this.modeT === 20) this.dropIcicles(game, 5, true);
        if (this.modeT > 60) this.setMode('idle');
        break;
    }

    const speed = Math.abs(this.vx);
    const r = this.physics(game);
    if (r.hitWallX && (this.mode === 'charge' || this.mode === 'skid') && speed > 0.9) this.slam(game);
    else if (r.hitWallX) this.vx = 0;

    // Phase 2: roof icicles keep coming.
    if (this.hp <= 3 && this.mode !== 'roar') {
      if (++this.icicleTimer > 480) { this.icicleTimer = 0; this.dropIcicles(game, 3, false); }
    }
  }

  private stunFor = STUN_WALL;
  private stunHits = 0;

  stun(game: Game, frames: number): void {
    this.setMode('stun');
    this.stunFor = frames;
    this.stunHits = 0;
    this.hostile = false;
    this.vx *= 0.2;
    void game;
  }

  private slam(game: Game): void {
    game.shake = 14;
    game.sfx('break');
    game.burst(this.face > 0 ? this.x + this.w : this.x, this.cy, '#d8f6ff', 16, 2);
    this.stun(game, STUN_WALL);
    if (!this.wallLineShown) { this.wallLineShown = true; game.toast('Pip: ' + line('L2-YE-02').text, 180); }
    else game.toast('Stunned! Cocoa, now!', 90);
  }

  dropIcicles(game: Game, n: number, wide: boolean): void {
    const lo = ARENA.left * TILE + 8, hi = ARENA.right * TILE + 8;
    const xs: number[] = [Math.max(lo, Math.min(hi, game.player.cx))];
    for (let i = 1; i < n; i++) xs.push(lo + Math.random() * (hi - lo));
    if (wide) xs.push(lo + ((hi - lo) * 1) / 4, lo + ((hi - lo) * 3) / 4);
    xs.forEach((x, i) => game.spawn(new RoofIcicle(x - 4, TILE, 60 + i * 14)));
  }

  damage(game: Game, src: DamageSource, amount: number): boolean {
    if (this.dead) return false;
    if (src === 'hammer' || src === 'swatter') {
      // Fur too thick: the hammer bounces off (returning true keeps the player's "Bonk" toast quiet).
      if (this.fizzleCd === 0) { game.toast('Boing! The hammer bounces off her fur.', 70); this.fizzleCd = 40; }
      game.player.vx = (game.player.cx < this.cx ? -1 : 1) * 2.5;
      game.player.vy = -2;
      game.sfx('spring');
      return true;
    }
    if (src === 'stomp') return false;
    if (this.invuln > 0) return src === 'torch';
    let dmg = 0;
    if (src === 'torch') {
      if (!this.stunned) {
        if (this.fizzleCd === 0) { game.toast('Pip: ' + line('L2-YE-06').text, 120); this.fizzleCd = 90; }
        game.burst(this.cx, this.cy, '#f4f8ff', 4, 1);
        return true;
      }
      dmg = (l2(game).thawed ? 2 : 1) * amount;
      if (++this.stunHits >= HITS_PER_STUN) this.modeT = Math.max(this.modeT, this.stunFor - 20);
    } else if (src === 'trap') {
      dmg = 2;
      this.stun(game, STUN_TRAP);
    } else {
      dmg = (this.table[src] ?? 0) * amount;
    }
    if (dmg <= 0) return false;
    this.hp -= dmg;
    this.invuln = 24;
    this.flash = 10;
    game.sfx('hit');
    if (!this.awake && this.hp > 0) this.wake(game);
    if (this.hp <= 0) { this.die(game, src); return true; }
    if (this.hp <= 3 && !this.roared) {
      this.roared = true;
      // Roar right after the current stun ends, so the player keeps the stun window.
      if (this.stunned) this.pendingRoar = true; else this.setMode('roar');
    }
    return true;
  }

  private pendingRoar = false;

  die(game: Game, src: DamageSource): void {
    const flawless = !this.pipHit;
    super.die(game, src);
    l2(game).openGate(game);
    for (const e of game.entities) if (e instanceof RoofIcicle) e.dead = true;
    if (flawless) game.state.level.puzzlesSolved.add('yeti-flawless');
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (this.flash > 0 && this.flash % 2) return;
    const wob = this.mode === 'windup' ? ((this.modeT >> 2) % 2) : 0;
    const roarScale = this.mode === 'roar' ? 2.15 : 2;
    const x = this.cx + wob;
    const m = this.mode;
    const frame = m === 'sleep' ? 'grump_sleep' : m === 'windup' ? 'grump_windup' : m === 'charge' ? anim('grump_charge', this.t)
      : m === 'skid' ? 'grump_skid' : m === 'stun' ? 'grump_stun' : m === 'roar' ? 'grump_roar'
      : Math.abs(this.vx) > 0.2 ? anim('grump_walk', this.t) : anim('grump', this.t);
    drawSprite(ctx, frame, x, this.bottom + 1, this.face < 0, roarScale);
    if (l2(game).thawed) {
      // Wet fur drips.
      ctx.fillStyle = '#4fa3ff';
      for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(this.x + 4 + i * 8), Math.round(this.y + 10 + ((game.frame + i * 7) % 18)), 1, 2);
    }
    if (this.mode === 'sleep' && !this.awake) {
      ctx.fillStyle = '#f4f8ff';
      const zt = (game.frame >> 4) % 3;
      ctx.font = '8px monospace';
      ctx.fillText('z', Math.round(this.x + this.w + 2 + zt * 3), Math.round(above(this, 2) - zt * 4));
    }
    if (this.mode === 'windup' && (this.modeT >> 3) % 2 === 0) {
      // Readable tell: a "!" over her head before every charge.
      ctx.fillStyle = '#ffd447';
      const ex = Math.round(this.cx) - 1, ey = Math.round(above(this, 26));
      ctx.fillRect(ex, ey, 3, 7); ctx.fillRect(ex, ey + 9, 3, 3);
    }
    if (this.stunned) {
      for (let i = 0; i < 3; i++) {
        const a = game.frame / 8 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = i % 2 ? '#ffd447' : '#f4f8ff';
        ctx.fillRect(Math.round(this.cx + Math.cos(a) * 12), Math.round(above(this, 10) + Math.sin(a) * 3), 2, 2);
      }
    }
    if (this.awake || this.hp < this.maxHp) {
      const w = 40, bx = Math.round(this.cx - w / 2), by = Math.round(above(this, 14));
      ctx.fillStyle = '#1a1220'; ctx.fillRect(bx - 1, by - 1, w + 2, 4);
      ctx.fillStyle = this.stunned ? '#ffd447' : '#c43cff'; ctx.fillRect(bx, by, Math.round((w * Math.max(0, this.hp)) / this.maxHp), 2);
    }
  }
}

function approach(v: number, target: number, step: number): number {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}

/** Icicle shaken loose from the roof: blinks for a moment, then falls. Hurts Pip; shatters on the floor. */
export class RoofIcicle extends Entity {
  kind = 'roof-icicle';
  layer = 3;
  constructor(x: number, y: number, private warn: number, readonly big = false) { super(x, y); this.w = big ? 10 : 8; this.h = big ? 14 : 12; }
  update(game: Game): void {
    this.t++;
    if (this.t < this.warn) return;
    this.hostile = true;
    this.vy = Math.min(5, this.vy + 0.3);
    this.y += this.vy;
    if (this.big) {
      for (const e of game.entities) if (e instanceof GrumpYeti && !e.dead && e.overlaps(this)) {
        const st = l2(game);
        if (!st.chandelierHit) {
          st.chandelierHit = true;
          e.damage(game, 'trap', 1);
          game.toast('Pip: ' + line('L2-YE-05').text, 180);
        }
        this.shatter(game);
        return;
      }
    }
    if (game.level.isSolidTile(Math.floor(this.cx / TILE), Math.floor(this.bottom / TILE)) || this.y > game.level.heightPx) this.shatter(game);
  }
  private shatter(game: Game): void { game.burst(this.cx, this.bottom, '#d8f6ff', 10, 1.5); game.sfx('break'); this.dead = true; }
  onTouch(): void { if (this.hostile) this.dead = true; }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    if (this.t < this.warn && (game.frame >> 2) % 2) {
      // Warning: a shadow on the floor below.
      ctx.fillStyle = 'rgba(160,220,255,0.35)';
      ctx.fillRect(x - 2, ARENA.floorY * TILE - 2, this.w + 4, 2);
    }
    const s = this.big ? 1.3 : 1;
    ctx.fillStyle = '#d8f6ff';
    ctx.fillRect(x, y, Math.round(8 * s), Math.round(4 * s));
    ctx.fillRect(x + 1, y + Math.round(4 * s), Math.round(6 * s), Math.round(4 * s));
    ctx.fillRect(x + 3, y + Math.round(8 * s), Math.round(2 * s), Math.round(4 * s));
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 1, y, 1, Math.round(7 * s));
  }
}

/**
 * Icicle chandelier anchor (the sky 'Z' above the arena). Melting any block of
 * the ice cluster on the roof, or hitting the anchor with cocoa, drops the
 * chandelier: big icicles that deal 2 damage and a long stun to the Yeti.
 */
export class ChandelierAnchor extends Entity {
  kind = 'chandelier';
  layer = 0;
  dropped = false;
  cluster: [number, number][] = [];
  constructor(x: number, y: number) {
    // Generous hitbox around the ice cluster so a jump-throw from the gallery reaches it.
    super(x - TILE, y - TILE);
    this.w = 7 * TILE; this.h = 3 * TILE + 8;
  }
  /** Called at level start: remember the ice cluster tiles to the right of the anchor. */
  scan(game: Game): void {
    const lv = game.level;
    const tx0 = Math.floor((this.x + TILE) / TILE), ty0 = Math.floor((this.y + TILE) / TILE);
    for (let ty = ty0 - 2; ty <= ty0 + 1; ty++) for (let tx = tx0; tx <= tx0 + 7; tx++) if (lv.tile(tx, ty) === 'I') this.cluster.push([tx, ty]);
  }
  update(game: Game): void {
    this.t++;
    if (this.dropped || !this.cluster.length) return;
    if (this.cluster.some(([tx, ty]) => game.level.tile(tx, ty) !== 'I')) this.drop(game);
  }
  damage(game: Game, src: DamageSource): boolean {
    if (this.dropped || src !== 'torch') return false;
    this.drop(game);
    return true;
  }
  drop(game: Game): void {
    this.dropped = true;
    const lv = game.level;
    const cols = new Set<number>();
    for (const [tx, ty] of this.cluster) { if (lv.tile(tx, ty) === 'I') lv.setTile(tx, ty, '.'); cols.add(tx); game.burst(tx * TILE + 8, ty * TILE + 8, '#bfefff', 6, 1.5); }
    let i = 0;
    for (const tx of [...cols].sort((a, b) => a - b)) {
      game.spawn(new RoofIcicle(tx * TILE + 3, 2 * TILE, 8 + i * 3, true));
      i++;
    }
    game.sfx('melt');
    game.shake = 10;
    game.toast('Crack! The icicle chandelier is coming down!', 120);
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (this.dropped) return;
    // Anchor: a chain from the roof and a glowing ice knot.
    const ax = Math.round(this.x + TILE + 6), ay = Math.round(this.y + TILE);
    ctx.fillStyle = '#9a9a9a';
    for (let y = ay - TILE; y < ay + 6; y += 3) ctx.fillRect(ax + 1, y, 2, 2);
    ctx.fillStyle = (game.frame >> 4) % 2 ? '#ffe14a' : '#ffb000';
    ctx.fillRect(ax - 1, ay + 6, 6, 5);
    ctx.fillStyle = '#d8f6ff';
    for (const [tx, ty] of this.cluster) if (game.level.tile(tx, ty) === 'I' && game.level.tile(tx, ty + 1) !== 'I') {
      const x = tx * TILE, y = (ty + 1) * TILE;
      ctx.fillRect(x + 2, y, 3, 5); ctx.fillRect(x + 3, y + 5, 1, 3);
      ctx.fillRect(x + 9, y, 3, 7); ctx.fillRect(x + 10, y + 7, 1, 3);
    }
  }
}

/** Heater gauge beside the heater module under the arena (the underground 'Z'). */
export class HeaterGauge extends Entity {
  kind = 'heater';
  useLabel = 'Inspect';
  layer = 0;
  constructor(x: number, y: number) { super(x + 3, y + 2); this.w = 10; this.h = 14; }
  onUse(game: Game): void {
    if (l2(game).thawed) game.toast('Heater: ON. Floor above: toasty.', 120);
    else game.say([line('L2-HT-01')]);
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    const on = l2(game).thawed;
    ctx.fillStyle = '#3b3b4a'; ctx.fillRect(x, y, 10, 14);
    ctx.fillStyle = '#f4f8ff'; ctx.fillRect(x + 3, y + 2, 4, 9);
    const lvl = on ? 8 : 2;
    ctx.fillStyle = on ? '#ff3b3b' : '#4fa3ff'; ctx.fillRect(x + 4, y + 11 - lvl, 2, lvl); ctx.fillRect(x + 3, y + 10, 4, 3);
    if (on && (game.frame >> 3) % 2) { ctx.fillStyle = 'rgba(255,200,160,0.5)'; ctx.fillRect(x + 2, y - 4 - ((game.frame >> 2) % 4), 1, 3); ctx.fillRect(x + 7, y - 3 - ((game.frame >> 2) % 4), 1, 3); }
  }
}

/** Physics helper shared with crates: gravity + tile collision. */
export function fall(e: Entity, game: Game): ReturnType<typeof moveBody> {
  e.vy = Math.min(6, e.vy + GRAVITY);
  return moveBody(e, game.level);
}
