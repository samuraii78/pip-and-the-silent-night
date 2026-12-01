// Tile legend. Level grids are 96 x 26 characters; anything not listed here
// is either empty space or an entity marker that the level loader turns into
// an entity (see world/level.ts ENTITY_CHARS).

export const TILE = 16;

export type ToolId =
  | 'hammer' | 'torch' | 'boots' | 'swatter' | 'goggles' | 'grapple' | 'globe'
  | 'wrench' | 'shield' | 'sled' | 'pass' | 'bomb' | 'heart';

export interface TileDef {
  /** Blocks movement from every side. */
  solid?: boolean;
  /** Only blocks when landing from above. */
  oneWay?: boolean;
  /** Climbable. */
  ladder?: boolean;
  /** Low friction floor. */
  ice?: boolean;
  /** Hurts on touch. */
  hazard?: boolean;
  /** Launches the player upward when landed on. */
  spring?: boolean;
  /** Pushes the player upward while inside. */
  lift?: boolean;
  /** Falls a moment after being stood on. */
  crumble?: boolean;
  /** Tool that removes the tile. */
  breakBy?: ToolId | 'lever' | 'power' | 'puzzle';
  /** Solid only when the player owns this tool (hidden platforms). */
  solidWith?: ToolId;
  /** Swimming is not allowed; treated as a hazard pit for now. */
  water?: boolean;
}

export const TILES: Record<string, TileDef> = {
  '#': { solid: true },
  '=': { solid: true },
  '~': { solid: true, ice: true },
  I: { solid: true, breakBy: 'torch' },
  C: { solid: true, breakBy: 'hammer' },
  D: { solid: true, breakBy: 'wrench' },
  '!': { solid: true, breakBy: 'pass' },
  Y: { solid: true, breakBy: 'lever' },
  R: { solid: true, breakBy: 'power' },
  '-': { oneWay: true },
  c: { oneWay: true, crumble: true },
  L: { ladder: true },
  '^': { hazard: true },
  T: { solid: true, spring: true },
  w: { lift: true },
  S: { solidWith: 'goggles' },
  U: { breakBy: 'puzzle' },
  W: { water: true, hazard: true },
  e: { hazard: true }
};

export function tileDef(ch: string): TileDef {
  return TILES[ch] || {};
}
