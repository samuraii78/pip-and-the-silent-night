// Level 2 · Frostbite Caverns.
//  - Grump Yeti boss ('M'), arena gate, icicle chandelier ('Z' in the sky),
//    heater gauge ('Z' underground) and heater module.
//  - Outdated modules ('D'): 3 s Update Wrench update (hold E), phantoms every 20 s.
//  - Puzzle stations ('p'): Flooded Vault, Dependency Stack, Patch the Server Farm.
// See src/levels/l2/* for the pieces.
import { registerEntity } from '../entities/entity';
import { levelInits } from '../game/game';
import { TILE } from '../world/tiles';
import { GrumpYeti, ChandelierAnchor, HeaterGauge } from './l2/yeti';
import { ModuleEntity } from './l2/modules';
import { VaultStation, StackStation, ServerFarmStation } from './l2/stations';
import { findModules } from './l2/logic';
import { resetL2 } from './l2/state';

const ID = '2';
const UNDERGROUND_ROW = 14;

registerEntity('M', (x, y) => new GrumpYeti(x, y), ID);

registerEntity('Z', (x, y) => (y / TILE >= UNDERGROUND_ROW ? new HeaterGauge(x, y) : new ChandelierAnchor(x, y)), ID);

registerEntity('p', (x, y) => {
  const tx = x / TILE, ty = y / TILE;
  if (ty >= UNDERGROUND_ROW) return new VaultStation(tx, ty);
  if (tx < 64) return new StackStation(tx, ty);
  return new ServerFarmStation(tx, ty);
}, ID);

levelInits.push(g => {
  if (g.level.id !== ID) return;
  resetL2(g);
  for (const e of g.entities) {
    if (e instanceof ChandelierAnchor) e.scan(g);
    if (e instanceof VaultStation) e.scan(g);
    if (e instanceof StackStation) e.setup(g);
  }
  // One module entity per group of 'D' tiles; the one closest to the heater gauge is the heater.
  const gauge = g.entities.find(e => e instanceof HeaterGauge);
  const mods = findModules(g.level.grid).map(tiles => new ModuleEntity(tiles));
  if (gauge && mods.length) {
    const d = (m: ModuleEntity) => Math.hypot(m.cx - gauge.cx, m.cy - gauge.cy);
    mods.reduce((a, b) => (d(b) < d(a) ? b : a)).heater = true;
  }
  for (const m of mods) g.spawn(m);
});
