// Shared entities for every level: pickups, NPCs, checkpoints, exits, tickets,
// hazards and placeholder markers that level sessions replace with real behaviour.
import { Entity, registerEntity } from './entity';
import { drawSprite } from '../engine/sprites';
import { TILE, type ToolId } from '../world/tiles';
import type { Game } from '../game/game';
import { line, lines } from '../game/script';

const bob = (t: number) => Math.round(Math.sin(t / 12) * 1.5);

// ---------- pickups ----------

class Gift extends Entity {
  kind = 'gift';
  variant: string;
  constructor(x: number, y: number) { super(x + 2, y + 4); this.w = 12; this.h = 10; this.variant = ['gift', 'giftg', 'giftb'][Math.floor(x / 16) % 3]; this.t = x; }
  onTouch(game: Game): void {
    this.dead = true;
    game.state.level.gifts++;
    game.state.addScore(500);
    game.sfx('gift');
    game.burst(this.cx, this.cy, '#ffd447', 14);
    const s = game.state.level;
    const need = game.level.info.giftsNeeded;
    game.toast(s.gifts === need ? `${s.gifts} gifts: enough to leave! Find the rest for the challenge.` : `Gift ${s.gifts} of ${s.giftsTotal}`, 90);
  }
  draw(ctx: CanvasRenderingContext2D): void { drawSprite(ctx, this.variant, this.cx, this.bottom + bob(this.t)); }
}
registerEntity('G', (x, y) => new Gift(x, y));

class Dust extends Entity {
  kind = 'dust';
  constructor(x: number, y: number) { super(x + 4, y + 4); this.w = 8; this.h = 8; this.t = x * 3; }
  onTouch(game: Game): void { this.dead = true; game.state.addDust(1); game.sfx('dust'); game.burst(this.cx, this.cy, '#ff9cf0', 4, 1); }
  draw(ctx: CanvasRenderingContext2D): void { drawSprite(ctx, 'dust', this.cx, this.bottom + bob(this.t)); }
}
registerEntity('*', (x, y) => new Dust(x, y));

const TOOL_NAMES: Record<string, [ToolId, string, string]> = {
  H: ['hammer', 'hammer', 'Candy Cane Hammer! Press X to swing. Down + X smashes the floor.'],
  F: ['torch', 'torch', 'Cocoa Torch! Press C to throw hot cocoa. Melts ice.'],
  J: ['boots', 'boots', 'Jingle Boots! Jump again in mid-air.']
};
class ToolPickup extends Entity {
  kind = 'tool';
  constructor(x: number, y: number, readonly ch: string) { super(x + 2, y + 2); this.w = 12; this.h = 12; }
  update(game: Game): void { this.t++; if (game.state.has(TOOL_NAMES[this.ch][0])) this.dead = true; }
  onTouch(game: Game): void {
    const [id, , msg] = TOOL_NAMES[this.ch];
    game.state.tools.add(id);
    this.dead = true;
    game.sfx('gift');
    game.burst(this.cx, this.cy, '#ffffff', 16);
    game.toast(msg, 240);
  }
  draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(this.x - 2, this.y - 2 + bob(this.t), 16, 16);
    drawSprite(ctx, TOOL_NAMES[this.ch][1], this.cx, this.bottom + bob(this.t));
  }
}
for (const ch of Object.keys(TOOL_NAMES)) registerEntity(ch, (x, y) => new ToolPickup(x, y, ch));

class Chest extends Entity {
  kind = 'chest';
  opened = false;
  useLabel = 'Open';
  constructor(x: number, y: number) { super(x + 1, y + 4); this.w = 14; this.h = 12; }
  onUse(game: Game): void {
    if (this.opened) return;
    this.opened = true;
    game.state.addDust(15);
    game.sfx('gift');
    game.burst(this.cx, this.y, '#ff9cf0', 18);
    game.toast('Treasure chest: +15 pixie dust!');
  }
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#5a3620'; ctx.fillRect(x, y + 4, 14, 8);
    ctx.fillStyle = '#e0a030'; ctx.fillRect(x, this.opened ? y - 2 : y, 14, 5);
    ctx.fillStyle = '#ffd447'; ctx.fillRect(x + 6, y + 4, 2, 3);
    if (this.opened) { ctx.fillStyle = '#ff9cf0'; ctx.fillRect(x + 3, y + 3, 8, 1); }
  }
}
registerEntity('Q', (x, y) => new Chest(x, y));

// ---------- talkers ----------

const SIGNS: Record<string, string[]> = {
  '1': ['Lost: one sleigh licence. If found, do NOT click any links inside.', 'Root caves ahead. Mind the bugs. They bite, and they multiply.', 'This way to the chimney. Wipe your boots.'],
  '2': ['Server room. Last updated: 2011. Please do not touch anything. Please.', 'Caution: floor is ice. Floor has always been ice.', 'Frostwhisker\'s Cave Shop: open Tuesdays, and also every other day.'],
  '3': ['Humbug Keep. No singing. No bells. No exceptions.', 'Notice: all passwords must contain one goblin and a number.', 'Gift shop closed. Gifts confiscated.']
};
let signIndex = 0;
class Sign extends Entity {
  kind = 'sign';
  useLabel = 'Read';
  text = '';
  constructor(x: number, y: number) { super(x + 2, y + 2); this.w = 12; this.h = 14; }
  onUse(game: Game): void {
    if (!this.text) { const pool = SIGNS[game.level.id] || SIGNS['1']; this.text = pool[signIndex++ % pool.length]; }
    game.say([{ who: 'Sign', text: this.text }]);
  }
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#5a3620'; ctx.fillRect(x + 5, y + 6, 2, 8);
    ctx.fillStyle = '#c8a070'; ctx.fillRect(x, y, 12, 7);
    ctx.fillStyle = '#5a3620'; ctx.fillRect(x + 2, y + 2, 8, 1); ctx.fillRect(x + 2, y + 4, 6, 1);
  }
}
registerEntity('n', (x, y) => new Sign(x, y));

/** NPC that plays a set of script lines, then cycles the last one. */
export class Npc extends Entity {
  kind = 'npc';
  useLabel = 'Talk';
  layer = 0;
  talked = 0;
  constructor(x: number, y: number, readonly spriteName: string, readonly first: string[], readonly again: string[] = []) {
    super(x, y + 2); this.w = 14; this.h = 14;
  }
  onUse(game: Game): void {
    game.sfx('talk');
    const ids = this.talked === 0 || this.again.length === 0 ? this.first : this.again;
    this.talked++;
    game.say(ids.map(id => line(id)));
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    drawSprite(ctx, this.spriteName, this.cx, this.bottom + 1, game.player.cx < this.cx);
    if (this.overlaps({ x: game.player.x - 6, y: game.player.y - 4, w: game.player.w + 12, h: game.player.h + 8 })) {
      ctx.fillStyle = '#f4f8ff'; ctx.fillRect(Math.round(this.cx) - 4, Math.round(this.y) - 10, 8, 7);
      ctx.fillStyle = '#12172e'; ctx.fillRect(Math.round(this.cx) - 2, Math.round(this.y) - 8, 4, 1); ctx.fillRect(Math.round(this.cx) - 2, Math.round(this.y) - 6, 4, 1);
    }
  }
}
// Level-specific NPC assignments (level sessions may override with richer behaviour).
registerEntity('1', (x, y) => new Npc(x, y, 'mrsclaus', ['L1-MC-01', 'L1-MC-02', 'L1-MC-03'], ['L1-MC-03']), '1');
registerEntity('2', (x, y) => new Npc(x, y, 'comet', ['L1-CO-01', 'L1-CO-02'], ['L1-CO-03']), '1');
registerEntity('1', (x, y) => new Npc(x, y, 'hermit', ['L2-FW-01', 'L2-FW-02'], ['L2-FW-03']), '2');
registerEntity('2', (x, y) => new Npc(x, y, 'penguin', ['L2-PE-01', 'L2-PE-02'], ['L2-PE-03']), '2');
registerEntity('1', (x, y) => new Npc(x, y, 'dasher', ['L3-DA-01', 'L3-DA-02'], ['L3-DA-03']), '3');
registerEntity('2', (x, y) => new Npc(x, y, 'penguin', ['L3-PE-01'], ['L3-PE-01']), '3');

/** Store placeholder: the Economy milestone replaces this with the real five-slot store. */
const STOREKEEPER: Record<string, string> = { '1': 'ginger', '2': 'hermit', '3': 'penguin' };
export class StoreStand extends Entity {
  kind = 'store';
  useLabel = 'Shop';
  layer = 0;
  constructor(x: number, y: number, readonly levelId: string) { super(x, y + 2); this.w = 14; this.h = 14; }
  onUse(game: Game): void {
    game.say([line('L1-GS-01'), { who: 'Ginger Snapp', text: 'Shelves are still being stocked. Come back in the next build!' }]);
  }
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#a0683c'; ctx.fillRect(x - 6, y + 6, 26, 8);
    ctx.fillStyle = '#d8283c'; for (let i = 0; i < 26; i += 4) ctx.fillRect(x - 6 + i, y - 4, 2, 4);
    ctx.fillStyle = '#f4f8ff'; for (let i = 2; i < 26; i += 4) ctx.fillRect(x - 6 + i, y - 4, 2, 4);
    drawSprite(ctx, STOREKEEPER[this.levelId] || 'ginger', this.cx, y + 8);
  }
}
registerEntity('$', (x, y, _c, lv) => new StoreStand(x, y, lv.id));

// ---------- checkpoints, exits ----------

const CHECKPOINT_SPRITE: Record<string, string> = { '1': 'sign', '2': 'pole', '3': 'dispenser' };
export class Checkpoint extends Entity {
  kind = 'checkpoint';
  active = false;
  mailbox = false;
  layer = 0;
  constructor(x: number, y: number, readonly levelId: string) { super(x + 2, y); this.w = 12; this.h = 16; }
  onTouch(game: Game): void {
    if (this.active) return;
    for (const e of game.entities) if (e instanceof Checkpoint) e.active = false;
    this.active = true;
    game.setCheckpoint(this.x, this.y + this.h - game.player.h);
    game.sfx('checkpoint');
    game.burst(this.cx, this.y, '#ff8fa0', 12);
    if (this.levelId === '3' && !this.mailbox && !(this as { healed?: boolean }).healed) {
      (this as { healed?: boolean }).healed = true;
      game.state.hearts = Math.min(game.state.maxHearts, game.state.hearts + 1);
      game.toast('A gumball rattles out: +1 heart. Checkpoint saved.');
    } else game.toast(this.mailbox ? 'Letter posted to Santa. Game saved.' : 'Checkpoint!', 90);
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const name = this.mailbox ? 'mailbox' : CHECKPOINT_SPRITE[this.levelId] || 'sign';
    const scale = name === 'dispenser' ? 0.5 : 1;
    drawSprite(ctx, name, this.cx, this.bottom + 1, name === 'sign' && !this.active, scale);
    if (this.active) { ctx.fillStyle = (game.frame >> 3) % 2 ? '#ffd447' : '#ff8fa0'; ctx.fillRect(Math.round(this.cx) - 1, Math.round(this.y) - 4, 2, 2); }
  }
}
registerEntity('A', (x, y, _c, lv) => new Checkpoint(x, y, lv.id));

export class Exit extends Entity {
  kind = 'exit';
  layer = 0;
  private warned = 0;
  constructor(x: number, y: number) { super(x, y - 8); this.w = 16; this.h = 24; }
  update(): void { this.t++; if (this.warned > 0) this.warned--; }
  onTouch(game: Game): void {
    const s = game.state.level;
    const need = game.level.info.giftsNeeded;
    if (!s.bossDefeated) { if (!this.warned) game.toast('The chimney is sealed. Defeat the boss first!'); this.warned = 120; return; }
    if (s.gifts < need) { if (!this.warned) game.toast(`You need ${need} gifts to leave (you have ${s.gifts}).`); this.warned = 120; return; }
    game.completeLevel();
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#8e1328'; ctx.fillRect(x, y, 16, 24);
    ctx.fillStyle = '#d8283c';
    for (let r = 0; r < 24; r += 4) for (let c = (r / 4) % 2 ? 0 : 4; c < 16; c += 8) ctx.fillRect(x + c, y + r, 7, 3);
    ctx.fillStyle = '#eef4ff'; ctx.fillRect(x - 2, y - 3, 20, 4);
    const open = game.state.level.bossDefeated;
    ctx.fillStyle = open ? '#ffd447' : '#3b3b4a'; ctx.fillRect(x + 5, y + 14, 6, 10);
    if (open && (game.frame >> 4) % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 7, y - 8, 2, 2); }
  }
}
registerEntity('X', (x, y) => new Exit(x, y));

export class SantaCage extends Entity {
  kind = 'cage';
  layer = 0;
  constructor(x: number, y: number) { super(x - 4, y - 8); this.w = 22; this.h = 24; }
  onTouch(game: Game): void {
    if (!game.state.level.bossDefeated) return;
    game.winGame();
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    drawSprite(ctx, 'santa', this.cx, this.bottom);
    if (!game.state.level.bossDefeated) {
      ctx.fillStyle = '#3b3b4a';
      for (let i = 0; i < this.w; i += 4) ctx.fillRect(Math.round(this.x) + i, Math.round(this.y) - 2, 2, this.h + 2);
      ctx.fillRect(Math.round(this.x), Math.round(this.y) - 2, this.w, 2);
    }
  }
}
registerEntity('@', (x, y) => new SantaCage(x, y));

// ---------- customer tickets ----------

const SLA: Record<string, number> = { '1': 60, '2': 45, '3': 30 };
const TICKET_TITLES: Record<string, string[]> = {
  '1': ['Wishlist page 404', 'Dog is sad (see above)'],
  '2': ['Sleigh plays Jingle Bells backwards', 'The cache is cached', 'Login loops forever'],
  '3': ['Reply All on the Naughty List', 'Elf portal returns 418', 'Chimney sensor offline']
};
let ticketSeq = 1040;
export class Ticket extends Entity {
  kind = 'ticket';
  state: 'idle' | 'open' | 'closed' | 'breached' = 'idle';
  remaining = 0;
  title: string;
  code: string;
  constructor(x: number, y: number, levelId: string, idx: number) {
    super(x + 2, y + 3); this.w = 12; this.h = 10;
    const pool = TICKET_TITLES[levelId] || TICKET_TITLES['1'];
    this.title = pool[idx % pool.length];
    this.code = 'TCK-' + (ticketSeq++);
    this.remaining = (SLA[levelId] || 60) * 60;
  }
  update(game: Game): void {
    this.t++;
    if (this.state === 'idle' && Math.abs(game.player.cx - this.cx) < 200 && Math.abs(game.player.cy - this.cy) < 140) {
      this.state = 'open';
      game.sfx('talk');
      game.toast(`Tess: New ticket! "${this.title}". ${Math.round(this.remaining / 60)} seconds!`, 180);
    }
    if (this.state === 'open' && game.freeze === 0) {
      this.remaining--;
      if (this.remaining <= 0) {
        this.state = 'breached';
        game.state.level.ticketsBreached++;
        game.state.addScore(-250);
        game.sfx('error');
        game.toast('Tess: ' + line('L1-TT-03').text, 180);
        this.dead = true;
      }
    }
  }
  onTouch(game: Game): void {
    if (this.state === 'closed' || this.state === 'breached') return;
    this.state = 'closed';
    this.dead = true;
    game.state.level.ticketsClosed++;
    game.state.addScore(1000);
    game.state.addDust(15);
    game.sfx('gift');
    game.burst(this.cx, this.cy, '#4fa3ff', 14);
    game.toast('Tess: ' + line('L1-TT-02').text, 150);
  }
  draw(ctx: CanvasRenderingContext2D): void { drawSprite(ctx, 'ticket', this.cx, this.bottom + bob(this.t)); }
}
const ticketCount: Record<string, number> = {};
registerEntity('?', (x, y, _c, lv) => { ticketCount[lv.id] = (ticketCount[lv.id] || 0) + 1; return new Ticket(x, y, lv.id, ticketCount[lv.id] - 1); });

// ---------- level furniture ----------

/** Horizontal moving sleigh platform. Consecutive 'm' tiles form one platform. */
export class MovingPlatform extends Entity {
  kind = 'platform';
  platform = true as const;
  dx = 0;
  private originX: number;
  constructor(x: number, y: number, tiles: number) { super(x, y + 1); this.w = tiles * TILE; this.h = 6; this.originX = x; this.layer = 0; }
  update(game: Game): void {
    this.t++;
    if (game.freeze > 0) { this.dx = 0; return; }
    const nx = this.originX + Math.sin(this.t / 110) * 40;
    this.dx = nx - this.x;
    this.x = nx;
  }
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#ff5a6e'; ctx.fillRect(x, y, this.w, 5);
    ctx.fillStyle = '#8e1328'; ctx.fillRect(x, y + 5, this.w, 1);
    ctx.fillStyle = '#ffd447'; ctx.fillRect(x - 2, y + 6, this.w + 4, 1); ctx.fillRect(x - 2, y + 3, 1, 4);
  }
}
registerEntity('m', (x, y, _c, lv) => {
  // Only spawn at the left-most tile of a run; the loader clears the rest.
  const tx = x / TILE, ty = y / TILE;
  if (lv.grid[ty][tx - 1] === 'm-') return null;
  let n = 0;
  while (lv.grid[ty][tx + n] === 'm' || (n === 0)) { if (n > 0) lv.grid[ty][tx + n] = 'm-'; n++; if (n > 8) break; }
  return new MovingPlatform(x, y, n);
});
registerEntity('m-', () => null);

/** Icicle that drops when Pip walks underneath. */
class Icicle extends Entity {
  kind = 'icicle';
  hostile = true;
  falling = false;
  constructor(x: number, y: number) { super(x + 5, y); this.w = 6; this.h = 10; }
  update(game: Game): void {
    this.t++;
    if (!this.falling && Math.abs(game.player.cx - this.cx) < 14 && game.player.y > this.y) this.falling = true;
    if (this.falling) {
      this.vy = Math.min(6, this.vy + 0.35); this.y += this.vy;
      if (game.level.isSolidTile(Math.floor(this.cx / TILE), Math.floor(this.bottom / TILE))) { game.burst(this.cx, this.bottom, '#d8f6ff', 10); this.dead = true; }
    }
  }
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#d8f6ff'; ctx.fillRect(x, y, 6, 4); ctx.fillRect(x + 1, y + 4, 4, 3); ctx.fillRect(x + 2, y + 7, 2, 3);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 1, y, 1, 6);
  }
}
registerEntity('v', (x, y) => new Icicle(x, y));

/** Launches rolling snowballs (or coal balls in the Keep) to the left. */
class Roller extends Entity {
  kind = 'roller';
  constructor(x: number, y: number, readonly coal: boolean) { super(x, y); this.w = 16; this.h = 16; this.layer = 0; }
  update(game: Game): void {
    this.t++;
    if (game.freeze > 0) return;
    if (this.t % 180 === 0 && Math.abs(game.player.cx - this.cx) < 260) game.spawn(new RollingBall(this.x - 8, this.y + 6, this.coal));
  }
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#3b3b4a'; ctx.fillRect(x + 2, y + 6, 12, 10);
    ctx.fillStyle = '#1a1220'; ctx.fillRect(x, y + 8, 4, 6);
  }
}
class RollingBall extends Entity {
  kind = 'ball';
  hostile = true;
  constructor(x: number, y: number, readonly coal: boolean) { super(x, y); this.w = 10; this.h = 10; this.vx = -1.0; }
  update(game: Game): void {
    this.t++;
    if (game.freeze > 0) return;
    this.vy = Math.min(5, this.vy + 0.3);
    this.x += this.vx;
    const tyB = Math.floor((this.y + this.h + this.vy) / TILE);
    if (game.level.isSolidTile(Math.floor(this.cx / TILE), tyB)) { this.y = tyB * TILE - this.h; this.vy = 0; } else this.y += this.vy;
    if (game.level.isSolidTile(Math.floor(this.x / TILE), Math.floor(this.cy / TILE)) || this.t > 600) { game.burst(this.cx, this.cy, this.coal ? '#3b3b4a' : '#f4f8ff', 10); this.dead = true; }
  }
  damage(game: Game): boolean { this.dead = true; game.burst(this.cx, this.cy, '#f4f8ff', 10); return true; }
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = this.coal ? '#2a2a33' : '#f4f8ff'; ctx.fillRect(x + 2, y, 6, 10); ctx.fillRect(x, y + 2, 10, 6);
    ctx.fillStyle = this.coal ? '#ff6a00' : '#bcd0e8'; ctx.fillRect(x + 2 + ((this.t >> 2) % 3) * 2, y + 3, 2, 2);
  }
}
registerEntity('r', (x, y, _c, lv) => new Roller(x, y, lv.id === '3'));

/** Lever: opens every lever gate (Y) in the level. */
class Lever extends Entity {
  kind = 'lever';
  useLabel = 'Pull';
  pulled = false;
  constructor(x: number, y: number) { super(x + 3, y + 4); this.w = 10; this.h = 12; }
  onUse(game: Game): void {
    if (this.pulled) return;
    this.pulled = true;
    const lv = game.level;
    let opened = 0;
    for (let ty = 0; ty < lv.grid.length; ty++) for (let tx = 0; tx < lv.grid[0].length; tx++) if (lv.grid[ty][tx] === 'Y') { lv.setTile(tx, ty, '.'); opened++; }
    game.sfx('break');
    game.shake = 10;
    game.toast(opened ? 'Clunk! Somewhere, a gate creaks open.' : 'Clunk!');
  }
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#5a3620'; ctx.fillRect(x, y + 8, 10, 4);
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(this.pulled ? x + 6 : x + 2, y, 2, 9);
    ctx.fillStyle = '#ffb000'; ctx.fillRect(this.pulled ? x + 5 : x + 1, y - 2, 4, 3);
  }
}
registerEntity('K', (x, y) => new Lever(x, y));

/**
 * Placeholder for features owned by later sessions (puzzle stations, star shards,
 * fuses, boss traps, grapple hooks). Shows a marker so the map is readable and
 * tells the player what it will be.
 */
export class Marker extends Entity {
  kind = 'marker';
  useLabel = 'Inspect';
  constructor(x: number, y: number, readonly color: string, readonly label: string) { super(x + 3, y + 3); this.w = 10; this.h = 10; this.layer = 0; }
  onUse(game: Game): void { game.toast(this.label + ' (coming in a later build)', 120); }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y) + bob(game.frame + this.x);
    ctx.fillStyle = this.color; ctx.fillRect(x + 2, y, 6, 10); ctx.fillRect(x, y + 2, 10, 6);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 3, y + 2, 2, 2);
  }
}
const MARKERS: Record<string, [string, string]> = {
  p: ['#00e5c0', 'Puzzle station'],
  '+': ['#fff6a0', 'Star shard'],
  '%': ['#a6f0ff', 'Fuse'],
  Z: ['#ffe14a', 'Boss trap'],
  o: ['#ffd447', 'Grapple hook']
};
for (const [ch, [col, label]] of Object.entries(MARKERS)) registerEntity(ch, (x, y) => new Marker(x, y, col, label));

export { lines };
