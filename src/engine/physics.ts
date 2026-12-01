// Axis-separated AABB movement against the tile grid.
import { TILE, tileDef } from '../world/tiles';
import type { Level } from '../world/level';

/** Enemy / prop gravity and fall cap. The player uses the tunables in engine/feel.ts. */
export const GRAVITY = 0.3;
export const MAX_FALL = 5;

export interface Body {
  x: number; y: number; w: number; h: number;
  vx: number; vy: number;
  onGround: boolean;
}

export interface MoveResult {
  hitWallX: boolean;
  hitCeiling: boolean;
  landed: boolean;
  /** Tile character landed on (for ice, springs, crumbling). */
  groundTile: string;
  groundTx: number;
  groundTy: number;
  /** Units the body was nudged by corner correction this step (0 if none). */
  cornerX: number;
  cornerY: number;
}

/** The tile queries moveBody needs (a Level, or a stub in tests). */
export type TileWorld = Pick<Level, 'tile' | 'isSolidTile'>;

export interface MoveOpts {
  /** Ignore one-way platforms this step (holding down). */
  dropThrough?: boolean;
  /** Hidden platforms count as solid only if the player owns the revealing tool. */
  forPlayer?: boolean;
  /**
   * Corner correction (player only). ceiling: slide sideways up to N units when the head
   * clips a ceiling corner. ledge: pop up to N units onto a ledge the feet barely miss,
   * while vy < ledgeMaxVy.
   */
  corner?: { ceiling: number; ledge: number; ledgeMaxVy: number };
}

/** Move a body by its velocity and resolve collisions. */
export function moveBody(b: Body, level: TileWorld, opts: MoveOpts = {}): MoveResult {
  const res: MoveResult = { hitWallX: false, hitCeiling: false, landed: false, groundTile: '.', groundTx: 0, groundTy: 0, cornerX: 0, cornerY: 0 };
  const solid = (tx: number, ty: number) => level.isSolidTile(tx, ty, !!opts.forPlayer);
  const boxFree = (x: number, y: number) => {
    const tx0 = Math.floor(x / TILE), tx1 = Math.floor((x + b.w - 0.01) / TILE);
    const ty0 = Math.floor(y / TILE), ty1 = Math.floor((y + b.h - 0.01) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (solid(tx, ty)) return false;
    return true;
  };

  // X axis
  if (b.vx !== 0) {
    const nx = b.x + b.vx;
    const edge = b.vx > 0 ? nx + b.w : nx;
    const tx = Math.floor((b.vx > 0 ? edge - 0.01 : edge) / TILE);
    const ty0 = Math.floor(b.y / TILE), ty1 = Math.floor((b.y + b.h - 0.01) / TILE);
    let blocked = false;
    for (let ty = ty0; ty <= ty1; ty++) if (solid(tx, ty)) { blocked = true; break; }
    if (!blocked) b.x = nx;
    else {
      // Ledge pop: the feet barely miss the top of what we ran into.
      let popped = false;
      const c = opts.corner;
      if (c && !b.onGround && b.vy < c.ledgeMaxVy) {
        for (let d = 1; d <= c.ledge; d++) {
          if (boxFree(nx, b.y - d)) { b.x = nx; b.y -= d; res.cornerY = -d; popped = true; break; }
        }
      }
      if (!popped) {
        b.x = b.vx > 0 ? tx * TILE - b.w : (tx + 1) * TILE;
        b.vx = 0;
        res.hitWallX = true;
      }
    }
  }

  // Y axis
  const prevBottom = b.y + b.h;
  b.y += b.vy;
  b.onGround = false;
  let tx0 = Math.floor(b.x / TILE), tx1 = Math.floor((b.x + b.w - 0.01) / TILE);
  if (b.vy >= 0) {
    const ty = Math.floor((b.y + b.h - 0.01) / TILE);
    for (let tx = tx0; tx <= tx1; tx++) {
      const ch = level.tile(tx, ty);
      const d = tileDef(ch);
      const top = ty * TILE;
      const oneWayLanding = (d.oneWay || (ch === 'L' && level.tile(tx, ty - 1) !== 'L')) && !opts.dropThrough && prevBottom <= top + 0.5;
      if (solid(tx, ty) || oneWayLanding) {
        b.y = top - b.h;
        b.vy = 0;
        b.onGround = true;
        res.landed = true;
        res.groundTile = ch;
        res.groundTx = tx; res.groundTy = ty;
        break;
      }
    }
  } else {
    const ty = Math.floor(b.y / TILE);
    let hit = false;
    for (let tx = tx0; tx <= tx1; tx++) if (solid(tx, ty)) { hit = true; break; }
    if (hit && opts.corner) {
      // Head clipped a corner: slide around it (nearest side first).
      for (let d = 1; d <= opts.corner.ceiling && hit; d++) {
        for (const s of [-1, 1]) {
          if (boxFree(b.x + s * d, b.y)) { b.x += s * d; res.cornerX = s * d; hit = false; break; }
        }
      }
      tx0 = Math.floor(b.x / TILE); tx1 = Math.floor((b.x + b.w - 0.01) / TILE);
    }
    if (hit) {
      b.y = (ty + 1) * TILE;
      b.vy = 0;
      res.hitCeiling = true;
    }
  }
  return res;
}

/** True if any tile overlapping the box matches the predicate. */
export function touchesTile(b: { x: number; y: number; w: number; h: number }, level: Pick<Level, 'tile'>, pred: (ch: string, tx: number, ty: number) => boolean, inset = 0): boolean {
  const tx0 = Math.floor((b.x + inset) / TILE), tx1 = Math.floor((b.x + b.w - inset - 0.01) / TILE);
  const ty0 = Math.floor((b.y + inset) / TILE), ty1 = Math.floor((b.y + b.h - inset - 0.01) / TILE);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (pred(level.tile(tx, ty), tx, ty)) return true;
  return false;
}
