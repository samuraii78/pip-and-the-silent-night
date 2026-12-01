// Level modules. Each level session owns its own file and registers
// level-specific entities with registerEntity(char, factory, '<levelId>')
// and per-frame logic with levelInits.push(g => ...).
import './level1';
import './level2';
import './level3';
import { levelInits } from '../game/game';

// Shared: the right-most checkpoint in each level is Santa's Mailbox at the boss door.
levelInits.push(g => {
  const cps = g.entities.filter(e => (e as { kind?: string }).kind === 'checkpoint') as unknown as { x: number; mailbox: boolean }[];
  if (cps.length) cps.reduce((a, b) => (b.x > a.x ? b : a)).mailbox = true;
});
