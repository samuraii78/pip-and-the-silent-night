// Boss traps placed by the 'Z' markers: the workshop bell tower (sky) and the
// firewall generator in the dungeon cell under the arena.
import { Entity, type DamageSource } from '../../entities/entity';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { l3 } from './state';
import { Baron } from './baron';
import { playTowerBell } from './bells';

const MAX_RINGS = 3;
const STUN_FRAMES = 4 * 60;

/** Workshop bell on the tower above the arena. Hammer it while the Baron is fighting. */
export class BellTower extends Entity {
  kind = 'belltower';
  useLabel = 'Bell';
  layer = 0;
  private swingT = 0;
  private cd = 0;
  constructor(x: number, y: number) { super(x + 1, y); this.w = 14; this.h = 16; }

  update(): void { this.t++; if (this.swingT > 0) this.swingT--; if (this.cd > 0) this.cd--; }

  onUse(game: Game): void {
    game.toast(l3.bellRings >= MAX_RINGS ? 'The bell is cracked. Three rings was all it had.' : 'A big workshop bell. Give it a whack with the hammer (X).', 120);
  }

  damage(game: Game, src: DamageSource): boolean {
    if (src !== 'hammer' && src !== 'swatter') return false;
    if (this.cd > 0) return true;
    this.cd = 30;
    if (l3.bellRings >= MAX_RINGS) { game.sfx('hit'); game.toast('Clonk. The bell is cracked. Three rings was all it had.', 100); return true; }
    const baron = game.entities.find(e => e instanceof Baron && !e.dead) as Baron | undefined;
    if (!baron || !baron.awake) {
      this.swingT = 20;
      game.sfx('hit');
      if (!l3.said.has('bell-early')) { l3.said.add('bell-early'); game.say([line('L3-BT-01')]); }
      else game.toast('Save the bell for the Baron.', 80);
      return true;
    }
    l3.bellRings++;
    this.swingT = 60;
    playTowerBell();
    game.shake = 10;
    game.burst(this.cx, this.cy, '#ffd447', 18, 2);
    baron.stunFor(game, STUN_FRAMES);
    const left = MAX_RINGS - l3.bellRings;
    const tail = left > 0 ? ` (${left} ring${left === 1 ? '' : 's'} left)` : ' (the bell cracks!)';
    if (!l3.said.has('bell')) {
      l3.said.add('bell');
      game.say([line('L3-BH-06')], () => game.toast('He\'s stunned for 4 seconds. Get down there!' + tail, 160));
    } else game.toast('Baron Humbug: ' + line('L3-BH-06').text + tail, 160);
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    // Frame
    ctx.fillStyle = '#5a3620'; ctx.fillRect(x - 1, y, 2, 16); ctx.fillRect(x + 13, y, 2, 16); ctx.fillRect(x - 1, y, 16, 2);
    // Bell, swinging after a ring
    const swing = this.swingT > 0 ? Math.sin(this.swingT / 4) * (this.swingT / 60) * 0.5 : 0;
    ctx.save();
    ctx.translate(x + 7, y + 2);
    ctx.rotate(swing);
    const cracked = l3.bellRings >= MAX_RINGS;
    ctx.fillStyle = cracked ? '#b07800' : '#ffd447';
    ctx.fillRect(-3, 1, 6, 3); ctx.fillRect(-4, 4, 8, 4); ctx.fillRect(-5, 8, 10, 2);
    ctx.fillStyle = '#c9922a'; ctx.fillRect(-5, 9, 10, 1);
    ctx.fillStyle = '#5a3620'; ctx.fillRect(-1, 10, 2, 2);
    if (cracked) { ctx.fillStyle = '#1a1220'; ctx.fillRect(0, 3, 1, 3); ctx.fillRect(1, 6, 1, 2); }
    ctx.restore();
    // Rings left
    for (let i = 0; i < MAX_RINGS; i++) {
      ctx.fillStyle = i < MAX_RINGS - l3.bellRings ? '#ffd447' : '#3b3b4a';
      ctx.fillRect(x + 2 + i * 4, y + 14, 2, 2);
    }
    if (this.swingT > 30 && (game.frame >> 2) % 2) {
      ctx.fillStyle = '#f4f8ff';
      ctx.fillRect(x - 5, y + 4, 2, 1); ctx.fillRect(x - 6, y + 7, 3, 1); ctx.fillRect(x + 17, y + 4, 2, 1); ctx.fillRect(x + 17, y + 7, 3, 1);
    }
  }
}

/** Firewall generator under the arena. With the Security Pass, switch it off. */
export class Generator extends Entity {
  kind = 'generator';
  useLabel = 'Generator';
  layer = 0;
  constructor(x: number, y: number) { super(x, y); this.w = 16; this.h = 16; }

  onUse(game: Game): void {
    if (l3.generatorOff) { game.toast('Generator: off. Peaceful down here now.', 90); return; }
    if (!game.state.has('pass')) {
      if (!l3.said.has('gen')) { l3.said.add('gen'); game.say([line('L3-GN-02')]); }
      else game.toast('The panel wants a Security Pass.', 90);
      return;
    }
    l3.generatorOff = true;
    game.sfx('break');
    game.shake = 12;
    game.burst(this.cx, this.cy, '#ff6a00', 20, 2);
    game.burst(this.cx, this.cy, '#3b3b4a', 12, 1.5);
    game.say([line('L3-GN-01')], () => game.toast('No coal shield in phase 2, and no Malware Imps.', 200));
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y), on = !l3.generatorOff;
    ctx.fillStyle = '#3b3b4a'; ctx.fillRect(x, y + 3, 16, 13);
    ctx.fillStyle = '#6d6385'; ctx.fillRect(x + 1, y + 4, 14, 1);
    ctx.fillStyle = on ? '#ff6a00' : '#2a2a33';
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 3 + i * 4, y + 7, 2, 6);
    ctx.fillStyle = on ? ((game.frame >> 3) % 2 ? '#4ee07a' : '#2fa84f') : '#d8283c';
    ctx.fillRect(x + 13, y + 5, 2, 2);
    // Badge reader
    ctx.fillStyle = '#ffd447'; ctx.fillRect(x + 1, y + 6, 1, 4);
    if (on && (game.frame + x) % 30 < 4) {
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(x + 4 + ((game.frame >> 1) % 8), y + 1, 1, 2);
      ctx.fillRect(x + 7 + ((game.frame >> 2) % 5), y, 1, 1);
    }
  }
}
