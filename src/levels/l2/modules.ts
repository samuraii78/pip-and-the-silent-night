// Outdated modules ('D' tiles) in level 2. One entity per connected group of
// 'D' tiles. With the Update Wrench, Pip stands next to the module and HOLDS E
// for 3 seconds (progress bar; moving, jumping or getting hurt cancels it).
// Un-updated modules spawn a Deprecated Phantom every 20 s while Pip is near;
// updating a module removes its phantoms. The module next to the heater gauge
// is the arena heater: updating it thaws the arena floor.
import { Entity, createEntity } from '../../entities/entity';
import { input } from '../../engine/input';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { l2 } from './state';

export const UPDATE_FRAMES = 180;   // 3 s
export const PHANTOM_EVERY = 1200;  // 20 s
const PHANTOM_RANGE = 200;
const PHANTOM_CAP = 2;

export class ModuleEntity extends Entity {
  kind = 'module';
  useLabel = 'Update';
  layer = 2;
  updated = false;
  heater = false;
  progress = 0;
  spawnTimer = 0;
  phantoms: Entity[] = [];
  private hintCd = 0;
  private heartsAtStart = 0;

  constructor(readonly tiles: [number, number][]) {
    const xs = tiles.map(t => t[0]), ys = tiles.map(t => t[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // Slightly larger than the tiles so Pip standing beside it counts as "next to".
    super(x0 * TILE - 2, y0 * TILE - 2);
    this.w = (x1 - x0 + 1) * TILE + 4;
    this.h = (y1 - y0 + 1) * TILE + 4;
  }

  private near(game: Game): boolean {
    const p = game.player;
    return this.overlaps({ x: p.x - 6, y: p.y - 4, w: p.w + 12, h: p.h + 8 });
  }

  onUse(game: Game): void {
    if (this.updated) return;
    if (!game.state.has('wrench')) {
      if (this.hintCd === 0) { game.say([line('L2-MO-01')]); this.hintCd = 240; }
      return;
    }
    game.toast('Updating module... keep holding E!', 90);
  }

  update(game: Game): void {
    this.t++;
    if (this.hintCd > 0) this.hintCd--;
    if (this.updated) return;
    const p = game.player;
    this.phantoms = this.phantoms.filter(e => !e.dead);

    // Phantoms seep out of outdated modules while Pip is around.
    const dist = Math.hypot(p.cx - this.cx, p.cy - this.cy);
    if (dist < PHANTOM_RANGE && game.freeze === 0) {
      if (++this.spawnTimer >= PHANTOM_EVERY) {
        this.spawnTimer = 0;
        if (this.phantoms.length < PHANTOM_CAP) this.spawnPhantom(game);
      }
    }

    // Wrench update: hold E next to the module, standing still on the ground.
    const holding = game.state.has('wrench') && input.held('use') && this.near(game) && p.onGround && Math.abs(p.vx) < 0.6;
    if (holding) {
      if (this.progress === 0) this.heartsAtStart = game.state.hearts;
      if (game.state.hearts < this.heartsAtStart || p.invuln > 60) {
        this.progress = 0;
        game.toast('Update interrupted! Start again.', 90);
        game.sfx('error');
        return;
      }
      this.progress++;
      if (this.progress % 30 === 0) game.sfx('talk');
      if (this.progress >= UPDATE_FRAMES) this.finish(game);
    } else if (this.progress > 0) {
      this.progress = 0;
      game.toast('Update cancelled. Hold E for 3 seconds, and stand still.', 120);
    }
  }

  private spawnPhantom(game: Game): void {
    const ph = createEntity('q', this.cx - 6, this.cy - 6, game.level);
    if (!ph) return;
    ph.x = this.cx - ph.w / 2; ph.y = this.cy - ph.h / 2;
    game.spawn(ph);
    this.phantoms.push(ph);
    game.burst(this.cx, this.cy, '#c9b4ff', 10);
    if (!l2(game).phantomLine) { l2(game).phantomLine = true; game.toast('Phantom: ' + line('L2-PH-01').text, 150); }
  }

  finish(game: Game): void {
    this.updated = true;
    this.progress = 0;
    this.useLabel = '';
    const lv = game.level;
    for (const [tx, ty] of this.tiles) {
      if (lv.tile(tx, ty) === 'D') lv.setTile(tx, ty, '.');
      game.burst(tx * TILE + 8, ty * TILE + 8, '#4ee07a', 10);
    }
    for (const ph of this.phantoms) { if (!ph.dead) { ph.dead = true; game.burst(ph.cx, ph.cy, '#c9b4ff', 12, 1.5); } }
    this.phantoms = [];
    game.sfx('gift');
    game.state.addScore(500);
    if (this.heater) {
      l2(game).thaw(game);
      game.say([line('L2-HT-02')]);
    } else game.toast('Module updated to v11! Its phantoms fade away.', 150);
    const all = game.entities.filter(e => e instanceof ModuleEntity) as ModuleEntity[];
    if (all.every(m => m.updated)) {
      game.state.level.puzzlesSolved.add('modules');
      game.say([line('L2-MO-02')]);
    }
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    if (this.updated) {
      // A small green "v11" badge where the module was.
      ctx.fillStyle = 'rgba(78,224,122,0.25)';
      ctx.fillRect(x + 2, y + this.h - 6, this.w - 4, 2);
      return;
    }
    if (this.heater) {
      // Heater module: little red coil lines.
      ctx.fillStyle = (game.frame >> 5) % 2 ? '#8e1328' : '#5a1a26';
      for (let i = 0; i < 3; i++) ctx.fillRect(x + 4, y + 4 + i * 4, this.w - 8, 1);
    }
    // Blinking "outdated" light.
    if ((game.frame >> 4) % 2) { ctx.fillStyle = '#ff3b3b'; ctx.fillRect(x + this.w - 5, y + 3, 2, 2); }
    const near = this.near(game);
    if (near && game.state.has('wrench')) {
      const bw = Math.max(20, this.w - 4), bx = Math.round(this.cx - bw / 2), by = y - 8;
      ctx.fillStyle = '#1a1220'; ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
      ctx.fillStyle = '#4ee07a'; ctx.fillRect(bx, by, Math.round((bw * this.progress) / UPDATE_FRAMES), 3);
      if (this.progress === 0) {
        ctx.fillStyle = '#f4f8ff'; ctx.font = '6px monospace';
        ctx.fillText('hold E', bx, by - 2);
      }
    }
  }
}
