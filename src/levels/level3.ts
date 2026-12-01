// Level 3: Humbug Keep.
//  - Baron Humbug ('B'), three phases, with the bell tower / monocle glint / generator traps
//  - Firewalls ('!'): stand next to one with the Security Pass and press E
//  - Raise the Power, Lower the Bridge: three fuses ('%') + winch terminal ('p' by the moat)
//  - The Carol Lock: music box in the great hall + bell keypad ('p' on the ramparts)
//  - Finale: the cage opens once the Baron is down; touching it closes the P1 ticket and wins
// Everything lives in ./l3; this file only wires it into the registry and the level init.
import { registerEntity } from '../entities/entity';
import { Npc } from '../entities/common';
import { levelInits, type Game } from '../game/game';
import { TILE } from '../world/tiles';
import type { Sfx } from '../engine/audio';
import { resetL3, l3 } from './l3/state';
import { Baron } from './l3/baron';
import { BellTower, Generator } from './l3/traps';
import { Fuse, WinchStation, makeDrawbridge } from './l3/drawbridge';
import { CarolStation, MusicBox } from './l3/carolLock';
import { setupFirewalls } from './l3/firewalls';
import { KeepCage, MuteField } from './l3/finale';

registerEntity('B', (x, y) => new Baron(x, y), '3');
// 'Z' up on the tower (row 2) is the workshop bell; the one in the dungeon is the generator.
registerEntity('Z', (x, y) => (y < 8 * TILE ? new BellTower(x, y) : new Generator(x, y)), '3');
registerEntity('%', (x, y) => new Fuse(x, y), '3');
// 'p' on the ramparts is the Carol Lock keypad; the one by the moat is the winch.
registerEntity('p', (x, y) => (y < 8 * TILE ? new CarolStation(x, y) : new WinchStation(x, y)), '3');
registerEntity('@', (x, y) => new KeepCage(x, y), '3');

/**
 * Percival ('2' at 62,11) stands on top of the store stall ('$' at 63,11), so E found him
 * first and the store was unreachable. In the Keep, talking to him opens the store instead.
 * TODO once the economy PR merges: call openStore(game, '3') from src/game/store.ts here.
 */
class Percival extends Npc {
  constructor(x: number, y: number) { super(x, y, 'penguin', ['L3-PE-01'], ['L3-PE-01']); }
  onUse(game: Game): void {
    const store = game.entities.find(e => (e as { kind?: string }).kind === 'store' && !e.dead);
    if (store?.onUse) store.onUse(game); else super.onUse(game);
  }
}
registerEntity('2', (x, y) => new Percival(x, y), '3');

/** The music box sits on the great-hall floor, between the second Phishing Elf and the updraft. */
const MUSIC_BOX: [number, number] = [40, 11];

const SFX_WRAPPED = Symbol('l3-sfx');

/** Phase-3 mute field silences Pip's jumps. Wraps game.sfx once per Game. */
function wrapSfx(g: Game): void {
  const gg = g as Game & { [SFX_WRAPPED]?: boolean };
  if (gg[SFX_WRAPPED]) return;
  gg[SFX_WRAPPED] = true;
  const orig = g.sfx.bind(g);
  g.sfx = (name: Sfx) => {
    if (l3.muteField && g.level?.id === '3' && (name === 'jump' || name === 'jingle')) return;
    orig(name);
  };
}

levelInits.push(g => {
  if (g.level.id !== '3') { l3.muteField = false; return; }
  resetL3();
  wrapSfx(g);
  setupFirewalls(g);
  const bridge = makeDrawbridge(g);
  if (bridge) g.spawn(bridge);
  g.spawn(new MusicBox(MUSIC_BOX[0] * TILE, MUSIC_BOX[1] * TILE));
  g.spawn(new MuteField(g));
  g.levelHooks.push(() => l3.carol.tick());
  if (g.debug) (window as unknown as { pipL3: () => typeof l3 }).pipL3 = () => l3;
});
