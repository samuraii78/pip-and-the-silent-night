// Baron Humbug, the final boss (HP 9, three phases of 3), plus his projectiles.
//   Phase 1: walks at Pip, lobs three arcing coal lumps, then leaps.
//   Phase 2 (<= 6 HP): flings ticket bombs (touch within 5 s or they hatch a Glitch Bug)
//            and holds a coal shield that blocks frontal hits, unless the generator is off.
//   Phase 3 (<= 3 HP): mute field (jump sounds muted, arena ledges flicker), two Malware Imps join.
// Traps: the bell tower stuns him (stun()), the monocle glint doubles damage for goggle wearers,
// and the generator shutdown removes the shield and the imps.
import { Entity, createEntity, type DamageSource } from '../../entities/entity';
import { Enemy } from '../../entities/enemies';
import { drawSprite, anim } from '../../engine/sprites';
import { moveBody } from '../../engine/physics';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { l3, ARENA } from './state';
import { above, CHAR_DETAIL } from '../../sprites/index';

const COAL_G = 0.1;
const GLINT_CYCLE = 260;
const GLINT_LEN = 70;

export function playerInArena(game: Game): boolean {
  const p = game.player;
  return p.cx >= ARENA.x0 * TILE && p.cx < (ARENA.x1 + 1) * TILE && p.bottom > ARENA.y0 * TILE && p.bottom <= (ARENA.y1 + 1) * TILE + 1;
}

export class Baron extends Enemy {
  kind = 'boss';
  spriteName = 'baron';
  awake = false;
  phase: 1 | 2 | 3 = 1;
  maxHp = 9;
  /** Phase 2 starts at this HP or below, phase 3 at P3_AT or below. */
  static readonly P2_AT = 6;
  static readonly P3_AT = 3;
  timer = 0;
  wokeAt = 0;
  stun = 0;
  private turnCd = 0;
  private leaping = false;
  private toastCd = 0;
  private imps: Entity[] = [];
  /** Current wind-up pose, drawn so every attack is telegraphed. */
  windup: '' | 'coal' | 'ticket' | 'crouch' = '';

  constructor(x: number, y: number) {
    super(x, y);
    this.w = 24; this.h = 28;
    this.y = y + 32 - this.h;
    this.hp = this.maxHp;
    this.table = { hammer: 1, swatter: 1, torch: 1, stomp: 1, bomb: 2, trap: 3, sled: 2 };
    this.hostile = false;
    this.dustDrop = 30;
    this.face = -1;
  }

  /** Monocle glint window (only visible, and only useful, with the Scanner Goggles). */
  get glinting(): boolean { return this.awake && this.stun === 0 && (this.t % GLINT_CYCLE) >= GLINT_CYCLE - GLINT_LEN; }

  get shielded(): boolean { return this.phase === 2 && !l3.generatorOff && this.stun === 0; }

  update(game: Game): void {
    super.update(game);
    if (this.toastCd > 0) this.toastCd--;
    if (!this.awake) {
      this.physics(game);
      if (playerInArena(game) && game.scene === 'play') this.wake(game);
      return;
    }
    if (this.phase === 1 && this.hp <= Baron.P2_AT) { this.enterPhase2(game); return; }
    if (this.phase === 2 && this.hp <= Baron.P3_AT) { this.enterPhase3(game); return; }
    if (this.stun > 0) {
      this.stun--;
      this.hostile = this.stun === 0;
      if (this.onGround) this.vx *= 0.8;
      this.move(game);
      return;
    }

    this.timer++;
    const p = game.player;
    const engaged = p.cx > (ARENA.x0 - 6) * TILE && p.y < (ARENA.y1 + 3) * TILE;
    // Facing: in phase 2 he turns slowly behind his shield, so Pip can get round him.
    if (this.onGround) {
      const want = p.cx < this.cx ? -1 : 1;
      if (this.phase === 2) {
        if (this.turnCd > 0) this.turnCd--;
        else if (want !== this.face) { this.face = want; this.turnCd = 55; }
      } else this.face = want;
    }
    // Pace matches the slowed-down M0 tuning (boss walk ~0.45, leap vx <= 1.4), and every
    // attack has a wind-up he stands still for: coal held overhead, a crouch before a leap.
    const speed = this.phase === 1 ? 0.45 : this.phase === 2 ? 0.5 : 0.6;
    const c = this.timer;
    this.windup = '';
    if (this.onGround && engaged) {
      if (this.phase === 1) {
        const cyc = c % 270;
        this.vx = (cyc >= 60 && cyc < 150) || (cyc >= 190 && cyc < 215) ? 0 : this.face * speed;
        if (cyc >= 60 && cyc < 136) this.windup = 'coal';
        if (cyc === 90 || cyc === 112 || cyc === 134) this.throwCoal(game, (cyc - 90) / 22);
        if (cyc >= 190 && cyc < 215) this.windup = 'crouch';
        if (cyc === 215) this.leap(game, -6.2);
      } else if (this.phase === 2) {
        const cyc = c % 300;
        this.vx = (cyc >= 40 && cyc < 140) || (cyc >= 170 && cyc < 200) || (cyc >= 235 && cyc < 260) ? 0 : this.face * speed;
        if ((cyc >= 40 && cyc < 70) || (cyc >= 95 && cyc < 125)) this.windup = 'ticket';
        if (cyc === 70 || cyc === 125) this.throwTicket(game);
        if (cyc >= 170 && cyc < 200) this.windup = 'coal';
        if (cyc === 200) this.throwCoal(game, 1);
        if (cyc >= 235 && cyc < 260) this.windup = 'crouch';
        if (cyc === 260) this.leap(game, -6.2);
      } else {
        const cyc = c % 240;
        this.vx = (cyc >= 30 && cyc < 105) || (cyc >= 120 && cyc < 145) || (cyc >= 165 && cyc < 185) ? 0 : this.face * speed;
        if (cyc >= 30 && cyc < 100) this.windup = 'coal';
        if (cyc === 60 || cyc === 80 || cyc === 100) this.throwCoal(game, (cyc - 60) / 20);
        if (cyc >= 120 && cyc < 145) this.windup = 'ticket';
        if (cyc === 145) this.throwTicket(game);
        if (cyc >= 165 && cyc < 185) this.windup = 'crouch';
        if (cyc === 185) this.leap(game, -6.6);
      }
    } else if (this.onGround) this.vx *= 0.8;
    this.move(game);
  }

  private move(game: Game): void {
    const wasAir = !this.onGround;
    this.physics(game);
    const minX = ARENA.x0 * TILE, maxX = (ARENA.x1 + 1) * TILE - this.w;
    if (this.x < minX) { this.x = minX; this.vx = 0; }
    if (this.x > maxX) { this.x = maxX; this.vx = 0; }
    if (wasAir && this.onGround && this.leaping) {
      this.leaping = false;
      game.shake = 6;
      game.sfx('break');
      game.burst(this.cx, this.bottom, '#3b3b4a', 10, 1.5);
    }
  }

  private wake(game: Game): void {
    this.awake = true;
    this.hostile = true;
    this.wokeAt = game.state.level.timeMs;
    game.sfx('boss');
    // Final fight: falling here sends Pip back to the arena door, not across the moat.
    game.setCheckpoint((ARENA.x0 + 0) * TILE + 3, (ARENA.y1 + 1) * TILE - game.player.h);
    if (!l3.said.has('p1')) { l3.said.add('p1'); game.state.level.ticketsTotal++; }
    game.say(['L3-TT-02', 'L3-BH-01', 'L3-BH-02', 'L3-BH-03', 'L3-BH-04'].map(id => line(id)), () => game.toast('Checkpoint moved to the arena door. Go get him!', 150));
  }

  private leap(game: Game, vy: number): void {
    this.vy = vy;
    this.vx = Math.max(-1.4, Math.min(1.4, (game.player.cx - this.cx) / 60));
    this.onGround = false;
    this.leaping = true;
    game.sfx('spring');
  }

  /** k = 0, 1, 2: three lumps landing just short of, on, and just past Pip. */
  private throwCoal(game: Game, k: number): void {
    const x0 = this.cx + this.face * 10, y0 = this.y + 6;
    const tx = game.player.cx + (k - 1) * 18 * this.face, ty = game.player.bottom - 4;
    const T = 58 + k * 10;
    game.spawn(new CoalLump(x0, y0, (tx - x0) / T, (ty - y0 - 0.5 * COAL_G * T * T) / T));
  }

  private throwTicket(game: Game): void {
    const live = game.entities.filter(e => e instanceof TicketBomb && !e.dead).length;
    if (live >= (this.phase === 3 ? 2 : 3)) return;
    const tx = (ARENA.x0 + 1 + Math.random() * (ARENA.x1 - ARENA.x0 - 2)) * TILE;
    const T = 64;
    game.spawn(new TicketBomb(this.cx, this.y, (tx - this.cx) / T));
    game.sfx('talk');
  }

  private enterPhase2(game: Game): void {
    this.phase = 2;
    this.timer = 0;
    this.turnCd = 30;
    game.say([line('L3-BH-05')], () => game.toast(l3.generatorOff
      ? 'He reaches for his coal shield... no power. Generator\'s off!'
      : 'Coal shield up! Hit him from behind, or from above. Catch every ticket!', 240));
  }

  private enterPhase3(game: Game): void {
    this.phase = 3;
    this.timer = 0;
    l3.muteField = true;
    game.say([line('L3-BH-08'), line('L3-BH-09')], () => {
      if (l3.generatorOff) { game.toast('He calls for Malware Imps. Nothing. The generator\'s off!', 200); return; }
      for (const tx of [ARENA.x0 + 1, ARENA.x1 - 1]) {
        const imp = createEntity('i', tx * TILE, (ARENA.y1 - 1) * TILE, game.level);
        if (imp) { this.imps.push(imp); game.spawn(imp); game.burst(imp.cx, imp.cy, '#ff3b3b', 10); }
      }
      game.toast('Two Malware Imps join the fight!', 160);
    });
  }

  /** Bell tower trap. Returns false if he is not in the fight yet. */
  stunFor(game: Game, frames: number): boolean {
    if (!this.awake || this.dead) return false;
    this.stun = frames;
    this.hostile = false;
    this.vx = 0;
    game.burst(this.cx, this.y, '#ffd447', 12);
    return true;
  }

  damage(game: Game, src: DamageSource, amount: number): boolean {
    if (!this.awake) return false;
    // Stomping during i-frames is a harmless bounce, not a hurt.
    if (this.invuln > 0) return src === 'stomp';
    const p = game.player;
    const frontal = Math.sign(p.cx - this.cx) === this.face;
    if (this.shielded && frontal && src !== 'stomp' && src !== 'trap') {
      this.invuln = 10;
      game.sfx('hit');
      game.burst(this.cx + this.face * 14, this.cy, '#ff6a00', 8);
      if (this.toastCd === 0) { game.toast('Clank! The coal shield blocks it. Get behind him!', 100); this.toastCd = 150; }
      return true;
    }
    const doubled = this.glinting && game.state.has('goggles');
    const dmg = (this.table[src] ?? 0) * amount * (doubled ? 2 : 1);
    if (dmg <= 0) return false;
    this.hp -= dmg;
    this.invuln = 36;
    this.flash = 10;
    game.sfx('hit');
    if (doubled) { game.burst(this.cx, this.y + 8, '#ffd447', 14, 2); game.toast('Monocle glint! Double damage!', 70); }
    if (this.hp <= 0) this.die(game, src);
    return true;
  }

  die(game: Game, src: DamageSource): void {
    super.die(game, src);
    const s = game.state.level;
    s.bossDefeated = true;
    s.bossTimeMs = s.timeMs - this.wokeAt;
    game.state.addScore(3000);
    game.shake = 20;
    game.burst(this.cx, this.cy, '#c43cff', 30, 3);
    l3.muteField = false;
    // Tidy the arena: leftover coal fizzles, open tickets close themselves, imps flee.
    for (const e of game.entities) {
      if (e instanceof CoalLump || e instanceof TicketBomb || this.imps.includes(e)) { e.dead = true; game.burst(e.cx, e.cy, '#ff9cf0', 6); }
    }
    game.spawn(new DefeatedBaron(this.x, this.y, this.face));
    game.say([line('L3-BH-07')], () => game.toast('Free Santa from his cage!', 240));
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const flip = this.face < 0;
    // His art is 32 units tall at 1x and drawn at the character detail scale.
    const k = CHAR_DETAIL, left = Math.round(this.cx - 16 * k), top = Math.round(this.bottom + 1 - 32 * k);
    if (this.phase === 3 && this.awake) {
      // Mute field: slow rings of silence rolling out from him.
      for (let k = 0; k < 3; k++) {
        const r = ((game.frame + k * 30) % 90) * 1.1 + 8;
        ctx.strokeStyle = `rgba(201,168,255,${(0.45 * (1 - r / 107)).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(this.cx, this.cy, r, 0, Math.PI * 2); ctx.stroke();
      }
    }
    const crouch = this.windup === 'crouch' ? 3 : 0;
    if (!(this.flash > 0 && this.flash % 2)) {
      const frame = this.stun > 0 ? 'baron_stun' : crouch ? 'baron_crouch' : this.windup ? 'baron_throw' : this.shielded ? 'baron_shield'
        : !this.onGround ? 'baron_walk_1' : Math.abs(this.vx) > 0.1 ? anim('baron_walk', this.t) : anim('baron', this.t);
      drawSprite(ctx, frame, this.cx, this.bottom + 1 + crouch + (this.stun > 0 ? 1 : 0), flip, 2);
      if (this.windup === 'coal' || this.windup === 'ticket') {
        // The next throw, held up over his hat.
        const hx = Math.round(this.cx + this.face * 6), hy = top - 4 + ((game.frame >> 3) % 2);
        if (this.windup === 'coal') drawSprite(ctx, anim('coal', game.frame), hx, hy + 3.5);
        else drawSprite(ctx, 'ticket', hx, hy + 4);
      }
      if (crouch && (game.frame >> 2) % 2) { ctx.fillStyle = '#9a9a9a'; ctx.fillRect(Math.round(this.x) - 2, Math.round(this.bottom) - 1, 3, 1); ctx.fillRect(Math.round(this.x + this.w) - 1, Math.round(this.bottom) - 1, 3, 1); }
      if (this.shielded) {
        const sx = this.face > 0 ? Math.round(this.x + this.w - 2) : Math.round(this.x - 6);
        drawSprite(ctx, anim('coal_shield', game.frame), sx + 4, top + 31 * k, this.face < 0);
      }
    }
    if (this.glinting && game.state.has('goggles')) {
      // The monocle sits on his far eye, 20.5 x 12.5 units into the 32-unit art.
      const mx = Math.round(left + (flip ? 32 - 20.5 : 20.5) * k), my = Math.round(top + 12.5 * k);
      const s = 2 + ((game.frame >> 2) % 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx - s, my, s * 2 + 1, 1); ctx.fillRect(mx, my - s, 1, s * 2 + 1);
      ctx.fillStyle = '#ffd447'; ctx.fillRect(mx - 1, my - 1, 3, 3);
    }
    if (this.stun > 0) {
      for (let k = 0; k < 3; k++) {
        const a = game.frame / 10 + (k * Math.PI * 2) / 3;
        ctx.fillStyle = k % 2 ? '#ffd447' : '#ffffff';
        ctx.fillRect(Math.round(this.cx + Math.cos(a) * 12), Math.round(top - 2 + Math.sin(a) * 3), 2, 2);
      }
    }
    if (this.awake) {
      const w = 48, x = Math.round(this.cx - w / 2), y = top - 8;
      ctx.fillStyle = '#1a1220'; ctx.fillRect(x - 1, y - 1, w + 2, 5);
      ctx.fillStyle = this.phase === 3 ? '#ff4fd8' : this.phase === 2 ? '#ff8a1f' : '#c43cff';
      ctx.fillRect(x, y, Math.max(0, Math.round((w * this.hp) / this.maxHp)), 3);
      ctx.fillStyle = '#f4f8ff';
      ctx.fillRect(x + Math.round((w * Baron.P2_AT) / this.maxHp), y, 1, 3); ctx.fillRect(x + Math.round((w * Baron.P3_AT) / this.maxHp), y, 1, 3);
    }
  }
}

/** Arcing lump of coal. Bat it away with the hammer or cocoa; don't head it. */
export class CoalLump extends Entity {
  kind = 'coal';
  hostile = true;
  layer = 3;
  constructor(x: number, y: number, vx: number, vy: number) { super(x - 3, y - 3); this.w = 6; this.h = 6; this.vx = vx; this.vy = vy; }
  update(game: Game): void {
    this.t++;
    if (game.freeze > 0) return;
    this.vy += COAL_G; this.x += this.vx; this.y += this.vy;
    if (game.level.isSolidTile(Math.floor(this.cx / TILE), Math.floor((this.y + this.h) / TILE)) || this.y > game.level.heightPx || this.t > 240) {
      game.burst(this.cx, this.cy, '#ff6a00', 6, 1.2);
      game.burst(this.cx, this.cy, '#3b3b4a', 4, 1);
      this.dead = true;
    }
  }
  onTouch(): void { this.dead = true; }
  damage(game: Game, src: DamageSource): boolean {
    if (src === 'stomp') return false;
    this.dead = true;
    game.burst(this.cx, this.cy, '#ff6a00', 8, 1.5);
    return true;
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    drawSprite(ctx, anim('coal', game.frame), this.cx, this.cy + 3.5, this.vx < 0);
  }
}

/** Ticket bomb: lands, then counts down 5 s. Touch it to close it, or it hatches a Glitch Bug. */
export class TicketBomb extends Entity {
  kind = 'ticketbomb';
  layer = 2;
  fuse = 300;
  landed = false;
  constructor(x: number, y: number, vx: number) { super(x - 6, y); this.w = 12; this.h = 10; this.vx = vx; this.vy = -4.4; }
  update(game: Game): void {
    this.t++;
    if (game.freeze > 0) return;
    if (!this.landed) {
      this.vy = Math.min(5, this.vy + 0.14);
      const r = moveBody(this, game.level);
      const minX = ARENA.x0 * TILE, maxX = (ARENA.x1 + 1) * TILE - this.w;
      this.x = Math.max(minX, Math.min(maxX, this.x));
      if (r.landed) { this.landed = true; this.vx = 0; }
      if (this.y > game.level.heightPx) this.dead = true;
      return;
    }
    if (--this.fuse <= 0) {
      this.dead = true;
      game.sfx('error');
      game.burst(this.cx, this.cy, '#ff4fd8', 14, 1.6);
      const bug = createEntity('u', this.x - 2, this.bottom - 14, game.level);
      if (bug) game.spawn(bug);
      game.toast('A ticket timed out and hatched a Glitch Bug!', 120);
    }
  }
  onTouch(game: Game): void {
    if (this.dead) return;
    this.dead = true;
    game.state.addScore(200);
    game.state.addDust(1);
    game.sfx('dust');
    game.burst(this.cx, this.cy, '#4fa3ff', 12);
    game.toast('Ticket closed!', 50);
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const urgent = this.landed && this.fuse < 90;
    if (urgent && (game.frame >> 2) % 2) { ctx.fillStyle = '#ff4fd8'; ctx.fillRect(Math.round(this.x) - 1, Math.round(this.y) - 1, this.w + 2, this.h + 2); }
    drawSprite(ctx, 'ticket', this.cx, this.bottom + 1);
    if (this.landed) {
      const x = Math.round(this.x), y = Math.round(above(this, 5));
      ctx.fillStyle = '#1a1220'; ctx.fillRect(x - 1, y - 1, 14, 4);
      ctx.fillStyle = this.fuse < 90 ? '#d8283c' : '#4fa3ff'; ctx.fillRect(x, y, Math.ceil((12 * this.fuse) / 300), 2);
    }
  }
}

/** What's left of the Baron after the fight: sitting down, a bit dizzy, waiting for earmuffs. */
class DefeatedBaron extends Entity {
  kind = 'baron-defeated';
  layer = 0;
  constructor(x: number, y: number, face: number) { super(x, y); this.w = 24; this.h = 28; this.face = face; }
  update(game: Game): void { this.t++; this.vy = Math.min(6, this.vy + 0.32); moveBody(this, game.level); }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    drawSprite(ctx, 'baron_sit', this.cx, this.bottom + 5, this.face < 0, 2);
    const top = Math.round(this.bottom - 27);
    for (let k = 0; k < 2; k++) {
      const a = game.frame / 14 + k * Math.PI;
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(Math.round(this.cx + Math.cos(a) * 9), Math.round(top + Math.sin(a) * 2), 2, 2);
    }
  }
}
