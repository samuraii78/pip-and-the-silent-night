// Bosses at 2x (callers draw them at scale 2, so these are registered with nominal 2):
// Queen Regression (L1), Grump Yeti (L2), Baron Humbug (L3).
import { Art, type Ramp } from './pixel';
import { SNOW, COAL, GOLD, PINK, GREEN, ICE, FUR, PLUM, SOOT, STEEL, RED, C, ORANGE, LILAC } from './palette';

const SHELL: Ramp = ['#2a0a3a', '#7a1a8a', '#c43cff', '#ff7ae8', '#ffe0ff'];
const WING: Ramp = ['#1e4a6a', '#5ab0d8', '#a8e8ff', '#e4faff', '#ffffff'];
const LEG: Ramp = ['#140a1e', '#2e1a3e', '#4a2e5e', '#6e4a86', '#9a72b2'];

function crown(a: Art, cx: number, top: number, tilt = 0): void {
  const pts = [cx - 7, top + 8 + tilt, cx - 7, top + 1 + tilt, cx - 4, top + 4, cx - 1, top - 1, cx + 2, top + 4, cx + 5, top + 1 - tilt, cx + 5, top + 8 - tilt];
  a.poly(pts, GOLD, { shade: 'bevel' });
  a.set(cx - 1, top + 5, PINK[2]); a.set(cx - 1, top + 4, PINK[3]);
  a.set(cx - 5, top + 6, C.cyan); a.set(cx + 3, top + 6, C.cyan);
  a.set(cx - 1, top - 2, GOLD[4]);
}

export function queen(pose: { step?: number; lay?: number; stun?: boolean; sleep?: boolean }): Art {
  const a = new Art(80, 72), G = 70;
  const step = pose.step ?? 0, lay = pose.lay ?? 0;
  const by = lay ? 3 : step % 2 ? -1 : 0;
  // wings (behind)
  a.ellipse(22, 22 + by, 15, 7, WING, { shade: 'soft' });
  a.ellipse(18, 30 + by, 11, 5, WING, { shade: 'soft' });
  a.line(36, 26 + by, 10, 20 + by, WING[1]);
  // back legs
  const legPairs = [[30, 52], [42, 54], [52, 52]];
  legPairs.forEach(([x, y], i) => {
    const sw = ((i + step) % 2 ? 3 : -3) * (lay || pose.stun || pose.sleep ? 0 : 1);
    a.capsule(x - 3, y + by, x - 8 + sw, G - 6, 1.4, LEG);
    a.capsule(x - 8 + sw, G - 6, x - 6 + sw, G - 1, 1.2, LEG);
  });
  // abdomen: a big striped egg sac
  const abx = 26, aby = 48 + by + (lay ? 3 : 0);
  a.ellipse(abx, aby, 20, 14 - (lay ? 1 : 0), SHELL);
  const m = a.ellipseMask(abx, aby, 20, 14);
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (m[y * a.w + x] && (x + 3) % 8 === 0) {
    const c = a.get(x, y); if (c) a.set(x, y, SHELL[1]);
  }
  a.set(18, aby - 8, GREEN[3]); a.set(19, aby - 8, GREEN[3]); a.set(28, aby - 4, GREEN[3]); a.set(12, aby + 2, GREEN[2]);
  if (lay) a.ellipse(8, aby + 8, 4, 5, LILAC);
  // thorax
  a.ellipse(46, 40 + by, 11, 13, SHELL);
  a.rect(40, 44 + by, 13, 2, SHELL, { shade: 1, ol: false });
  // front legs
  legPairs.forEach(([x, y], i) => {
    const sw = ((i + step + 1) % 2 ? 3 : -3) * (lay || pose.stun || pose.sleep ? 0 : 1);
    a.capsule(x + 4, y + by, x + 7 + sw, G - 7, 1.5, LEG);
    a.capsule(x + 7 + sw, G - 7, x + 9 + sw, G - 1, 1.3, LEG);
    a.set(x + 9 + sw, G - 1, PINK[2]);
  });
  // ruff collar
  for (let i = 0; i < 5; i++) a.ellipse(36 + i * 4, 29 + by, 3, 2.5, SNOW, { shade: 'soft' });
  // head
  const hx = 37, hy = 19 + by;
  a.ellipse(hx, hy, 11, 9.5, GREEN);
  // compound eyes
  const eyes = (x: number) => {
    if (pose.sleep) { a.line(x - 2, hy + 1, x + 2, hy + 1, GREEN[0]); return; }
    if (pose.stun) { a.ellipse(x, hy, 3, 3, SNOW, { shade: 3 }); a.set(x, hy, C.ink); a.set(x + 1, hy - 1, C.ink); a.set(x - 1, hy + 1, C.ink); a.set(x + 1, hy + 1, C.ink); return; }
    a.ellipse(x, hy, 3.2, 3.5, ['#3a0610', '#8e1328', '#ff3b3b', '#ff9a8a', '#ffffff']);
    a.set(x - 1, hy - 1, '#ffffff');
  };
  eyes(hx + 2); eyes(hx + 8);
  // mandibles + smirk
  a.poly([hx + 6, hy + 6, hx + 12, hy + 9, hx + 8, hy + 10], GREEN, { shade: 'bevel' });
  a.line(hx + 1, hy + 6, hx + 5, hy + 7, GREEN[0]);
  // antennae
  a.line(hx - 1, hy - 8, hx - 6, hy - 17, GREEN[0]); a.set(hx - 6, hy - 17, PINK[2]); a.set(hx - 7, hy - 17, PINK[2]);
  a.line(hx + 8, hy - 7, hx + 15, hy - 14, GREEN[0]); a.set(hx + 15, hy - 14, PINK[2]); a.set(hx + 16, hy - 14, PINK[2]);
  // crown (the weak spot), centred 6 px behind the middle of the sprite
  crown(a, 34, hy - 16, pose.stun ? 2 : 0);
  return a;
}

// ---------------- Grump Yeti ----------------
const FACE: Ramp = ['#14306a', '#2a6ab8', '#4aa0e8', '#8ad6ff', '#e4faff'];
function yetiArm(a: Art, arm: number[], lean: number, by: number, near: boolean) {
  const [x0, y0, x1, y1] = arm;
  // near arm: full light + outline. far arm: shadowed, no outline, sits behind the body.
  a.capsule(x0 + lean, y0 + by, x1 + lean, y1 + by, near ? 5 : 4.5, FUR, near ? { ol: true } : { shade: 2, ol: false });
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  const cx = x1 + lean + (dx / L) * 5, cy = y1 + by + (dy / L) * 5;
  for (let i = -1; i <= 1; i++) { a.set(Math.round(cx + i * 2), Math.round(cy), ICE[near ? 3 : 1]); a.set(Math.round(cx + i * 2), Math.round(cy + 1), ICE[near ? 1 : 0]); }
}

export function grump(p: { by?: number; lean?: number; arms?: 'down' | 'up' | 'forward' | 'back'; face?: 'grump' | 'roar' | 'stun' | 'sleep' | 'grit'; step?: number }): Art {
  const a = new Art(84, 76), G = 74, X = 42;
  const by = p.by ?? 0, lean = p.lean ?? 0, step = p.step ?? 0;
  const s = [0, 2, 0, -2][step % 4];
  // feet
  a.ellipse(X - 10 - s, G - 4, 8, 4.5, FUR, { shade: 1 });
  a.ellipse(X - 11 - s, G - 1.5, 6, 1.5, FACE, { shade: 2, ol: false });
  // Arms: the Yeti is drawn facing the viewer, so one arm hangs from each side of the
  // round body (shoulders at the body's left and right edges, below the head), the near (right)
  // arm on top with an outline, the far (left) arm shadowed behind the body, ending in claws. Poses move the hands, never across the face.
  const ARMS: Record<string, [number[], number[]]> = {
    down: [[X - 16, 40, X - 25, 60], [X + 19, 40, X + 25, 60]],
    up: [[X - 16, 38, X - 30, 16], [X + 19, 38, X + 30, 16]],
    forward: [[X - 16, 40, X - 26, 56], [X + 19, 40, X + 34, 48]],
    back: [[X - 16, 40, X - 32, 50], [X + 19, 40, X + 22, 60]]
  };
  // far arm (viewer's left) first, so the body overlaps its shoulder
  yetiArm(a, ARMS[p.arms ?? 'down'][0], lean, by, false);
  // body
  a.ellipse(X + lean / 2, 44 + by, 22, 22, FUR);
  // shaggy fringe
  for (const [dx, dy] of [[-21, 6], [-19, -8], [-12, -18], [19, -6], [20, 8], [-6, 21], [8, 21]]) a.ellipse(X + lean / 2 + dx, 44 + by + dy, 4, 4, FUR, { shade: 'soft', ol: 'out' });
  // belly patch
  a.ellipse(X + 4 + lean / 2, 50 + by, 12, 11, ['#29355e', '#93a4d6', '#b8c8ec', '#dce8fa', '#ffffff'], { shade: 'soft', ol: false });
  a.ellipse(X + 10 + s, G - 4, 8, 4.5, FUR);
  a.ellipse(X + 11 + s, G - 1.5, 6, 1.5, FACE, { shade: 2, ol: false });
  // head
  const hx = X + 6 + lean, hy = 22 + by;
  a.ellipse(hx, hy, 15, 13, FUR);
  // horns
  a.poly([hx - 10, hy - 8, hx - 20, hy - 22, hx - 16, hy - 24, hx - 4, hy - 11], ICE, { shade: 'bevel' });
  a.poly([hx + 6, hy - 11, hx + 14, hy - 24, hx + 18, hy - 22, hx + 12, hy - 7], ICE, { shade: 'bevel' });
  // face patch
  const fx = hx + 4, fy = hy + 2;
  a.ellipse(fx, fy, 10, 9, FACE);
  const face = p.face ?? 'grump';
  // brows
  if (face !== 'sleep' && face !== 'stun') { a.rect(fx - 8, fy - 7, 6, 2, FUR, { shade: 1 }); a.rect(fx + 2, fy - 7, 6, 2, FUR, { shade: 1 }); a.set(fx - 3, fy - 6, FUR[1]); a.set(fx + 2, fy - 6, FUR[1]); }
  const eyeAt = (x: number) => {
    if (face === 'sleep') { a.line(x - 1, fy - 2, x + 2, fy - 2, FACE[0]); return; }
    if (face === 'stun') { a.line(x - 1, fy - 4, x + 2, fy - 1, FACE[0]); a.line(x - 1, fy - 1, x + 2, fy - 4, FACE[0]); return; }
    a.rect(x - 1, fy - 4, 3, 3, ['#3a0610', '#8e1328', '#ffd447', '#fff6b0', '#ffffff'], { shade: 2, ol: false });
    a.set(x, fy - 3, C.ink); a.set(x + 1, fy - 3, C.ink);
  };
  eyeAt(fx - 4); eyeAt(fx + 4);
  // mouth
  if (face === 'roar') {
    a.ellipse(fx, fy + 4, 6, 4.5, ['#2a0418', '#5a0a22', '#8e1328', '#d8283c', '#ff6b6b'], { shade: 'soft' });
    for (const x of [fx - 4, fx + 3]) { a.set(x, fy + 1, '#ffffff'); a.set(x, fy + 2, '#ffffff'); a.set(x + 1, fy + 1, '#ffffff'); }
  } else if (face === 'stun') {
    a.line(fx - 3, fy + 4, fx + 3, fy + 3, FACE[0]); a.rect(fx + 1, fy + 4, 3, 3, RED, { shade: 3, ol: false });
  } else if (face === 'sleep') {
    a.line(fx - 2, fy + 4, fx + 2, fy + 4, FACE[0]);
  } else {
    a.line(fx - 4, fy + 5, fx + 4, fy + 5, FACE[0]); a.set(fx - 5, fy + 6, FACE[0]); a.set(fx + 5, fy + 6, FACE[0]);
    a.set(fx - 3, fy + 4, '#ffffff'); a.set(fx + 3, fy + 4, '#ffffff');
  }
  // near arm (viewer's right) drawn last, over the body
  yetiArm(a, ARMS[p.arms ?? 'down'][1], lean, by, true);
  return a;
}

// ---------------- Baron Humbug ----------------
// An original soot-grey goblin: coal-black top hat with a plum band, monocle,
// plum tailcoat, white cravat, pointy ears.
const COAT = PLUM;
const SKIN_B = SOOT;
export function baron(p: { step?: number; arm?: 'down' | 'up' | 'shield' | 'point'; face?: 'sneer' | 'grin' | 'stun' | 'ouch'; crouch?: boolean; sit?: boolean; by?: number; hatTilt?: number }): Art {
  const a = new Art(64, 64), G = 62;
  const step = p.step ?? 0;
  const s = [0, 2, 0, -2][step % 4];
  const crouch = p.crouch ? 3 : 0;
  const by = (p.by ?? 0) + (p.sit ? 10 : 0);
  // Crouch: the caller already drops the sprite 3 units, so the feet come up 6 px here.
  const shoeY = G - crouch * 2;
  const X = 34;
  // coat tails (behind)
  a.poly([X - 8, 40 + by, X - 2, 40 + by, X - 6, 56 + by, X - 14, 55 + by], COAT, { shade: 1 });
  // far arm (viewer's left): in shadow, no outline, partly hidden behind the coat
  a.capsule(X - 7, 38 + by, X - 12, 49 + by, 2.3, COAT, { shade: 2, ol: false });
  a.ellipse(X - 12, 51 + by, 2.3, 2.1, SKIN_B, { shade: 2, ol: false });
  // legs: thin striped trousers, pointy black shoes
  const legs = (dx: number, front: boolean) => {
    if (p.sit) {
      a.capsule(X + dx - 2, G - 6, X + dx + 9, G - 4, 2, front ? STEEL : SOOT, { shade: front ? 'bevel' : 1 });
      a.poly([X + dx + 8, G - 6, X + dx + 16, G - 4, X + dx + 8, G - 1], COAL, { shade: 'bevel' });
      return;
    }
    const kneeOut = crouch ? 3 : 0;
    a.capsule(X + dx, 53 + by, X + dx + kneeOut, shoeY - 3, 2, front ? STEEL : SOOT, { shade: front ? 'bevel' : 1 });
    a.poly([X + dx - 3 + kneeOut, shoeY - 4, X + dx + 2 + kneeOut, shoeY - 4, X + dx + 9 + kneeOut, shoeY - 2, X + dx + 7 + kneeOut, shoeY, X + dx - 3 + kneeOut, shoeY], COAL, { shade: 'bevel' });
    a.set(X + dx + 9 + kneeOut, shoeY - 3, COAL[4]);
  };
  legs(-5 - s, false);
  legs(5 + s, true);
  // body: plum tailcoat
  a.poly([X - 9, 36 + by, X + 8, 36 + by, X + 10, 53 + by, X - 10, 53 + by], COAT, { shade: 'bevel' });
  // lapels + waistcoat
  a.poly([X - 3, 36 + by, X + 4, 36 + by, X + 5, 50 + by, X - 4, 50 + by], COAL, { shade: 'bevel', ol: false });
  for (const yy of [42, 46]) { a.set(X, yy + by, GOLD[3]); a.set(X + 1, yy + by, GOLD[2]); }
  // white cravat
  a.poly([X - 4, 34 + by, X + 5, 34 + by, X + 3, 39 + by, X + 1, 42 + by, X - 1, 39 + by], SNOW, { shade: 'bevel' });
  a.set(X, 37 + by, PLUM[3]); a.set(X + 1, 37 + by, PLUM[2]);
  // head
  const hx = X + 2, hy = 26 + by;
  // ears (pointy, goblin)
  a.poly([hx - 7, hy - 2, hx - 17, hy - 7, hx - 15, hy - 4, hx - 7, hy + 3], SKIN_B, { shade: 'bevel' });
  a.poly([hx + 7, hy - 3, hx + 16, hy - 9, hx + 13, hy - 4, hx + 7, hy + 2], SKIN_B, { shade: 'bevel' });
  a.ellipse(hx, hy + 1, 9.5, 8.5, SKIN_B);
  // long hooked nose
  a.poly([hx + 5, hy - 1, hx + 11, hy + 3, hx + 10, hy + 5, hx + 6, hy + 4], SKIN_B, { shade: 'bevel' });
  const face = p.face ?? 'sneer';
  // eyes: left plain, right behind the monocle at (38, 26)
  const ey = hy - 1;
  if (face === 'stun') {
    for (const ex of [hx - 3, 38]) { a.line(ex - 1, ey - 1, ex + 1, ey + 1, C.ink); a.line(ex - 1, ey + 1, ex + 1, ey - 1, C.ink); }
  } else {
    a.set(hx - 3, ey, '#ffd447'); a.set(hx - 2, ey, '#ffd447'); a.set(hx - 2, ey, C.ink);
    a.set(38, ey + 1, '#ffd447'); a.set(37, ey + 1, '#ffd447'); a.set(38, ey + 1, C.ink);
    // scowling brows
    a.line(hx - 5, ey - 3, hx - 1, ey - 1, COAL[1]);
    a.line(35, ey - 2, 40, ey - 4, COAL[1]);
  }
  // monocle: gold ring + glass + chain
  for (const [dx, dy] of [[-2, -2], [-1, -3], [0, -3], [1, -3], [2, -2], [3, -1], [3, 0], [3, 1], [2, 2], [1, 3], [0, 3], [-1, 3], [-2, 2], [-3, 1], [-3, 0], [-3, -1]]) a.set(38 + dx, 26 + by + dy, GOLD[dy < 0 ? 3 : 2]);
  a.set(37, 25 + by, '#e4faff');
  a.line(40, 29 + by, 42, 36 + by, GOLD[2]); a.line(42, 36 + by, 40, 40 + by, GOLD[1]);
  // mouth
  if (face === 'grin') { a.line(hx - 3, hy + 5, hx + 4, hy + 4, C.ink); a.set(hx - 2, hy + 6, '#ffffff'); a.set(hx + 3, hy + 5, '#ffffff'); }
  else if (face === 'ouch' || face === 'stun') { a.ellipse(hx + 1, hy + 5, 2, 1.5, ['#2a0418', '#5a0a22', '#5a0a22', '#8e1328', '#8e1328'], { shade: 2 }); }
  else { a.line(hx - 3, hy + 5, hx + 3, hy + 4, C.ink); a.set(hx + 2, hy + 5, '#ffffff'); }
  // top hat (coal-black, plum band), optionally tilted
  const tilt = p.hatTilt ?? 0;
  const ht = hy - 7;
  a.poly([hx - 12, ht + 1 + tilt, hx + 12, ht + 1 - tilt, hx + 12, ht - 2 - tilt, hx - 12, ht - 2 + tilt], COAL, { shade: 'bevel' });
  a.poly([hx - 8, ht - 1 + tilt, hx + 8, ht - 1 - tilt, hx + 9, ht - 19 - tilt, hx - 7, ht - 19 + tilt], COAL, { shade: 'bevel' });
  a.poly([hx - 8, ht - 2 + tilt, hx + 8, ht - 2 - tilt, hx + 8, ht - 6 - tilt, hx - 8, ht - 6 + tilt], PLUM, { shade: 'bevel', ol: false });
  a.line(hx - 5, ht - 16 + tilt, hx - 5, ht - 9 + tilt, COAL[3]);
  // near arm (viewer's right): lit and outlined, drawn over the coat
  const arm = p.arm ?? 'down';
  // 'up' lifts the arm beside his head (not across his face) to throw.
  const armEnd: Record<string, [number, number]> = { down: [X + 11, 48], up: [X + 16, 22], shield: [X + 14, 42], point: [X + 18, 36] };
  const [ax, ay] = armEnd[arm];
  a.capsule(X + 7, 38 + by, ax, ay + by - (arm === 'down' ? 0 : 2), 2.6, COAT, { ol: true });
  a.ellipse(ax, ay + by + 1, 2.5, 2, SNOW, { shade: 2 });
  a.ellipse(ax + (arm === 'point' ? 2 : 0), ay + by + 3, 2.8, 2.6, SKIN_B);
  if (arm === 'point') a.line(ax + 4, ay + by + 3, ax + 7, ay + by + 2, SKIN_B[2]);
  if (p.sit) {
    // The defeated Baron is drawn 4 units lower by its caller: lift him 8 px.
    const o = new Art(64, 64); o.blit(a, 0, -8); return o;
  }
  return a;
}

export function coalShield(f: number): Art {
  const a = new Art(20, 44);
  a.rect(3, 2, 14, 40, COAL, { r: 3 });
  a.rect(5, 4, 10, 36, COAL, { shade: 1, ol: false, r: 2 });
  const glow = f ? ORANGE[3] : ORANGE[2];
  for (const [x, y] of [[7, 9], [11, 15], [8, 24], [12, 31], [7, 36]]) { a.set(x, y, glow); a.set(x + 1, y, ORANGE[1]); a.set(x, y + 1, ORANGE[1]); }
  a.line(4, 3, 4, 40, COAL[3]);
  return a;
}

export function bossFrames(): Record<string, Art> {
  const f: Record<string, Art> = {};
  for (let i = 0; i < 4; i++) f[`queen_walk_${i}`] = queen({ step: i });
  f.queen_lay_0 = queen({ lay: 1 }); f.queen_lay_1 = queen({ lay: 2 });
  f.queen_stun = queen({ stun: true });
  f.queen_sleep = queen({ sleep: true });
  f.queen = f.queen_walk_0;

  f.grump_idle_0 = grump({}); f.grump_idle_1 = grump({ by: 1 });
  for (let i = 0; i < 4; i++) f[`grump_walk_${i}`] = grump({ step: i, by: i % 2 ? -1 : 0 });
  f.grump_windup = grump({ by: 4, lean: -4, arms: 'back', face: 'grit' });
  f.grump_charge_0 = grump({ by: 3, lean: 6, arms: 'forward', face: 'grit', step: 1 });
  f.grump_charge_1 = grump({ by: 3, lean: 6, arms: 'forward', face: 'grit', step: 3 });
  f.grump_skid = grump({ by: 2, lean: -3, arms: 'up', face: 'grit' });
  f.grump_stun = grump({ by: 4, arms: 'down', face: 'stun' });
  f.grump_roar = grump({ by: -1, arms: 'up', face: 'roar' });
  f.grump_sleep = grump({ by: 5, arms: 'down', face: 'sleep' });
  f.grump = f.grump_idle_0;

  f.baron_idle_0 = baron({}); f.baron_idle_1 = baron({ by: 1 });
  for (let i = 0; i < 4; i++) f[`baron_walk_${i}`] = baron({ step: i, by: i % 2 ? -1 : 0 });
  f.baron_throw = baron({ arm: 'up', face: 'grin' });
  f.baron_point = baron({ arm: 'point', face: 'grin' });
  f.baron_crouch = baron({ crouch: true, face: 'grin' });
  f.baron_shield = baron({ arm: 'shield' });
  f.baron_stun = baron({ face: 'stun', hatTilt: 3 });
  f.baron_sit = baron({ sit: true, face: 'ouch', hatTilt: -3 });
  f.baron = f.baron_idle_0;
  f.coal_shield_0 = coalShield(0); f.coal_shield_1 = coalShield(1);
  return f;
}
