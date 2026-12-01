// Pip: movement physics, ladders, springs, ice, tools.
import { Entity } from './entity';
import { input } from '../engine/input';
import { moveBody, touchesTile, GRAVITY, MAX_FALL } from '../engine/physics';
import { TILE, tileDef } from '../world/tiles';
import { zapperOn } from '../world/level';
import { drawSprite, sprite } from '../engine/sprites';
import type { Game } from '../game/game';
import { updateGadgets } from '../game/gadgets';

// Tuned for a crisp, classic 2D feel: near-instant start/stop on normal ground,
// slippery only on ice. Top speed ~108 px/s (6.7 tiles/s), jump ~3.2 tiles high.
const RUN_MAX = 1.8;
const ACCEL_GROUND = 0.6;
const ACCEL_ICE = 0.05;
const ACCEL_AIR = 0.3;
const FRICTION_GROUND = 0.9;
const FRICTION_ICE = 0.02;
const JUMP_V = -5.6;
const DOUBLE_JUMP_V = -5.0;
const SPRING_V = -8.3;
const CLIMB_V = 1.4;
const COYOTE = 6;
const BUFFER = 6;

export interface Platform { x: number; y: number; w: number; dx: number; platform: true }

export class Player extends Entity {
  w = 10; h = 14;
  coyote = 0;
  jumpBuf = 0;
  airJumps = 0;
  climbing = false;
  swing = 0;
  private swingHits = new Set<Entity>();
  torchCd = 0;
  onIce = false;
  lastSafe = { x: 0, y: 0 };
  hazardCd = 0;
  standingOn: Platform | null = null;
  private stride = 0;
  /** Frames during which a spring launch ignores the short-hop cut. */
  private springBoost = 0;

  constructor(x: number, y: number) { super(x, y); this.lastSafe = { x, y }; }

  update(game: Game): void {
    this.t++;
    const lv = game.level;
    const st = game.state;
    if (this.invuln > 0) this.invuln--;
    if (this.torchCd > 0) this.torchCd--;
    if (this.hazardCd > 0) this.hazardCd--;

    const left = input.held('left'), right = input.held('right');
    const onLadder = touchesTile(this, lv, ch => ch === 'L', 3);
    // A ladder whose top is right under Pip's feet (climbing down from the ground above it).
    const ladderBelow = lv.tile(Math.floor(this.cx / TILE), Math.floor((this.bottom + 1) / TILE)) === 'L';

    // Ladders
    const wantUp = input.held('up') && onLadder;
    const wantDown = input.held('down') && (onLadder || ladderBelow);
    if (!this.climbing && (wantUp || wantDown)) {
      this.climbing = true;
      this.x = Math.floor(this.cx / TILE) * TILE + (TILE - this.w) / 2;
      this.vx = 0;
    }
    if (this.climbing && !onLadder && !ladderBelow) this.climbing = false;

    if (input.pressed('jump')) this.jumpBuf = BUFFER; else if (this.jumpBuf > 0) this.jumpBuf--;

    if (this.climbing) {
      this.vy = input.held('up') ? -CLIMB_V : input.held('down') ? CLIMB_V : 0;
      this.vx = left ? -1 : right ? 1 : 0;
      if (this.jumpBuf > 0 && (left || right || !input.held('up'))) {
        this.climbing = false; this.vy = JUMP_V * 0.85; this.jumpBuf = 0; game.sfx('jump');
      }
    } else {
      const accel = this.onGround ? (this.onIce ? ACCEL_ICE : ACCEL_GROUND) : ACCEL_AIR;
      const fric = this.onGround ? (this.onIce ? FRICTION_ICE : FRICTION_GROUND) : 0.04;
      if (left && !right) { this.vx -= accel; this.face = -1; }
      else if (right && !left) { this.vx += accel; this.face = 1; }
      else if (Math.abs(this.vx) <= fric) this.vx = 0;
      else this.vx -= Math.sign(this.vx) * fric;
      this.vx = Math.max(-RUN_MAX, Math.min(RUN_MAX, this.vx));

      // Jumping
      if (this.onGround) { this.coyote = COYOTE; this.airJumps = st.has('boots') ? 1 : 0; }
      else if (this.coyote > 0) this.coyote--;
      if (this.jumpBuf > 0) {
        const dropThrough = input.held('down') && this.onGround && this.groundIsOneWay(game);
        if (dropThrough) { this.y += 2; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; }
        else if (this.coyote > 0) { this.vy = JUMP_V; this.coyote = 0; this.jumpBuf = 0; game.sfx('jump'); }
        else if (this.airJumps > 0) {
          this.vy = DOUBLE_JUMP_V; this.airJumps--; this.jumpBuf = 0; game.sfx('jingle');
          game.burst(this.cx, this.bottom, '#ffd447', 6, 1.2);
        }
      }
      if (this.springBoost > 0) this.springBoost--;
      else if (!input.held('jump') && this.vy < -2.2) this.vy = -2.2;
      this.vy = Math.min(MAX_FALL, this.vy + GRAVITY);
      // Wind / steam lifts
      if (touchesTile(this, lv, ch => ch === 'w', 2)) this.vy = Math.max(-3.4, this.vy - 0.75);
    }

    // Carried by a moving platform
    if (this.standingOn) { this.x += this.standingOn.dx; }

    const res = moveBody(this, lv, { forPlayer: true, dropThrough: this.climbing });
    if (this.onGround || res.landed) this.stride += Math.abs(this.vx); else this.stride = 0;
    this.onIce = res.landed && tileDef(res.groundTile).ice === true;
    this.standingOn = null;
    if (!this.climbing && this.vy >= 0) this.landOnPlatforms(game);

    if (res.landed) {
      const d = tileDef(res.groundTile);
      if (d.spring) { this.vy = SPRING_V; this.onGround = false; this.springBoost = 40; game.sfx('spring'); }
      if (d.crumble) lv.touchCrumble(res.groundTx, res.groundTy);
      if (!d.crumble && !d.spring && !this.touchingHazard(game)) {
        // Remember a safe spot to return to after spikes or water.
        const solidUnder = lv.isSolidTile(Math.floor(this.x / TILE), res.groundTy, true) && lv.isSolidTile(Math.floor((this.x + this.w - 1) / TILE), res.groundTy, true);
        if (solidUnder) this.lastSafe = { x: this.x, y: this.y };
      }
    }

    // Hazards: spikes, water, zappers
    if (this.hazardCd === 0 && this.touchingHazard(game)) {
      this.hazardCd = 30;
      game.hurtPlayer(1);
      if (game.state.hearts > 0 && game.scene === 'play') { this.x = this.lastSafe.x; this.y = this.lastSafe.y; this.vx = this.vy = 0; }
    }
    if (this.y > lv.heightPx + 32) { game.hurtPlayer(1); this.x = this.lastSafe.x; this.y = this.lastSafe.y; this.vx = this.vy = 0; }

    this.updateTools(game);

    // Use / talk
    if (input.pressed('use')) {
      const target = this.useTarget(game);
      if (target) target.onUse!(game);
    }
  }

  /** The entity E would interact with right now (NPC, store, sign, chest, terminal...). */
  useTarget(game: Game): Entity | undefined {
    const reach = { x: this.x - 6, y: this.y - 4, w: this.w + 12, h: this.h + 8 };
    return game.entities.find(e => !e.dead && e.onUse && e.useLabel !== '' && e.overlaps(reach));
  }

  private groundIsOneWay(game: Game): boolean {
    const ty = Math.floor((this.bottom + 1) / TILE);
    const a = game.level.tile(Math.floor(this.x / TILE), ty), b = game.level.tile(Math.floor((this.x + this.w - 1) / TILE), ty);
    return !!(tileDef(a).oneWay || tileDef(b).oneWay);
  }

  private touchingHazard(game: Game): boolean {
    return touchesTile(this, game.level, (ch, tx) => {
      if (ch === '^' || ch === 'W') return true;
      if (ch === 'e') return zapperOn(game.frame, tx);
      return false;
    }, 3);
  }

  private landOnPlatforms(game: Game): void {
    for (const e of game.entities) {
      const p = e as unknown as Platform;
      if (!p.platform) continue;
      const feet = this.bottom;
      if (this.x + this.w > p.x && this.x < p.x + p.w && feet >= p.y && feet <= p.y + 6 && this.vy >= 0) {
        this.y = p.y - this.h; this.vy = 0; this.onGround = true; this.standingOn = p;
        this.coyote = COYOTE;
        break;
      }
    }
  }

  private updateTools(game: Game): void {
    const st = game.state;
    const lv = game.level;
    // Hammer (or swatter upgrade)
    if (input.pressed('hammer') && st.has('hammer') && this.swing === 0) { this.swing = 16; this.swingHits.clear(); game.sfx('hit'); }
    if (this.swing > 0) {
      this.swing--;
      if (this.swing >= 6) {
        const reach = st.has('swatter') ? 18 : 13;
        const down = input.held('down') && this.onGround;
        const box = down
          ? { x: this.x - 2, y: this.bottom - 2, w: this.w + 4, h: 10 }
          : { x: this.face > 0 ? this.x + this.w : this.x - reach, y: this.y - 2, w: reach, h: this.h + 2 };
        // Break cracked bricks (and old modules with the wrench)
        if (this.swing === 12) {
          for (let ty = Math.floor(box.y / TILE); ty <= Math.floor((box.y + box.h - 1) / TILE); ty++)
            for (let tx = Math.floor(box.x / TILE); tx <= Math.floor((box.x + box.w - 1) / TILE); tx++) {
              const ch = lv.tile(tx, ty);
              if (ch === 'C' || (ch === 'D' && st.has('wrench') && lv.id !== '2')) { // level 2: modules take a 3 s hold-E update (src/levels/l2/modules.ts)
                lv.setTile(tx, ty, '.');
                game.sfx('break');
                game.burst(tx * TILE + 8, ty * TILE + 8, ch === 'C' ? '#e2445a' : '#9a9a9a', 10);
                game.burst(tx * TILE + 8, ty * TILE + 8, '#f4f8ff', 6);
                if (ch === 'D') game.toast('Module updated to v11!');
              }
            }
        }
        for (const e of game.entities) {
          if (e.dead || !e.damage || this.swingHits.has(e)) continue;
          if (e.overlaps(box)) {
            this.swingHits.add(e);
            if (e.damage(game, st.has('swatter') ? 'swatter' : 'hammer', 1)) game.burst(e.cx, e.cy, '#ffffff', 6);
            else game.toast('Bonk! That did nothing.', 60);
          }
        }
      }
    }
    // Cocoa torch
    if (input.pressed('torch') && st.has('torch') && this.torchCd === 0) {
      const live = game.entities.filter(e => (e as { kind?: string }).kind === 'cocoa').length;
      if (live < 2) { game.spawn(new Cocoa(this.face > 0 ? this.x + this.w : this.x - 6, this.y + 3, this.face)); this.torchCd = 22; game.sfx('melt'); }
    }
    // Gadgets (V, Shift cycles; sled is Down + jump on ice): see game/gadgets.ts
    updateGadgets(game, this);
  }

  /** Called when overlapping a hostile entity. Stomp or get hurt. */
  touchHostile(game: Game, e: Entity): void {
    const stompable = e.damage && this.vy > 0.5 && this.bottom - e.y < 8;
    if (stompable && e.damage!(game, 'stomp', 1)) {
      this.vy = input.held('jump') ? -6.2 : -4.2;
      game.burst(this.cx, this.bottom, '#ffffff', 6);
      return;
    }
    game.hurtPlayer(1, e.cx);
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (this.invuln > 0 && (this.invuln >> 2) % 2 === 0) return;
    let name = 'pip';
    if (this.climbing) name = 'pip_climb';
    else if (!this.onGround) name = 'pip_jump';
    else if (Math.abs(this.vx) > 0.3) name = Math.floor(this.stride / 6) % 2 ? 'pip_run1' : 'pip_run2';
    drawSprite(ctx, name, this.cx, this.bottom + 1, this.face < 0);
    if (this.swing > 0) {
      const img = sprite('hammer');
      const a = (this.swing / 16) * Math.PI * 0.9 - 0.4;
      ctx.save();
      ctx.translate(this.cx + this.face * 3, this.y + 7);
      ctx.scale(this.face, 1);
      ctx.rotate(-a + Math.PI / 2);
      ctx.drawImage(img, -2, -img.height);
      ctx.restore();
    }
    if (game.state.has('goggles')) { ctx.fillStyle = '#7fd3ff'; ctx.fillRect(Math.round(this.cx) - 2 + this.face, Math.round(this.y) + 5, 4, 1); }
  }
}

/** Cocoa blob from the torch: melts ice blocks, hurts things that fear heat. */
export class Cocoa extends Entity {
  kind = 'cocoa';
  w = 6; h = 6; layer = 3;
  constructor(x: number, y: number, dir: number) { super(x, y); this.vx = dir * 3.6; this.vy = -1.1; }
  update(game: Game): void {
    this.t++;
    this.vy += 0.12;
    this.x += this.vx; this.y += this.vy;
    const lv = game.level;
    const tx = Math.floor(this.cx / TILE), ty = Math.floor(this.cy / TILE);
    const ch = lv.tile(tx, ty);
    if (ch === 'I') {
      lv.setTile(tx, ty, '.');
      game.sfx('melt'); game.burst(tx * TILE + 8, ty * TILE + 8, '#bfefff', 14, 1.5);
      this.dead = true; return;
    }
    if (lv.isSolidTile(tx, ty) || this.t > 90) { game.burst(this.cx, this.cy, '#8a5a35', 6, 1); this.dead = true; return; }
    for (const e of game.entities) {
      if (e === this || e.dead || !e.damage || !e.overlaps(this)) continue;
      if (e.damage(game, 'torch', 1)) game.burst(e.cx, e.cy, '#ff8a1f', 8);
      this.dead = true; return;
    }
  }
  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#8a5a35'; ctx.fillRect(Math.round(this.x), Math.round(this.y) + 1, 6, 4);
    ctx.fillStyle = '#ff8a1f'; ctx.fillRect(Math.round(this.x) + 1, Math.round(this.y), 4, 2);
    ctx.fillStyle = '#f4f8ff'; ctx.fillRect(Math.round(this.x) + 1, Math.round(this.y) + 2, 1, 1);
  }
}
