// Pip, the junior elf: every animation frame, built from a pose.
// Canvas 64×48 art px, body centred at x 32, feet on row 45 (drawn at bottom+1).
import { Art } from './pixel';
import { SKIN, ELF, RED, SNOW, GOLD, WOOD, BROWN, C, ORANGE, PINK } from './palette';
import type { Ramp } from './pixel';
import { drawArm, drawLeg, STAND, walk, L, type Pose, type Build, type Pt } from './rig';

export const PIP_W = 64, PIP_H = 48;
const X = 32, G = 46;

export interface PipPose {
  /** Body bob (art px, + is down). */
  by?: number;
  /** Lean of the torso/head (art px, + is forward). */
  lean?: number;
  /** Limb pose (see rig.ts): Pip is drawn in profile facing right, right side to the viewer. */
  pose?: Partial<Pose>;
  /** Climbing only (seen from behind): feet [dx, dy] per hip and hands [dx, dy] per shoulder, left first. */
  feet?: [[number, number], [number, number]];
  hands?: [[number, number], [number, number]];
  blink?: boolean;
  mouth?: 'smile' | 'open' | 'o' | 'grit' | 'ow';
  /** Hat tip offset (secondary motion). */
  hat?: [number, number];
  /** Climbing: seen from behind. */
  back?: boolean;
  /** Extra: hammer angle in degrees (0 = straight up, 90 = straight forward). */
  hammer?: number;
  /** Hammer swoosh arc (from, to) in degrees. */
  swoosh?: [number, number];
  /** Holding the cocoa mug out front. */
  /** Hold the Cocoa Torch: 'back' (wind-up, flame up) or true / 'fwd' (thrust forward at release). */
  mug?: boolean | 'back' | 'fwd';
  /** Double-jump sparkle ring phase 0..3 (-1 none). */
  sparkle?: number;
  /** Hurt flash: squint eyes and a recoil. */
  hurt?: boolean;
  /** No hat (other elves). */
  noHat?: boolean;
  /** Hair colour ramp. */
  hair?: Ramp;
}

const HAIR0: Ramp = ['#3a160c', '#8a3a14', '#c4621e', '#ee9640', '#ffd08a'];
const CANDY: Ramp = RED;

export function hammerArt(a: Art, hx: number, hy: number, deg: number, flip = false): void {
  // Candy-cane hammer: striped handle, big peppermint head.
  const r = (deg * Math.PI) / 180;
  const dx = Math.sin(r) * (flip ? -1 : 1), dy = -Math.cos(r);
  const len = 11;
  const tx = hx + dx * len, ty = hy + dy * len;
  a.capsule(hx, hy, tx, ty, 1.5, SNOW, { shade: 'flat' });
  // stripes on handle
  for (let k = 2; k < len; k += 3) a.set(Math.round(hx + dx * k), Math.round(hy + dy * k), CANDY[2]);
  // head: perpendicular block
  const px = -dy, py = dx;
  const pts: number[] = [];
  const hw = 5, hd = 3.5;
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(tx + px * hw * s + dx * hd * t, ty + py * hw * s + dy * hd * t);
  a.poly(pts, RED, { shade: 'bevel' });
  // white swirl stripes on the head
  const m = a.polyMask(pts);
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    if (!m[y * a.w + x]) continue;
    const u = (x / a.s - tx) * px + (y / a.s - ty) * py;
    if (Math.abs(((u + 20) % 4) - 2) < 0.9 && !(Math.floor(x / a.s) === Math.round(tx) && Math.floor(y / a.s) === Math.round(ty))) {
      const cur = a.get(x, y);
      if (cur) a.setPx(x, y, cur === (0x1000000 | parseInt(RED[1].slice(1), 16)) ? SNOW[1] : SNOW[3]);
    }
  }
}

function sparkleArt(a: Art, cx: number, cy: number, phase: number): void {
  const rad = 6 + phase * 4;
  const n = 8;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + phase * 0.3;
    const x = Math.round(cx + Math.cos(ang) * rad), y = Math.round(cy + Math.sin(ang) * rad * 0.45);
    const big = i % 2 === 0 && phase < 3;
    const col = i % 2 ? GOLD[3] : GOLD[4];
    a.set(x, y, col);
    if (big) { a.set(x - 1, y, GOLD[2]); a.set(x + 1, y, GOLD[2]); a.set(x, y - 1, GOLD[2]); a.set(x, y + 1, GOLD[2]); }
  }
  if (phase < 2) { a.set(cx, cy + 1, '#ffffff'); }
}


const IRIS = '#1f8a4c';

/**
 * Pip's face, 3/4 view facing right: big bright eyes (green iris, white catch-light), the
 * near (right) eye mid-face and one column wider than the far eye by the nose; a small nose
 * set just inside the cheek's edge, so it reads as part of the face; a wide smile.
 */
function drawFace(a: Art, p: PipPose, hx: number, hy: number): void {
  const ey = hy - 1;
  const n1 = hx + 1, n2 = hx + 5; // near eye, far eye (left column of each)
  const mx = hx + 3, my = hy + 4;
  const INK: Ramp = [C.eye, C.eye, C.eye, C.eye, C.eye];

  // eyes
  if (p.hurt) {
    for (const ex of [n1, n2]) { a.line(ex - 1, ey - 1, ex + 1, ey + 1, C.eye); a.line(ex - 1, ey + 1, ex + 1, ey - 1, C.eye); }
  } else if (p.blink) {
    a.line(n1 - 1, ey + 1, n1 + 1, ey + 1, C.eye); a.line(n2, ey + 1, n2 + 1, ey + 1, C.eye);
  } else {
    a.rect(n1 - 1, ey - 2, 3, 4, INK, { shade: 'flat', ol: false });
    a.set(n1, ey + 1, IRIS); a.set(n1 + 1, ey + 1, IRIS); a.set(n1, ey, IRIS);
    a.set(n1 - 1, ey - 2, C.white); a.set(n1, ey - 2, C.white);
    a.rect(n2, ey - 2, 2, 4, INK, { shade: 'flat', ol: false });
    a.set(n2 + 1, ey + 1, IRIS); a.set(n2, ey - 2, C.white);
  }

  // cheeks, and a small nose inside the face, just under and between the eyes
  // blush on the near cheek only (the far cheek turns away in 3/4 view)
  a.set(n1 - 2, ey + 3, C.blush); a.set(n1 - 1, ey + 3, C.blush);
  // 2x2 nose lit from the top-left, shaded on its far side, with a soft shadow under it
  a.set(hx + 4, hy + 1, SKIN[4]); a.set(hx + 5, hy + 1, SKIN[2]);
  a.set(hx + 4, hy + 2, SKIN[2]); a.set(hx + 5, hy + 2, SKIN[1]);
  a.set(hx + 4, hy + 3, '#d47a64'); a.set(hx + 5, hy + 3, '#d47a64');

  // mouth
  switch (p.mouth ?? 'smile') {
    case 'smile': a.line(mx - 2, my, mx - 1, my + 1, C.mouth); a.line(mx - 1, my + 1, mx + 2, my + 1, C.mouth); a.set(mx + 3, my, C.mouth); break;
    case 'open': a.rect(mx - 1, my, 4, 2, ['#5a0e22', '#7a1e2e', '#7a1e2e', '#ff6b6b', '#ff6b6b'], { shade: 'flat', ol: false }); a.set(mx, my + 1, '#ff7a8a'); a.set(mx + 1, my + 1, '#ff7a8a'); break;
    case 'o': a.set(mx, my, C.mouth); a.set(mx + 1, my, C.mouth); a.set(mx, my + 1, C.mouth); a.set(mx + 1, my + 1, C.mouth); break;
    case 'grit': a.line(mx - 1, my, mx + 2, my, C.mouth); a.line(mx - 1, my + 1, mx + 2, my + 1, '#ffffff'); break;
    case 'ow': a.line(mx - 1, my + 1, mx + 2, my, C.mouth); break;
  }
}

/**
 * The Cocoa Torch in Pip's hand, drawn like its store icon: a red mug with a white band,
 * a cocoa rim and an orange flame. Held by the handle, so the mug sits ahead of the fist.
 * Wind-up: the flame stands up; release: the mug tips forward and the flame streams ahead.
 */
function cocoaTorch(a: Art, hx: number, hy: number, back: boolean): void {
  const x = Math.round(hx) + (back ? -2 : 1), y = Math.round(hy) - 3;
  // handle (in the fist), then the mug body, band and rim
  a.ellipse(x, y + 2, 1.8, 1.8, RED, { shade: 2 });
  a.rect(x + 1, y - 2, 6, 7, RED, { r: 1, shade: 'bevel' });
  a.rect(x + 2, y + 1, 4, 1, SNOW, { shade: 'flat', ol: false });
  a.rect(x + 2, y - 2, 4, 1, BROWN, { shade: 'flat', ol: false });
  if (back) {
    a.poly([x + 2, y - 2, x + 3, y - 7, x + 4, y - 5, x + 5, y - 9, x + 6, y - 2], ORANGE, { shade: 'sphere' });
    a.poly([x + 3, y - 2, x + 4, y - 5, x + 5, y - 2], GOLD, { shade: 4, ol: false });
  } else {
    // flame streams forward off the rim, with the first blob of cocoa leaving it
    a.poly([x + 5, y - 3, x + 10, y - 6, x + 9, y - 3, x + 12, y - 2, x + 6, y], ORANGE, { shade: 'sphere' });
    a.poly([x + 6, y - 2, x + 9, y - 3, x + 7, y - 1], GOLD, { shade: 4, ol: false });
  }
}

export function pip(p: PipPose = {}): Art {
  const a = new Art(PIP_W, PIP_H);
  const by = p.by ?? 0, lean = p.lean ?? 0;
  const feet = p.feet ?? [[-1, 0], [1, 0]];
  const hands = p.hands ?? [[1, 7], [1, 7]];
  const hipY = G - 8 + by;
  const bodyTop = G - 17 + by;
  const headCx = X + 1 + lean, headCy = G - 22 + by;
  const shoulderY = bodyTop + 3;
  const hipXB = X - 2, hipXF = X + 2;
  const back = !!p.back;
  const HAIR = p.hair ?? HAIR0;

  if (p.sparkle !== undefined && p.sparkle >= 0) sparkleArt(a, X, G - 1, p.sparkle);

  const leg = (hx: number, f: [number, number], front: boolean) => {
    const fx = hx + f[0], fy = G - 2 + f[1];
    // striped stocking
    a.capsule(hx, hipY, fx, fy - 1, 1.6, front ? SNOW : SNOW, { shade: front ? 'bevel' : 1 });
    const m = a.capsuleMask(hx, hipY, fx, fy - 1, 1.6);
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (m[y * a.w + x] && ((Math.floor(y / a.s) + 20 - by) % 3 === 0)) a.setPx(x, y, front ? RED[2] : RED[1]);
    // curly elf boot
    const dir = back ? 0 : 1;
    a.ellipse(fx + dir * 1, fy, 3.2, 2.2, front ? ELF : ['#0a2a22', '#0f5a36', '#177a46', '#2fb44e', '#7ee35c'], { shade: 'soft' });
    if (!back) { a.set(fx + 4, fy - 2, GOLD[3]); a.set(fx + 3, fy - 1, ELF[2]); }
  };
  // Arm: an outlined green sleeve from the shoulder to the wrist, a red cuff, then a
  // mitten-shaped hand (palm + thumb) continuing along the arm. Outlines keep the
  // front arm readable against the green tunic.
  const arm = (sx: number, h: [number, number], front: boolean) => {
    // Arms are short (an elf's hand reaches his hip): clamp every pose to ARM_LEN.
    const ARM_LEN = 7;
    let dx = h[0], dy = h[1];
    const raw = Math.max(1, Math.hypot(dx, dy));
    if (raw > ARM_LEN) { dx = (dx / raw) * ARM_LEN; dy = (dy / raw) * ARM_LEN; }
    const sy = shoulderY - 1;
    const ex = sx + dx, ey = sy + dy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len, uy = dy / len;
    const wx = ex - ux * 2, wy = ey - uy * 2;
    // Sleeve a shade lighter than the tunic with a dark outline, so the arm reads on top of the body.
    const sleeve: Ramp = front ? ['#0a2a22', '#1b7a46', '#2fb44e', '#6fdc5c', '#c8ff9a'] : ['#0a2a22', '#0f5a36', '#177a46', '#2fb44e', '#7ee35c'];
    const skin: Ramp = front ? SKIN : ['#3e1a26', '#9e4c44', '#cf8668', '#eea07c', '#ffcfa4'];
    a.capsule(sx, sy, wx, wy, 1.8, sleeve, { shade: front ? 'bevel' : 2, ol: true });
    // white fur cuff (matches the hat brim), then a mitten hand
    a.ellipse(Math.round(wx), Math.round(wy), 1.6, 1.6, SNOW, { shade: 'soft', ol: true, olColor: '#2a3550' });
    a.ellipse(Math.round(ex), Math.round(ey), 1.9, 1.7, skin, { shade: 'soft', ol: true });
    const side = ux < 0 ? -1 : 1;
    a.set(Math.round(ex) + side, Math.round(ey) - 2, skin[3]);
  };

  const pose: Pose = { ...STAND, ...(p.pose ?? {}) };
  const B: Build = { x: X + 0.5 + lean, shoulderY: bodyTop + 2, hipY: G - 10 + by, upperArm: 3.6, foreArm: 3.3, armR: 1.7, handR: 1.9, thigh: 3.8, shin: 3.6, legR: 1.9, shoulderW: 4, hipW: 2.5 };
  // sleeve one step lighter than the tunic (still ELF tones, so recolours keep working)
  const ARM = { sleeve: [ELF[0], ELF[2], ELF[3], ELF[3], ELF[4]] as Ramp, hand: SKIN, cuff: SNOW };
  const LEG = {
    leg: SNOW, stripes: RED,
    foot: (a2: Art, k: Pt, near: boolean) => {
      // curly elf boot pointing forward
      a2.ellipse(k[0] + 1.5, k[1] + 0.5, 2.9, 1.8, near ? ELF : ['#0a2a22', '#0a2a22', '#0f5a36', '#0f5a36', '#177a46'], { shade: near ? 'soft' : 2 });
      a2.set(k[0] + 4, k[1] - 1.5, near ? GOLD[3] : GOLD[1]);
    }
  };
  let nearHand: Pt = [X, shoulderY];
  if (!back) {
    // far (left) arm and leg first, behind everything
    drawArm(a, B, pose.farArm, false, ARM);
    drawLeg(a, B, pose.farLeg, false, LEG);
    drawLeg(a, B, pose.nearLeg, true, LEG);
    // tunic: a bell shape with a scalloped hem, over the tops of the legs
    // shorter tunic so the striped legs show below the hem
    const t = bodyTop, b = hipY;
    a.poly([X - 4 + lean, t, X + 5 + lean, t, X + 7, b, X - 7, b], ELF, { shade: 'bevel' });
    for (let i = -6; i <= 5; i += 4) a.poly([X + i, b - 1, X + i + 3, b - 1, X + i + 1.5, b + 1], ELF, { shade: 2, ol: 'out' });
    a.rect(X - 6 + Math.round(lean / 2), b - 5, 13, 2, BROWN, { shade: 'flat', ol: false });
    a.rect(X - 1 + Math.round(lean / 2), b - 6, 4, 4, GOLD, { shade: 'bevel' });
    a.set(X + Math.round(lean / 2), b - 5, BROWN[1]); a.set(X + 1 + Math.round(lean / 2), b - 4, BROWN[1]);
    a.poly([X - 4 + lean, t - 1, X + 6 + lean, t - 1, X + 1 + lean, t + 3], RED, { shade: 'bevel' });
  } else {
    leg(hipXB, feet[0], true);
    leg(hipXF, feet[1], true);
    const t = bodyTop, b = hipY + 2;
    a.poly([X - 5, t, X + 5, t, X + 7, b, X - 7, b], ELF, { shade: 'bevel' });
    a.rect(X - 6, b - 5, 13, 2, BROWN, { shade: 'flat', ol: false });
  }

  // head
  if (!back) {
    // ear (behind the face, pointing back)
  } else {
    a.poly([headCx - 7, headCy - 1, headCx - 13, headCy - 5, headCx - 7, headCy + 3], SKIN, { shade: 'bevel' });
    a.poly([headCx + 6, headCy - 1, headCx + 12, headCy - 5, headCx + 6, headCy + 3], SKIN, { shade: 'bevel' });
  }
  a.ellipse(headCx, headCy, 7.5, 7, back ? HAIR : SKIN, { shade: 'sphere' });
  if (!back) {
    // hair tufts at the back and a fringe under the hat
    a.poly([headCx - 7, headCy - 6, headCx - 2, headCy - 7, headCx - 4, headCy - 1, headCx - 7, headCy + 1], HAIR, { shade: 'bevel' });
    a.poly([headCx - 2, headCy - 7, headCx + 7, headCy - 7, headCx + 6, headCy - 4, headCx + 3, headCy - 5, headCx + 1, headCy - 3, headCx - 1, headCy - 5], HAIR, { shade: 'bevel', ol: false });
    // pointy ear, in front of the hair
    a.poly([headCx - 4, headCy - 1, headCx - 11, headCy - 4, headCx - 5, headCy + 3], SKIN, { shade: 'bevel' });
    a.line(headCx - 6, headCy, headCx - 8, headCy - 2, SKIN[1]);
    drawFace(a, p, headCx, headCy);
  }

  // hat: floppy cone that trails behind, white fur brim, pompom
  if (!p.noHat) {
  const ht = p.hat ?? [0, 0];
  const brimY = headCy - 6;
  const tipX = headCx - 10 + ht[0], tipY = brimY - 5 + ht[1];
  a.poly([headCx - 7, brimY + 1, headCx + 7, brimY + 1, headCx + 5, brimY - 4, headCx + 1, brimY - 8, headCx - 4, brimY - 9, tipX + 1, tipY - 2, tipX - 1, tipY + 1, headCx - 6, brimY - 1], ELF, { shade: 'bevel' });
  a.line(headCx - 3, brimY - 5, tipX + 2, tipY, ELF[1]);
  a.ellipse(tipX - 1, tipY + 1, 3, 3, SNOW, { shade: 'sphere' });
  a.rect(headCx - 8, brimY - 1, 17, 4, SNOW, { r: 1, shade: 'bevel' });
  // fur texture
  for (let x = headCx - 6; x < headCx + 8; x += 3) a.set(x, brimY + 1, SNOW[1]);
  }

  // near (right) arm last, over the tunic
  if (!back) nearHand = drawArm(a, B, pose.nearArm, true, ARM);
  else { arm(X - 6, hands[0], true); arm(X + 6, hands[1], true); }

  if (p.mug) cocoaTorch(a, nearHand[0], nearHand[1], p.mug === 'back');
  if (p.hammer !== undefined) {
    const hx = Math.round(nearHand[0]), hy = Math.round(nearHand[1]);
    if (p.swoosh) {
      const [f, t] = p.swoosh;
      for (let d = f; d <= t; d += 3) {
        const r = (d * Math.PI) / 180;
        for (const [rad, col] of [[19, '#ffffff'], [17, PINK[3]], [15, PINK[2]]] as const) {
          a.set(Math.round(hx + Math.sin(r) * rad), Math.round(hy - Math.cos(r) * rad), col);
        }
      }
    }
    hammerArt(a, hx, hy, p.hammer);
  }
  return a;
}

/** Every named Pip frame. */
export function pipFrames(): Record<string, Art> {
  const f: Record<string, Art> = {};
  // idle: breathing + a blink
  // Poses use rig.ts angles: L(shoulder/hip angle, elbow/knee bend). 0 = hanging down, + = forward.
  const P = (nearArm: [number, number], farArm: [number, number], nearLeg: [number, number], farLeg: [number, number]): Partial<Pose> =>
    ({ nearArm: L(...nearArm), farArm: L(...farArm), nearLeg: L(...nearLeg), farLeg: L(...farLeg) });
  f.pip_idle_0 = pip({});
  f.pip_idle_1 = pip({ hat: [0, 1], pose: P([4, 10], [-4, 10], [3, 0], [-3, 0]) });
  f.pip_idle_2 = pip({ by: 1, hat: [0, 1], pose: P([4, 14], [-4, 14], [8, 30], [-4, 30]) });
  f.pip_idle_3 = pip({ blink: true });
  // run: 8 frames from the shared walk cycle, bob on the passing frames
  const runBy = [0, -1, -1, 0, 0, -1, -1, 0];
  for (let i = 0; i < 8; i++) {
    f[`pip_run_${i}`] = pip({ by: runBy[i], lean: 1, pose: walk(i / 8, 32, 40, 55, 35), hat: [-1 - (runBy[i] ? 0 : 1), runBy[i] ? 1 : -1], mouth: 'smile' });
  }
  f.pip_rise = pip({ by: -1, pose: P([-100, 20], [120, 10], [30, 70], [-10, 40]), hat: [0, 3], mouth: 'open' });
  f.pip_apex = pip({ by: -1, pose: P([-80, 20], [100, 20], [25, 60], [-15, 50]), hat: [0, 1], mouth: 'o' });
  f.pip_fall = pip({ by: -1, pose: P([-120, -20], [130, 20], [15, 30], [-20, 40]), hat: [1, -2], mouth: 'o' });
  f.pip_land = pip({ by: 3, pose: P([40, 30], [-40, 30], [45, 95], [-35, 85]), hat: [1, 3], blink: true });
  f.pip_jump = f.pip_rise;
  // climb: from behind, alternating hands/feet
  f.pip_climb_0 = pip({ back: true, hands: [[-1, -7], [1, 1]], feet: [[0, -2], [0, 0]] });
  f.pip_climb_1 = pip({ back: true, hands: [[-1, -3], [1, -3]], feet: [[0, -1], [0, -1]] });
  f.pip_climb_2 = pip({ back: true, hands: [[-1, 1], [1, -7]], feet: [[0, 0], [0, -2]] });
  f.pip_climb_3 = f.pip_climb_1;
  f.pip_climb = f.pip_climb_0;
  // hammer swing: wind-up (near hand up behind the head), strike, follow-through
  f.pip_swing_0 = pip({ lean: -1, pose: P([-160, 10], [-20, 20], [10, 10], [-10, 10]), hammer: -35, mouth: 'grit', hat: [1, 0] });
  f.pip_swing_1 = pip({ lean: 2, by: 1, pose: P([105, 0], [-30, 30], [25, 20], [-20, 10]), hammer: 60, swoosh: [-30, 60], mouth: 'open', hat: [-2, -1] });
  f.pip_swing_2 = pip({ lean: 2, by: 2, pose: P([55, 0], [-35, 30], [30, 30], [-25, 20]), hammer: 125, swoosh: [60, 125], mouth: 'open', hat: [-2, 1] });
  // throw cocoa: cock the near arm back, then fling it forward
  f.pip_throw_0 = pip({ lean: -1, pose: P([-120, 40], [20, 20], [10, 10], [-10, 10]), mug: 'back', mouth: 'grit' });
  f.pip_throw_1 = pip({ lean: 2, pose: P([95, 0], [-40, 20], [20, 10], [-15, 10]), mug: true, mouth: 'open', hat: [-1, 0] });
  f.pip_hurt = pip({ lean: -2, hurt: true, mouth: 'ow', pose: P([-60, 30], [-110, 20], [20, 30], [-10, 20]), hat: [2, -3] });
  // double-jump sparkle (rendered as separate overlay frames, 4 phases)
  for (let i = 0; i < 4; i++) { const s = new Art(PIP_W, PIP_H); sparkleArt(s, X, G - 1, i); f[`pip_sparkle_${i}`] = s; }
  // skid (turning round on the ground): leaning back, front foot braced
  f.pip_skid = pip({ lean: -2, by: 1, pose: P([-50, 30], [-80, 30], [40, 0], [-10, 50]), hat: [2, -1], mouth: 'grit' });
  // body pose for the hammer's active frames when the hammer is drawn separately
  f.pip_swing = pip({ lean: 2, by: 1, pose: P([100, 0], [-30, 30], [25, 20], [-20, 10]), mouth: 'open', hat: [-2, -1] });
  // names the Feel session's Player.frameName() asks for
  f.pip = f.pip_idle_0;
  for (let i = 1; i <= 8; i++) f[`pip_run${i}`] = f[`pip_run_${i - 1}`];
  f.pip_climb2 = f.pip_climb_2;
  f.swoosh = swoosh(false);
  f.swoosh_down = swoosh(true);
  f.hammer_held = hammerHeld();
  return f;
}

/**
 * Hammer swoosh, facing right, for Player.drawHammer: drawn bottom-centred at
 * (reach/2, reach) from the shoulder, so the shoulder pivot sits at art (8, 28)
 * of this 40×52 canvas and the arc (radius 24 art px = the 12-unit hammer reach)
 * sweeps from up-behind (-1.7 rad) to forward-down (1.2, or 1.9 for the floor smash).
 */
export function swoosh(down: boolean): Art {
  const a = new Art(40, 52);
  const px = 8, py = 28, from = -1.7, to = down ? 1.9 : 1.2;
  for (let ang = from; ang <= to; ang += 0.01) {
    const k = (ang - from) / (to - from);
    const thick = 1 + k * k * 4.5; // thin tail, fat leading edge
    for (let j = 0; j <= thick; j += 0.5) {
      const rad = 24 - j;
      const col = j < 1 ? '#ffffff' : j < 2.5 ? PINK[3] : PINK[2];
      a.set(Math.round(px + Math.cos(ang) * rad), Math.round(py + Math.sin(ang) * rad), col);
    }
  }
  return a;
}

/** Hammer held in the hand, pointing up, handle end at art (4, 27): Player.drawHammer pivot (-2 units). */
export function hammerHeld(): Art {
  const a = new Art(16, 28);
  hammerArt(a, 4.5, 27, 0);
  return a;
}

/** Hammer icon / pickup (24×24). */
export function hammerIcon(): Art {
  const a = new Art(24, 24);
  hammerArt(a, 8, 21, 30);
  return a;
}

/** A sparkle-less, hammer-less bust for dialogue portraits (head and shoulders). */
export function pipBust(): Art {
  const full = pip({});
  const a = new Art(32, 32);
  a.blit(full, -16, -4);
  return a;
}
