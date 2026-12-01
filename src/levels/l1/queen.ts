// Queen Regression, the level 1 boss (HP 8), plus her eggs and hatchlings.
//
// Scuttle: runs wall to wall across the arena (the spring present is the left
//   wall, the level edge the right). Touching her body hurts; jump over her.
// Lay: every ~10 s she stops and lays a bug egg. Eggs hatch into Glitch Bugs
//   after 3 s unless smashed. No eggs at all if the nest below was wiped.
// Weak spot: her crown. Landing on it does 1 damage and dazes her; while she
//   is dazed (or frozen by a Snow Globe, or stunned by the brick drop) the
//   hammer works too. Hammering her shell otherwise just clangs.
// Brick drop: 'trap' damage from FallingBrick = 3 damage + 4 s stun.
import { Enemy, Boss } from '../../entities/enemies';
import { Entity, type DamageSource } from '../../entities/entity';
import { drawSprite, anim } from '../../engine/sprites';
import { GRAVITY } from '../../engine/physics';
import { input } from '../../engine/input';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { l1 } from './state';
import { above, CHAR_DETAIL } from '../../sprites/index';

export const LAY_EVERY = 600;      // frames (~10 s)
export const HATCH_AFTER = 180;    // frames (3 s)
export const STOMP_DAZE = 80;      // frames dazed after a crown stomp
export const BRICK_STUN = 240;     // frames (4 s)
const MAX_BROOD = 4;               // eggs + hatchlings alive at once

export class BugEgg extends Enemy {
  kind = 'egg';
  spriteName = 'bug';
  hatch = HATCH_AFTER;
  constructor(x: number, y: number, readonly queen: QueenRegression) {
    super(x, y);
    this.w = 8; this.h = 9;
    this.hp = 1;
    this.hostile = false;
    this.enemy = false; // keep updating during a freeze check ourselves
    this.dustDrop = 1;
    this.table = { hammer: 1, swatter: 1, torch: 1, stomp: 1, bomb: 1, trap: 1, sled: 1 };
  }
  update(game: Game): void {
    super.update(game);
    this.physics(game);
    if (game.freeze > 0) return;
    if (--this.hatch <= 0) {
      this.dead = true;
      game.burst(this.cx, this.cy, '#ff4fd8', 10, 1.5);
      game.sfx('error');
      const h = new Hatchling(this.x - 2, this.y - 2);
      h.face = game.player.cx < this.cx ? -1 : 1;
      game.spawn(h);
    }
  }
  /** Eggs aren't hostile, so a landing has to be caught here. */
  onTouch(game: Game): void {
    const p = game.player;
    if (p.vy > 0.5 && p.bottom - this.y < 7) { p.vy = input.held('jump') ? -6 : -4; this.damage(game, 'stomp', 1); }
  }
  die(game: Game): void {
    this.dead = true;
    game.state.addScore(50);
    game.state.addDust(this.dustDrop);
    game.burst(this.cx, this.cy, '#d9c8ff', 10);
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    const wob = this.hatch < 60 && (game.frame >> 2) % 2 ? 1 : 0;
    drawSprite(ctx, this.hatch < 90 ? 'egg_2' : wob ? 'egg_1' : 'egg_0', this.cx + wob, this.bottom + 1);
    void x; void y;
  }
}

/** A freshly hatched Glitch Bug. Doesn't split and doesn't count towards the bug challenge. */
export class Hatchling extends Enemy {
  kind = 'hatchling';
  spriteName = 'bug';
  constructor(x: number, y: number) {
    super(x, y);
    this.w = 10; this.h = 7; this.hp = 1; this.dustDrop = 1;
    this.vy = -2;
  }
  update(game: Game): void {
    super.update(game);
    this.vx = this.face * 0.5;
    const r = this.physics(game);
    if (r.hitWallX) this.face *= -1;
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (this.flash > 0 && this.flash % 2) return;
    drawSprite(ctx, anim('bug_small', this.t), this.cx, this.bottom + 4, this.face < 0);
    if ((game.frame + this.x) % 40 < 3) { ctx.fillStyle = '#ff4fd8'; ctx.fillRect(Math.round(this.x) - 2, Math.round(this.y) + 2, this.w + 4, 1); }
  }
}

type QState = 'asleep' | 'scuttle' | 'turn' | 'lay' | 'stunned';

export class QueenRegression extends Boss {
  qstate: QState = 'asleep';
  stateT = 0;
  stun = 0;
  layT = LAY_EVERY - 240;
  hintCd = 0;
  guardUntil = 0;
  brood: Entity[] = [];

  constructor(x: number, y: number) {
    super(x, y, '1');
    this.face = -1;
  }

  get stunned(): boolean { return this.qstate === 'stunned'; }

  /** True when her crown can be hit with the hammer. */
  vulnerable(game: Game): boolean { return this.stunned || game.freeze > 0; }

  update(game: Game): void {
    this.t++;
    if (this.invuln > 0) this.invuln--;
    if (this.flash > 0) this.flash--;
    if (this.hintCd > 0) this.hintCd--;
    this.brood = this.brood.filter(e => !e.dead);

    if (this.qstate === 'asleep') {
      this.physics(game);
      // Only from the arena floor or the ledges above it, not from the maze below.
      if (Math.abs(game.player.cx - this.cx) < 110 && game.player.bottom <= this.bottom + 2) this.wake(game);
      return;
    }
    this.timer++;
    this.stateT++;

    switch (this.qstate) {
      case 'stunned':
        this.vx = 0;
        if (--this.stun <= 0) { this.qstate = 'scuttle'; this.stateT = 0; this.hostile = true; }
        break;
      case 'turn':
        this.vx = 0;
        if (this.stateT > 30) { this.face *= -1; this.qstate = 'scuttle'; this.stateT = 0; }
        break;
      case 'lay':
        this.vx = 0;
        // Readable wind-up: she stops, crouches, then the egg drops.
        if (this.stateT === 40) this.layEgg(game);
        if (this.stateT > 65) { this.qstate = 'scuttle'; this.stateT = 0; }
        break;
      case 'scuttle': {
        const hurt = this.maxHp - this.hp;
        // Boss walk pace (~0.45), a little quicker as she gets hurt.
        this.vx = this.face * (0.45 + hurt * 0.03);
        if (!l1.nestWiped && ++this.layT >= LAY_EVERY && this.onGround) {
          this.layT = 0;
          if (this.brood.length < MAX_BROOD) { this.qstate = 'lay'; this.stateT = 0; }
        }
        break;
      }
    }
    const r = this.physics(game);
    const atEdge = this.face < 0 ? this.x <= 2 : this.x + this.w >= game.level.widthPx - 2;
    if (this.qstate === 'scuttle' && (r.hitWallX || atEdge)) {
      this.qstate = 'turn'; this.stateT = 0; game.shake = 3;
    }
  }

  wake(game: Game): void {
    if (this.qstate !== 'asleep') return;
    this.awake = true;
    this.hostile = true;
    this.qstate = 'scuttle';
    this.stateT = 0;
    this.wokeAt = game.state.level.timeMs;
    this.face = game.player.cx < this.cx ? -1 : 1;
    game.sfx('boss');
    const ids = [...this.info.intro, ...(l1.nestWiped ? ['L1-QR-04'] : [])];
    game.say(ids.map(id => line(id)));
  }

  private layEgg(game: Game): void {
    const ex = this.face > 0 ? this.x - 4 : this.x + this.w - 4;
    const egg = new BugEgg(Math.max(this.x - 8, Math.min(game.level.widthPx - 12, ex)), this.bottom - 10, this);
    this.brood.push(egg);
    game.spawn(egg);
    game.burst(egg.cx, egg.cy, '#d9c8ff', 6, 1);
    game.sfx('talk');
  }

  stunFor(frames: number): void {
    this.qstate = 'stunned';
    this.stun = Math.max(this.stun, frames);
    this.stateT = 0;
    this.hostile = false;
    this.vx = 0;
  }

  private hurt(game: Game, dmg: number, src: DamageSource): void {
    this.hp -= dmg;
    this.flash = 10;
    game.sfx('hit');
    game.burst(this.cx, this.y + 2, '#ffd447', 8, 1.5);
    if (this.hp <= 0) this.die(game, src);
  }

  damage(game: Game, src: DamageSource, amount: number): boolean {
    if (this.dead || this.hp <= 0) return false;
    if (src === 'trap') {
      if (this.qstate === 'asleep') this.wake(game);
      this.hurt(game, (this.table.trap ?? 3) * amount, src);
      this.guardUntil = game.frame + 20;
      if (!this.dead) this.stunFor(BRICK_STUN);
      return true;
    }
    // Frame stamps rather than invuln: update() doesn't run during a freeze.
    if (game.frame < this.guardUntil) return false;
    if (src === 'stomp') {
      if (this.qstate === 'asleep') this.wake(game);
      this.hurt(game, 1, src);
      this.guardUntil = game.frame + 24;
      if (!this.dead && !this.vulnerable(game)) this.stunFor(STOMP_DAZE);
      return true;
    }
    // Hammer, swatter, cocoa, bombs: only while she's dazed or frozen.
    if (!this.vulnerable(game)) {
      game.sfx('hit');
      game.burst(this.cx, this.cy, '#9a9a9a', 4, 1);
      if (this.hintCd === 0) { game.toast('Clang! Her shell is too tough. Land on her crown first!', 150); this.hintCd = 240; }
      return true;
    }
    const dmg = Math.max(1, (this.table[src] ?? 1)) * amount;
    this.hurt(game, dmg, src);
    this.guardUntil = game.frame + 22;
    return true;
  }

  /**
   * Landing on her crown while she's dazed or frozen. (While she's hostile and
   * moving the player's own stomp check calls damage('stomp').)
   */
  onTouch(game: Game): void {
    if (this.dead || this.qstate === 'asleep' || (this.hostile && game.freeze === 0)) return;
    const p = game.player;
    if (p.vy > 0.5 && p.bottom - this.y < 10 && game.frame >= this.guardUntil) {
      p.vy = input.held('jump') ? -6.2 : -4.2;
      this.damage(game, 'stomp', 1);
      game.burst(p.cx, p.bottom, '#ffffff', 6);
    }
  }

  die(game: Game, src: DamageSource): void {
    for (const e of game.entities) {
      if (e instanceof BugEgg || e instanceof Hatchling) { e.dead = true; game.burst(e.cx, e.cy, '#ff9cf0', 6); }
    }
    super.die(game, src);
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (this.flash > 0 && this.flash % 2) return;
    const flip = this.face < 0;
    const stunned = this.stunned;
    const shake = this.qstate === 'lay' || (stunned && this.stun < 30) ? ((game.frame >> 1) % 2) : 0;
    const squash = this.qstate === 'lay' && this.stateT > 15 && this.stateT < 45;
    ctx.save();
    if (squash) {
      // Bend down to lay.
      ctx.translate(this.cx, this.bottom + 1);
      ctx.scale(1.08, 0.88);
      ctx.translate(-this.cx, -(this.bottom + 1));
    }
    const frame = this.qstate === 'asleep' ? 'queen_sleep' : stunned ? 'queen_stun'
      : this.qstate === 'lay' ? (this.stateT > 25 && this.stateT < 50 ? 'queen_lay_1' : 'queen_lay_0')
      : this.qstate === 'scuttle' && game.freeze === 0 ? anim('queen_walk', this.t) : 'queen_walk_0';
    drawSprite(ctx, frame, this.cx + shake, this.bottom + 1, flip, 2);
    ctx.restore();
    const vul = this.vulnerable(game) && this.qstate !== 'asleep';
    // Crown glints when it's open to a hit.
    if (vul && (game.frame >> 3) % 2) {
      ctx.fillStyle = '#ffffff';
      // The crown sits 6 design px ahead of the art's middle: 3 units, times the detail scale.
      const crownX = Math.round(this.cx + (flip ? -3 : 3) * CHAR_DETAIL);
      ctx.fillRect(crownX - 1, Math.round(above(this, 5)), 3, 1);
      ctx.fillRect(crownX, Math.round(above(this, 6)), 1, 3);
    }
    if (stunned) {
      for (let i = 0; i < 3; i++) {
        const a = game.frame / 10 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = i % 2 ? '#ffd447' : '#f4f8ff';
        ctx.fillRect(Math.round(this.cx + Math.cos(a) * 12), Math.round(above(this, 8) + Math.sin(a) * 3), 2, 2);
      }
    }
    if (this.awake) {
      const w = 40, x = Math.round(this.cx - w / 2), y = Math.round(above(this, 14));
      ctx.fillStyle = '#1a1220'; ctx.fillRect(x - 1, y - 1, w + 2, 4);
      ctx.fillStyle = '#c43cff'; ctx.fillRect(x, y, Math.round((w * Math.max(0, this.hp)) / this.maxHp), 2);
    }
  }
}

/** A candy brick from the stack above the arena. Hurts the Queen ('trap'), never Pip. */
export class FallingBrick extends Entity {
  kind = 'brick';
  constructor(x: number, y: number, readonly drop: { hit: boolean }, delay: number) {
    super(x, y);
    this.w = 16; this.h = 16;
    this.t = -delay;
    this.layer = 3;
  }
  update(game: Game): void {
    this.t++;
    if (this.t < 0) return;
    this.vy = Math.min(7, this.vy + GRAVITY * 1.2);
    this.y += this.vy;
    for (const e of game.entities) {
      if (e instanceof QueenRegression && !e.dead && !this.drop.hit && e.overlaps(this)) {
        this.drop.hit = true;
        e.damage(game, 'trap', 1);
        game.shake = 14;
        game.toast('Queen Regression: ' + line('L1-QR-05').text, 180);
        this.shatter(game);
        return;
      }
    }
    const ty = Math.floor(this.bottom / TILE);
    const solid = game.level.isSolidTile(Math.floor((this.x + 2) / TILE), ty) || game.level.isSolidTile(Math.floor((this.x + this.w - 2) / TILE), ty);
    if ((solid && ty >= 6) || this.y > game.level.heightPx) this.shatter(game);
  }
  private shatter(game: Game): void {
    this.dead = true;
    game.sfx('break');
    game.burst(this.cx, this.cy, '#e2445a', 10, 1.8);
    game.burst(this.cx, this.cy, '#f4f8ff', 6, 1.4);
  }
  draw(ctx: CanvasRenderingContext2D): void {
    if (this.t < 0) return;
    const x = Math.round(this.x), y = Math.round(this.y);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j += 4) { ctx.fillStyle = ((i + j) >> 2) % 2 ? '#f4f8ff' : '#e2445a'; ctx.fillRect(x + i, y + j, 1, 4); }
    ctx.fillStyle = '#5a1a26'; ctx.fillRect(x + 6, y + 2, 1, 4); ctx.fillRect(x + 8, y + 8, 1, 4);
  }
}
