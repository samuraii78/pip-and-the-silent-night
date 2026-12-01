// The game: fixed-step loop, scenes, camera, entities, damage, respawn.
import { input } from '../engine/input';
import { play, toggleMute, type Sfx } from '../engine/audio';
import { Level, LEVELS } from '../world/level';
import { TILE } from '../world/tiles';
import { Player } from '../entities/player';
import type { Entity } from '../entities/entity';
import { RunState, newLevelStats } from './state';
import { Hud } from './hud';
import { Dialogue, type Say } from './dialogue';
import { Screens } from './screens';
import { line } from './script';
import { onRunStart } from '../api/run';

/** View size in world units (16-unit tiles). Gameplay never sees screen pixels. */
export const VIEW_W = 320;
export const VIEW_H = 180;
/** Screen pixels per world unit: the canvas is 640x360 and art is authored at 2x (32 px per tile). */
export const RENDER_SCALE = 2;

type Scene = 'title' | 'intro' | 'play' | 'dialogue' | 'paused' | 'clear' | 'victory' | 'menu' | 'store' | 'bonus';

/** A mode that takes over input (store, bonus round, menu navigation) and optionally the whole canvas. */
export interface Overlay { update(g: Game): void; render?(ctx: CanvasRenderingContext2D, g: Game): void }

interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; g: number }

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
  shake = 0;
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
    this.level = new Level(id, this.mazeVariant);
    this.level.playerTools = this.state.tools as Set<string>;
    this.entities = this.level.entities;
    this.state.level.giftsTotal = this.level.giftsTotal;
    this.state.level.bugsTotal = this.entities.filter(e => (e as { kind?: string }).kind === 'bug').length;
    this.state.level.ticketsTotal = this.entities.filter(e => (e as { kind?: string }).kind === 'ticket').length;
    this.player = new Player(this.level.start.x, this.level.start.y);
    this.checkpoint = { ...this.level.start };
    this.levelHooks.length = 0;
    this.overlay = null;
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
    play('win');
    this.scene = 'clear';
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
      play('win');
      this.scene = 'victory';
      this.screens.victory(this);
    });
  }

  // ---------------- services for entities ----------------

  spawn(e: Entity): void { this.entities.push(e); }

  sfx(name: Sfx): void { play(name); }

  toast(text: string, frames = 150): void { this.hud.toast(text); this.toastTimer = frames; }

  /** Show dialogue lines (pauses play). Accepts script lines or ad-hoc {who, text}. */
  say(lines: Say[], done?: () => void): void {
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

  hurtPlayer(amount = 1, fromX?: number): void {
    const p = this.player;
    if (p.invuln > 0 || this.scene !== 'play') return;
    if (this.state.consumables.shield > 0) {
      this.state.consumables.shield--;
      p.invuln = 60;
      this.toast('Hotfix Shield absorbed the hit!');
      this.burst(p.cx, p.cy, '#4fa3ff', 12);
      return;
    }
    this.state.hearts -= amount;
    this.state.level.hit = true;
    p.invuln = 90;
    p.vy = -3.5;
    p.vx = fromX !== undefined ? (p.cx < fromX ? -2.5 : 2.5) : -p.face * 2.5;
    this.shake = 8;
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
    this.player.invuln = 90;
    this.toast(lost > 0 ? `Back to the checkpoint. Dropped ${lost} dust.` : 'Back to the checkpoint.');
    this.snapCamera();
  }

  setCheckpoint(x: number, y: number): void {
    this.checkpoint = { x, y };
    this.state.dustSinceCheckpoint = 0;
  }

  // ---------------- loop ----------------

  private loop(t: number): void {
    const dt = Math.min(100, t - (this.last || t));
    this.last = t;
    this.acc += dt;
    while (this.acc >= 1000 / 60) {
      this.update();
      this.acc -= 1000 / 60;
    }
    this.render();
    requestAnimationFrame(tt => this.loop(tt));
  }

  /** One fixed 60 Hz step. Exposed for tests. */
  update(): void {
    this.frame++;
    if (input.keyPressed('KeyM')) this.toast(toggleMute() ? 'Sound off' : 'Sound on', 60);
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
    if (this.freeze > 0) this.freeze--;
    if (this.debug) this.debugKeys();
    this.level.update();
    this.player.update(this);
    for (const e of this.entities) if (!e.dead && (this.freeze === 0 || !e.enemy)) e.update(this);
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
    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--; }
    this.particles = this.particles.filter(p => p.life > 0);
    if (this.shake > 0) this.shake--;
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
    this.camX = this.clampCamX(this.player.cx - VIEW_W / 2);
    this.camY = this.clampCamY(this.player.cy - VIEW_H / 2);
  }

  private followCamera(): void {
    const tx = this.clampCamX(this.player.cx - VIEW_W / 2 + this.player.face * 12);
    const ty = this.clampCamY(this.player.cy - VIEW_H / 2 - 8);
    this.camX += (tx - this.camX) * 0.12;
    this.camY += (ty - this.camY) * 0.12;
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
    const sx = this.shake ? (Math.random() - 0.5) * 3 : 0;
    const sy = this.shake ? (Math.random() - 0.5) * 3 : 0;
    // Camera snaps to screen pixels (half world units), not whole world units.
    const cx = Math.round((this.camX + sx) * RENDER_SCALE) / RENDER_SCALE, cy = Math.round((this.camY + sy) * RENDER_SCALE) / RENDER_SCALE;
    this.level.draw(ctx, cx, cy, VIEW_W, VIEW_H, this.frame);
    ctx.save();
    ctx.translate(-cx, -cy);
    const list = [...this.entities].sort((a, b) => a.layer - b.layer);
    for (const e of list) {
      if (e.x + e.w < cx - 32 || e.x > cx + VIEW_W + 32 || e.y > cy + VIEW_H + 32 || e.y + e.h < cy - 48) continue;
      e.draw(ctx, this);
    }
    this.player.draw(ctx, this);
    // Interaction prompt: a key cap with E above whatever E would use, plus what it does.
    const target = this.scene === 'play' ? this.player.useTarget(this) : undefined;
    if (target) {
      const bx = Math.round(target.cx) - 5, by = Math.round(target.y) - 16 + (((this.frame >> 4) % 2) ? 0 : -1);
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
    for (const p of this.particles) { ctx.fillStyle = p.color; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
    if (this.debug) {
      ctx.strokeStyle = 'rgba(255,0,0,0.6)';
      ctx.strokeRect(this.player.x + 0.5, this.player.y + 0.5, this.player.w, this.player.h);
      for (const e of this.entities) ctx.strokeRect(e.x + 0.5, e.y + 0.5, e.w, e.h);
    }
    ctx.restore();
    if (this.freeze > 0) { ctx.fillStyle = 'rgba(160,220,255,0.18)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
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
