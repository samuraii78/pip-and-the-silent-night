// Axis-separated AABB movement against the tile grid.
import { TILE, tileDef } from '../world/tiles';
import type { Level } from '../world/level';

export const GRAVITY = 0.32;
export const MAX_FALL = 6;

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
}

/**
 * Move a body by its velocity and resolve collisions.
 * dropThrough: ignore one-way platforms this step (holding down).
 * forPlayer: hidden platforms count as solid only if the player owns the revealing tool.
 */
export function moveBody(b: Body, level: Level, opts: { dropThrough?: boolean; forPlayer?: boolean } = {}): MoveResult {
  const res: MoveResult = { hitWallX: false, hitCeiling: false, landed: false, groundTile: '.', groundTx: 0, groundTy: 0 };
  const solid = (tx: number, ty: number) => level.isSolidTile(tx, ty, !!opts.forPlayer);

  // X axis
  b.x += b.vx;
  if (b.vx !== 0) {
    const edge = b.vx > 0 ? b.x + b.w : b.x;
    const tx = Math.floor((b.vx > 0 ? edge - 0.01 : edge) / TILE);
    const ty0 = Math.floor(b.y / TILE), ty1 = Math.floor((b.y + b.h - 0.01) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) {
      if (solid(tx, ty)) {
        b.x = b.vx > 0 ? tx * TILE - b.w : (tx + 1) * TILE;
        b.vx = 0;
        res.hitWallX = true;
        break;
      }
    }
  }

  // Y axis
  const prevBottom = b.y + b.h;
  b.y += b.vy;
  b.onGround = false;
  const tx0 = Math.floor(b.x / TILE), tx1 = Math.floor((b.x + b.w - 0.01) / TILE);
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
    for (let tx = tx0; tx <= tx1; tx++) {
      if (solid(tx, ty)) {
        b.y = (ty + 1) * TILE;
        b.vy = 0;
        res.hitCeiling = true;
        break;
      }
    }
  }
  return res;
}

/** True if any tile overlapping the box matches the predicate. */
export function touchesTile(b: { x: number; y: number; w: number; h: number }, level: Level, pred: (ch: string, tx: number, ty: number) => boolean, inset = 0): boolean {
  const tx0 = Math.floor((b.x + inset) / TILE), tx1 = Math.floor((b.x + b.w - inset - 0.01) / TILE);
  const ty0 = Math.floor((b.y + inset) / TILE), ty1 = Math.floor((b.y + b.h - inset - 0.01) / TILE);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (pred(level.tile(tx, ty), tx, ty)) return true;
  return false;
}
