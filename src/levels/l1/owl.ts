// Puzzle: The Riddling Snow Owl. Perched by the spike pit; three right answers
// freeze the dashed 'U' outline into a solid ice bridge, one third at a time.
import { Entity } from '../../entities/entity';
import { drawSprite, anim } from '../../engine/sprites';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { ChoicePanel } from './choice';
import { drawRiddle, shuffledAnswers, planks, type Riddle } from './riddles';
import { l1, usedRiddles } from './state';

const panel = new ChoicePanel();
const NEEDED = 3;

/** A snowball the owl drops on a wrong answer. Messy, not harmful. */
export class OwlSnowball extends Entity {
  kind = 'owlsnow';
  layer = 3;
  constructor(x: number, y: number) { super(x - 3, y); this.w = 6; this.h = 6; }
  update(game: Game): void {
    this.t++;
    this.vy = Math.min(5, this.vy + 0.25);
    this.y += this.vy;
    const p = game.player;
    if (this.overlaps(p) || this.y > p.bottom + 40 || game.level.isSolidTile(Math.floor(this.cx / TILE), Math.floor(this.bottom / TILE))) {
      this.dead = true;
      game.burst(this.cx, this.bottom, '#f4f8ff', 14, 1.6);
      game.sfx('hit');
      if (this.overlaps(p)) game.shake = 4;
    }
  }
  draw(ctx: CanvasRenderingContext2D): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#f4f8ff'; ctx.fillRect(x + 1, y, 4, 6); ctx.fillRect(x, y + 1, 6, 4);
    ctx.fillStyle = '#bcd0e8'; ctx.fillRect(x + 3, y + 3, 2, 2);
  }
}

export class OwlStation extends Entity {
  kind = 'owl';
  useLabel = 'Talk';
  layer = 0;
  talked = false;
  current: Riddle | null = null;
  answers: string[] = [];
  /** Bridge tiles, left to right. */
  bridge: [number, number][] = [];

  constructor(x: number, y: number, bridge: [number, number][]) {
    super(x, y - 4); this.w = 16; this.h = 20;
    this.bridge = bridge;
  }

  get solved(): boolean { return l1.planks >= NEEDED; }

  onUse(game: Game): void {
    if (panel.open) return;
    game.sfx('talk');
    if (this.solved) { game.say([line('L1-OW-06')]); return; }
    if (!this.talked) {
      this.talked = true;
      game.say([line('L1-OW-01'), line('L1-OW-02')], () => this.ask(game));
      return;
    }
    this.ask(game, this.current ? undefined : line('L1-OW-08').text);
  }

  private nextRiddle(game: Game): void {
    this.current = drawRiddle(usedRiddles(game.state), Math.random, undefined, this.current?.id);
    this.answers = shuffledAnswers(this.current, Math.random);
  }

  private ask(game: Game, note?: string): void {
    if (!this.current) this.nextRiddle(game);
    const r = this.current!;
    game.scene = 'menu';
    panel.show({
      who: 'Snow Owl', portrait: 'owl', note, question: r.q, options: this.answers,
      footer: 'Bridge: ' + '■'.repeat(l1.planks) + '□'.repeat(NEEDED - l1.planks),
      onPick: i => this.answer(game, i),
      onCancel: () => { game.scene = 'play'; }
    });
  }

  private answer(game: Game, i: number): void {
    const r = this.current!;
    const right = this.answers[i] === r.a;
    if (right) {
      this.freezePlank(game, l1.planks);
      l1.planks++;
      this.current = null;
      if (this.solved) {
        panel.close();
        game.scene = 'play';
        game.state.level.puzzlesSolved.add('owl');
        game.state.addDust(20);
        game.state.addScore(1500);
        game.sfx('win');
        game.say([line('L1-OW-05')]);
        return;
      }
      game.sfx('gift');
      this.ask(game, line(l1.planks === 1 ? 'L1-OW-03' : 'L1-OW-07').text);
      return;
    }
    // Wrong: a snowball, five seconds on the clock, and a fresh riddle next time.
    panel.close();
    game.scene = 'play';
    this.current = null;
    game.state.level.timeMs += 5000;
    game.sfx('error');
    game.spawn(new OwlSnowball(game.player.cx, game.player.y - 70));
    game.toast('Snow Owl: ' + line('L1-OW-04').text + ' (+5 s)', 200);
  }

  private freezePlank(game: Game, idx: number): void {
    const parts = planks(this.bridge.length, NEEDED);
    const [a, b] = parts[idx] || [0, 0];
    for (let k = a; k < b; k++) {
      const [tx, ty] = this.bridge[k];
      game.level.setTile(tx, ty, '~');
      game.burst(tx * TILE + 8, ty * TILE + 4, '#d8f6ff', 12, 1.5);
    }
    game.sfx('melt');
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    // Perch post with a snowy cap.
    ctx.fillStyle = '#5a3620'; ctx.fillRect(x + 6, y + 10, 4, 10);
    ctx.fillStyle = '#a0683c'; ctx.fillRect(x + 1, y + 9, 14, 3);
    ctx.fillStyle = '#eef4ff'; ctx.fillRect(x + 1, y + 8, 14, 1);
    const blink = (game.frame + 37) % 200 < 6;
    drawSprite(ctx, blink ? 'owl_2' : anim('owl', game.frame), this.cx, y + 10 + (blink ? 0 : Math.round(Math.sin(game.frame / 30))), game.player.cx < this.cx);
    if (!this.solved && game.player.overlaps({ x: this.x - 8, y: this.y - 4, w: this.w + 16, h: this.h + 8 })) {
      ctx.fillStyle = '#00e5c0'; ctx.fillRect(Math.round(this.cx) - 4, y - 14, 8, 7);
      ctx.fillStyle = '#12172e'; ctx.fillRect(Math.round(this.cx) - 1, y - 13, 2, 3); ctx.fillRect(Math.round(this.cx) - 1, y - 9, 2, 1);
    }
  }
}

/** Close the panel if the level is reloaded while it is open. */
export function closeOwlPanel(): void { panel.close(); }
