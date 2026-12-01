// Per-load state for level 1 puzzles and traps. Reset by level1.ts on every load.
import type { RunState } from '../../game/state';

export const l1 = {
  /** Star shards picked up this load. */
  shards: 0,
  shardsTotal: 4,
  /** The egg nest under the arena was swatted and its guards squashed. */
  nestWiped: false,
  /** Owl riddles answered correctly (planks frozen). */
  planks: 0
};

export function resetL1(): void {
  l1.shards = 0;
  l1.shardsTotal = 4;
  l1.nestWiped = false;
  l1.planks = 0;
}

/** Riddles asked so far in a run (no repeats within a run). */
const usedByRun = new WeakMap<RunState, Set<string>>();
export function usedRiddles(run: RunState): Set<string> {
  let s = usedByRun.get(run);
  if (!s) { s = new Set(); usedByRun.set(run, s); }
  return s;
}
