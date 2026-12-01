// Pip: movement physics, ladders, springs, ice, combat, tools.
// Movement and combat tunables live in engine/feel.ts (Celeste-style feel).
import { Entity } from './entity';
import { input } from '../engine/input';
import { moveBody, touchesTile, type TileWorld } from '../engine/physics';
import * as F from '../engine/feel';
import { TILE, tileDef } from '../world/tiles';
import { zapperOn } from '../world/level';
import { drawSprite, sprite, spriteHd, hasHdSprite, SPR, anim } from '../engine/sprites';
import { CHAR_DETAIL } from '../sprites/index';
import type { Game } from '../game/game';
import { updateGadgets } from '../game/gadgets';

export interface Platform { x: number; y: number; w: number; dx: number; platform: true }

const approach = (v: number, target: number, step: number) => v < target ? Math.min(target, v + step) : Math.max(target, v - step);
/** Is a sprite frame available (HD from the sprites session, or 1x pixel data)? */
const hasFrame = (name: string) => hasHdSprite(name) || name in SPR;
const snap = (v: number) => Math.round(v * 2) / 2;

export class Player extends Entity {
  w = 10; h = 14;
  coyote = 0;
  jumpBuf = 0;
  airJumps = 0;
  climbing = false;
  /** Frames left in the hammer swing (counts down from SWING_FRAMES). */
  swing = 0;
  private swingQueued = false;
  private swingDown = false;
  private swingHits = new Set<Entity>();
  private lungeT = 0;
  torchCd = 0;
  onIce = false;
  lastSafe = { x: 0, y: 0 };
  hazardCd = 0;
  standingOn: Platform | null = null;
  private stride = 0;
  /** Frames during which a spring launch ignores the short-hop cut. */
  private springBoost = 0;
  /** Releasing jump will cut the rise (armed by jumps and held stomps). */
  private jumpCutArmed = false;
  /** Frames of reduced control after being hurt (knockback). */
  hurtT = 0;
  /** Sprite squash/stretch (1 = normal). */
  sx = 1; sy = 1;
  /** Frames since landing (for the landing pose). */
  landT = 99;
  /** vy before this frame's collision (stomp checks use it). */
  private fallVy = 0;
  /** Highest point (smallest y) since leaving the ground. */
  private apexY = 0;
  private grounded = false;
  private dustCd = 0;
  private stompGrace = 0;
  private lastStomped: Entity | null = null;
  /** Turning around on the ground (for the skid pose). */
  private skidding = false;
  /** Frames before Pip may grab a ladder again after jumping off one (no grab-jump-grab stutter). */
  private ladderCd = 0;

  constructor(x: number, y: number) { super(x, y); this.lastSafe = { x, y }; this.apexY = y; }

  update(game: Game): void {
    this.t++;
    const lv = game.level;
    if (this.invuln > 0) this.invuln--;
    if (this.torchCd > 0) this.torchCd--;
    if (this.hazardCd > 0) this.hazardCd--;
    if (this.hurtT > 0) this.hurtT--;
    if (this.dustCd > 0) this.dustCd--;
    if (this.stompGrace > 0) this.stompGrace--;
    if (this.landT < 99) this.landT++;

    this.move(game, lv);

    // Hazards: spikes, water, zappers
    if (this.hazardCd === 0 && this.touchingHazard(game)) {
      this.hazardCd = 30;
      game.hurtPlayer(1);
      if (game.state.hearts > 0 && game.scene === 'play') { this.x = this.lastSafe.x; this.y = this.lastSafe.y; this.vx = this.vy = 0; }
    }
    if (this.y > lv.heightPx + 32) { game.hurtPlayer(1); this.x = this.lastSafe.x; this.y = this.lastSafe.y; this.vx = this.vy = 0; }

    this.updateCombat(game);
    this.updateTools(game);

    // Use / talk
    if (input.pressed('use')) {
      const target = this.useTarget(game);
      if (target) target.onUse!(game);
    }
  }

  /** Movement for one frame: ladders, running, jumping, gravity, collisions, springs. */
  private move(game: Game, lv: Game['level']): void {
    const st = game.state;
    const left = input.held('left'), right = input.held('right');
    const dir = left && !right ? -1 : right && !left ? 1 : 0;
    // A ladder cell, or a plank laid over the top of a ladder (the plank belongs to the climb).
    const ladderAt = (tx: number, ty: number) => lv.tile(tx, ty) === 'L' || (!!tileDef(lv.tile(tx, ty)).oneWay && lv.tile(tx, ty + 1) === 'L');
    const onLadder = touchesTile(this, lv, (_ch, tx, ty) => ladderAt(tx, ty), 3);
    // A ladder (or the plank over one) right under Pip's feet: climbing down from above.
    const ladderBelow = ladderAt(Math.floor(this.cx / TILE), Math.floor((this.bottom + 1) / TILE));
    if (this.ladderCd > 0) this.ladderCd--;

    // Ladders. While rising from a jump Pip only grabs once he stops going up fast, and never
    // straight after jumping off one, so a held Up can't make him re-grab and re-jump every frame.
    const canGrab = this.hurtT === 0 && this.ladderCd === 0 && (this.onGround || this.vy > -1.5);
    const wantUp = input.held('up') && onLadder;
    const wantDown = input.held('down') && (onLadder || ladderBelow);
    if (!this.climbing && canGrab && (wantUp || wantDown)) {
      this.climbing = true;
      this.vx = 0;
      // A jump pressed before the grab shouldn't fling Pip straight back off.
      this.jumpBuf = 0;
      this.jumpCutArmed = false;
    }
    if (this.climbing && !onLadder && !ladderBelow) {
      this.climbing = false;
      // Climbed out of the top: step up onto the plank or floor at the ladder's head.
      if (this.vy < 0) {
        const row = Math.floor((this.bottom - 0.01) / TILE), top = row * TILE, tx = Math.floor(this.cx / TILE);
        const t = tileDef(lv.tile(tx, row));
        if ((t.oneWay || t.solid) && this.bottom - top <= 8) { this.y = top - this.h; this.vy = 0; this.onGround = true; }
      }
    }

    if (input.pressed('jump')) this.jumpBuf = F.JUMP_BUFFER; else if (this.jumpBuf > 0) this.jumpBuf--;

    if (this.climbing) {
      this.vy = input.held('up') ? -F.CLIMB_V : input.held('down') ? F.CLIMB_V : 0;
      // Slide onto the ladder's centre over a few frames (no snap), unless steering off it.
      const centre = Math.floor(this.cx / TILE) * TILE + (TILE - this.w) / 2;
      this.vx = dir !== 0 ? dir : Math.max(-1.5, Math.min(1.5, centre - this.x));
      if (this.jumpBuf > 0 && (dir !== 0 || !input.held('up'))) {
        this.climbing = false; this.jumpBuf = 0; this.ladderCd = 14;
        this.launch(game, F.JUMP_V * F.LADDER_JUMP_MULT, F.STRETCH_JUMP);
        game.sfx('jump');
      }
    } else {
      this.runControl(game, dir);

      // Jumping
      if (this.onGround) { this.coyote = F.COYOTE; this.airJumps = st.has('boots') ? 1 : 0; }
      else if (this.coyote > 0) this.coyote--;
      if (this.jumpBuf > 0) {
        const dropThrough = input.held('down') && this.onGround && this.groundIsOneWay(game);
        if (dropThrough) { this.y += 2; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; }
        else if (this.coyote > 0) {
          this.coyote = 0; this.jumpBuf = 0;
          this.launch(game, F.JUMP_V, F.STRETCH_JUMP);
          game.dust(this.cx, this.bottom, 0, 5);
          game.sfx('jump');
        } else if (this.airJumps > 0) {
          this.airJumps--; this.jumpBuf = 0;
          this.launch(game, F.DOUBLE_JUMP_V, F.STRETCH_DOUBLE);
          game.sfx('jingle');
          game.burst(this.cx, this.bottom, '#ffd447', 6, 1.2);
        }
      }
      this.gravity(lv);
    }

    // Carried by a moving platform
    if (this.standingOn) { this.x += this.standingOn.dx; }

    this.fallVy = this.vy;
    const res = moveBody(this, lv, {
      forPlayer: true,
      dropThrough: this.climbing,
      corner: this.climbing ? undefined : { ceiling: F.CORNER_CEILING, ledge: F.CORNER_LEDGE, ledgeMaxVy: F.CORNER_LEDGE_MAX_VY }
    });
    if (this.onGround || res.landed) this.stride += Math.abs(this.vx); else this.stride = 0;
    this.onIce = res.landed && tileDef(res.groundTile).ice === true;
    this.standingOn = null;
    if (!this.climbing && this.vy >= 0) this.landOnPlatforms(game);

    // Landing feel: squash, dust, a little shake after a long fall.
    const nowGrounded = this.onGround || this.climbing;
    if (!nowGrounded) this.apexY = Math.min(this.apexY, this.y);
    if (nowGrounded && !this.grounded && !this.climbing) this.onLand(game);
    if (nowGrounded) this.apexY = this.y;
    this.grounded = nowGrounded;

    if (res.landed) {
      const d = tileDef(res.groundTile);
      if (d.spring) {
        this.vy = -F.SPRING_V; this.onGround = false; this.grounded = false; this.springBoost = F.SPRING_NO_CUT;
        this.jumpCutArmed = false;
        this.sx = 0.7; this.sy = 1.35;
        game.sfx('spring');
      }
      if (d.crumble) lv.touchCrumble(res.groundTx, res.groundTy);
      if (!d.crumble && !d.spring && !this.touchingHazard(game)) {
        // Remember a safe spot to return to after spikes or water.
        const solidUnder = lv.isSolidTile(Math.floor(this.x / TILE), res.groundTy, true) && lv.isSolidTile(Math.floor((this.x + this.w - 1) / TILE), res.groundTy, true);
        if (solidUnder) this.lastSafe = { x: this.x, y: this.y };
      }
    }

    this.sx = approach(this.sx, 1, F.SQUASH_RETURN);
    this.sy = approach(this.sy, 1, F.SQUASH_RETURN);
  }

  /** Horizontal control: quick start, quicker stop, snappy turns, slippery ice, no hard clamp on overspeed. */
  private runControl(game: Game, dir: number): void {
    const ground = this.onGround;
    let accel: number, decel: number, turn: number;
    if (ground && this.onIce) { accel = F.ICE_ACCEL; decel = F.ICE_DECEL; turn = F.ICE_ACCEL; }
    else if (ground) { accel = F.RUN_ACCEL; decel = F.RUN_DECEL; turn = F.RUN_DECEL; }
    else { accel = F.RUN_ACCEL * F.AIR_MULT; decel = F.RUN_DECEL * F.AIR_MULT; turn = F.AIR_TURN; }
    if (this.hurtT > 0) {
      // Knocked back: barely steerable, and the knockback isn't braked in the air.
      accel *= F.HURT_CONTROL; turn *= F.HURT_CONTROL; decel = ground ? decel * 0.5 : 0;
    }
    const before = this.vx;
    this.skidding = false;
    if (dir !== 0) {
      if (this.hurtT === 0) this.face = dir;
      if (Math.abs(this.vx) > F.RUN_MAX && Math.sign(this.vx) === dir) this.vx = approach(this.vx, dir * F.RUN_MAX, F.OVERSPEED_DECEL);
      else if (this.vx * dir < 0) { this.vx = approach(this.vx, dir * F.RUN_MAX, turn); this.skidding = ground && Math.abs(before) > 0.8; }
      else this.vx = approach(this.vx, dir * F.RUN_MAX, accel);
    } else if (Math.abs(this.vx) > F.RUN_MAX) {
      this.vx = approach(this.vx, 0, Math.max(F.OVERSPEED_DECEL, ground ? decel : 0));
    } else this.vx = approach(this.vx, 0, decel);
    if (this.lungeT > 0) {
      this.lungeT--;
      if (ground && this.hurtT === 0 && this.vx * this.face < F.SWING_LUNGE) this.vx = this.face * F.SWING_LUNGE;
    }

    // Dust: kicking off from a standstill and skidding into a turn.
    if (ground && dir !== 0 && this.hurtT === 0 && this.dustCd === 0 && !this.onIce) {
      if (Math.abs(before) < 0.3) { game.dust(this.cx - dir * 3, this.bottom, -dir, 3); this.dustCd = 10; }
      else if (before * dir < -1) { game.dust(this.cx + dir * 3, this.bottom, -dir, 4); this.dustCd = 8; }
    }
  }

  /** Gravity with Celeste's apex hang, variable jump cut, max fall / fast fall, and lifts. */
  private gravity(lv: TileWorld): void {
    const held = input.held('jump');
    if (this.springBoost > 0) this.springBoost--;
    if (this.vy >= 0) this.jumpCutArmed = false;
    if (this.jumpCutArmed && !held && this.springBoost === 0) { this.vy *= F.JUMP_CUT; this.jumpCutArmed = false; }
    let g = this.vy < 0 ? F.GRAVITY_UP : F.GRAVITY_FALL;
    if (held && Math.abs(this.vy) < F.APEX_THRESHOLD) g = F.GRAVITY_UP * F.APEX_GRAVITY_MULT;
    const maxFall = input.held('down') && this.vy > 0 ? F.FAST_FALL : F.MAX_FALL;
    this.vy = this.vy < maxFall ? Math.min(maxFall, this.vy + g) : approach(this.vy, maxFall, g);
    // Wind / steam lifts: a steady push up, capped, with no jump cut fighting it.
    if (touchesTile(this, lv, ch => ch === 'w', 2)) {
      this.vy = Math.max(-F.LIFT_MAX_RISE, this.vy - F.LIFT_ACCEL);
      this.jumpCutArmed = false;
    }
    // The top of the level is a soft ceiling: lifts and springs can't carry Pip off-screen.
    if (this.y < 2 && this.vy < 0) { this.y = Math.max(this.y, 0); this.vy = Math.max(this.vy, -0.5); }
  }

  /** Start a jump (ground, double, ladder) or a held-stomp bounce. */
  private launch(game: Game, v: number, stretch: { x: number; y: number }): void {
    this.vy = -v;
    this.onGround = false;
    this.grounded = false;
    this.jumpCutArmed = true;
    this.springBoost = 0;
    this.sx = stretch.x; this.sy = stretch.y;
    this.landT = 99;
    void game;
  }

  private onLand(game: Game): void {
    const v = this.fallVy;
    const fall = this.y - this.apexY;
    this.landT = 0;
    if (v > F.LAND_DUST_VY) {
      const k = Math.min(1, (v - F.LAND_DUST_VY) / (F.MAX_FALL - F.LAND_DUST_VY));
      const sq = 0.12 + (F.SQUASH_LAND_MAX - 0.12) * k;
      this.sx = 1 + sq; this.sy = 1 - sq;
      game.dust(this.cx, this.bottom, 0, 3 + Math.round(k * 4));
    }
    if (fall > F.BIG_FALL) game.shake = Math.max(game.shake, F.BIG_FALL_SHAKE);
  }

  /** Called by game.hurtPlayer(): knockback arc away from the source and a short loss of control. */
  knockback(fromX?: number): void {
    const away = fromX !== undefined ? (this.cx < fromX ? -1 : 1) : -this.face;
    this.vx = away * F.HURT_KNOCK_VX;
    this.vy = F.HURT_KNOCK_VY;
    this.onGround = false;
    this.climbing = false;
    this.jumpCutArmed = false;
    this.hurtT = F.HURT_STUN;
    this.face = -away;
    this.sx = 0.8; this.sy = 1.2;
  }

  /** During hit-stop the game doesn't update, but presses shouldn't be lost. */
  bufferInput(): void {
    if (input.pressed('jump')) this.jumpBuf = F.JUMP_BUFFER;
    if (input.pressed('hammer')) this.swingQueued = true;
  }

  /** The entity E would interact with right now (NPC, store, sign, chest, terminal...). */
  useTarget(game: Game): Entity | undefined {
    const reach = { x: this.x - 6, y: this.y - 4, w: this.w + 12, h: this.h + 8 };
    // The nearest usable thing wins (a crate beside a terminal, an NPC beside a sign).
    let best: Entity | undefined, bestD = Infinity;
    for (const e of game.entities) {
      if (e.dead || !e.onUse || e.useLabel === '' || !e.overlaps(reach)) continue;
      let d = Math.abs(e.cx - this.cx) + Math.abs(e.cy - this.cy) * 0.5;
      // A crate Pip is touching side-on wins (pulling it is the only thing E can mean there).
      const touching = Math.abs(e.bottom - this.bottom) < 2 && (Math.abs(e.x - (this.x + this.w)) < 2 || Math.abs(this.x - (e.x + e.w)) < 2);
      if ((e as { kind?: string }).kind === 'crate' && touching) d -= 1000;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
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
        this.coyote = F.COYOTE;
        break;
      }
    }
  }

  // ---------------- combat ----------------

  private startSwing(game: Game): void {
    this.swing = F.SWING_FRAMES;
    this.swingQueued = false;
    this.swingHits.clear();
    this.swingDown = input.held('down') && this.onGround;
    // Small forward lunge on the ground (not when pulling back or smashing down).
    const back = (this.face > 0 && input.held('left')) || (this.face < 0 && input.held('right'));
    if (this.onGround && !this.swingDown && !back && !this.climbing) this.lungeT = F.SWING_LUNGE_FRAMES;
    game.sfx('hammer');
  }

  /** Hammer (or swatter upgrade): no wind-up, short active window, hit-stop on contact. */
  private updateCombat(game: Game): void {
    const st = game.state;
    const lv = game.level;
    if (!st.has('hammer')) return;
    if (input.pressed('hammer')) {
      if (this.swing === 0) this.startSwing(game);
      else if (this.swing <= F.SWING_QUEUE) this.swingQueued = true;
    } else if (this.swing === 0 && this.swingQueued) this.startSwing(game);
    if (this.swing === 0) return;
    this.swing--;
    const age = F.SWING_FRAMES - this.swing; // 1 on the first frame
    if (this.swing === 0 && this.swingQueued) this.startSwing(game);
    if (age > F.SWING_ACTIVE) return;
    const box = this.hammerBox(st.has('swatter'));
    // Break cracked bricks (and old modules with the wrench) on the first active frame.
    if (age === 1) {
      for (let ty = Math.floor(box.y / TILE); ty <= Math.floor((box.y + box.h - 1) / TILE); ty++)
        for (let tx = Math.floor(box.x / TILE); tx <= Math.floor((box.x + box.w - 1) / TILE); tx++) {
          const ch = lv.tile(tx, ty);
          if (ch === 'C' || (ch === 'D' && st.has('wrench') && lv.id !== '2')) { // level 2: modules take a 3 s hold-E update (src/levels/l2/modules.ts)
            lv.setTile(tx, ty, '.');
            game.sfx('break');
            game.burst(tx * TILE + 8, ty * TILE + 8, ch === 'C' ? '#e2445a' : '#9a9a9a', 10);
            game.burst(tx * TILE + 8, ty * TILE + 8, '#f4f8ff', 6);
            game.hitStop(F.HITSTOP_OTHER);
            if (ch === 'D') game.toast('Module updated to v11!');
          }
        }
    }
    for (const e of game.entities) {
      if (e.dead || !e.damage || this.swingHits.has(e)) continue;
      if (e.overlaps(box)) {
        this.swingHits.add(e);
        if (e.damage(game, st.has('swatter') ? 'swatter' : 'hammer', 1)) {
          // Contact always freezes a beat; a real hit freezes longer (Enemy raises it).
          game.hitStop(F.HITSTOP_CLANG);
          this.lungeT = 0;
          game.sparks(this.swingDown ? e.cx : (this.face > 0 ? Math.max(box.x, e.x) : Math.min(box.x + box.w, e.x + e.w)), this.swingDown ? e.y : e.cy, this.face, '#ffffff', 6);
        } else game.toast('Bonk! That did nothing.', 60);
      }
    }
  }

  hammerBox(swatter: boolean): { x: number; y: number; w: number; h: number } {
    const reach = swatter ? F.SWATTER_REACH : F.HAMMER_REACH;
    return this.swingDown
      ? { x: this.x - 2, y: this.bottom - 2, w: this.w + 4, h: 10 }
      : { x: this.face > 0 ? this.x + this.w - 2 : this.x - reach + 2, y: this.y - 4, w: reach, h: this.h + 4 };
  }

  private updateTools(game: Game): void {
    const st = game.state;
    // Cocoa torch
    if (input.pressed('torch') && st.has('torch') && this.torchCd === 0) {
      const live = game.entities.filter(e => (e as { kind?: string }).kind === 'cocoa').length;
      if (live < 2) { game.spawn(new Cocoa(this.face > 0 ? this.x + this.w : this.x - 6, this.y + 3, this.face)); this.torchCd = 22; game.sfx('cocoa'); }
    }
    // Gadgets (V, Shift cycles; sled is Down + jump on ice): see game/gadgets.ts
    updateGadgets(game, this);
  }

  /** Called when overlapping a hostile entity. Stomp or get hurt. */
  touchHostile(game: Game, e: Entity): void {
    if (this.stompGrace > 0 && e === this.lastStomped) return;
    // Reliable stomp: falling, and the feet were within the enemy's top quarter before this frame's move.
    const depth = Math.max(F.STOMP_MIN_DEPTH, e.h * 0.25);
    const stompable = e.damage && this.fallVy > 0 && this.bottom - this.fallVy <= e.y + depth;
    if (stompable && e.damage!(game, 'stomp', 1)) {
      this.bounce(game);
      this.lastStomped = e;
      this.stompGrace = F.STOMP_GRACE;
      return;
    }
    game.hurtPlayer(1, e.cx);
  }

  /** Bounce off something stomped: higher with jump held, refills the double jump. */
  bounce(game: Game): void {
    const held = input.held('jump');
    this.launch(game, held ? F.STOMP_BOUNCE_HELD : F.STOMP_BOUNCE, F.STRETCH_DOUBLE);
    this.jumpCutArmed = held;
    if (game.state.has('boots')) this.airJumps = 1;
    game.burst(this.cx, this.bottom, '#ffffff', 6);
  }

  // ---------------- drawing ----------------

  /** Which animation frame to draw. Optional frames fall back to the 1x set. */
  frameName(): string {
    const or = (name: string, fallback: string) => hasFrame(name) ? name : fallback;
    if (this.climbing) return (this.y >> 3) % 2 ? or('pip_climb2', 'pip_climb') : 'pip_climb';
    if (this.hurtT > 0) return or('pip_hurt', 'pip_jump');
    if (this.swing > F.SWING_FRAMES - F.SWING_ACTIVE - 4 && hasFrame('pip_swing')) return 'pip_swing';
    if (!this.onGround) return this.vy < 0.5 ? 'pip_jump' : or('pip_fall', 'pip_jump');
    if (this.landT < 5 && hasFrame('pip_land')) return 'pip_land';
    if (this.skidding && hasFrame('pip_skid')) return 'pip_skid';
    if (Math.abs(this.vx) > 0.3) {
      let n = 2;
      while (n < 8 && hasFrame('pip_run' + (n + 1))) n++;
      return 'pip_run' + ((Math.floor(this.stride / 6) % n) + 1);
    }
    return 'pip';
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    // I-frame flicker: hidden 4 frames out of 8 once the knockback is over.
    const hidden = this.invuln > 0 && this.hurtT === 0 && ((this.invuln >> 2) & 1) === 0;
    if (!hidden) {
      ctx.save();
      ctx.translate(snap(this.cx), snap(this.bottom + 1));
      ctx.scale(this.sx, this.sy);
      drawSprite(ctx, this.frameName(), 0, 0, this.face < 0);
      ctx.restore();
    }
    if (this.swing > 0) this.drawHammer(ctx, game);
    if (!hidden && game.state.has('goggles')) { ctx.fillStyle = '#7fd3ff'; ctx.fillRect(Math.round(this.cx) - 2 + this.face, Math.round(this.y) + 5, 4, 1); }
  }

  private drawHammer(ctx: CanvasRenderingContext2D, game: Game): void {
    const age = F.SWING_FRAMES - this.swing;
    const swatter = game.state.has('swatter');
    const r = (swatter ? F.SWATTER_REACH : F.HAMMER_REACH) - 2;
    // Fast arc from raised behind to forward-down over the first 4 frames, then held.
    const p = Math.min(1, age / 4);
    const ease = 1 - (1 - p) * (1 - p);
    const a0 = -2.0, a1 = this.swingDown ? 1.9 : 1.2;
    const ang = a0 + (a1 - a0) * ease; // 0 = straight forward, negative = up
    ctx.save();
    // Pivot at Pip's shoulder: 7 design px above his feet, times the character detail scale.
    ctx.translate(this.cx + this.face * 2, this.bottom - 7 * CHAR_DETAIL);
    ctx.scale(this.face, 1);
    // Swoosh: a crescent along the swept arc, fading after the active window.
    const fade = age <= F.SWING_ACTIVE ? 1 : Math.max(0, 1 - (age - F.SWING_ACTIVE) / 4);
    if (fade > 0) {
      const from = a0 + 0.3, to = ang;
      if (to > from) {
        if (hasHdSprite('swoosh')) {
          // HD swoosh (faces right): bottom-centre sits half a reach ahead and one reach below the shoulder.
          ctx.globalAlpha = fade;
          drawSprite(ctx, this.swingDown ? (hasHdSprite('swoosh_down') ? 'swoosh_down' : 'swoosh') : 'swoosh', r / 2, r);
        } else {
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(255,255,255,${(0.75 * fade).toFixed(3)})`;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, r, from, to); ctx.stroke();
          ctx.strokeStyle = `rgba(255,212,71,${(0.9 * fade).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(0, 0, r - 2.5, Math.max(from, to - 1.4), to); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    // 2x hammer art (16x28 design px, handle end at 4,27), at the character detail scale,
    // drawn at half size so it lands on screen pixels.
    const img = spriteHd('hammer_held');
    ctx.rotate(ang + Math.PI / 2);
    ctx.drawImage(img, -2 * CHAR_DETAIL, -img.height / 2, img.width / 2, img.height / 2);
    ctx.restore();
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
    if (lv.isSolidTile(tx, ty) || this.t > 90) { game.sfx('splash'); game.burst(this.cx, this.cy, '#8a5a35', 6, 1); this.dead = true; return; }
    for (const e of game.entities) {
      if (e === this || e.dead || !e.damage || !e.overlaps(this)) continue;
      if (e.damage(game, 'torch', 1)) game.burst(e.cx, e.cy, '#ff8a1f', 8);
      this.dead = true; return;
    }
  }
  draw(ctx: CanvasRenderingContext2D): void { drawSprite(ctx, anim('cocoa', this.t), this.cx, this.cy + 3.5, this.vx < 0); }
}
