// Baseline enemies and a generic boss. Level sessions refine behaviour and
// can override any of these per level with registerEntity(char, factory, levelId).
import { Entity, registerEntity, type DamageSource } from './entity';
import { drawSprite, anim } from '../engine/sprites';
import { moveBody, GRAVITY } from '../engine/physics';
import { TILE } from '../world/tiles';
import type { Game } from '../game/game';
import { line } from '../game/script';
import * as FEEL from '../engine/feel';
import { above } from '../sprites/index';

/** Damage each source deals, from the design (03 · Enemies). 0 = immune. */
export type DamageTable = Partial<Record<DamageSource, number>>;

export abstract class Enemy extends Entity {
  hostile = true;
  enemy = true;
  abstract spriteName: string;
  table: DamageTable = { hammer: 1, swatter: 1, torch: 1, stomp: 1, bomb: 2, trap: 3, sled: 2 };
  dustDrop = 2;
  flash = 0;
  // ---- generic hit reaction (engine/feel.ts), applied by the game for every enemy, bosses included ----
  /** White-flash frames left (drawn by Game.render around draw()). */
  hitFlash = 0;
  /** Knockback speed (units/frame) applied on top of the enemy's own movement, decaying. */
  knockVx = 0;
  /** Squash amount (0 = none), eased back to 0. */
  squash = 0;
  /** Anchored enemies flash and squash but don't get knocked back (bosses by default). */
  anchored = false;
  private popped = false;

  constructor(x: number, y: number) {
    super(x, y);
    // Wrap whatever damage() the subclass defines (the level bosses override it completely)
    // so every real hit (HP went down) gets the same flash, knockback, particles and hit-stop.
    const own = this.damage;
    this.damage = (game: Game, src: DamageSource, amount: number): boolean => {
      const before = this.hp;
      const ok = own.call(this, game, src, amount);
      if (ok && (this.hp < before || this.dead)) this.hitReact(game, src);
      return ok;
    };
  }

  get isBoss(): boolean { return (this as { kind?: string }).kind === 'boss'; }

  damage(game: Game, src: DamageSource, amount: number): boolean {
    const dmg = (this.table[src] ?? 0) * amount;
    if (dmg <= 0 || this.invuln > 0) return false;
    this.hp -= dmg;
    this.invuln = 12;
    this.flash = 8;
    game.sfx('hit');
    if (this.hp <= 0) this.die(game, src);
    return true;
  }

  /** Flash, knockback away from Pip, squash, hit particles and hit-stop. */
  hitReact(game: Game, src: DamageSource): void {
    const away = game.player && game.player.cx > this.cx ? -1 : 1;
    this.hitFlash = FEEL.ENEMY_FLASH;
    this.squash = src === 'stomp' ? FEEL.ENEMY_SQUASH * 1.4 : FEEL.ENEMY_SQUASH;
    if (!this.anchored && !this.isBoss && src !== 'stomp' && src !== 'trap') this.knockVx = away * FEEL.ENEMY_KNOCK;
    game.sparks(this.cx - away * this.w * 0.3, this.cy, away, src === 'torch' ? '#ff8a1f' : '#ffffff', 7);
    const melee = src === 'hammer' || src === 'swatter';
    game.hitStop(this.isBoss ? FEEL.HITSTOP_BOSS_HIT : melee ? FEEL.HITSTOP_HAMMER : src === 'stomp' ? FEEL.HITSTOP_STOMP : FEEL.HITSTOP_OTHER);
    if (this.dead) this.deathPop(game);
  }

  /** Death pop: a ring of particles and a white puff (bosses: a long hit-stop and a big shake). */
  deathPop(game: Game): void {
    if (this.popped) return;
    this.popped = true;
    game.pop(this.cx, this.cy, this.isBoss ? 2 : 1);
    if (this.isBoss) { game.hitStop(FEEL.HITSTOP_BOSS_KILL); game.shake = Math.max(game.shake, 24); }
    else { game.hitStop(FEEL.HITSTOP_KILL); game.shake = Math.max(game.shake, 3); }
  }

  /** Runs every frame from the game (even when the subclass overrides update), freeze or not. */
  tickFeel(game: Game): void {
    if (this.hitFlash > 0) this.hitFlash--;
    if (this.squash > 0) this.squash = Math.max(0, this.squash - 0.035);
    if (this.knockVx !== 0) {
      const vx = this.vx, vy = this.vy, og = this.onGround;
      this.vx = this.knockVx; this.vy = 0;
      moveBody(this, game.level);
      this.vx = vx; this.vy = vy; this.onGround = og;
      this.knockVx *= FEEL.ENEMY_KNOCK_DECAY;
      if (Math.abs(this.knockVx) < 0.1) this.knockVx = 0;
    }
  }

  die(game: Game, _src: DamageSource): void {
    this.dead = true;
    game.state.level.enemies++;
    game.state.addScore(100);
    game.state.addDust(this.dustDrop);
    game.burst(this.cx, this.cy, '#ff9cf0', 10);
    // Bosses: set the long hit-stop before their die() opens the outro dialogue (which waits for it).
    this.deathPop(game);
  }

  /** Gravity plus tile collision. */
  physics(game: Game): ReturnType<typeof moveBody> {
    this.vy = Math.min(6, this.vy + GRAVITY);
    return moveBody(this, game.level);
  }

  /** Is there floor ahead in the walking direction? */
  floorAhead(game: Game): boolean {
    const fx = this.face > 0 ? this.x + this.w + 1 : this.x - 1;
    return game.level.isSolidTile(Math.floor(fx / TILE), Math.floor((this.bottom + 2) / TILE)) || game.level.tile(Math.floor(fx / TILE), Math.floor((this.bottom + 2) / TILE)) === '-';
  }

  update(game: Game): void {
    this.t++;
    if (this.invuln > 0) this.invuln--;
    if (this.flash > 0) this.flash--;
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    // (The hit flash is drawn white by Game.render; no flicker here.)
    drawSprite(ctx, this.frameName(game), this.cx, this.bottom + 1, this.face < 0 !== this.flipDefault());
  }
  /** HD animation frame to draw (defaults to the sprite's own animation, if any). */
  frameName(_game: Game): string { return anim(this.spriteName, this.t); }
  /** Sprites drawn facing left by default return true. */
  flipDefault(): boolean { return false; }
}

class Snowman extends Enemy {
  spriteName = 'snowman';
  constructor(x: number, y: number) { super(x + 2, y + 2); this.w = 12; this.h = 14; this.hp = 2; this.table = { hammer: 1, swatter: 1, torch: 2, bomb: 2, trap: 3, sled: 2 }; this.dustDrop = 3; }
  update(game: Game): void {
    super.update(game);
    this.physics(game);
    this.face = game.player.cx < this.cx ? -1 : 1;
    if (this.t % 160 === 0 && Math.abs(game.player.cx - this.cx) < 170 && Math.abs(game.player.cy - this.cy) < 100) {
      const dx = game.player.cx - this.cx;
      game.spawn(new Snowball(this.cx, this.y + 2, dx / 70, -3.6));
    }
  }
  frameName(): string {
    const k = this.t % 160;
    return k >= 146 ? 'snowman_throw_0' : k < 12 && this.t > 12 ? 'snowman_throw_1' : anim('snowman', this.t);
  }
}
class Snowball extends Entity {
  kind = 'snowball';
  hostile = true;
  constructor(x: number, y: number, vx: number, vy: number) { super(x, y); this.w = 5; this.h = 5; this.vx = vx; this.vy = vy; this.layer = 3; }
  update(game: Game): void {
    this.vy += 0.15; this.x += this.vx; this.y += this.vy;
    if (game.level.isSolidTile(Math.floor(this.cx / TILE), Math.floor(this.cy / TILE)) || this.y > game.level.heightPx) { game.burst(this.cx, this.cy, '#f4f8ff', 5, 1); this.dead = true; }
  }
  onTouch(): void { this.dead = true; }
  draw(ctx: CanvasRenderingContext2D): void { drawSprite(ctx, 'snowball', this.cx, this.cy + 3.5); }
}

class Nutcracker extends Enemy {
  spriteName = 'nutcracker';
  constructor(x: number, y: number) { super(x + 2, y + 2); this.w = 12; this.h = 14; this.hp = 2; this.table = { hammer: 2, swatter: 2, torch: 1, stomp: 2, bomb: 2, trap: 3, sled: 2 }; this.dustDrop = 4; this.face = -1; }
  update(game: Game): void {
    super.update(game);
    this.vx = this.face * 0.4;
    const r = this.physics(game);
    if (r.hitWallX || (this.onGround && !this.floorAhead(game))) this.face *= -1;
  }
}

class GlitchBug extends Enemy {
  kind = 'bug';
  spriteName = 'bug';
  constructor(x: number, y: number, readonly small = false) {
    super(x + 2, y + 6); this.w = small ? 8 : 12; this.h = small ? 6 : 8; this.face = Math.random() < 0.5 ? -1 : 1;
  }
  update(game: Game): void {
    super.update(game);
    this.vx = this.face * (this.small ? 0.7 : 0.5);
    const r = this.physics(game);
    if (r.hitWallX || (this.onGround && !this.floorAhead(game))) this.face *= -1;
  }
  die(game: Game, src: DamageSource): void {
    super.die(game, src);
    if (this.small) return;
    game.state.level.bugs++;
    if (src !== 'swatter') {
      game.toast('Pip: ' + line('L1-PIP-01').text, 90);
      for (const d of [-1, 1]) { const b = new GlitchBug(this.x, this.y - 6, true); b.kind = 'minibug'; b.face = d; b.vy = -2; game.spawn(b); }
    }
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (this.flash > 0 && this.flash % 2) return;
    drawSprite(ctx, anim(this.small ? 'bug_small' : 'bug', this.t), this.cx, this.bottom + 4, this.face < 0);
    if ((game.frame + this.x) % 40 < 3) { ctx.fillStyle = '#ff4fd8'; ctx.fillRect(Math.round(this.x) - 2, Math.round(this.y) + 2, this.w + 4, 1); }
  }
}

class Bat extends Enemy {
  spriteName = 'bat';
  private ox: number; private oy: number;
  constructor(x: number, y: number) { super(x, y + 4); this.w = 14; this.h = 8; this.ox = x; this.oy = y + 4; }
  update(game: Game): void {
    super.update(game);
    this.x = this.ox + Math.sin(this.t / 70) * 30;
    const dive = Math.abs(game.player.cx - this.cx) < 24 && game.player.y > this.y ? 18 : 0;
    this.y = this.oy + Math.sin(this.t / 25) * 6 + dive;
    this.face = Math.cos(this.t / 70) > 0 ? 1 : -1;
  }
  draw(ctx: CanvasRenderingContext2D): void { if (this.flash > 0 && this.flash % 2) return; drawSprite(ctx, anim('bat', this.t), this.cx, this.bottom + 2); }
}

class Phantom extends Enemy {
  spriteName = 'ghost';
  constructor(x: number, y: number) { super(x, y); this.w = 12; this.h = 12; this.hp = 2; this.table = { torch: 1, bomb: 1, trap: 3 }; this.dustDrop = 5; }
  update(game: Game): void {
    super.update(game);
    const dx = game.player.cx - this.cx, dy = game.player.cy - this.cy;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 180) { this.x += (dx / d) * 0.3; this.y += (dy / d) * 0.3; }
    this.face = dx < 0 ? -1 : 1;
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    ctx.globalAlpha = 0.6 + Math.sin(game.frame / 10) * 0.2;
    super.draw(ctx, game);
    ctx.globalAlpha = 1;
  }
}

class Imp extends Enemy {
  spriteName = 'imp';
  constructor(x: number, y: number) { super(x + 2, y + 4); this.w = 10; this.h = 10; this.table = { hammer: 1, swatter: 1, stomp: 1, bomb: 2, trap: 3, sled: 2 }; this.dustDrop = 3; }
  update(game: Game): void {
    super.update(game);
    this.physics(game);
    if (this.onGround) {
      this.vx *= 0.8;
      if (this.t % 90 === 0 && Math.abs(game.player.cx - this.cx) < 150) { this.face = game.player.cx < this.cx ? -1 : 1; this.vy = -4.2; this.vx = this.face * 1.1; }
    }
  }
  frameName(): string { return !this.onGround ? 'imp_hop' : this.t % 90 >= 80 ? 'imp_crouch' : anim('imp', this.t); }
}

class YetiCub extends Enemy {
  spriteName = 'yeti';
  charge = 0;
  constructor(x: number, y: number) { super(x + 1, y + 1); this.w = 14; this.h = 15; this.hp = 2; this.table = { torch: 1, bomb: 2, trap: 3, sled: 2 }; this.dustDrop = 6; }
  update(game: Game): void {
    super.update(game);
    const seen = Math.abs(game.player.cy - this.cy) < 24 && Math.abs(game.player.cx - this.cx) < 130;
    if (this.charge === 0 && seen && this.t % 30 === 0) { this.charge = 70; this.face = game.player.cx < this.cx ? -1 : 1; }
    if (this.charge > 0) { this.charge--; this.vx = this.face * 1.4; } else this.vx *= 0.9;
    const r = this.physics(game);
    if (r.hitWallX) { this.charge = 0; this.invuln = 0; this.face *= -1; game.shake = 4; }
  }
  frameName(): string { return this.charge > 0 ? anim('yeti_charge', this.t) : Math.abs(this.vx) > 0.2 ? anim('yeti', this.t) : 'yeti_walk_0'; }
}

/** Looks like a friendly NPC until talked to (or unmasked by the Scanner Goggles). */
class PhishingElf extends Enemy {
  spriteName = 'phish';
  unmasked = false;
  useLabel = 'Talk';
  constructor(x: number, y: number) { super(x + 2, y + 2); this.w = 12; this.h = 14; this.hp = 2; this.hostile = false; this.dustDrop = 8; }
  onUse(game: Game): void {
    if (this.unmasked) return;
    game.say([line('L3-PH-01')], () => { this.unmask(game); game.toast('It was a phishing elf! Ambush!'); });
  }
  update(game: Game): void {
    super.update(game);
    this.physics(game);
    if (!this.unmasked && game.state.has('goggles') && Math.abs(game.player.cx - this.cx) < 60) {
      this.unmask(game);
      game.state.level.puzzlesSolved.add('phish:' + Math.round(this.x));
      const n = [...game.state.level.puzzlesSolved].filter(s => s.startsWith('phish:')).length;
      if (n >= 3) game.state.level.puzzlesSolved.add('phishing');
      game.say([line('L3-PH-02')]);
    }
    if (this.unmasked && this.windup > 0) {
      // Reveal: hop back from Pip and glare for a second before giving chase,
      // so being right next to it when the mask drops is never an instant hit.
      if (--this.windup === 0) this.hostile = true;
      this.face = game.player.cx < this.cx ? -1 : 1;
      if (this.onGround) this.vx *= 0.8;
    } else if (this.unmasked) {
      this.face = game.player.cx < this.cx ? -1 : 1;
      this.vx = this.face * 0.6;
    }
  }

  /** Frames between the mask dropping and the first chase step. */
  static WINDUP = 60;
  windup = 0;

  private unmask(game: Game): void {
    this.unmasked = true;
    this.hostile = false;
    this.windup = PhishingElf.WINDUP;
    const away = game.player.cx < this.cx ? 1 : -1;
    this.vx = away * 1.6; this.vy = -3;
    game.sfx('error');
  }
  damage(game: Game, src: DamageSource, amount: number): boolean { if (!this.unmasked) return false; return super.damage(game, src, amount); }
  frameName(): string { return anim(this.unmasked ? 'phish_mask' : 'phish', this.t); }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    super.draw(ctx, game);
    if (!this.unmasked && !game.state.has('goggles')) {
      ctx.fillStyle = '#f4f8ff'; ctx.fillRect(Math.round(this.x) - 4, Math.round(above(this, 9)), 20, 7);
      ctx.fillStyle = '#d8283c'; ctx.fillRect(Math.round(this.x) - 2, Math.round(above(this, 7)), 16, 1); ctx.fillRect(Math.round(this.x) - 2, Math.round(above(this, 5)), 10, 1);
    }
    if (this.windup > 0 && (this.windup >> 3) % 2 === 0) {
      // Flashing "!" while it winds up.
      const x = Math.round(this.cx), y = Math.round(above(this, 10));
      ctx.fillStyle = '#ff3b3b'; ctx.fillRect(x - 1, y, 2, 5); ctx.fillRect(x - 1, y + 6, 2, 2);
    }
    if (game.state.has('goggles')) { ctx.strokeStyle = '#ff3b3b'; ctx.strokeRect(Math.round(this.x) - 1.5, Math.round(this.y) - 1.5, this.w + 3, this.h + 3); }
  }
}

registerEntity('s', (x, y) => new Snowman(x, y));
registerEntity('k', (x, y) => new Nutcracker(x, y));
registerEntity('u', (x, y) => new GlitchBug(x, y));
registerEntity('b', (x, y) => new Bat(x, y));
registerEntity('q', (x, y) => new Phantom(x, y));
registerEntity('i', (x, y) => new Imp(x, y));
registerEntity('y', (x, y) => new YetiCub(x, y));
registerEntity('f', (x, y) => new PhishingElf(x, y));

// ---------------- generic boss ----------------

const BOSS_INFO: Record<string, { name: string; sprite: string; hp: number; intro: string[]; outro: string[]; table: DamageTable }> = {
  '1': { name: 'Queen Regression', sprite: 'queen', hp: 8, intro: ['L1-QR-01', 'L1-QR-02'], outro: ['L1-QR-03'], table: { hammer: 1, swatter: 2, torch: 1, stomp: 1, bomb: 2, trap: 3 } },
  '2': { name: 'Grump Yeti', sprite: 'grump', hp: 6, intro: ['L2-YE-01'], outro: ['L2-YE-03'], table: { torch: 1, bomb: 1, trap: 2, sled: 2 } },
  '3': { name: 'Baron Humbug', sprite: 'baron', hp: 9, intro: ['L3-BH-01', 'L3-BH-02', 'L3-BH-03', 'L3-BH-04'], outro: ['L3-BH-07'], table: { hammer: 1, swatter: 1, torch: 1, stomp: 1, bomb: 2, trap: 3 } }
};

/**
 * Baseline boss: wakes when Pip enters the arena, walks and leaps at him,
 * throws projectiles. Each level session replaces this with the real fight
 * (phases and traps from the design).
 */
export class Boss extends Enemy {
  kind = 'boss';
  spriteName: string;
  info: (typeof BOSS_INFO)[string];
  awake = false;
  maxHp: number;
  timer = 0;
  wokeAt = 0;
  constructor(x: number, y: number, readonly levelId: string) {
    super(x, y);
    this.info = BOSS_INFO[levelId] || BOSS_INFO['1'];
    this.spriteName = this.info.sprite;
    this.w = 24; this.h = 28; this.y = y + 32 - this.h;
    this.hp = this.maxHp = this.info.hp;
    this.table = this.info.table;
    this.hostile = false;
    this.dustDrop = 30;
  }
  update(game: Game): void {
    super.update(game);
    if (!this.awake) {
      this.physics(game);
      if (Math.abs(game.player.cx - this.cx) < 110) {
        this.awake = true; this.hostile = true; this.wokeAt = game.state.level.timeMs;
        game.sfx('boss');
        game.say(this.info.intro.map(id => line(id)));
      }
      return;
    }
    this.timer++;
    this.face = game.player.cx < this.cx ? -1 : 1;
    if (this.onGround) {
      this.vx = this.face * (this.levelId === '2' ? 0.9 : 0.45);
      if (this.timer % 180 === 0) { this.vy = -6.2; this.vx = this.face * 1.4; }
      if (this.timer % 110 === 55) game.spawn(new Snowball(this.cx, this.y + 4, (game.player.cx - this.cx) / 50, -4.5));
    }
    this.physics(game);
  }
  die(game: Game, src: DamageSource): void {
    super.die(game, src);
    const s = game.state.level;
    s.bossDefeated = true;
    s.bossTimeMs = s.timeMs - this.wokeAt;
    game.state.addScore(3000);
    game.shake = 20;
    game.burst(this.cx, this.cy, '#c43cff', 30, 3);
    game.say(this.info.outro.map(id => line(id)), () => game.toast(this.levelId === '3' ? 'Free Santa from his cage!' : 'The chimney is open!'));
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (this.flash > 0 && this.flash % 2) return;
    drawSprite(ctx, this.frameName(game), this.cx, this.bottom + 1, this.face < 0, 2);
    if (this.awake) {
      const w = 40, x = Math.round(this.cx - w / 2), y = Math.round(above(this, 8));
      ctx.fillStyle = '#1a1220'; ctx.fillRect(x - 1, y - 1, w + 2, 4);
      ctx.fillStyle = '#c43cff'; ctx.fillRect(x, y, Math.round((w * Math.max(0, this.hp)) / this.maxHp), 2);
    }
    void game;
  }
}
registerEntity('M', (x, y, _c, lv) => new Boss(x, y, lv.id));
registerEntity('B', (x, y, _c, lv) => new Boss(x, y, lv.id));
