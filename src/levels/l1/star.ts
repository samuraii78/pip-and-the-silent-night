// Puzzle: Star on the Great Tree. Four shards (treetops x2, hut, roots) are
// carried to the base of the great pine; the star assembles on top and the
// dashed 'U' column beside the tree becomes an aurora lift ('w').
import { Entity } from '../../entities/entity';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { l1 } from './state';

export type ShardSpot = 'treetops' | 'hut' | 'roots';

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(cx - r, cy - 1, r * 2 + 1, 3);
  ctx.fillRect(cx - 1, cy - r, 3, r * 2 + 1);
  ctx.fillRect(cx - Math.ceil(r / 2), cy - Math.ceil(r / 2), r + 1, r + 1);
}

export class StarShard extends Entity {
  kind = 'shard';
  layer = 2;
  constructor(x: number, y: number, readonly spot: ShardSpot) { super(x + 3, y + 3); this.w = 10; this.h = 10; this.t = x; }
  onTouch(game: Game): void {
    this.dead = true;
    l1.shards++;
    game.state.addScore(250);
    game.sfx('jingle');
    game.burst(this.cx, this.cy, '#fff6a0', 16, 1.6);
    if (l1.shards === 1) game.say([line('L1-ST-01')]);
    game.toast(l1.shards >= l1.shardsTotal
      ? 'All four star shards! Take them to the great tree.'
      : `Star shard ${l1.shards} of ${l1.shardsTotal}`, 150);
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.cx), y = Math.round(this.cy + Math.sin((game.frame + this.t) / 14) * 1.5);
    ctx.fillStyle = 'rgba(255,246,160,0.18)'; ctx.fillRect(x - 6, y - 6, 13, 13);
    // Jagged shard: a kite with a glint.
    ctx.fillStyle = '#fff6a0'; ctx.fillRect(x - 1, y - 5, 3, 10); ctx.fillRect(x - 3, y - 2, 7, 4);
    ctx.fillStyle = '#ffd447'; ctx.fillRect(x + 1, y, 2, 4);
    if ((game.frame + this.t) % 50 < 8) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 4, 1, 2); }
  }
}

export class StarStation extends Entity {
  kind = 'star-station';
  useLabel = 'Assemble';
  layer = 0;
  solved = false;
  glow = 0;
  /** Tile column turned into the lift, top to bottom. */
  readonly column: [number, number][];
  /** Where the star sits (top of the great tree). */
  starX: number; starY: number;

  constructor(x: number, y: number, column: [number, number][]) {
    super(x, y); this.w = 16; this.h = 16;
    this.column = column;
    this.starX = x + 8;
    this.starY = (column.length ? column[0][1] : Math.floor(y / TILE) - 4) * TILE - 2;
  }

  update(game: Game): void {
    this.t++;
    if (!this.solved || !this.column.length) return;
    // The plain lift tops out just under the ledge above; the aurora gives a
    // final pop so Pip lands on the sky route.
    const p = game.player;
    const [tx, ty] = this.column[0];
    if (p.cx > tx * TILE && p.cx < (tx + 1) * TILE && p.y < ty * TILE + 6 && p.y > (ty - 2) * TILE && p.vy < 0) {
      if (p.vy > -5.6) game.burst(p.cx, p.bottom, '#50e6aa', 4, 1);
      p.vy = Math.min(p.vy, -5.6);
    }
  }

  onUse(game: Game): void {
    if (this.solved) { game.toast('The star is shining. Ride the aurora up!', 120); return; }
    if (l1.shards < l1.shardsTotal) {
      const missing = game.entities.filter(e => !e.dead && e instanceof StarShard) as StarShard[];
      const where = [...new Set(missing.map(s => s.spot === 'roots' ? 'the root labyrinth' : s.spot === 'hut' ? 'the old hut' : 'the treetops'))];
      game.say([line('L1-ST-02')]);
      game.toast(`${l1.shards} of ${l1.shardsTotal} shards.` + (where.length ? ` Still missing: ${where.join(', ')}.` : ''), 220);
      return;
    }
    this.solve(game);
  }

  solve(game: Game): void {
    this.solved = true;
    this.useLabel = '';
    this.glow = 1;
    const lv = game.level;
    for (const [tx, ty] of this.column) lv.setTile(tx, ty, 'w');
    // Carry the beam down to the ground so Pip can step straight into it.
    if (this.column.length) {
      const [tx, ty0] = this.column[this.column.length - 1];
      for (let ty = ty0 + 1; ty < 14 && lv.tile(tx, ty) === '.'; ty++) lv.setTile(tx, ty, 'w');
    }
    game.state.level.puzzlesSolved.add('star');
    game.state.addDust(20);
    game.state.addScore(1500);
    game.sfx('win');
    game.shake = 6;
    game.burst(this.starX, this.starY, '#fff6a0', 30, 2.5);
    game.burst(this.starX, this.starY, '#50e6aa', 20, 2);
    game.say([line('L1-ST-03')]);
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    // A little stone plinth with four shard slots.
    ctx.fillStyle = '#8a8fb0'; ctx.fillRect(x + 1, y + 8, 14, 8);
    ctx.fillStyle = '#eef4ff'; ctx.fillRect(x + 1, y + 7, 14, 2);
    for (let i = 0; i < 4; i++) {
      const filled = this.solved || i < l1.shards;
      ctx.fillStyle = filled ? '#fff6a0' : '#3b3b4a';
      ctx.fillRect(x + 2 + i * 3, y + 11, 2, 3);
    }
    if (this.solved) {
      const pulse = Math.sin(game.frame / 12);
      ctx.fillStyle = `rgba(80,230,170,${0.14 + pulse * 0.05})`;
      for (const [tx, ty] of this.column) ctx.fillRect(tx * TILE + 2, ty * TILE, 12, TILE);
      drawStar(ctx, this.starX, this.starY, 6, 'rgba(255,246,160,0.35)');
      drawStar(ctx, this.starX, this.starY, 4 + (pulse > 0.6 ? 1 : 0), '#ffd447');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(this.starX, this.starY, 1, 1);
    } else {
      // Ghost outline of the missing star.
      ctx.strokeStyle = 'rgba(255,246,160,0.35)'; ctx.setLineDash([1, 2]);
      ctx.strokeRect(this.starX - 4.5, this.starY - 4.5, 9, 9); ctx.setLineDash([]);
      if (game.player.overlaps({ x: this.x - 6, y: this.y - 4, w: this.w + 12, h: this.h + 8 })) {
        ctx.fillStyle = '#00e5c0'; ctx.fillRect(Math.round(this.cx) - 4, y - 10, 8, 7);
        ctx.fillStyle = '#12172e'; ctx.fillRect(Math.round(this.cx) - 2, y - 8, 4, 1); ctx.fillRect(Math.round(this.cx) - 2, y - 6, 4, 1);
      }
    }
  }
}
