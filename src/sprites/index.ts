// Registry of every HD sprite: name -> art (+ how callers scale it), and the animations.
import { Art } from './pixel';
import { pipFrames, swoosh } from './pip';
import { enemyFrames } from './enemies';
import { bossFrames } from './bosses';
import { npcFrames } from './npcs';
import { itemFrames } from './items';

export interface HdDef {
  art: Art;
  /** The scale callers already pass for this sprite (bosses: 2, gumball machine: 0.5). */
  nominal?: number;
  /** Artwork faces left. */
  facesLeft?: boolean;
}

/** name -> frames and ticks per frame (60 Hz). */
export const ANIMS: Record<string, { frames: string[]; ticks: number }> = {};
function anim(base: string, n: number, ticks: number, frames?: string[]): void {
  ANIMS[base] = { frames: frames ?? Array.from({ length: n }, (_, i) => `${base}_${i}`), ticks };
}

/**
 * Characters are re-drawn at 1.5x detail: same shapes, rasterised finer, so they stand
 * about 1.8 tiles tall at the world's pixel size; bosses get the same so they keep their
 * size over Pip. Items, projectiles, bugs and bats stay at 1x. Gameplay hitboxes are unchanged.
 */
export const CHAR_DETAIL = 1.5;
/**
 * The y that used to be `dy` above an entity's hitbox top, for art drawn at CHAR_DETAIL:
 * measured up from the feet and scaled, so overlays (health bars, badges, stun stars)
 * clear the taller sprites.
 */
export function above(e: { y: number; h: number }, dy: number): number { return e.y + e.h - (e.h + dy) * CHAR_DETAIL; }
const CHAR_ENEMIES = /^(snowman|nutcracker|yeti|ghost|imp|phish)/;

export function buildAll(): Record<string, HdDef> {
  const out: Record<string, HdDef> = {};
  const add = (frames: Record<string, Art>, extra: Partial<HdDef> = {}) => { for (const [k, art] of Object.entries(frames)) out[k] = { art, ...extra }; };
  add(Art.withDetail(CHAR_DETAIL, pipFrames));
  // The swoosh is sized to the hammer's reach in world units, so it stays at 1x.
  add({ swoosh: swoosh(false), swoosh_down: swoosh(true) });
  const e1 = enemyFrames(), eC = Art.withDetail(CHAR_DETAIL, enemyFrames);
  add(Object.fromEntries(Object.entries(e1).map(([k, a]) => [k, CHAR_ENEMIES.test(k) && k !== 'snowball' ? eC[k] : a])));
  add(Art.withDetail(CHAR_DETAIL, bossFrames), { nominal: 2 });
  for (const k of ['coal_shield_0', 'coal_shield_1']) out[k].nominal = 1;
  add(Art.withDetail(CHAR_DETAIL, npcFrames));
  add(itemFrames());
  for (const k of Object.keys(out)) if (k.startsWith('dispenser')) out[k].nominal = 0.5;
  return out;
}

anim('pip_idle', 4, 0, ['pip_idle_0', 'pip_idle_1', 'pip_idle_2', 'pip_idle_1', 'pip_idle_0', 'pip_idle_0', 'pip_idle_0', 'pip_idle_3']);
ANIMS.pip_idle.ticks = 14;
anim('pip_run', 8, 4);
anim('pip_climb', 4, 8);
anim('pip_sparkle', 4, 4);

// Enemies (base names are the ones entities already use, so anim(spriteName, t) just works).
anim('snowman', 2, 30, ['snowman_idle_0', 'snowman_idle_1']);
anim('nutcracker', 4, 10, ['nutcracker_walk_0', 'nutcracker_walk_1', 'nutcracker_walk_2', 'nutcracker_walk_3']);
anim('bug', 4, 5, ['bug_walk_0', 'bug_walk_1', 'bug_walk_2', 'bug_walk_3']);
anim('bug_small', 4, 4);
anim('bat', 4, 6, ['bat_flap_0', 'bat_flap_1', 'bat_flap_2', 'bat_flap_3']);
anim('yeti', 4, 9, ['yeti_walk_0', 'yeti_walk_1', 'yeti_walk_2', 'yeti_walk_3']);
anim('yeti_charge', 2, 5);
anim('ghost', 4, 9, ['ghost_float_0', 'ghost_float_1', 'ghost_float_2', 'ghost_float_3']);
anim('imp', 2, 20, ['imp_idle_0', 'imp_idle_1']);
anim('phish', 2, 30, ['phish_idle_0', 'phish_idle_1']);
anim('phish_mask', 2, 12);
anim('coal', 2, 4);
anim('cocoa', 2, 6);
// Bosses
anim('queen', 4, 6, ['queen_walk_0', 'queen_walk_1', 'queen_walk_2', 'queen_walk_3']);
anim('queen_walk', 4, 5);
anim('grump', 2, 30, ['grump_idle_0', 'grump_idle_1']);
anim('grump_walk', 4, 9);
anim('grump_charge', 2, 5);
anim('baron', 2, 30, ['baron_idle_0', 'baron_idle_1']);
anim('baron_walk', 4, 9);
anim('coal_shield', 2, 8);
// NPCs: slow breathing, the second frame is a blink/breath
for (const n of ['mrsclaus', 'comet', 'dasher', 'reindeer', 'ginger', 'hermit', 'penguin', 'tess', 'santa']) anim(n, 4, 30, [`${n}_0`, `${n}_0`, `${n}_0`, `${n}_1`]);
anim('owl', 2, 45);
// Items and checkpoints
anim('dust', 4, 8);
anim('sign_on', 2, 12);
anim('pole_on', 3, 6);
anim('dispenser_on', 2, 20);
