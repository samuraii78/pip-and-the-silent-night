// "Raise the Power, Lower the Bridge": fuses ('%'), the winch station ('p' by the moat),
// and the drawbridge itself (the 'R' column and the 'U' tiles over the moat).
import { Entity } from '../../entities/entity';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { terminal } from '../../game/terminal';
import { l3 } from './state';
import { cellName, glyph, isSolved, poweredTiles, renderWiring, rotateTile } from './wiring';

const LAYER_NAME = (y: number) => (y < 6 * TILE ? 'rampart' : y < 13 * TILE ? 'great hall' : 'dungeon');

export class Fuse extends Entity {
  kind = 'fuse';
  layer = 1;
  constructor(x: number, y: number) { super(x + 4, y + 2); this.w = 8; this.h = 12; this.t = x; }
  onTouch(game: Game): void {
    this.dead = true;
    l3.fuses++;
    game.sfx('gift');
    game.burst(this.cx, this.cy, '#a6f0ff', 14);
    const where = LAYER_NAME(this.y);
    if (l3.fuses === 1) game.say([line('L3-FU-01')], () => game.toast(`Fuse 1 of 3 (${where}).`, 120));
    else if (l3.fuses >= 3) game.toast('Fuse 3 of 3! The winch by the moat can run now.', 200);
    else game.toast(`Fuse ${l3.fuses} of 3 (${where}).`, 120);
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y + Math.sin((game.frame + this.t) / 12) * 1.5);
    ctx.fillStyle = 'rgba(166,240,255,0.18)'; ctx.fillRect(x - 2, y - 1, 12, 14);
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(x + 1, y, 6, 2); ctx.fillRect(x + 1, y + 10, 6, 2);
    ctx.fillStyle = '#d8f6ff'; ctx.fillRect(x + 2, y + 2, 4, 8);
    ctx.fillStyle = (game.frame >> 3) % 2 ? '#ffd447' : '#ff8a1f'; ctx.fillRect(x + 3, y + 3, 2, 6);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y + 3, 1, 3);
  }
}

/** The drawbridge: draws the lowering animation and the lowered deck, and swaps the tiles. */
export class Drawbridge extends Entity {
  kind = 'drawbridge';
  layer = 0;
  state: 'up' | 'lowering' | 'down' = 'up';
  private anim = 0;
  private pivotX: number;
  private pivotY: number;
  constructor(readonly raised: [number, number][], readonly deck: [number, number][]) {
    super(0, 0);
    const xs = deck.map(d => d[0]);
    this.x = Math.min(...xs) * TILE; this.y = deck[0][1] * TILE;
    this.w = (Math.max(...xs) + 2 - Math.min(...xs)) * TILE; this.h = TILE;
    this.pivotX = (Math.max(...raised.map(r => r[0])) + 1) * TILE;
    this.pivotY = this.y;
  }

  lower(game: Game): void {
    if (this.state !== 'up') return;
    this.state = 'lowering';
    for (const [tx, ty] of this.raised) game.level.setTile(tx, ty, '.');
    game.sfx('break');
    game.shake = 8;
  }

  update(game: Game): void {
    this.t++;
    if (this.state !== 'lowering') return;
    this.anim++;
    if (this.anim % 12 === 0) game.sfx('talk');
    if (this.anim >= 70) {
      this.state = 'down';
      for (const [tx, ty] of this.deck) game.level.setTile(tx, ty, '=');
      game.shake = 14;
      game.sfx('break');
      game.burst(this.x + this.w / 2, this.y, '#8a5a35', 20, 2);
      l3.bridgeDown = true;
      game.state.level.puzzlesSolved.add('drawbridge');
      game.say([line('L3-WN-02')]);
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const len = this.pivotX - this.x;
    if (this.state === 'lowering') {
      const k = Math.min(1, this.anim / 70);
      const ang = (Math.PI / 2) * (1 - k * k);
      ctx.save();
      ctx.translate(this.pivotX, this.pivotY);
      ctx.rotate(ang);
      this.planks(ctx, -len, 0, len);
      ctx.restore();
      ctx.strokeStyle = '#9a9a9a';
      ctx.beginPath();
      ctx.moveTo(this.pivotX - 2, this.pivotY - 5 * TILE);
      ctx.lineTo(this.pivotX - Math.cos(ang) * len, this.pivotY - Math.sin(ang) * len);
      ctx.stroke();
    } else if (this.state === 'down') {
      this.planks(ctx, this.x, this.y, len);
      ctx.strokeStyle = 'rgba(154,154,154,0.8)';
      ctx.beginPath(); ctx.moveTo(this.pivotX - 2, this.pivotY - 5 * TILE); ctx.lineTo(this.x + 2, this.y); ctx.stroke();
    }
  }

  private planks(ctx: CanvasRenderingContext2D, x: number, y: number, len: number): void {
    ctx.fillStyle = '#8a5a35'; ctx.fillRect(Math.round(x), Math.round(y), Math.round(len), 7);
    ctx.fillStyle = '#5a3620';
    for (let i = 0; i < len; i += 8) ctx.fillRect(Math.round(x + i), Math.round(y), 1, 7);
    ctx.fillRect(Math.round(x), Math.round(y) + 7, Math.round(len), 1);
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(Math.round(x) + 2, Math.round(y) + 2, 2, 2); ctx.fillRect(Math.round(x + len) - 4, Math.round(y) + 2, 2, 2);
  }
}

/** Find the raised bridge ('R') and its moat deck ('U') on the map. */
export function makeDrawbridge(game: Game): Drawbridge | null {
  const raised: [number, number][] = [], deck: [number, number][] = [];
  const g = game.level.grid;
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (g[y][x] === 'R') raised.push([x, y]);
    if (g[y][x] === 'U') deck.push([x, y]);
  }
  return raised.length && deck.length ? new Drawbridge(raised, deck) : null;
}

/** Winch station by the moat. Needs all three fuses, then opens the Elf-OS wiring terminal. */
export class WinchStation extends Entity {
  kind = 'station';
  useLabel = 'Winch';
  layer = 0;
  constructor(x: number, y: number) { super(x + 1, y + 2); this.w = 14; this.h = 14; }

  onUse(game: Game): void {
    const bridge = game.entities.find(e => e instanceof Drawbridge) as Drawbridge | undefined;
    if (l3.bridgeDown || (bridge && bridge.state !== 'up')) { game.toast('The bridge is down. The winch is having a well-earned nap.', 100); return; }
    if (l3.fuses < 3) {
      if (!l3.said.has('winch')) { l3.said.add('winch'); game.say([line('L3-WN-01')], () => game.toast(`Fuses ${l3.fuses}/3: one on each layer (rampart, hall, dungeon).`, 200)); }
      else game.toast(`Fuses ${l3.fuses}/3: one on each layer (rampart, hall, dungeon).`, 150);
      return;
    }
    game.sfx('talk');
    const w = l3.wiring;
    let lowering = false;
    const count = () => `${poweredTiles(w).size}/${w.tiles.length}`;
    terminal.open(game, {
      title: 'ELF-OS · WINCH CONTROL',
      status: () => `FUSES 3/3 · POWERED ${count()}`,
      body: () => [...renderWiring(w), '', ' Rotate tiles until power reaches the winch, then lower the bridge.'],
      commands: () => [
        ...w.tiles.map((_, i) => ({
          label: `↻ ${cellName(w, i)}`,
          command: `rotate ${cellName(w, i)}`,
          run: () => { rotateTile(w, i); return [`${cellName(w, i)} is now ${glyph(w.tiles[i])}. Powered tiles: ${count()}.`]; }
        })),
        {
          label: 'lower --bridge',
          command: 'winch lower --bridge',
          run: () => {
            if (isSolved(w)) { lowering = true; return ['Power at the winch. Lowering the bridge. Mind the moat.']; }
            return [`!Winch: no power. Only ${count()} tiles are powered.`, 'Hint: follow the [lit] tiles from PWR and turn the first dark one.'];
          }
        }
      ],
      done: () => lowering
    }, () => { if (lowering) bridge?.lower(game); });
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#3b3b4a'; ctx.fillRect(x, y + 2, 14, 12);
    ctx.fillStyle = '#06140c'; ctx.fillRect(x + 2, y + 4, 10, 5);
    const live = l3.fuses >= 3;
    ctx.fillStyle = live ? ((game.frame >> 4) % 2 ? '#7dffa8' : '#3fa86a') : '#1b3b28';
    ctx.fillRect(x + 3, y + 5, 3, 1); ctx.fillRect(x + 3, y + 7, 6, 1);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = i < l3.fuses ? '#ffd447' : '#1a1220'; ctx.fillRect(x + 2 + i * 4, y + 11, 2, 2); }
    // Winch drum
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(x + 10, y - 2, 4, 4);
    ctx.fillStyle = '#00e5c0'; ctx.fillRect(x + 6, y, 2, 2);
  }
}
