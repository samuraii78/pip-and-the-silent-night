// The 13-tool catalogue, the five-slot store stock per level, and the pure
// economy rules (buying, consumable stacking, bonus-round payouts). Matches the
// design canvas board "Tools and level stores" and "Challenges, bonus rounds and scores".
// No DOM in here: unit tests import this file directly.
import type { ToolId } from '../world/tiles';
import type { RunState } from './state';

export type ConsumableId = 'globe' | 'shield' | 'bomb';
export type Role = 'Starter' | 'Combat' | 'Route' | 'Survival' | 'Utility' | 'Speed';

export interface ToolDef {
  id: ToolId;
  name: string;
  /** Dust price in stores; 0 for the free starter tools. */
  price: number;
  role: Role;
  description: string;
  consumable: boolean;
  /** Consumables: how many one purchase adds. */
  perBuy?: number;
  /** Consumables: the most Pip can carry. */
  maxStack?: number;
  /** Sprite name in engine/sprites.ts. */
  sprite: string;
}

export const CATALOG: Record<ToolId, ToolDef> = {
  hammer: { id: 'hammer', name: 'Candy Cane Hammer', price: 0, role: 'Starter', consumable: false, sprite: 'hammer', description: 'Smashes cracked candy bricks, bonks Nutcrackers and Imps. Two hits for a Snowman.' },
  torch: { id: 'torch', name: 'Cocoa Torch', price: 0, role: 'Starter', consumable: false, sprite: 'torch', description: 'Lobs a blob of hot cocoa that melts ice blocks and Snowmen. Two on screen at once.' },
  boots: { id: 'boots', name: 'Jingle Boots', price: 0, role: 'Starter', consumable: false, sprite: 'boots', description: 'Double jump with a jingle. Opens the high routes in the Keep.' },
  swatter: { id: 'swatter', name: 'Bug Swatter', price: 40, role: 'Combat', consumable: false, sprite: 'swatter', description: 'Hammer upgrade: wider swing, Glitch Bugs die without splitting.' },
  goggles: { id: 'goggles', name: 'Scanner Goggles', price: 60, role: 'Route', consumable: false, sprite: 'goggles', description: 'Shows hidden platforms and secret gifts; outlines Phishing Elves in red.' },
  heart: { id: 'heart', name: 'Gingerbread Heart', price: 30, role: 'Survival', consumable: false, sprite: 'heart', description: '+1 max heart for the rest of the run.' },
  grapple: { id: 'grapple', name: 'Tinsel Grapple', price: 80, role: 'Route', consumable: false, sprite: 'grapple', description: 'V near a bauble hook to swing. Opens the sky routes.' },
  globe: { id: 'globe', name: 'Snow Globe', price: 25, role: 'Utility', consumable: true, perBuy: 1, maxStack: 3, sprite: 'globe', description: 'Consumable. Freezes enemies and ticket clocks for 5 seconds.' },
  wrench: { id: 'wrench', name: 'Update Wrench', price: 70, role: 'Route', consumable: false, sprite: 'wrench', description: 'Updates old module blocks in three seconds. Opens shortcuts, removes Phantoms.' },
  shield: { id: 'shield', name: 'Hotfix Shield', price: 35, role: 'Survival', consumable: true, perBuy: 1, maxStack: 3, sprite: 'shield', description: 'Consumable. Absorbs the next hit. Stacks up to three.' },
  sled: { id: 'sled', name: 'Sled Board', price: 60, role: 'Speed', consumable: false, sprite: 'sled', description: 'Down + jump on ice to ride. Fast, and it flattens anything in the way.' },
  pass: { id: 'pass', name: 'Security Pass', price: 70, role: 'Route', consumable: false, sprite: 'pass', description: 'Opens firewall gates to the vault route.' },
  bomb: { id: 'bomb', name: 'Peppermint Bomb', price: 50, role: 'Combat', consumable: true, perBuy: 3, maxStack: 6, sprite: 'bomb', description: 'Consumable ×3. Breaks cracked walls from range, stuns Imp packs.' }
};

export interface StoreSlot {
  tool: ToolId;
  /** Shown instead of the catalogue description (restock notes). */
  note?: string;
  /** Keeper line ID played when the slot is highlighted. */
  hover: string;
}

export interface StoreDef {
  levelId: string;
  name: string;
  keeper: string;
  sprite: string;
  slots: StoreSlot[];
  lines: { open: string; poor: string; buy: string; leave: string; soldOut: string; full: string };
}

/** Five slots per level, in the order of the Tools board. */
export const STORES: Record<string, StoreDef> = {
  '1': {
    levelId: '1', name: "Ginger Snapp's Cookie Stand", keeper: 'Ginger Snapp', sprite: 'ginger',
    slots: [
      { tool: 'swatter', hover: 'L1-GS-02' },
      { tool: 'goggles', hover: 'L1-GS-03' },
      { tool: 'heart', hover: 'L1-GS-07' },
      { tool: 'grapple', hover: 'L1-GS-08' },
      { tool: 'globe', hover: 'L1-GS-09' }
    ],
    lines: { open: 'L1-GS-01', poor: 'L1-GS-04', buy: 'L1-GS-05', leave: 'L1-GS-06', soldOut: 'L1-GS-10', full: 'L1-GS-11' }
  },
  '2': {
    levelId: '2', name: "Frostwhisker's Cave Shop", keeper: 'Frostwhisker', sprite: 'hermit',
    slots: [
      { tool: 'wrench', hover: 'L2-FW-04' },
      { tool: 'shield', hover: 'L2-FS-02' },
      { tool: 'heart', note: 'Restock: a second chance to buy +1 max heart.', hover: 'L2-FS-03' },
      { tool: 'sled', hover: 'L2-FS-04' },
      { tool: 'globe', note: 'Restock of the level 1 consumable.', hover: 'L2-FS-05' }
    ],
    lines: { open: 'L2-FS-01', poor: 'L2-FS-06', buy: 'L2-FS-07', leave: 'L2-FS-08', soldOut: 'L2-FS-09', full: 'L2-FS-10' }
  },
  '3': {
    levelId: '3', name: "Percival's Pop-up", keeper: 'Percival', sprite: 'penguin',
    slots: [
      { tool: 'pass', hover: 'L3-PE-02' },
      { tool: 'bomb', hover: 'L3-PS-01' },
      { tool: 'globe', note: 'Restock: freezes enemies and ticket clocks for 5 seconds.', hover: 'L3-PS-02' },
      { tool: 'shield', note: 'Restock. Absorbs the next hit, stacks up to three.', hover: 'L3-PS-03' },
      { tool: 'goggles', note: 'Second chance to buy if skipped in level 1. Needed for the Phishing challenge.', hover: 'L3-PS-04' }
    ],
    lines: { open: 'L3-PE-01', poor: 'L3-PS-05', buy: 'L3-PS-06', leave: 'L3-PS-07', soldOut: 'L3-PS-08', full: 'L3-PS-09' }
  }
};

// ---------------- per-run economy state ----------------

export type GadgetId = 'globe' | 'bomb' | 'grapple' | 'sled';
export const GADGET_ORDER: GadgetId[] = ['globe', 'bomb', 'grapple', 'sled'];

export interface Economy {
  /** Store slots bought this run, "levelId:slotIndex" (hearts are one per slot). */
  bought: Set<string>;
  /** Bonus rounds that already paid out this run, "levelId:roundIndex". */
  bonusPaid: Set<string>;
  /** Gadget V uses when no grapple hook is in reach. */
  gadget: GadgetId | null;
}

// Kept beside RunState rather than inside it, so state.ts stays untouched.
const econ = new WeakMap<RunState, Economy>();
export function economyOf(state: RunState): Economy {
  let e = econ.get(state);
  if (!e) { e = { bought: new Set(), bonusPaid: new Set(), gadget: null }; econ.set(state, e); }
  return e;
}

export type SlotStatus = 'available' | 'poor' | 'soldOut' | 'full';

export function consumableCount(state: RunState, id: ToolId): number {
  return id === 'globe' || id === 'shield' || id === 'bomb' ? state.consumables[id] : 0;
}

export function slotStatus(state: RunState, levelId: string, slot: number): SlotStatus {
  const store = STORES[levelId];
  const s = store?.slots[slot];
  if (!s) return 'soldOut';
  const def = CATALOG[s.tool];
  if (def.consumable) {
    if (consumableCount(state, s.tool) >= def.maxStack!) return 'full';
  } else if (s.tool === 'heart') {
    if (economyOf(state).bought.has(levelId + ':' + slot)) return 'soldOut';
  } else if (state.has(s.tool)) return 'soldOut';
  return state.dust >= def.price ? 'available' : 'poor';
}

/** Try to buy a store slot. Deducts dust and grants the tool. Returns the slot status before buying ('available' means bought). */
export function buy(state: RunState, levelId: string, slot: number): SlotStatus {
  const st = slotStatus(state, levelId, slot);
  if (st !== 'available') return st;
  const tool = STORES[levelId].slots[slot].tool;
  const def = CATALOG[tool];
  state.dust -= def.price;
  economyOf(state).bought.add(levelId + ':' + slot);
  if (def.consumable) {
    const id = tool as ConsumableId;
    state.consumables[id] = Math.min(def.maxStack!, state.consumables[id] + (def.perBuy || 1));
  } else if (tool === 'heart') {
    state.maxHearts++;
    state.hearts = Math.min(state.maxHearts, state.hearts + 1);
  } else state.tools.add(tool);
  const e = economyOf(state);
  if (!e.gadget && isGadgetReady(state, tool as GadgetId)) e.gadget = tool as GadgetId;
  return 'available';
}

// ---------------- gadgets (V) ----------------

export function isGadgetReady(state: RunState, g: GadgetId): boolean {
  if (g === 'globe' || g === 'bomb') return state.consumables[g] > 0;
  if (g === 'grapple' || g === 'sled') return state.has(g);
  return false;
}

export function ownedGadgets(state: RunState): GadgetId[] {
  return GADGET_ORDER.filter(g => isGadgetReady(state, g));
}

/** The gadget V uses: the selected one if still usable, otherwise the first usable one. */
export function currentGadget(state: RunState): GadgetId | null {
  const e = economyOf(state);
  if (e.gadget && isGadgetReady(state, e.gadget)) return e.gadget;
  const owned = ownedGadgets(state);
  e.gadget = owned[0] || null;
  return e.gadget;
}

/** Shift: select the next usable gadget. */
export function cycleGadget(state: RunState): GadgetId | null {
  const owned = ownedGadgets(state);
  const e = economyOf(state);
  if (!owned.length) { e.gadget = null; return null; }
  const i = e.gadget ? owned.indexOf(e.gadget) : -1;
  e.gadget = owned[(i + 1) % owned.length];
  return e.gadget;
}

export const GADGET_NAMES: Record<GadgetId, string> = { globe: 'Globe', bomb: 'Bomb', grapple: 'Grapple', sled: 'Sled' };

// ---------------- bonus rounds ----------------

export interface BonusDef { name: string; seconds: number; maxDust: number; blurb: string; controls: string }

/** Challenge i unlocks bonus round i (design board 05). */
export const BONUS_ROUNDS: BonusDef[] = [
  { name: 'Sleigh Dash', seconds: 30, maxDust: 60, blurb: 'Auto-running sleigh ride. Jump between rooftops, collect dust trails, dodge chimney smoke.', controls: 'Z / Space jump (hold for higher)' },
  { name: 'Chimney Drop', seconds: 25, maxDust: 50, blurb: 'Free-fall down a long chimney, steering through dust and around soot ledges.', controls: 'Left / Right steer' },
  { name: 'Server Room Snowfall', seconds: 40, maxDust: 50, blurb: 'Glitch Bugs rain from the racks. Swat them for dust before they reach the floor.', controls: 'Left / Right move · Z jump · X swat' },
  { name: 'Inbox Zero', seconds: 45, maxDust: 60, blurb: 'Tickets drop with tiny clocks. Catch each before it expires; combos pay double.', controls: 'Left / Right move · Z jump' },
  { name: 'Aurora Climb', seconds: 40, maxDust: 40, blurb: 'Vertical climb on aurora ribbons that vanish a second after you touch them.', controls: 'Left / Right move · Z jump' }
];

export function unlockedRounds(state: RunState, levelId: string): number[] {
  return (state.challenges[levelId] || []).map((done, i) => (done ? i : -1)).filter(i => i >= 0 && i < BONUS_ROUNDS.length);
}

export function bonusAlreadyPaid(state: RunState, levelId: string, round: number): boolean {
  return economyOf(state).bonusPaid.has(levelId + ':' + round);
}

/**
 * Pay out a finished bonus round. Dust collected is capped at the round's
 * maximum and paid only the first time the round is cleared in this run.
 * Returns the dust actually paid.
 */
export function payBonus(state: RunState, levelId: string, round: number, collected: number): number {
  const def = BONUS_ROUNDS[round];
  if (!def || bonusAlreadyPaid(state, levelId, round)) return 0;
  const pay = Math.max(0, Math.min(def.maxDust, Math.floor(collected)));
  economyOf(state).bonusPaid.add(levelId + ':' + round);
  if (pay > 0) { state.dust += pay; state.addScore(pay * 10); }
  return pay;
}
