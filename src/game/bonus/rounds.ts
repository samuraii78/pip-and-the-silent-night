// The five bonus rounds. Each is a tiny self-contained mini-game drawn on the
// main canvas, reskinned with the level palette and a little harder per level.
import { input } from '../../engine/input';
import { drawSprite } from '../../engine/sprites';
import { BonusGame, W, H, hit, type Box, type Palette } from './common';

interface Mote { x: number; y: number; taken: boolean }

// ---------------------------------------------------------------- Sleigh Dash

/** 30 s auto-runner over rooftops: jump gaps, grab dust trails, dodge chimney smoke. */
export class SleighDash extends BonusGame {
  private scroll = 0;
  private roofs: { x: number; w: number; y: number; chimney: number }[] = [];
  private motes: Mote[] = [];
  private py = 100; private vy = 0; private ground = false;
  private readonly speed: number;
  private nextX = 0;
  private static readonly PX = 70;

  constructor(levelId: string, pal: Palette) {
    super(levelId, pal, 30, 1);
    this.speed = 2.2 * this.diff;
    this.roofs.push({ x: -20, w: 220, y: 140, chimney: -1 });
    this.nextX = 200;
    this.py = 140 - 14;
    this.ground = true;
    while (this.nextX < W + 200) this.addRoof();
  }

  private addRoof(): void {
    const r = this.rand;
    const gap = Math.round(26 + r() * 30 * this.diff);
    const prev = this.roofs[this.roofs.length - 1];
    const x = this.nextX + gap;
    const w = Math.round(80 + r() * 90);
    const y = Math.max(110, Math.min(160, prev.y + Math.round((r() - 0.5) * 40)));
    const chimney = r() < 0.55 ? x + 24 + Math.floor(r() * (w - 48)) : -1;
    this.roofs.push({ x, w, y, chimney });
    // Dust arc over the gap, and a short line on the roof.
    const ax = this.nextX - 6, top = Math.min(prev.y, y) - 34;
    for (let i = 0; i < 4; i++) this.motes.push({ x: ax + (gap + 12) * (i / 3), y: top + Math.abs(i - 1.5) * 8, taken: false });
    for (let i = 0; i < 2; i++) { const mx = x + 30 + i * 22 + r() * 20; if (chimney < 0 || Math.abs(mx - chimney) > 18) this.motes.push({ x: mx, y: y - 14, taken: false }); }
    this.nextX = x + w;
  }

  private get box(): Box { return { x: this.scroll + SleighDash.PX - 6, y: this.py, w: 12, h: 14 }; }
  private smokeOn(r: { chimney: number }): boolean { return ((this.t + r.chimney) % 120) < 70; }

  protected step(): void {
    this.scroll += this.speed;
    while (this.nextX < this.scroll + W + 200) this.addRoof();
    this.roofs = this.roofs.filter(r => r.x + r.w > this.scroll - 40);
    this.motes = this.motes.filter(m => m.x > this.scroll - 20);
    if (this.ground && input.pressed('jump')) { this.vy = -5.6; this.ground = false; }
    if (!input.held('jump') && this.vy < -2.4) this.vy = -2.4;
    this.vy = Math.min(6, this.vy + 0.3);
    const prevBottom = this.py + 14;
    this.py += this.vy;
    this.ground = false;
    const px = this.scroll + SleighDash.PX;
    for (const r of this.roofs) {
      if (px + 6 > r.x && px - 6 < r.x + r.w && this.vy >= 0 && prevBottom <= r.y + 1 && this.py + 14 >= r.y) {
        this.py = r.y - 14; this.vy = 0; this.ground = true;
      }
      if (r.chimney >= 0 && this.smokeOn(r) && hit(this.box, { x: r.chimney - 4, y: r.y - 46, w: 12, h: 30 })) this.ouch(2);
      if (r.chimney >= 0 && hit(this.box, { x: r.chimney - 3, y: r.y - 14, w: 10, h: 14 })) { this.ouch(2); }
    }
    for (const m of this.motes) if (!m.taken && hit(this.box, { x: m.x - 4, y: m.y - 4, w: 9, h: 9 })) { m.taken = true; this.dust++; }
    if (this.py > H + 10) {
      this.ouch(3);
      const r = this.roofs.find(rr => rr.x + rr.w > px + 20) || this.roofs[this.roofs.length - 1];
      this.scroll = Math.max(this.scroll, r.x - SleighDash.PX + 8);
      this.py = r.y - 40; this.vy = 0;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = this.pal;
    this.sky(ctx, this.scroll);
    // Far skyline
    ctx.fillStyle = p.far;
    for (let i = 0; i < 12; i++) {
      const x = ((i * 61 - this.scroll * 0.3) % 400 + 400) % 400 - 40;
      ctx.fillRect(Math.round(x), 120 - (i * 37 % 30), 30, 80);
    }
    const sx = Math.round(this.scroll);
    for (const r of this.roofs) {
      const x = Math.round(r.x) - sx;
      ctx.fillStyle = p.solid; ctx.fillRect(x, r.y, r.w, H - r.y);
      ctx.fillStyle = p.edge; for (let yy = r.y + 8; yy < H; yy += 8) ctx.fillRect(x, yy, r.w, 1);
      ctx.fillStyle = p.top; ctx.fillRect(x - 2, r.y - 2, r.w + 4, 4);
      if ((r.x | 0) % 3 === 0) { ctx.fillStyle = '#ffd447'; ctx.fillRect(x + 12, r.y + 14, 6, 6); ctx.fillRect(x + r.w - 20, r.y + 14, 6, 6); }
      if (r.chimney >= 0) {
        const cx = Math.round(r.chimney) - sx;
        ctx.fillStyle = p.edge; ctx.fillRect(cx - 3, r.y - 14, 10, 14);
        ctx.fillStyle = p.top; ctx.fillRect(cx - 4, r.y - 16, 12, 3);
        if (this.smokeOn(r)) {
          ctx.fillStyle = 'rgba(200,200,210,0.75)';
          for (let k = 0; k < 4; k++) { const yy = r.y - 22 - k * 7 - ((this.t >> 1) % 7); ctx.fillRect(cx - 3 + ((k + (this.t >> 3)) % 2) * 2, yy, 8, 6); }
        }
      }
    }
    for (const m of this.motes) if (!m.taken) this.mote(ctx, Math.round(m.x) - sx, m.y);
    // Sleigh under Pip
    const bx = SleighDash.PX, by = Math.round(this.py) + 14;
    if (!(this.hurt > 0 && (this.hurt >> 2) % 2 === 0)) {
      ctx.fillStyle = '#d8283c'; ctx.fillRect(bx - 10, by - 6, 20, 6);
      ctx.fillStyle = '#ffd447'; ctx.fillRect(bx - 12, by, 24, 1); ctx.fillRect(bx + 10, by - 4, 2, 4);
    }
    this.pip(ctx, bx, by - 3, false, this.ground ? 'pip' : 'pip_jump');
  }
}

// ---------------------------------------------------------------- Chimney Drop

/** 25 s free-fall: steer through dust, avoid soot ledges. */
export class ChimneyDrop extends BonusGame {
  private depth = 0;
  private px = W / 2; private vx = 0;
  private static readonly PY = 56;
  private ledges: { y: number; left: boolean; len: number }[] = [];
  private motes: Mote[] = [];
  private nextLedge = 140;
  private nextMote = 60;
  private readonly speed: number;
  private static readonly L = 48; private static readonly R = W - 48;

  constructor(levelId: string, pal: Palette) {
    super(levelId, pal, 25, 2);
    this.speed = 2.5 * this.diff;
  }

  protected step(): void {
    this.depth += this.speed;
    const r = this.rand;
    while (this.nextLedge < this.depth + H + 40) {
      const left = r() < 0.5;
      this.ledges.push({ y: this.nextLedge, left, len: Math.round(70 + r() * 70 * this.diff) });
      this.nextLedge += Math.round(78 + r() * 50 - (this.diff - 1) * 60);
    }
    while (this.nextMote < this.depth + H + 40) {
      // Motes follow a lazy sine, nudged away from ledges.
      let x = W / 2 + Math.sin(this.nextMote / 90) * 90;
      const near = this.ledges.find(l => Math.abs(l.y - this.nextMote) < 16);
      if (near) x = near.left ? Math.max(x, ChimneyDrop.L + near.len + 14) : Math.min(x, ChimneyDrop.R - near.len - 14);
      this.motes.push({ x, y: this.nextMote, taken: false });
      this.nextMote += 38;
    }
    this.ledges = this.ledges.filter(l => l.y > this.depth - 20);
    this.motes = this.motes.filter(m => m.y > this.depth - 20);
    const left = input.held('left'), right = input.held('right');
    if (left && !right) this.vx -= 0.35; else if (right && !left) this.vx += 0.35; else this.vx *= 0.85;
    this.vx = Math.max(-3, Math.min(3, this.vx));
    this.px = Math.max(ChimneyDrop.L + 6, Math.min(ChimneyDrop.R - 6, this.px + this.vx));
    const me: Box = { x: this.px - 5, y: this.depth + ChimneyDrop.PY, w: 10, h: 14 };
    for (const l of this.ledges) {
      const lb: Box = { x: l.left ? ChimneyDrop.L : ChimneyDrop.R - l.len, y: l.y, w: l.len, h: 8 };
      if (hit(me, lb)) { this.ouch(2); this.vx = l.left ? 3 : -3; }
    }
    for (const m of this.motes) if (!m.taken && hit(me, { x: m.x - 4, y: m.y - 4, w: 9, h: 9 })) { m.taken = true; this.dust++; }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = this.pal;
    ctx.fillStyle = p.sky; ctx.fillRect(0, 0, W, H);
    // Inner chimney back wall with scrolling bricks
    ctx.fillStyle = p.far; ctx.fillRect(ChimneyDrop.L, 0, ChimneyDrop.R - ChimneyDrop.L, H);
    ctx.fillStyle = p.edge;
    const off = Math.round(this.depth) % 12;
    for (let y = -off; y < H; y += 12) for (let x = ChimneyDrop.L + ((Math.floor((y + this.depth) / 12)) % 2 ? 0 : 12); x < ChimneyDrop.R; x += 24) ctx.fillRect(x, y, 22, 1);
    // Side walls
    ctx.fillStyle = p.solid; ctx.fillRect(0, 0, ChimneyDrop.L, H); ctx.fillRect(ChimneyDrop.R, 0, W - ChimneyDrop.R, H);
    ctx.fillStyle = p.top; ctx.fillRect(ChimneyDrop.L - 2, 0, 2, H); ctx.fillRect(ChimneyDrop.R, 0, 2, H);
    for (const l of this.ledges) {
      const y = Math.round(l.y - this.depth);
      const x = l.left ? ChimneyDrop.L : ChimneyDrop.R - l.len;
      ctx.fillStyle = p.hazard; ctx.fillRect(x, y, l.len, 8);
      ctx.fillStyle = '#1a1220'; for (let i = 2; i < l.len; i += 7) ctx.fillRect(x + i, y + 8, 3, 2);
      ctx.fillStyle = p.accent; ctx.fillRect(x, y, l.len, 1);
    }
    for (const m of this.motes) if (!m.taken) this.mote(ctx, Math.round(m.x), Math.round(m.y - this.depth));
    // Speed lines
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 6; i++) ctx.fillRect(ChimneyDrop.L + 10 + i * 41, ((i * 71 - this.depth * 2) % H + H) % H, 1, 10);
    this.pip(ctx, Math.round(this.px), ChimneyDrop.PY + 14, this.vx < 0, 'pip_jump');
  }
}

// ------------------------------------------------------- Server Room Snowfall

/** 40 s: Glitch Bugs rain from the racks; swat them (X) before they reach the floor. */
export class ServerSnowfall extends BonusGame {
  private px = W / 2; private py = 0; private vx = 0; private vy = 0; private face = 1;
  private ground = true;
  private swing = 0;
  private bugs: { x: number; y: number; vy: number; phase: number; dead: number }[] = [];
  private nextSpawn = 30;
  private static readonly FLOOR = 170;
  escaped = 0;

  constructor(levelId: string, pal: Palette) {
    super(levelId, pal, 40, 3);
    this.py = ServerSnowfall.FLOOR - 14;
  }

  protected step(): void {
    const r = this.rand;
    if (--this.nextSpawn <= 0) {
      this.bugs.push({ x: 24 + r() * (W - 48), y: 30, vy: (0.55 + r() * 0.55) * this.diff, phase: r() * 6, dead: 0 });
      this.nextSpawn = Math.round(Math.max(20, 46 - this.t / 60) / this.diff);
    }
    const left = input.held('left'), right = input.held('right');
    if (left && !right) { this.vx = -2; this.face = -1; } else if (right && !left) { this.vx = 2; this.face = 1; } else this.vx = 0;
    if (this.ground && input.pressed('jump')) { this.vy = -5.4; this.ground = false; }
    if (!input.held('jump') && this.vy < -2.2) this.vy = -2.2;
    this.vy += 0.3;
    this.px = Math.max(8, Math.min(W - 8, this.px + this.vx));
    this.py += this.vy;
    if (this.py >= ServerSnowfall.FLOOR - 14) { this.py = ServerSnowfall.FLOOR - 14; this.vy = 0; this.ground = true; }
    if (input.pressed('hammer') && this.swing === 0) this.swing = 14;
    if (this.swing > 0) this.swing--;
    const swat: Box | null = this.swing > 4 ? { x: this.px - 20, y: this.py - 18, w: 40, h: 30 } : null;
    for (const b of this.bugs) {
      if (b.dead) { b.dead++; continue; }
      b.y += b.vy;
      b.x += Math.sin((this.t + b.phase * 20) / 18) * 0.5;
      const bb: Box = { x: b.x - 6, y: b.y - 6, w: 12, h: 12 };
      if (swat && hit(swat, bb)) { b.dead = 1; this.dust++; }
      else if (b.y > ServerSnowfall.FLOOR - 4) { b.dead = 1; this.escaped++; }
    }
    this.bugs = this.bugs.filter(b => b.dead < 20);
    this.status = this.escaped ? `${this.escaped} got away` : '';
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = this.pal;
    ctx.fillStyle = p.sky; ctx.fillRect(0, 0, W, H);
    // Racks along the top and back wall
    for (let x = 4; x < W; x += 40) {
      ctx.fillStyle = '#2a2f40'; ctx.fillRect(x, 0, 34, 28);
      ctx.fillStyle = p.far; ctx.fillRect(x + 2, 40, 30, ServerSnowfall.FLOOR - 40);
      for (let y = 4; y < 26; y += 5) {
        ctx.fillStyle = '#3a3f52'; ctx.fillRect(x + 2, y, 30, 3);
        ctx.fillStyle = ((x + y + (this.t >> 3)) % 3) ? '#4ee07a' : p.accent; ctx.fillRect(x + 28, y + 1, 2, 1);
      }
    }
    // Falling snow inside the server room (it's that kind of building)
    ctx.fillStyle = 'rgba(244,248,255,0.6)';
    for (let i = 0; i < 30; i++) ctx.fillRect((i * 53 + Math.round(Math.sin((this.t + i * 30) / 40) * 6)) % W, (i * 37 + this.t * (0.4 + (i % 3) * 0.2)) % H, 1, 1);
    ctx.fillStyle = p.solid; ctx.fillRect(0, ServerSnowfall.FLOOR, W, H - ServerSnowfall.FLOOR);
    ctx.fillStyle = p.top; ctx.fillRect(0, ServerSnowfall.FLOOR, W, 2);
    for (const b of this.bugs) {
      if (b.dead) { ctx.fillStyle = b.dead < 10 ? '#ffffff' : p.accent; ctx.fillRect(Math.round(b.x) - b.dead / 2, Math.round(b.y), b.dead, 1); continue; }
      drawSprite(ctx, 'bug', Math.round(b.x), Math.round(b.y) + 8, Math.sin(this.t / 10 + b.phase) > 0);
    }
    this.pip(ctx, Math.round(this.px), Math.round(this.py) + 15, this.face < 0, this.ground ? 'pip' : 'pip_jump');
    if (this.swing > 0) {
      const a = (this.swing / 14) * Math.PI;
      ctx.save(); ctx.translate(Math.round(this.px), Math.round(this.py) + 6); ctx.rotate(this.face * (a - Math.PI / 2));
      drawSprite(ctx, 'swatter', 0, -2);
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- Inbox Zero

/** 45 s: catch falling tickets before their clocks run out; three in a row pays double. */
export class InboxZero extends BonusGame {
  private px = W / 2; private py = 0; private vx = 0; private vy = 0; private face = 1; private ground = true;
  private tickets: { x: number; y: number; vy: number; life: number; max: number; gone: number; caught: boolean }[] = [];
  private nextSpawn = 20;
  combo = 0;
  best = 0;
  private static readonly FLOOR = 170;

  constructor(levelId: string, pal: Palette) {
    super(levelId, pal, 45, 4);
    this.py = InboxZero.FLOOR - 14;
  }

  protected step(): void {
    const r = this.rand;
    if (--this.nextSpawn <= 0) {
      const max = Math.round((230 + r() * 160) / this.diff);
      this.tickets.push({ x: 20 + r() * (W - 40), y: 14, vy: (0.42 + r() * 0.3) * this.diff, life: max, max, gone: 0, caught: false });
      this.nextSpawn = Math.round(Math.max(34, 62 - this.t / 90) / this.diff);
    }
    const left = input.held('left'), right = input.held('right');
    if (left && !right) { this.vx = -2.2; this.face = -1; } else if (right && !left) { this.vx = 2.2; this.face = 1; } else this.vx = 0;
    if (this.ground && input.pressed('jump')) { this.vy = -5.4; this.ground = false; }
    if (!input.held('jump') && this.vy < -2.2) this.vy = -2.2;
    this.vy += 0.3;
    this.px = Math.max(8, Math.min(W - 8, this.px + this.vx));
    this.py += this.vy;
    if (this.py >= InboxZero.FLOOR - 14) { this.py = InboxZero.FLOOR - 14; this.vy = 0; this.ground = true; }
    const me: Box = { x: this.px - 7, y: this.py - 2, w: 14, h: 16 };
    for (const tk of this.tickets) {
      if (tk.gone) { tk.gone++; continue; }
      tk.y += tk.vy; tk.life--;
      if (hit(me, { x: tk.x - 6, y: tk.y - 4, w: 12, h: 8 })) {
        tk.caught = true; tk.gone = 1;
        this.combo++; this.best = Math.max(this.best, this.combo);
        this.dust += this.combo >= 3 ? 2 : 1;
      } else if (tk.life <= 0 || tk.y > InboxZero.FLOOR - 4) { tk.gone = 1; this.combo = 0; }
    }
    this.tickets = this.tickets.filter(tk => tk.gone < 16);
    this.status = this.combo >= 3 ? `Combo ×${this.combo} · double dust!` : this.combo ? `Combo ×${this.combo}` : '';
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = this.pal;
    this.sky(ctx);
    // Big inbox tray at the bottom
    ctx.fillStyle = p.solid; ctx.fillRect(0, InboxZero.FLOOR, W, H - InboxZero.FLOOR);
    ctx.fillStyle = p.top; ctx.fillRect(0, InboxZero.FLOOR, W, 2);
    ctx.fillStyle = p.edge; for (let x = 10; x < W; x += 30) ctx.fillRect(x, InboxZero.FLOOR + 6, 18, 2);
    ctx.fillStyle = p.far; ctx.fillRect(0, 0, W, 10);
    ctx.fillStyle = p.accent; for (let x = 6; x < W; x += 24) ctx.fillRect(x, 8, 12, 2);
    for (const tk of this.tickets) {
      const x = Math.round(tk.x), y = Math.round(tk.y);
      if (tk.gone) {
        ctx.fillStyle = tk.caught ? '#4ee07a' : '#d8283c';
        ctx.fillRect(x - tk.gone, y - tk.gone, 2, 2); ctx.fillRect(x + tk.gone, y - tk.gone, 2, 2); ctx.fillRect(x, y - tk.gone * 1.5, 2, 2);
        continue;
      }
      drawSprite(ctx, 'ticket', x, y + 4);
      const pct = tk.life / tk.max;
      ctx.fillStyle = '#cfd6ee'; ctx.fillRect(x - 6, y + 6, 12, 2);
      ctx.fillStyle = pct < 0.3 ? '#d8283c' : '#3a8fd0'; ctx.fillRect(x - 6, y + 6, Math.max(1, Math.round(12 * pct)), 2);
    }
    this.pip(ctx, Math.round(this.px), Math.round(this.py) + 15, this.face < 0, this.ground ? 'pip' : 'pip_jump');
  }
}

// ---------------------------------------------------------------- Aurora Climb

/** 40 s: climb aurora ribbons that vanish a second after you touch them. */
export class AuroraClimb extends BonusGame {
  private px = W / 2; private py = 0; private vx = 0; private vy = 0; private face = 1; private ground = false;
  private camY = 0;
  private ribbons: { x: number; y: number; w: number; touched: number; solid: boolean; hue: number }[] = [];
  private motes: Mote[] = [];
  private topY = 0;
  height = 0;

  constructor(levelId: string, pal: Palette) {
    super(levelId, pal, 40, 5);
    this.ribbons.push({ x: 0, y: 170, w: W, touched: 0, solid: true, hue: 0 });
    this.py = 170 - 14;
    this.topY = 170;
    this.camY = 0;
    while (this.topY > -200) this.addRibbon();
  }

  private addRibbon(): void {
    const r = this.rand;
    const y = this.topY - Math.round(32 + r() * 10 * this.diff);
    const w = Math.round((56 - (this.diff - 1) * 40) + r() * 30);
    const last = this.ribbons[this.ribbons.length - 1];
    // Keep each ribbon within a comfortable jump of the last.
    const lastC = last.solid ? W / 2 : last.x + last.w / 2;
    const cx = Math.max(16 + w / 2, Math.min(W - 16 - w / 2, lastC + (r() - 0.5) * 150));
    this.ribbons.push({ x: Math.round(cx - w / 2), y, w, touched: 0, solid: false, hue: Math.floor(r() * 3) });
    if (r() < 0.9) this.motes.push({ x: cx + (r() - 0.5) * (w - 10), y: y - 14, taken: false });
    this.topY = y;
  }

  protected step(): void {
    while (this.topY > this.camY - 60) this.addRibbon();
    const left = input.held('left'), right = input.held('right');
    if (left && !right) { this.vx = Math.max(-2.1, this.vx - 0.4); this.face = -1; }
    else if (right && !left) { this.vx = Math.min(2.1, this.vx + 0.4); this.face = 1; }
    else this.vx *= 0.7;
    if (this.ground && input.pressed('jump')) { this.vy = -6; this.ground = false; }
    if (!input.held('jump') && this.vy < -2.2) this.vy = -2.2;
    this.vy = Math.min(6, this.vy + 0.3);
    this.px += this.vx;
    if (this.px < -6) this.px = W + 6; else if (this.px > W + 6) this.px = -6; // wrap around like a ribbon loop
    const prevBottom = this.py + 14;
    this.py += this.vy;
    this.ground = false;
    for (const rb of this.ribbons) {
      if (!rb.solid && rb.touched && this.t - rb.touched > 60) continue;
      if (this.px + 4 > rb.x && this.px - 4 < rb.x + rb.w && this.vy >= 0 && prevBottom <= rb.y + 1 && this.py + 14 >= rb.y) {
        this.py = rb.y - 14; this.vy = 0; this.ground = true;
        if (!rb.touched) rb.touched = this.t;
      }
    }
    this.ribbons = this.ribbons.filter(rb => rb.y < this.camY + H + 40 && (rb.solid || !rb.touched || this.t - rb.touched <= 60));
    const me: Box = { x: this.px - 5, y: this.py, w: 10, h: 14 };
    for (const m of this.motes) if (!m.taken && hit(me, { x: m.x - 4, y: m.y - 4, w: 9, h: 9 })) { m.taken = true; this.dust++; }
    this.motes = this.motes.filter(m => m.y < this.camY + H + 20);
    // Camera: follow upward, plus a slow rise after a grace period.
    const target = this.py - 90;
    if (target < this.camY) this.camY += (target - this.camY) * 0.15;
    if (this.t > 180) this.camY -= 0.22 * this.diff;
    this.height = Math.max(this.height, Math.round((170 - this.py) / 10));
    this.status = `Height ${this.height} m`;
    if (this.py > this.camY + H + 8) {
      this.ouch(3);
      const y = Math.round(this.camY + H - 30);
      this.ribbons.push({ x: Math.round(this.px - 30), y, w: 60, touched: 0, solid: false, hue: 1 });
      this.py = y - 30; this.vy = 0;
      this.hurt = 60;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = this.pal;
    this.sky(ctx, 0);
    // Aurora curtains in the background
    const cols = ['rgba(80,230,170,0.18)', 'rgba(160,120,255,0.16)', 'rgba(255,120,200,0.12)'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i];
      for (let x = 0; x < W; x += 4) ctx.fillRect(x, 20 + i * 18 + Math.round(Math.sin((x + this.t * (0.5 + i * 0.2)) / 30 + this.camY / 80) * 12), 4, 40);
    }
    const hues = ['#50e6aa', '#a078ff', '#ff78c8'];
    for (const rb of this.ribbons) {
      const y = Math.round(rb.y - this.camY);
      if (rb.solid) { ctx.fillStyle = p.solid; ctx.fillRect(0, y, W, H); ctx.fillStyle = p.top; ctx.fillRect(0, y, W, 2); continue; }
      const age = rb.touched ? this.t - rb.touched : 0;
      if (age > 40 && (age >> 2) % 2) continue; // flicker before vanishing
      ctx.fillStyle = hues[rb.hue];
      for (let x = 0; x < rb.w; x += 2) ctx.fillRect(rb.x + x, y + Math.round(Math.sin((x + this.t) / 6)), 2, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(rb.x, y, rb.w, 1);
    }
    for (const m of this.motes) if (!m.taken) this.mote(ctx, Math.round(m.x), Math.round(m.y - this.camY));
    this.pip(ctx, Math.round(this.px), Math.round(this.py - this.camY) + 15, this.face < 0, this.ground ? 'pip' : 'pip_jump');
  }
}

export const ROUND_CLASSES = [SleighDash, ChimneyDrop, ServerSnowfall, InboxZero, AuroraClimb];
