// Run state that persists across levels (tools, dust, score) and per-level stats.
import type { ToolId } from '../world/tiles';

export interface LevelStats {
  gifts: number;
  giftsTotal: number;
  enemies: number;
  bugs: number;
  bugsTotal: number;
  ticketsClosed: number;
  ticketsBreached: number;
  ticketsTotal: number;
  hit: boolean;
  respawns: number;
  puzzlesSolved: Set<string>;
  bossDefeated: boolean;
  bossTimeMs: number;
  timeMs: number;
}

export function newLevelStats(): LevelStats {
  return {
    gifts: 0, giftsTotal: 0, enemies: 0, bugs: 0, bugsTotal: 0,
    ticketsClosed: 0, ticketsBreached: 0, ticketsTotal: 0,
    hit: false, respawns: 0, puzzlesSolved: new Set(), bossDefeated: false, bossTimeMs: 0, timeMs: 0
  };
}

export class RunState {
  hearts = 3;
  maxHearts = 3;
  /** Pixie dust carries over between levels. */
  dust = 0;
  score = 0;
  tools = new Set<ToolId>();
  consumables: Record<'globe' | 'shield' | 'bomb', number> = { globe: 0, shield: 0, bomb: 0 };
  levelId = '1';
  level: LevelStats = newLevelStats();
  /** Completed level times in ms, by level id (speedrun splits). */
  splits: Record<string, number> = {};
  /** Challenge results by level id: five booleans each. */
  challenges: Record<string, boolean[]> = {};
  totalMs = 0;
  /** Dust collected since the last checkpoint (10% is dropped on respawn). */
  dustSinceCheckpoint = 0;
  /** Started from the title (true) or a debug/level-select jump (false: not leaderboard eligible). */
  fullRun = true;

  has(t: ToolId): boolean { return this.tools.has(t); }

  addScore(n: number): void { this.score = Math.max(0, this.score + n); }

  addDust(n: number): void { this.dust += n; this.dustSinceCheckpoint += n; this.addScore(n * 10); }
}
