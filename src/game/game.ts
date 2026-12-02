// The game: fixed-step loop, scenes, camera, entities, damage, respawn.
import { input } from '../engine/input';
import { play, toggleMute, toggleMusic, prefillMusic, pumpAudio, type Sfx } from '../engine/audio';
import { audioFrame } from '../audio/director';
import { Level, LEVELS } from '../world/level';
import { TILE } from '../world/tiles';
import { Player } from '../entities/player';
import type { Entity } from '../entities/entity';
import { CHAR_DETAIL } from '../sprites/index';
import { RunState, newLevelStats } from './state';
import { Hud } from './hud';
import { Dialogue, type Say } from './dialogue';
import { Screens } from './screens';
import { line } from './script';
import { onRunStart } from '../api/run';
import { Enemy } from '../entities/enemies';
import { withWhiteSprites } from '../engine/sprites';
import * as FEEL from '../engine/feel';

/** View size in world units (16-unit tiles). Gameplay never sees screen pixels. */
export const VIEW_W = 320;
export const VIEW_H = 180;
/** Screen pixels per world unit: the canvas is 640x360 and art is authored at 2x (32 px per tile). */
export const RENDER_SCALE = 2;

type Scene = 'title' | 'intro' | 'play' | 'dialogue' | 'paused' | 'clear' | 'victory' | 'menu' | 'store' | 'bonus';

/** A mode that takes over input (store, bonus round, menu navigation) and optionally the whole canvas. */
export interface Overlay { update(g: Game): void; render?(ctx: CanvasRenderingContext2D, g: Game): void }

interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; color: string; g: number;
  /** Size in world units (default 1), per-frame velocity damping (default 1), fade out over the last frames. */
  size?: number; drag?: number; maxLife?: number; grow?: number;
}

export class Game {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly hud: Hud;
  readonly dialogue: Dialogue;
  readonly screens: Screens;
  state = new RunState();
  level!: Level;
  player!: Player;
  entities: Entity[] = [];
  scene: Scene = 'title';
  frame = 0;
  camX = 0; camY = 0;
  /** Screen shake frames left (amplitude eases out with it). */
  shake = 0;
  /** Hit-stop: frames the whole play scene stays frozen (engine/feel.ts). */
  hitStopT = 0;
  /** Red vignette frames after Pip is hurt. */
  hurtFlash = 0;
  /** Camera state: eased look-ahead and the vertical focus (dead zone). */
  private lookX = 0;
  private focusY = 0;
  private shakeX = 0;
  private shakeY = 0;
  /** Dialogue asked for during a hit-stop opens when the freeze ends (boss kills). */
  private pendingSays: [Say[], (() => void) | undefined][] = [];
  /** Frames left on a Snow Globe freeze (enemies and ticket clocks stop). */
  freeze = 0;
  checkpoint = { x: 0, y: 0 };
  debug = false;
  /** The prologue cutscene plays once per run. */
  prologueShown = false;
  mazeVariant = 0;
  private particles: Particle[] = [];
  private acc = 0;
  private last = 0;
  /** Positions before the latest fixed step, for render interpolation. */
  private prevPos = new WeakMap<object, [number, number]>();
  private prevCam: [number, number] = [0, 0];
  /** 0..1: how far between the last two fixed steps this render falls. */
  private alpha = 1;
  private toastTimer = 0;
  /** Callbacks that level modules can register to run each frame (hooks for level-specific logic). */
  readonly levelHooks: ((g: Game) => void)[] = [];
  /** Economy hook: when set, it gets update() instead of the scene logic (and render() if it has one). */
  overlay: Overlay | null = null;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.hud = new Hud(uiRoot);
    this.dialogue = new Dialogue(uiRoot);
    this.screens = new Screens(uiRoot, this);
    const params = new URLSearchParams(location.search);
    this.debug = params.has('debug');
    this.mazeVariant = Number(params.get('maze') || 0);
  }

  start(): void {
    input.attach(window);
    const params = new URLSearchParams(location.search);
    const lv = params.get('level');
    if (lv && LEVELS[lv]) this.startRun(lv, false);
    else this.screens.title();
    requestAnimationFrame(t => this.loop(t));
  }

  // ---------------- flow ----------------

  startRun(levelId = '1', fullRun = true): void {
    this.state = new RunState();
    this.state.fullRun = fullRun && levelId === '1';
    this.prologueShown = false;
    onRunStart(this.state); // leaderboard: ranked runs fetch a run token and the best splits
    for (const t of LEVELS[levelId].startTools) this.state.tools.add(t);
    this.loadLevel(levelId);
  }

  loadLevel(id: string): void {
    this.state.levelId = id;
    this.state.level = newLevelStats();
    this.state.hearts = this.state.maxHearts;
    // Building a level and painting its art blocks the main thread for about a second.
    // Queue the music past it first, and paint now rather than on the first frame of the
    // level's song, so neither song stutters.
    prefillMusic(2.5);
    this.level = new Level(id, this.mazeVariant);
    this.level.art.layerCanvas();
    this.level.playerTools = this.state.tools as Set<string>;
    this.entities = this.level.entities;
    this.state.level.giftsTotal = this.level.giftsTotal;
    this.state.level.bugsTotal = this.entities.filter(e => (e as { kind?: string }).kind === 'bug').length;
    this.state.level.ticketsTotal = this.entities.filter(e => (e as { kind?: string }).kind === 'ticket').length;
    this.player = new Player(this.level.start.x, this.level.start.y);
    this.checkpoint = { ...this.level.start };
    this.levelHooks.length = 0;
    this.overlay = null;
    this.hitStopT = 0; this.hurtFlash = 0; this.shake = 0; this.pendingSays = [];
    for (const init of levelInits) init(this);
    this.snapCamera();
    this.particles = [];
    this.scene = 'intro';
    this.screens.levelIntro(this.level.info, () => {
      this.scene = 'play';
      // The story prologue plays over Peppermint Woods at the start of a full run.
      if (id === '1' && this.state.fullRun && !this.prologueShown) {
        this.prologueShown = true;
        this.say(['PR-01', 'PR-02', 'PR-03', 'PR-04', 'PR-05', 'PR-06'].map(l => line(l)), () =>
          this.toast('Walk up to anyone and press E to talk. Esc skips any conversation.', 300));
      }
    });
  }

  completeLevel(): void {
    if (this.scene !== 'play') return;
    const s = this.state;
    s.splits[s.levelId] = s.level.timeMs;
    s.totalMs += s.level.timeMs;
    const par = this.level.info.parSeconds * 1000;
    if (s.level.timeMs < par) s.addScore(Math.floor((par - s.level.timeMs) / 1000) * 20);
    if (!s.level.hit) s.addScore(2000);
    s.challenges[s.levelId] = evaluateChallenges(this);
    this.scene = 'clear'; // the audio director plays the level-clear jingle
    const next = String(Number(s.levelId) + 1);
    this.screens.levelClear(this, LEVELS[next] ? () => this.loadLevel(next) : null);
  }

  winGame(): void {
    if (this.scene !== 'play') return;
    const s = this.state;
    s.splits[s.levelId] = s.level.timeMs;
    s.totalMs += s.level.timeMs;
    s.challenges[s.levelId] = evaluateChallenges(this);
    this.scene = 'dialogue';
    this.say(['FN-01', 'FN-02', 'FN-03', 'FN-04', 'FN-05'].map(id => line(id)), () => {
      // The Keep's challenges and bonus rounds first, like every other level; then the victory screen.
      this.scene = 'clear';
      this.screens.levelClear(this, () => {
        this.scene = 'victory'; // the audio director plays the fanfare
        this.screens.victory(this);
      }, 'To the victory ▶');
    });
  }

  // ---------------- services for entities ----------------

  spawn(e: Entity): void { this.entities.push(e); }

  sfx(name: Sfx): void { play(name); }

  toast(text: string, frames = 150): void { this.hud.toast(text); this.toastTimer = frames; }

  /** Show dialogue lines (pauses play). Accepts script lines or ad-hoc {who, text}. */
  say(lines: Say[], done?: () => void): void {
    if (this.hitStopT > 0 && this.scene === 'play') { this.pendingSays.push([lines, done]); return; }
    const prev: Scene = this.scene === 'dialogue' ? 'play' : this.scene;
    this.scene = 'dialogue';
    this.dialogue.show(lines, () => { this.scene = prev; done?.(); });
  }

  burst(x: number, y: number, color: string, n = 8, speed = 2): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = Math.random() * speed;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 30 + Math.random() * 20, color, g: 0.12 });
    }
  }

  /** Dust puffs at Pip's feet (run start, turn, jump, land). dir: which way they drift (0 = both). */
  dust(x: number, y: number, dir: number, n = 4): void {
    for (let i = 0; i < n; i++) {
      const side = dir !== 0 ? dir : (i % 2 ? 1 : -1);
      const life = 14 + Math.random() * 10;
      this.particles.push({
        x: x + side * Math.random() * 3, y: y - 1 - Math.random() * 1.5,
        vx: side * (0.3 + Math.random() * 0.9), vy: -0.15 - Math.random() * 0.35,
        life, maxLife: life, color: i % 3 ? '#f4f8ff' : '#bcd0e8', g: 0, drag: 0.9, size: 1.5, grow: 0.06
      });
    }
  }

  /** Hit sparks flying away from a hit, in direction dir. */
  sparks(x: number, y: number, dir: number, color: string, n = 6): void {
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.6 + (dir < 0 ? Math.PI : 0), v = 1.6 + Math.random() * 2.2;
      const life = 8 + Math.random() * 8;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4, life, maxLife: life, color: i % 3 ? color : '#ffd447', g: 0.08, drag: 0.86, size: i % 2 ? 1 : 1.5 });
    }
  }

  /** Death pop: a ring of puffs plus confetti. scale 2 for bosses. */
  pop(x: number, y: number, scale = 1): void {
    play(scale >= 2 ? 'bossDefeat' : 'defeat');
    const n = 10 * scale;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, v = 1.4 * scale + Math.random() * 0.4;
      const life = 16 + Math.random() * 6;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, maxLife: life, color: '#f4f8ff', g: 0, drag: 0.84, size: 2, grow: -0.06 });
    }
    this.burst(x, y, '#ff9cf0', 6 * scale, 1.5 * scale);
    this.burst(x, y, '#ffd447', 4 * scale, 1.2 * scale);
  }

  /** Freeze the play scene for a few frames (keeps the longest request). */
  hitStop(frames: number): void { this.hitStopT = Math.max(this.hitStopT, frames); }

  hurtPlayer(amount = 1, fromX?: number): void {
    const p = this.player;
    if (p.invuln > 0 || this.scene !== 'play') return;
    if (this.state.consumables.shield > 0) {
      this.state.consumables.shield--;
      p.invuln = 60;
      this.hitStop(FEEL.HITSTOP_STOMP);
      this.toast('Hotfix Shield absorbed the hit!');
      this.burst(p.cx, p.cy, '#4fa3ff', 12);
      return;
    }
    this.state.hearts -= amount;
    this.state.level.hit = true;
    p.invuln = FEEL.HURT_IFRAMES;
    p.knockback(fromX);
    this.shake = Math.max(this.shake, FEEL.HURT_SHAKE);
    this.hurtFlash = FEEL.HURT_FLASH;
    this.hitStop(FEEL.HITSTOP_HURT);
    this.sparks(p.cx, p.cy, fromX !== undefined ? (p.cx < fromX ? -1 : 1) : -p.face, '#ff3b3b', 6);
    play('hurt');
    if (this.state.hearts <= 0) this.respawn();
  }

  /** Lose the run back to the last checkpoint. */
  respawn(): void {
    const s = this.state;
    const lost = Math.floor(s.dustSinceCheckpoint * 0.1);
    s.dust = Math.max(0, s.dust - lost);
    s.dustSinceCheckpoint = 0;
    s.addScore(-500);
    s.level.respawns++;
    s.hearts = s.maxHearts;
    this.player.x = this.checkpoint.x;
    this.player.y = this.checkpoint.y;
    this.player.vx = this.player.vy = 0;
    this.player.hurtT = 0;
    this.player.invuln = 90;
    this.toast(lost > 0 ? `Back to the checkpoint. Dropped ${lost} dust.` : 'Back to the checkpoint.');
    this.snapCamera();
  }

  setCheckpoint(x: number, y: number): void {
    this.checkpoint = { x, y };
    this.state.dustSinceCheckpoint = 0;
  }

  // ---------------- loop ----------------

  /**
   * Fixed 60 Hz steps, rendered with interpolation so motion stays smooth whatever the
   * display rate (60/120/144 Hz) and however much the browser's frame timing wobbles.
   * Gameplay never sees wall-clock time: only how many fixed steps to run.
   */
  private loop(t: number): void {
    const STEP = 1000 / 60;
    let dt = Math.min(100, t - (this.last || t));
    this.last = t;
    // Snap timing jitter: a frame within 1 ms of one step (or two) counts as exactly that,
    // so a 60 Hz display never alternates between 0 and 2 steps per frame.
    for (const n of [1, 2]) if (Math.abs(dt - STEP * n) < 1) dt = STEP * n;
    this.acc += dt;
    while (this.acc >= STEP) {
      this.snapshot();
      this.update();
      this.acc -= STEP;
    }
    this.alpha = this.acc / STEP;
    // Feed the music scheduler from the frame loop as well as its own timer: whichever
    // runs first keeps the queue full when the main thread is busy.
    pumpAudio();
    this.render();
    requestAnimationFrame(tt => this.loop(tt));
  }

  /** Remember where everything is before a fixed step. */
  private snapshot(): void {
    this.prevCam = [this.camX, this.camY];
    if (this.player) this.prevPos.set(this.player, [this.player.x, this.player.y]);
    for (const e of this.entities) this.prevPos.set(e, [e.x, e.y]);
  }

  /** Interpolated value between the previous and current step; teleports (respawn, doors) snap. */
  private lerpPos(prev: number, cur: number): number {
    return Math.abs(cur - prev) > 24 ? cur : prev + (cur - prev) * this.alpha;
  }

  /** Runs `draw` with the entity moved to its interpolated position, then puts it back. */
  private drawAt(e: Entity, draw: () => void): void {
    const p = this.prevPos.get(e);
    if (!p || this.alpha >= 1) { draw(); return; }
    const x = e.x, y = e.y;
    e.x = this.lerpPos(p[0], x); e.y = this.lerpPos(p[1], y);
    try { draw(); } finally { e.x = x; e.y = y; }
  }

  /** One fixed 60 Hz step. Exposed for tests. */
  update(): void {
    this.frame++;
    // M / N are letters on the initials screen, so they only toggle sound elsewhere.
    if (this.scene !== 'victory') {
      if (input.keyPressed('KeyM')) this.toast(toggleMute() ? 'Sound off' : 'Sound on', 60);
      if (input.keyPressed('KeyN')) this.toast(toggleMusic() ? 'Music off. Pip will hum it instead.' : 'Music on', 90);
    }
    audioFrame(this);
    if (this.overlay) {
      this.overlay.update(this);
    } else if (this.scene === 'dialogue') {
      if (input.pressed('pause')) this.dialogue.skip();
      else if (input.pressed('confirm') || input.pressed('use')) this.dialogue.advance();
    } else if (this.scene === 'play') {
      if (input.pressed('pause')) { this.scene = 'paused'; this.screens.pause(() => { this.scene = 'play'; }); }
      else this.updatePlay();
    } else if (this.scene === 'paused') {
      if (input.pressed('pause')) this.screens.closePause();
    } else {
      this.screens.update(input);
    }
    if (this.toastTimer > 0 && --this.toastTimer === 0) this.hud.toast('');
    input.endFrame();
  }

  private updatePlay(): void {
    const s = this.state;
    s.level.timeMs += 1000 / 60;
    if (this.hitStopT > 0) {
      // Hit-stop: everything holds still (the clock keeps running); presses are kept for after.
      this.hitStopT--;
      this.player.bufferInput();
      this.tickShake(); // the red hurt vignette holds through the freeze
      if (this.hitStopT === 0 && this.pendingSays.length) {
        const q = this.pendingSays; this.pendingSays = [];
        for (const [lines, done] of q) this.say(lines, done);
      }
      this.hud.sync(this);
      return;
    }
    if (this.freeze > 0) this.freeze--;
    if (this.debug) this.debugKeys();
    this.level.update();
    this.player.update(this);
    for (const e of this.entities) if (!e.dead && (this.freeze === 0 || !e.enemy)) e.update(this);
    for (const e of this.entities) if (!e.dead && e instanceof Enemy) e.tickFeel(this);
    for (const e of this.entities) {
      if (e.dead) continue;
      if (e.overlaps(this.player)) {
        e.onTouch?.(this);
        if (e.hostile && this.freeze === 0) this.player.touchHostile(this, e);
      }
    }
    for (const h of this.levelHooks) h(this);
    this.entities = this.entities.filter(e => !e.dead);
    this.level.entities = this.entities;
    for (const p of this.particles) {
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--;
      if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; }
      if (p.grow && p.size) p.size = Math.max(0.5, p.size + p.grow);
    }
    this.particles = this.particles.filter(p => p.life > 0);
    if (this.hurtFlash > 0) this.hurtFlash--;
    this.tickShake();
    this.followCamera();
    this.hud.sync(this);
  }

  private debugKeys(): void {
    if (input.keyPressed('Digit1')) this.loadLevel('1');
    if (input.keyPressed('Digit2')) this.loadLevel('2');
    if (input.keyPressed('Digit3')) this.loadLevel('3');
    if (input.keyPressed('KeyG')) { this.state.tools.add('goggles'); this.state.tools.add('boots'); this.state.tools.add('torch'); this.state.tools.add('hammer'); this.toast('Debug: tools granted'); }
    if (input.keyPressed('KeyK')) { this.state.level.bossDefeated = true; this.state.level.gifts = 99; this.toast('Debug: exit unlocked'); }
    if (input.keyPressed('KeyH')) this.state.hearts = this.state.maxHearts;
  }

  private snapCamera(): void {
    this.lookX = this.player.face * FEEL.CAM_LOOK_AHEAD;
    this.focusY = this.player.cy;
    this.camX = this.clampCamX(this.player.cx + this.lookX - VIEW_W / 2);
    this.camY = this.clampCamY(this.focusY - VIEW_H / 2 + FEEL.CAM_OFFSET_Y);
  }

  /**
   * Smooth follow. Horizontal: eased look-ahead in the facing direction (slides, never snaps).
   * Vertical: a dead zone while airborne so hops don't move the camera; on the ground (or a
   * ladder) the focus settles on Pip. Always clamped to the level.
   */
  private followCamera(): void {
    const p = this.player;
    this.lookX += Math.max(-FEEL.CAM_LOOK_SPEED, Math.min(FEEL.CAM_LOOK_SPEED, p.face * FEEL.CAM_LOOK_AHEAD - this.lookX));
    if (p.onGround || p.climbing) this.focusY += (p.cy - this.focusY) * 0.2;
    else this.focusY = Math.max(p.cy - FEEL.CAM_DEAD_DOWN, Math.min(p.cy + FEEL.CAM_DEAD_UP, this.focusY));
    const tx = this.clampCamX(p.cx + this.lookX - VIEW_W / 2);
    const ty = this.clampCamY(this.focusY - VIEW_H / 2 + FEEL.CAM_OFFSET_Y);
    this.camX += (tx - this.camX) * FEEL.CAM_LERP_X;
    this.camY += (ty - this.camY) * FEEL.CAM_LERP_Y;
    // Never let Pip leave the screen vertically, whatever the smoothing.
    this.camY = Math.max(p.bottom + FEEL.CAM_EDGE_MARGIN - VIEW_H, Math.min(p.y - FEEL.CAM_EDGE_MARGIN, this.camY));
    this.camX = this.clampCamX(this.camX);
    this.camY = this.clampCamY(this.camY);
  }

  /** Shake offset for this frame: random, with amplitude easing out as the shake runs down. */
  private tickShake(): void {
    if (this.shake > 0) this.shake--;
    const amp = FEEL.SCREEN_SHAKE && this.shake > 0 ? Math.min(2.5, 0.5 + this.shake * 0.12) : 0;
    this.shakeX = amp ? (Math.random() - 0.5) * 2 * amp : 0;
    this.shakeY = amp ? (Math.random() - 0.5) * 2 * amp : 0;
  }

  private clampCamX(x: number): number { return Math.max(0, Math.min(this.level.widthPx - VIEW_W, x)); }
  private clampCamY(y: number): number { return Math.max(0, Math.min(this.level.heightPx - VIEW_H, y)); }

  // ---------------- render ----------------

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#12172e';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (this.overlay?.render) { this.overlay.render(ctx, this); return; }
    if (!this.level) return;
    // Camera snaps to screen pixels (half world units), not whole world units; shake never shows outside the level.
    const camX = this.lerpPos(this.prevCam[0], this.camX), camY = this.lerpPos(this.prevCam[1], this.camY);
    const cx = Math.round(this.clampCamX(camX + this.shakeX) * RENDER_SCALE) / RENDER_SCALE;
    const cy = Math.round(this.clampCamY(camY + this.shakeY) * RENDER_SCALE) / RENDER_SCALE;
    this.level.draw(ctx, cx, cy, VIEW_W, VIEW_H, this.frame);
    ctx.save();
    ctx.translate(-cx, -cy);
    const list = [...this.entities].sort((a, b) => a.layer - b.layer);
    for (const e of list) {
      if (e.x + e.w < cx - 32 || e.x > cx + VIEW_W + 32 || e.y > cy + VIEW_H + 32 || e.y + e.h < cy - 48) continue;
      if (e instanceof Enemy && (e.hitFlash > 0 || e.squash > 0)) this.drawAt(e, () => this.drawHitEnemy(ctx, e));
      else this.drawAt(e, () => e.draw(ctx, this));
    }
    this.drawAt(this.player, () => this.player.draw(ctx, this));
    // Interaction prompt: a key cap with E above whatever E would use, plus what it does.
    const target = this.scene === 'play' ? this.player.useTarget(this) : undefined;
    if (target) {
      // Characters you talk to are drawn at the character detail scale: clear their heads.
      const tall = target.useLabel === 'Talk' ? CHAR_DETAIL : 1;
      const bx = Math.round(target.cx) - 5, by = Math.round(target.bottom - (target.h + 16) * tall) + (((this.frame >> 4) % 2) ? 0 : -1);
      ctx.fillStyle = '#12172e'; ctx.fillRect(bx - 0.5, by - 0.5, 11, 11);
      ctx.fillStyle = '#f4f8ff'; ctx.fillRect(bx, by, 10, 10);
      ctx.fillStyle = '#12172e'; ctx.font = '700 8px "Pixelify Sans", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('E', bx + 5, by + 5.5);
      const label = target.useLabel || 'Use';
      ctx.font = '600 6px "Pixelify Sans", monospace';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(18,23,46,0.85)'; ctx.fillRect(bx + 12, by + 1.5, tw + 4, 8);
      ctx.fillStyle = '#ffd447'; ctx.textAlign = 'left'; ctx.fillText(label, bx + 14, by + 5.5);
    }
    for (const p of this.particles) {
      const sz = p.size ?? 1;
      ctx.globalAlpha = p.maxLife ? Math.min(1, (p.life / p.maxLife) * 2) : 1;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round((p.x - sz / 2) * 2) / 2, Math.round((p.y - sz / 2) * 2) / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
    if (this.debug) {
      ctx.strokeStyle = 'rgba(255,0,0,0.6)';
      ctx.strokeRect(this.player.x + 0.5, this.player.y + 0.5, this.player.w, this.player.h);
      for (const e of this.entities) ctx.strokeRect(e.x + 0.5, e.y + 0.5, e.w, e.h);
    }
    ctx.restore();
    if (this.freeze > 0) { ctx.fillStyle = 'rgba(160,220,255,0.18)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
    if (this.hurtFlash > 0) {
      // Red vignette for a couple of frames when Pip is hurt.
      const k = this.hurtFlash / FEEL.HURT_FLASH;
      const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.62);
      g.addColorStop(0, 'rgba(216,40,60,0)');
      g.addColorStop(1, `rgba(216,40,60,${(0.55 * k).toFixed(3)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  /** An enemy mid hit reaction: squashed around its feet, drawn white while flashing. */
  private drawHitEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    ctx.save();
    if (e.squash > 0) {
      ctx.translate(e.cx, e.bottom);
      ctx.scale(1 + e.squash, 1 - e.squash * 0.7);
      ctx.translate(-e.cx, -e.bottom);
    }
    if (e.hitFlash > 0) withWhiteSprites(() => e.draw(ctx, this));
    else e.draw(ctx, this);
    ctx.restore();
  }

  /** Tile coordinate helpers for entities. */
  static tileOf(px: number): number { return Math.floor(px / TILE); }
}

/** Level modules push init functions here (e.g. register hooks, tweak entities). */
export const levelInits: ((g: Game) => void)[] = [];

/** Five challenges per level, matching the design (05 · Challenges). */
export function evaluateChallenges(g: Game): boolean[] {
  const s = g.state.level;
  const id = g.state.levelId;
  const allGifts = s.gifts >= s.giftsTotal && s.giftsTotal > 0;
  const puzzles = id === '2' ? s.puzzlesSolved.has('vault') && s.puzzlesSolved.has('stack') : s.puzzlesSolved.size >= 2;
  const tickets = s.ticketsTotal > 0 && s.ticketsClosed >= s.ticketsTotal;
  let third = false;
  let fifth = !s.hit;
  if (id === '1') third = s.bugsTotal > 0 && s.bugs >= s.bugsTotal;
  if (id === '2') { third = s.puzzlesSolved.has('modules'); fifth = s.bossDefeated && s.puzzlesSolved.has('yeti-flawless'); }
  if (id === '3') { third = s.puzzlesSolved.has('phishing'); fifth = s.bossDefeated && s.bossTimeMs > 0 && s.bossTimeMs < 60000; }

  // Level 3: puzzlesSolved also holds the phishing-elf entries, so name the two puzzles.
  const finalPuzzles = id === '3' ? s.puzzlesSolved.has('drawbridge') && s.puzzlesSolved.has('carol') : puzzles;
  return [allGifts, finalPuzzles, third, tickets, fifth];
}
