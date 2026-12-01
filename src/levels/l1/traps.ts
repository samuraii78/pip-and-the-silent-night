// Level 1 boss traps placed with 'Z' markers.
//  - Sky 'Z' (next to the candy-brick stack above the arena): Brick drop.
//    Smash any brick of the stack with the hammer and the whole stack falls;
//    if Queen Regression is underneath she takes 3 damage and a 4 s stun.
//  - Underground 'Z' (maze cell under the arena): the egg nest. Squash its
//    guard bugs and swat the clutch with the Bug Swatter: she lays no eggs.
// The third trap (Snow Globe freeze) needs no marker: the Queen stops during
// game.freeze and her crown can be stomped or hammered (see queen.ts).
import { Entity, type DamageSource } from '../../entities/entity';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import type { Level } from '../../world/level';
import { FallingBrick } from './queen';
import { l1 } from './state';

/** Find the connected block of 'C' tiles next to (tx, ty), within a small radius. */
export function findStack(grid: string[][], tx: number, ty: number, radius = 6): [number, number][] {
  const seen = new Set<string>();
  const out: [number, number][] = [];
  const q: [number, number][] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (grid[ty + dy]?.[tx + dx] === 'C') q.push([tx + dx, ty + dy]);
  while (q.length) {
    const [x, y] = q.shift()!;
    const k = x + ',' + y;
    if (seen.has(k) || grid[y]?.[x] !== 'C' || Math.abs(x - tx) > radius || Math.abs(y - ty) > radius) continue;
    seen.add(k);
    out.push([x, y]);
    q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return out;
}

export class BrickDropTrap extends Entity {
  kind = 'trap-bricks';
  useLabel = 'Inspect';
  layer = 0;
  armed = true;
  readonly stack: [number, number][];
  constructor(x: number, y: number, level: Level) {
    super(x + 2, y + 2); this.w = 12; this.h = 14;
    this.stack = findStack(level.grid, Math.floor(x / TILE), Math.floor(y / TILE));
  }
  onUse(game: Game): void {
    game.toast(this.armed
      ? 'These candy bricks are barely holding on. One whack and they\'d land on whoever is below...'
      : 'Nothing left up here but crumbs.', 180);
  }
  update(game: Game): void {
    this.t++;
    if (!this.armed || !this.stack.length) return;
    if (this.stack.some(([tx, ty]) => game.level.tile(tx, ty) !== 'C')) this.topple(game);
  }
  topple(game: Game): void {
    this.armed = false;
    const drop = { hit: false };
    const bottomRow = Math.max(...this.stack.map(s => s[1]));
    for (const [tx, ty] of this.stack) {
      if (game.level.tile(tx, ty) === 'C') game.level.setTile(tx, ty, '.');
      // Bottom bricks go first, the rest tumble after them.
      game.spawn(new FallingBrick(tx * TILE, ty * TILE, drop, (bottomRow - ty) * 4 + ((tx * 7) % 5)));
    }
    game.sfx('break');
    game.shake = 8;
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (!this.armed) return;
    // A tiny "loose!" warning flag.
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#5a3620'; ctx.fillRect(x + 2, y + 2, 1, 12);
    ctx.fillStyle = (game.frame >> 4) % 2 ? '#ffe14a' : '#ffb000'; ctx.fillRect(x + 3, y + 2, 7, 5);
    ctx.fillStyle = '#1a1220'; ctx.fillRect(x + 6, y + 3, 1, 2); ctx.fillRect(x + 6, y + 6, 1, 1);
  }
}

export class EggNest extends Entity {
  kind = 'nest';
  useLabel = 'Inspect';
  layer = 0;
  clutch = true;
  guards: Entity[] | null = null;
  hintCd = 0;
  constructor(x: number, y: number) { super(x, y + 6); this.w = 16; this.h = 10; }

  private findGuards(game: Game): Entity[] {
    return game.entities.filter(e => (e as { kind?: string }).kind === 'bug'
      && Math.abs(e.cx - this.cx) < 6 * TILE && Math.abs(e.cy - this.cy) < 2 * TILE);
  }

  update(game: Game): void {
    this.t++;
    if (this.hintCd > 0) this.hintCd--;
    if (!this.guards) this.guards = this.findGuards(game);
    if (l1.nestWiped) return;
    if (!this.clutch && this.guards.every(g => g.dead)) {
      l1.nestWiped = true;
      game.sfx('win');
      game.toast('Nest wiped! Queen Regression has nothing left to lay.', 200);
    }
  }
  onUse(game: Game): void {
    if (l1.nestWiped) { game.toast('Just eggshells now.', 90); return; }
    game.toast(game.state.has('swatter')
      ? 'Queen Regression\'s egg nest. Swat it, and squash every bug guarding it!'
      : 'Queen Regression\'s egg nest. Too squishy for a hammer: this is a job for a Bug Swatter.', 200);
  }
  damage(game: Game, src: DamageSource): boolean {
    if (!this.clutch) return false;
    if (src !== 'swatter') {
      if (this.hintCd === 0) { game.toast('Boing. The eggs just bounce off the hammer. A Bug Swatter would do it.', 150); this.hintCd = 120; }
      return true;
    }
    this.clutch = false;
    game.sfx('break');
    game.burst(this.cx, this.cy, '#d9c8ff', 16, 1.6);
    const alive = (this.guards || []).filter(g => !g.dead).length;
    if (alive) game.toast(`Clutch swatted! Now squash the ${alive === 1 ? 'last guard' : alive + ' guards'}.`, 150);
    return true;
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    // Twiggy nest.
    ctx.fillStyle = '#5a3620'; ctx.fillRect(x, y + 6, 16, 4);
    ctx.fillStyle = '#a0683c'; ctx.fillRect(x + 1, y + 6, 3, 1); ctx.fillRect(x + 7, y + 7, 4, 1); ctx.fillRect(x + 12, y + 6, 3, 1);
    if (this.clutch) {
      const wob = (game.frame >> 4) % 4 === 0 ? 1 : 0;
      for (const [ex, ey] of [[2, 1], [6, 0], [10, 1]]) {
        ctx.fillStyle = '#d9c8ff'; ctx.fillRect(x + ex + (ex === 6 ? wob : 0), y + ey, 4, 6);
        ctx.fillStyle = '#ff4fd8'; ctx.fillRect(x + ex + 1, y + ey + 2, 1, 1);
      }
    } else {
      ctx.fillStyle = '#d9c8ff'; ctx.fillRect(x + 3, y + 5, 2, 1); ctx.fillRect(x + 10, y + 4, 3, 2);
    }
  }
}
