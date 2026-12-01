// Finale polish: Santa's cage opens once the Baron is down (bars lift, Santa hops),
// touching it closes the P1 ticket and hands over to Game.winGame() (FN-01..05).
// Also the phase-3 mute field effects that live outside the Baron: flickering arena ledges.
import { Entity } from '../../entities/entity';
import { SantaCage } from '../../entities/common';
import { drawSprite, anim } from '../../engine/sprites';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { l3, ARENA } from './state';

const OPEN_FRAMES = 50;

export class KeepCage extends SantaCage {
  private open = 0;
  private freed = false;

  update(game: Game): void {
    this.t++;
    if (game.state.level.bossDefeated && this.open < OPEN_FRAMES) {
      this.open++;
      if (this.open === 1) game.sfx('break');
      if (this.open === OPEN_FRAMES) { game.sfx('checkpoint'); game.burst(this.cx, this.y, '#ffd447', 24, 2); }
    }
  }

  onTouch(game: Game): void {
    if (this.freed || !game.state.level.bossDefeated || this.open < OPEN_FRAMES || game.scene !== 'play') return;
    this.freed = true;
    const s = game.state.level;
    if (l3.said.has('p1') && !l3.said.has('p1-closed')) {
      l3.said.add('p1-closed');
      s.ticketsClosed++;
      game.state.addScore(1000);
      game.toast('Tess: ' + line('L1-TT-02').text + ' (P1: Santa found.)', 200);
    }
    game.burst(this.cx, this.cy, '#ffd447', 30, 2.5);
    game.burst(this.cx, this.cy, '#f4f8ff', 20, 2);
    game.winGame();
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const k = this.open / OPEN_FRAMES;
    const hop = k >= 1 ? Math.abs(Math.sin(game.frame / 9)) * 4 : 0;
    drawSprite(ctx, anim('santa', game.frame), this.cx, this.bottom - Math.round(hop), game.player.cx < this.cx);
    const x = Math.round(this.x), y = Math.round(this.y);
    if (k < 1) {
      // Bars lift up out of the floor once the Baron is beaten.
      const lift = Math.round(k * k * (this.h + 10));
      ctx.globalAlpha = 1 - k * 0.6;
      ctx.fillStyle = '#3b3b4a';
      for (let i = 0; i < this.w; i += 4) ctx.fillRect(x + i, y - 2 - lift, 2, this.h + 2);
      ctx.fillRect(x, y - 2 - lift, this.w, 2);
      ctx.fillStyle = '#6d6385'; ctx.fillRect(x, y - 2 - lift, this.w, 1);
      ctx.globalAlpha = 1;
      if (k === 0 && (game.frame >> 5) % 4 === 0) { // Santa's "help" bubble
        ctx.fillStyle = '#f4f8ff'; ctx.fillRect(x + 14, y - 12, 9, 7);
        ctx.fillStyle = '#d8283c'; ctx.fillRect(x + 18, y - 11, 1, 3); ctx.fillRect(x + 18, y - 7, 1, 1);
      }
    } else if ((game.frame >> 4) % 2) {
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(Math.round(this.cx) - 1, y - 10, 3, 1); ctx.fillRect(Math.round(this.cx), y - 11, 1, 3);
    }
  }
}

/** Phase-3 mute field: the arena's one-way ledges flicker out on a beat, with a warning blink. */
export class MuteField extends Entity {
  kind = 'mutefield';
  layer = 4;
  private ledges: [number, number][] = [];
  private beat = 0;
  private off = false;
  constructor(game: Game) {
    super(ARENA.x0 * TILE - 3 * TILE, ARENA.y0 * TILE);
    this.w = (ARENA.x1 - ARENA.x0 + 4) * TILE; this.h = (ARENA.y1 - ARENA.y0 + 1) * TILE;
    const g = game.level.grid;
    for (let y = ARENA.y0; y <= ARENA.y1; y++) for (let x = ARENA.x0 - 3; x <= ARENA.x1; x++) if (g[y][x] === '-') this.ledges.push([x, y]);
  }
  update(game: Game): void {
    this.t++;
    if (!l3.muteField) { if (this.off) this.setLedges(game, true); this.beat = 0; return; }
    if (game.freeze > 0) return;
    this.beat = (this.beat + 1) % 160;
    const wantOff = this.beat >= 115;
    if (wantOff !== this.off) this.setLedges(game, !wantOff);
  }
  private setLedges(game: Game, on: boolean): void {
    this.off = !on;
    for (const [x, y] of this.ledges) game.level.setTile(x, y, on ? '-' : '.');
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (!l3.muteField) return;
    ctx.fillStyle = 'rgba(90,40,140,0.12)';
    ctx.fillRect(ARENA.x0 * TILE, ARENA.y0 * TILE, (ARENA.x1 - ARENA.x0 + 1) * TILE, (ARENA.y1 - ARENA.y0 + 1) * TILE);
    for (const [x, y] of this.ledges) {
      if (this.off) {
        ctx.strokeStyle = 'rgba(201,168,255,0.5)'; ctx.setLineDash([2, 2]);
        ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, 5); ctx.setLineDash([]);
      } else if (this.beat >= 85 && (game.frame >> 2) % 2) {
        ctx.fillStyle = 'rgba(255,79,216,0.6)'; ctx.fillRect(x * TILE, y * TILE, TILE, 6);
      }
    }
  }
}
