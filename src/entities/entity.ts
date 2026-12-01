// Base entity and the registry that turns map characters into entities.
// Level sessions add or override entities with registerEntity(char, factory, levelId).
import type { Game } from '../game/game';
import type { Level } from '../world/level';

export type DamageSource = 'hammer' | 'swatter' | 'torch' | 'stomp' | 'bomb' | 'trap' | 'sled';

export abstract class Entity {
  x: number; y: number;
  w = 12; h = 14;
  vx = 0; vy = 0;
  face = 1;
  dead = false;
  onGround = false;
  hp = 1;
  invuln = 0;
  /** Touching it hurts the player. */
  hostile = false;
  /** Counts towards "enemies defeated" and gives score. */
  enemy = false;
  /** Shown when the player stands next to an entity with onUse. */
  useLabel = '';
  /** Draw order: higher draws later. */
  layer = 1;
  t = 0;

  constructor(x: number, y: number) { this.x = x; this.y = y; }

  get cx(): number { return this.x + this.w / 2; }
  get cy(): number { return this.y + this.h / 2; }
  get bottom(): number { return this.y + this.h; }

  update(_game: Game): void { this.t++; }
  abstract draw(ctx: CanvasRenderingContext2D, game: Game): void;
  /** Apply damage. Return false to ignore (immune). */
  damage?(game: Game, src: DamageSource, amount: number): boolean;
  /** Called every frame the player overlaps this entity. */
  onTouch?(game: Game): void;
  /** Called when the player presses E (use) while overlapping. */
  onUse?(game: Game): void;

  overlaps(o: { x: number; y: number; w: number; h: number }): boolean {
    return this.x < o.x + o.w && this.x + this.w > o.x && this.y < o.y + o.h && this.y + this.h > o.y;
  }
}

export type Factory = (x: number, y: number, ch: string, level: Level) => Entity | null;

const registry = new Map<string, Factory>();

/** Register a factory for a map character. levelId '*' applies to every level; a level-specific one wins. */
export function registerEntity(ch: string, factory: Factory, levelId = '*'): void {
  registry.set(levelId + ':' + ch, factory);
}

export function hasFactory(ch: string, levelId: string): boolean {
  return registry.has(levelId + ':' + ch) || registry.has('*:' + ch);
}

/** x, y: top-left pixel of the tile the character sat in. */
export function createEntity(ch: string, x: number, y: number, level: Level): Entity | null {
  const f = registry.get(level.id + ':' + ch) || registry.get('*:' + ch);
  return f ? f(x, y, ch, level) : null;
}
