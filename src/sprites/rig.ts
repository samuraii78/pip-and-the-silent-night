// One shared skeleton for every walking character, so they all follow the same anatomy.
//
// THE RULE (every character, no exceptions):
//  - Characters are drawn in a 3/4 view facing RIGHT (+x). Their RIGHT side is towards the
//    viewer, their LEFT side away. Facing left is a plain horizontal flip of the same art.
//  - The right (near) shoulder sits on the back edge of the torso (viewer's left), the left
//    (far) shoulder on the front edge (viewer's right); hips likewise, a bit narrower.
//  - Draw order: far (left) arm, far (left) leg, near (right) leg, torso, head,
//    near (right) arm. So the far limbs are partly hidden behind the body.
//  - Near limbs: fully shaded with an outline. Far limbs: one shadow tone, darker,
//    so they read as "behind" and less defined.
//  - Arms and legs have two segments (upper arm + forearm, thigh + shin) with a fixed
//    length, so a hand can never reach further than the arm is long.
import { Art, type Ramp } from './pixel';

/**
 * A limb pose, in degrees.
 * `s`: angle of the upper segment from straight down; + swings it forward (towards +x),
 *      90 = straight forward, 180 = straight up, negative = backwards.
 * `b`: bend at the middle joint. Elbows bend forward (+), knees bend backward (+).
 */
export interface Limb { s: number; b: number }
export interface Pose { nearArm: Limb; farArm: Limb; nearLeg: Limb; farLeg: Limb }

export interface Build {
  /** Torso centre x. Shoulders and hips hang from here. */
  x: number;
  shoulderY: number;
  hipY: number;
  upperArm: number; foreArm: number; armR: number; handR: number;
  thigh: number; shin: number; legR: number;
  /** Half the shoulder width: near shoulder at x − w, far shoulder at x + w. */
  shoulderW: number;
  /** Half the hip width, same rule. */
  hipW: number;
}

export type Pt = [number, number];
export interface LimbJoints { root: Pt; mid: Pt; end: Pt; /** Unit direction of the lower segment. */ dir: Pt }

const join = (m1: Uint8Array, m2: Uint8Array) => { for (let i = 0; i < m1.length; i++) m1[i] |= m2[i]; return m1; };
const R = (d: number) => (d * Math.PI) / 180;
const along = (p: Pt, len: number, deg: number): Pt => [p[0] + Math.sin(R(deg)) * len, p[1] + Math.cos(R(deg)) * len];

/** The darker, less defined version of a ramp, for the far limbs. */
export const far = (r: Ramp): Ramp => [r[0], r[0], r[1], r[1], r[2]];

export function armJoints(b: Build, l: Limb, near: boolean, dx = 0, dy = 0): LimbJoints {
  const root: Pt = [b.x + dx + (near ? -b.shoulderW : b.shoulderW), b.shoulderY + dy];
  const mid = along(root, b.upperArm, l.s);
  const end = along(mid, b.foreArm, l.s + l.b);
  return { root, mid, end, dir: [Math.sin(R(l.s + l.b)), Math.cos(R(l.s + l.b))] };
}
export function legJoints(b: Build, l: Limb, near: boolean, dx = 0, dy = 0): LimbJoints {
  const root: Pt = [b.x + dx + (near ? -b.hipW : b.hipW * 0.9), b.hipY + dy];
  const mid = along(root, b.thigh, l.s);
  const end = along(mid, b.shin, l.s - l.b);
  return { root, mid, end, dir: [Math.sin(R(l.s - l.b)), Math.cos(R(l.s - l.b))] };
}

export interface ArmLook { sleeve: Ramp; hand: Ramp; cuff?: Ramp; /** Mitten thumb pixel. */ thumb?: boolean; /** Claws instead of a hand. */ claws?: Ramp }

/** Draws an arm (sleeve, optional cuff, hand) and returns where the hand is. */
export function drawArm(a: Art, b: Build, l: Limb, near: boolean, look: ArmLook, dx = 0, dy = 0): Pt {
  const j = armJoints(b, l, near, dx, dy);
  const sl = near ? look.sleeve : far(look.sleeve);
  const o = near ? { shade: 'bevel' as const, ol: true } : { shade: 2 as const, ol: true };
  // one shape for the whole arm, so the elbow bends without a seam
  a.paint(join(a.capsuleMask(j.root[0], j.root[1], j.mid[0], j.mid[1], b.armR), a.capsuleMask(j.mid[0], j.mid[1], j.end[0], j.end[1], b.armR * 0.92)), sl, o);
  const hand: Pt = [j.end[0] + j.dir[0] * b.handR * 0.8, j.end[1] + j.dir[1] * b.handR * 0.8];
  if (look.cuff) a.ellipse(j.end[0], j.end[1], b.armR * 0.95, b.armR * 0.95, near ? look.cuff : far(look.cuff), { shade: near ? 'soft' : 2, ol: true });
  if (look.claws) {
    a.ellipse(hand[0], hand[1], b.handR, b.handR, near ? look.hand : far(look.hand), { shade: near ? 'soft' : 2, ol: true });
    const c = near ? look.claws : far(look.claws);
    const tip: Pt = [hand[0] + j.dir[0] * b.handR, hand[1] + j.dir[1] * b.handR];
    const px = -j.dir[1], py = j.dir[0];
    for (const k of [-1, 0, 1]) { a.set(tip[0] + px * k * 2, tip[1] + py * k * 2, c[near ? 3 : 2]); a.set(tip[0] + px * k * 2 + j.dir[0], tip[1] + py * k * 2 + j.dir[1], c[1]); }
  } else {
    const hr = near ? look.hand : far(look.hand);
    a.ellipse(hand[0], hand[1], b.handR, b.handR * 0.9, hr, { shade: near ? 'soft' : 2, ol: true });
    if (look.thumb !== false) {
      // thumb on the forward/top side of the fist
      const tx = hand[0] + (j.dir[1] >= 0 ? 1 : -1) * b.handR * 0.8, ty = hand[1] - b.handR * 0.7;
      a.set(tx, ty, hr[near ? 3 : 2]);
    }
  }
  return hand;
}

export interface LegLook { leg: Ramp; /** Draws the foot at the ankle (shoe points +x). */ foot(a: Art, ankle: Pt, near: boolean): void; stripes?: Ramp }

/** Draws a leg with its foot and returns the ankle. */
export function drawLeg(a: Art, b: Build, l: Limb, near: boolean, look: LegLook, dx = 0, dy = 0): Pt {
  const j = legJoints(b, l, near, dx, dy);
  const lr = near ? look.leg : far(look.leg);
  const o = near ? { shade: 'bevel' as const, ol: true } : { shade: 2 as const, ol: true };
  a.paint(join(a.capsuleMask(j.root[0], j.root[1], j.mid[0], j.mid[1], b.legR), a.capsuleMask(j.mid[0], j.mid[1], j.end[0], j.end[1], b.legR * 0.92)), lr, o);
  if (look.stripes) {
    const m1 = a.capsuleMask(j.root[0], j.root[1], j.mid[0], j.mid[1], b.legR - 0.5), m2 = a.capsuleMask(j.mid[0], j.mid[1], j.end[0], j.end[1], b.legR - 0.5);
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if ((m1[y * a.w + x] || m2[y * a.w + x]) && Math.floor(y / a.s) % 3 === 0) a.setPx(x, y, look.stripes[near ? 2 : 1]);
  }
  look.foot(a, j.end, near);
  return j.end;
}

// ---------- pose library ----------
export const L = (s: number, b = 0): Limb => ({ s, b });
export const STAND: Pose = { nearArm: L(6, 12), farArm: L(-6, 12), nearLeg: L(3), farLeg: L(-3) };

/** A walk/run cycle frame. `t` in 0..1, `stride` = leg swing, `swing` = arm swing (degrees). */
export function walk(t: number, stride = 25, swing = 30, knee = 40, elbow = 25): Pose {
  const c = Math.cos(t * Math.PI * 2), s = Math.sin(t * Math.PI * 2);
  return {
    nearLeg: L(stride * c, knee * Math.max(0, s)),
    farLeg: L(-stride * c, knee * Math.max(0, -s)),
    // arms swing opposite to the leg on the same side
    nearArm: L(-swing * c, elbow + 10 * Math.max(0, -c)),
    farArm: L(swing * c, elbow + 10 * Math.max(0, c))
  };
}
