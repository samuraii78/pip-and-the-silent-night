// Firewalls ('!') in Humbug Keep: stand next to one with the Security Pass and press E.
// Each connected group of '!' tiles gets an invisible badge reader. The rampart vault
// group also opens when the Carol Lock is solved.
import { Entity } from '../../entities/entity';
import { TILE } from '../../world/tiles';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { l3, type FirewallGroup } from './state';

export class FirewallLock extends Entity {
  kind = 'firewall';
  useLabel = 'Badge in';
  layer = 0;
  constructor(readonly group: FirewallGroup) {
    super(0, 0);
    const xs = group.tiles.map(t => t[0]), ys = group.tiles.map(t => t[1]);
    this.x = Math.min(...xs) * TILE - 2; this.y = Math.min(...ys) * TILE - 2;
    this.w = (Math.max(...xs) - Math.min(...xs) + 1) * TILE + 4;
    this.h = (Math.max(...ys) - Math.min(...ys) + 1) * TILE + 4;
  }
  update(): void { this.t++; if (this.group.open) this.dead = true; }
  onUse(game: Game): void {
    if (this.group.open) return;
    if (game.state.has('pass')) { openFirewall(game, this.group, 'Security Pass accepted. Firewall down!'); return; }
    if (!l3.said.has('fw')) { l3.said.add('fw'); game.say([line('L3-FW-01')], () => this.hint(game)); }
    else this.hint(game);
  }
  private hint(game: Game): void {
    game.toast(this.group.vault ? 'Firewall: needs a Security Pass... or the right carol on the bell keypad.' : 'Firewall: needs a Security Pass (stand next to it and press E).', 180);
  }
  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    // A little badge reader on the wall face, blinking red.
    const x = Math.round(this.x) - 1, y = Math.round(this.y + this.h / 2) - 3;
    ctx.fillStyle = '#1a1220'; ctx.fillRect(x, y, 4, 7);
    ctx.fillStyle = (game.frame >> 4) % 2 ? '#d8283c' : '#5a1a26'; ctx.fillRect(x + 1, y + 1, 2, 2);
    ctx.fillStyle = '#ffd447'; ctx.fillRect(x + 1, y + 4, 2, 1);
  }
}

export function openFirewall(game: Game, group: FirewallGroup, msg: string): void {
  if (group.open) return;
  group.open = true;
  for (const [tx, ty] of group.tiles) {
    game.level.setTile(tx, ty, '.');
    game.burst(tx * TILE + 8, ty * TILE + 8, '#ff6a00', 8, 1.5);
  }
  game.sfx('break');
  game.shake = 6;
  game.toast(msg, 150);
}

/** Group the '!' tiles, flag the vault (the one up on the ramparts) and spawn badge readers. */
export function setupFirewalls(game: Game): void {
  const g = game.level.grid;
  const seen = new Set<string>();
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (g[y][x] !== '!' || seen.has(x + ',' + y)) continue;
    const tiles: [number, number][] = [];
    const q: [number, number][] = [[x, y]];
    seen.add(x + ',' + y);
    while (q.length) {
      const [cx, cy] = q.pop()!;
      tiles.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (g[ny]?.[nx] === '!' && !seen.has(nx + ',' + ny)) { seen.add(nx + ',' + ny); q.push([nx, ny]); }
      }
    }
    const group: FirewallGroup = { tiles, open: false, vault: Math.max(...tiles.map(t => t[1])) < 6 };
    l3.firewalls.push(group);
    game.spawn(new FirewallLock(group));
  }
}
