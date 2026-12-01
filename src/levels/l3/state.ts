// Per-load state for Humbug Keep, reset by the level-3 init in level3.ts.
import { CarolLock, generatePhrase } from './carol';
import { generateWiring, type WiringGrid } from './wiring';

export interface FirewallGroup {
  tiles: [number, number][];
  open: boolean;
  /** The rampart vault: the Carol Lock opens it too. */
  vault: boolean;
}

export interface L3State {
  fuses: number;
  wiring: WiringGrid;
  bridgeDown: boolean;
  carol: CarolLock;
  heardTune: boolean;
  generatorOff: boolean;
  bellRings: number;
  /** Phase-3 mute field: jump sounds are muted and arena ledges flicker. */
  muteField: boolean;
  firewalls: FirewallGroup[];
  /** One-shot dialogue flags. */
  said: Set<string>;
}

export function newL3State(): L3State {
  return {
    fuses: 0,
    wiring: generateWiring(),
    bridgeDown: false,
    carol: new CarolLock(generatePhrase()),
    heardTune: false,
    generatorOff: false,
    bellRings: 0,
    muteField: false,
    firewalls: [],
    said: new Set()
  };
}

/** The live state; replaced on every level-3 load. */
export let l3: L3State = newL3State();
export function resetL3(): L3State { l3 = newL3State(); return l3; }

/** Tile rectangle of the boss arena (inside the drawbridge, above the floor). */
export const ARENA = { x0: 85, x1: 95, y0: 5, y1: 11 };
