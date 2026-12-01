// Level 2 puzzle stations ('p'), told apart by position:
//  - underground (row >= 14): Flooded Vault pump terminal
//  - ground, near the 'U' stairs outline: Dependency Stack (pushable crates v1..v4)
//  - ground, in the server farm: Patch the Server Farm terminal (optional)
import { Entity, createEntity } from '../../entities/entity';
import { TILE } from '../../world/tiles';
import { W, H } from '../../world/levelgen';
import { terminal } from '../../game/terminal';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { ValvePuzzle, ServerFarmPuzzle, crateLayout, stackAccepts, stackHint } from './logic';
import { fall } from './yeti';

const PUZZLE_DUST = 20;
const PUZZLE_SCORE = 1500;

function drawTerminal(ctx: CanvasRenderingContext2D, x: number, y: number, game: Game, solved: boolean): void {
  ctx.fillStyle = '#3b3b4a'; ctx.fillRect(x, y + 2, 12, 12);
  ctx.fillStyle = '#06140c'; ctx.fillRect(x + 1, y + 3, 10, 7);
  ctx.fillStyle = solved ? '#4ee07a' : (game.frame >> 4) % 2 ? '#7dffa8' : '#3fa86a';
  ctx.fillRect(x + 2, y + 4, 6, 1); ctx.fillRect(x + 2, y + 6, 4, 1);
  if (!solved && (game.frame >> 5) % 2) ctx.fillRect(x + 7, y + 8, 2, 1);
  ctx.fillStyle = '#e2445a'; ctx.fillRect(x + 1, y + 11, 10, 2);
  ctx.fillStyle = '#f4f8ff'; for (let i = 1; i < 11; i += 3) ctx.fillRect(x + i, y + 11, 1, 2);
}

function solvedReward(game: Game, id: string): void {
  game.state.level.puzzlesSolved.add(id);
  game.state.addDust(PUZZLE_DUST);
  game.state.addScore(PUZZLE_SCORE);
  game.sfx('win');
}

// ------------------------------------------------------------ Flooded Vault

export class VaultStation extends Entity {
  kind = 'vault-station';
  useLabel = 'Use terminal';
  layer = 0;
  puzzle = new ValvePuzzle();
  solved = false;
  private opened = false;
  private drainRows: number[] = [];
  private drainTimer = 0;
  private waterTiles: [number, number][] = [];

  constructor(readonly tx: number, readonly ty: number) {
    // The terminal sits on the bank, sometimes right at the water's edge or
    // behind a thin wall: a wide use box lets Pip reach it from dry ground.
    super(tx * TILE - 26, ty * TILE - 4);
    this.w = TILE + 52; this.h = TILE + 4;
  }

  /** Collect the flooded tiles connected to the station (the 'W' region). */
  scan(game: Game): void {
    const lv = game.level;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (lv.tile(x, y) === 'W' && Math.abs(x - this.tx) < 30 && Math.abs(y - this.ty) < 8) this.waterTiles.push([x, y]);
  }

  onUse(game: Game): void {
    if (this.solved) { game.toast('Pump Station 3: all valves open. The vault is dry.', 120); return; }
    const open = () => terminal.open(game, {
      title: 'ELF-OS 7 · PUMP STATION 3',
      status: () => `WATER ${'▓'.repeat(Math.round(this.puzzle.water / 10))}${'░'.repeat(10 - Math.round(this.puzzle.water / 10))} ${this.puzzle.water}%`,
      body: () => {
        const v = (n: number) => (this.puzzle.opened.includes(n) ? 'O' : 'X');
        return [
          ' VAULT ~~~~╦═════╦═════╦',
          `          [${v(1)}]   [${v(2)}]   [${v(3)}]`,
          '           ║     ║     ║',
          ' DRAIN ════╩═════╩═════╩══> river',
          '',
          'Open the three valves in the right order.'
        ];
      },
      commands: () => [
        ...[1, 2, 3].map(n => ({
          label: `VALVE ${n}`,
          command: `valve ${n} --open`,
          run: () => { const r = this.puzzle.open(n); if (!r.ok) game.sfx('error'); return r.lines; }
        })),
        {
          label: 'STATUS',
          command: 'status',
          run: () => [`Valves open: ${this.puzzle.opened.length ? this.puzzle.opened.join(', ') : 'none'}. Water ${this.puzzle.water}%.`]
        }
      ],
      done: () => this.puzzle.done
    }, () => { if (this.puzzle.done && !this.solved) this.startDrain(game); });
    if (!this.opened) { this.opened = true; game.say([line('L2-TM-01')], open); } else open();
  }

  private startDrain(game: Game): void {
    this.solved = true;
    this.useLabel = '';
    const rows = [...new Set(this.waterTiles.map(t => t[1]))].sort((a, b) => a - b);
    this.drainRows = rows;
    this.drainTimer = 0;
    game.toast('Glug glug glug... the vault is draining!', 150);
    game.sfx('melt');
  }

  update(game: Game): void {
    this.t++;
    if (!this.solved || !this.drainRows.length) return;
    if (++this.drainTimer % 24 !== 0) return;
    const row = this.drainRows.shift()!;
    for (const [x, y] of this.waterTiles) if (y === row && game.level.tile(x, y) === 'W') {
      game.level.setTile(x, y, '.');
      if (Math.random() < 0.3) game.burst(x * TILE + 8, y * TILE + 8, '#bfe0ff', 3, 1);
    }
    if (!this.drainRows.length) {
      solvedReward(game, 'vault');
      game.say([line('L2-TM-02')]);
    }
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    drawTerminal(ctx, this.tx * TILE + 2, this.ty * TILE, game, this.solved);
    // Pipe into the wall.
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(this.tx * TILE - 4, this.ty * TILE + 12, 6, 2);
  }
}

// --------------------------------------------------------- Dependency Stack

const PUSH_SPEED = 0.8;
const WOBBLE_FRAMES = 120;
const DIGITS: Record<string, string[]> = {
  v: ['101', '101', '101', '010'],
  '1': ['010', '110', '010', '111'],
  '2': ['110', '001', '010', '111'],
  '3': ['110', '011', '001', '110'],
  '4': ['101', '111', '001', '001']
};
function glyph(ctx: CanvasRenderingContext2D, ch: string, x: number, y: number): void {
  const g = DIGITS[ch];
  if (!g) return;
  g.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '1') ctx.fillRect(x + i, y + j, 1, 1); });
}
function drawCrate(ctx: CanvasRenderingContext2D, x: number, y: number, version: number, bad = false): void {
  ctx.fillStyle = '#5a3620'; ctx.fillRect(x, y, 16, 16);
  ctx.fillStyle = bad ? '#ff5a6e' : '#a0683c'; ctx.fillRect(x + 1, y + 1, 14, 14);
  ctx.fillStyle = '#5a3620'; ctx.fillRect(x + 1, y + 3, 14, 1); ctx.fillRect(x + 1, y + 12, 14, 1);
  if (!version) return;
  ctx.fillStyle = '#f4f8ff'; ctx.fillRect(x + 3, y + 5, 10, 6);
  ctx.fillStyle = '#12172e'; glyph(ctx, 'v', x + 4, y + 6); glyph(ctx, String(version), x + 8, y + 6);
}

export class Crate extends Entity {
  kind = 'crate';
  platform = true as const;
  dx = 0;
  slotted = false;
  home: { x: number; y: number };
  /** E next to a crate pulls it one tile towards Pip (so a jammed crate can always be freed). */
  useLabel = 'Pull';
  /** Remaining pull distance in units (signed), spread over a few frames. */
  private pullLeft = 0;
  constructor(x: number, y: number, readonly version: number, readonly station: StackStation) {
    super(x, y); this.w = 16; this.h = 16; this.layer = 1;
    this.home = { x, y };
  }

  goHome(game: Game): void {
    this.slotted = false;
    game.burst(this.cx, this.cy, '#a0683c', 6);
    this.x = this.home.x; this.y = this.home.y; this.vx = this.vy = 0;
  }

  /** Move horizontally by dx, stopping at walls and pushing other crates. Returns the distance moved. */
  push(game: Game, dx: number): number {
    if (dx === 0) return 0;
    let nx = this.x + dx;
    const edge = dx > 0 ? nx + this.w - 0.01 : nx;
    const tx = Math.floor(edge / TILE);
    const ty0 = Math.floor(this.y / TILE), ty1 = Math.floor((this.bottom - 0.01) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) if (game.level.isSolidTile(tx, ty)) { nx = dx > 0 ? tx * TILE - this.w : (tx + 1) * TILE; break; }
    for (const c of this.station.crates) {
      if (c === this || c.slotted || c.dead) continue;
      if (c.bottom <= this.y + 1 || c.y >= this.bottom - 1) continue;
      if (dx > 0 && c.x >= this.x + this.w - 0.5 && c.x < nx + this.w) { c.push(game, nx + this.w - c.x); nx = Math.min(nx, c.x - this.w); }
      if (dx < 0 && c.x + c.w <= this.x + 0.5 && c.x + c.w > nx) { c.push(game, nx - (c.x + c.w)); nx = Math.max(nx, c.x + c.w); }
    }
    if ((dx > 0 && nx < this.x) || (dx < 0 && nx > this.x)) nx = this.x;
    const moved = nx - this.x;
    this.x = nx;
    return moved;
  }

  /** Pull: only when Pip stands beside it on the same floor and has a free tile behind him. */
  onUse(game: Game): void {
    const p = game.player;
    if (this.slotted || this.station.solved || this.pullLeft !== 0) return;
    if (Math.abs(p.bottom - this.bottom) > 2) { game.toast('Stand beside a crate (on the same floor) to pull it.', 90); return; }
    const dir = p.cx < this.cx ? -1 : 1;
    const back = dir < 0 ? p.x - TILE : p.x + p.w;
    const tx = Math.floor((dir < 0 ? back : back + TILE - 0.01) / TILE);
    const ty0 = Math.floor(p.y / TILE), ty1 = Math.floor((p.bottom - 0.01) / TILE);
    let free = true;
    for (let ty = ty0; ty <= ty1; ty++) if (game.level.isSolidTile(tx, ty)) free = false;
    for (const c of this.station.crates) if (c !== this && !c.slotted && !c.dead && Math.abs(c.bottom - this.bottom) < 2 && c.x < back + TILE && c.x + c.w > back) free = false;
    if (!free) { game.toast('No room behind you to pull it.', 90); return; }
    this.pullLeft = dir * TILE;
    game.sfx('blip');
  }

  update(game: Game): void {
    this.t++;
    this.dx = 0;
    this.useLabel = this.slotted || this.station.solved ? '' : 'Pull';
    if (this.slotted || this.station.solved) return;
    fall(this, game);
    const p = game.player;
    if (this.pullLeft !== 0) {
      // Pip walks backwards and the crate follows him.
      const step = Math.sign(this.pullLeft) * Math.min(Math.abs(this.pullLeft), 2);
      this.pullLeft -= step;
      p.x += step; p.vx = 0;
      this.x = step < 0 ? Math.max(this.x + step, p.x + p.w) : Math.min(this.x + step, p.x - this.w);
      if (this.pullLeft === 0) this.station.offer(game, this);
      return;
    }
    // Pushed when Pip walks into its side.
    if (p.bottom > this.y + 3 && p.y < this.bottom - 1 && p.x < this.x + this.w && p.x + p.w > this.x) {
      if (p.cx < this.cx) {
        const pen = p.x + p.w - this.x;
        this.push(game, Math.min(pen, PUSH_SPEED));
        p.x = this.x - p.w;
        p.vx = Math.min(p.vx, PUSH_SPEED);
      } else {
        const pen = this.x + this.w - p.x;
        this.push(game, -Math.min(pen, PUSH_SPEED));
        p.x = this.x + this.w;
        p.vx = Math.max(p.vx, -PUSH_SPEED);
      }
    }
    if (this.y > (this.station.floorRow + 2) * TILE) { this.goHome(game); game.toast('The crate fell somewhere silly. It\'s back where it started.', 120); return; }
    this.station.offer(game, this);
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    if (this.station.solved) return;
    const shake = this.slotted && this.station.wobble > 0 ? Math.round(Math.sin(game.frame * 0.9 + this.y) * 2) : 0;
    drawCrate(ctx, Math.round(this.x) + shake, Math.round(this.y), this.version, this.slotted && this.station.wobble > 0 && this === this.station.stack[this.station.stack.length - 1]);
  }
}

export class StackStation extends Entity {
  kind = 'stack-station';
  useLabel = 'Use';
  layer = 0;
  crates: Crate[] = [];
  stack: Crate[] = [];
  wobble = 0;
  solved = false;
  uTiles: [number, number][] = [];
  zone = { x0: 0, x1: 0 };
  column = 0;
  floorRow = 11;
  private talked = false;

  constructor(readonly tx: number, readonly ty: number) { super(tx * TILE + 2, ty * TILE + 2); this.w = 12; this.h = 14; }

  /** Find the 'U' outline next to the station and lay out the crates. */
  setup(game: Game): void {
    const lv = game.level;
    for (let y = 0; y < 14; y++) for (let x = this.tx - 2; x <= this.tx + 8; x++) if (lv.tile(x, y) === 'U') this.uTiles.push([x, y]);
    if (!this.uTiles.length) return;
    const xs = this.uTiles.map(t => t[0]);
    this.zone = { x0: Math.min(...xs), x1: Math.max(...xs) + 1 };
    this.column = Math.round((this.zone.x0 + this.zone.x1 - 1) / 2);
    this.floorRow = Math.max(...this.uTiles.map(t => t[1])) + 1;
    for (const spot of crateLayout()) {
      const tx = spot.side < 0 ? this.zone.x0 - 2 - spot.slot * 2 : this.zone.x1 + 2 + spot.slot * 2;
      const c = new Crate(tx * TILE, this.floorRow * TILE, spot.version, this);
      this.crates.push(c);
      game.spawn(c);
    }
  }

  /** A crate on the floor inside the outline gets lifted onto the stack. */
  offer(game: Game, c: Crate): void {
    if (this.solved || this.wobble > 0 || !c.onGround) return;
    if (c.cx < this.zone.x0 * TILE || c.cx >= this.zone.x1 * TILE || Math.round(c.bottom) !== (this.floorRow + 1) * TILE) return;
    const versions = this.stack.map(s => s.version);
    c.slotted = true;
    c.vx = c.vy = 0;
    c.x = this.column * TILE;
    c.y = (this.floorRow - this.stack.length) * TILE;
    this.stack.push(c);
    game.sfx('break');
    game.burst(c.cx, c.bottom, '#d9a066', 8);
    if (!stackAccepts(versions, c.version)) {
      this.wobble = WOBBLE_FRAMES;
      game.sfx('error');
      game.toast(stackHint(versions, c.version) + ' The stack wobbles...', 180);
    } else if (this.stack.length === this.crates.length) this.solve(game);
    else game.toast(`v${c.version} in place. Next: v${c.version + 1}.`, 90);
  }

  private solve(game: Game): void {
    this.solved = true;
    this.useLabel = '';
    const lv = game.level;
    const p = game.player;
    // The outline sits on top of the floor row the crates stood on: fill that row under
    // it too, so the finished stairs rise from the floor instead of floating over it.
    for (let x = this.zone.x0; x < this.zone.x1; x++) if (lv.tile(x, this.floorRow) === '.' || !lv.tile(x, this.floorRow)) this.uTiles.push([x, this.floorRow]);
    for (const [x, y] of this.uTiles) {
      lv.setTile(x, y, '=');
      // Never trap Pip inside a new stair block.
      if (p.x < (x + 1) * TILE && p.x + p.w > x * TILE && p.y < (y + 1) * TILE && p.y + p.h > y * TILE) { p.y = y * TILE - p.h; p.vy = 0; }
    }
    for (const c of this.crates) { c.dead = true; game.burst(c.cx, c.cy, '#d9a066', 6); }
    game.shake = 8;
    solvedReward(game, 'stack');
    game.say([line('L2-DS-02')]);
  }

  private reset(game: Game): void {
    for (const c of this.crates) c.goHome(game);
    this.stack = [];
    this.wobble = 0;
  }

  onUse(game: Game): void {
    if (this.solved) { game.toast('The stairs hold. Dependencies satisfied.', 90); return; }
    if (!this.talked) { this.talked = true; game.say([line('L2-DS-01')]); return; }
    this.reset(game);
    game.toast('Crates reset. Stack v1 to v4 on the dashed outline.', 150);
  }

  update(game: Game): void {
    this.t++;
    if (this.wobble > 0 && --this.wobble === 0) {
      for (const c of this.stack) c.goHome(game);
      this.stack = [];
      game.shake = 6;
      game.sfx('break');
      game.toast('The stack collapsed! Crates are back where they started.', 150);
    }
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    drawTerminal(ctx, Math.round(this.x), Math.round(this.y), game, this.solved);
    if (this.solved) {
      // The finished stairs: crates set into the outline.
      const top = this.uTiles.reduce((a, b) => (b[1] < a[1] ? b : a));
      for (const [x, y] of this.uTiles) drawCrate(ctx, x * TILE, y * TILE, x === top[0] && y === top[1] ? 4 : 0);
    }
  }
}

// -------------------------------------------------- Patch the Server Farm

export class ServerFarmStation extends Entity {
  kind = 'farm-station';
  useLabel = 'Use terminal';
  layer = 0;
  puzzle = new ServerFarmPuzzle();
  solved = false;
  private opened = false;
  constructor(readonly tx: number, readonly ty: number) { super(tx * TILE + 2, ty * TILE + 2); this.w = 12; this.h = 14; }

  onUse(game: Game): void {
    if (this.solved) { game.toast('Server farm: all green. Nothing to see here. Blink blink.', 120); return; }
    const pz = this.puzzle;
    const open = () => terminal.open(game, {
      title: 'ELF-OS 7 · SERVER FARM B',
      status: () => `${pz.chain.filter(m => m.updated).length}/3 PATCHED`,
      body: () => ['> modules --outdated', ...pz.list.map(m => '  ' + pz.describe(m)), '', 'Pick the update order.'],
      commands: () => pz.list.filter(m => !m.updated).map(m => ({
        label: `UPDATE ${m.name}`,
        command: `update ${m.name}@${m.to}`,
        run: () => { const r = pz.update(m.name); if (!r.ok) game.sfx('error'); return r.lines; }
      })),
      done: () => pz.done
    }, () => { if (pz.done && !this.solved) this.solve(game); });
    if (!this.opened) { this.opened = true; game.say([line('L2-SF-01')], open); } else open();
  }

  private solve(game: Game): void {
    this.solved = true;
    this.useLabel = '';
    game.state.level.puzzlesSolved.add('serverfarm');
    game.state.addDust(30);
    game.state.addScore(PUZZLE_SCORE);
    game.sfx('win');
    // A hidden panel slides open: a chest appears beside the terminal.
    const chest = createEntity('Q', (this.tx - 2) * TILE, this.ty * TILE, game.level);
    if (chest) { game.spawn(chest); game.burst(chest.cx, chest.cy, '#ffd447', 16); }
    game.say([line('L2-SF-02')], () => game.toast('+30 dust, and a panel slid open: a chest!', 150));
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    drawTerminal(ctx, Math.round(this.x), Math.round(this.y), game, this.solved);
    if (this.solved) {
      // The racks behind go green.
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        if ((i + j + (game.frame >> 4)) % 3) continue;
        ctx.fillStyle = '#4ee07a';
        ctx.fillRect((74 + i) * TILE + 4, (8 + j) * TILE + 6, 8, 2);
      }
    }
  }
}
