// NPCs at 2x, each with a 2-frame idle (breath / blink): Mrs. Claus, Comet and
// Dasher, Ginger Snapp, Frostwhisker, Percival, Ticket Tess, Santa, the Snow Owl.
import { Art, type Ramp } from './pixel';
import { SKIN, RED, SNOW, GOLD, WOOD, GINGER, BLUE, ICE, COAL, ORANGE, GREEN, ELF, STEEL, BROWN, C, PINK, CREAM, LILAC, BLACKFUR } from './palette';
import { pip } from './pip';
import { drawArm, drawLeg, L, type Build, type Pt } from './rig';

const eyes2 = (a: Art, x: number, y: number, gap: number, blink: boolean, col = C.eye) => {
  for (const ex of [x, x + gap]) {
    if (blink) { a.set(ex, y + 1, col); a.set(ex + 1, y + 1, col); continue; }
    a.set(ex, y, col); a.set(ex, y + 1, col); a.set(ex + 1, y + 1, col); a.set(ex + 1, y, C.white);
  }
};

// ---------------- Mrs. Claus ----------------
const HAIRW: Ramp = ['#3a3a5a', '#9a9ab8', '#d8d8ea', '#f4f4ff', '#ffffff'];
export function mrsClaus(f: number): Art {
  const a = new Art(40, 44), G = 42, X = 20, by = f;
  // dress: bell skirt
  a.poly([X - 7, 22 + by, X + 7, 22 + by, X + 12, G - 3, X - 12, G - 3], RED, { shade: 'bevel' });
  a.rect(X - 13, G - 5, 26, 4, SNOW, { r: 2 });
  // apron
  a.poly([X - 3, 27 + by, X + 6, 27 + by, X + 8, G - 6, X - 4, G - 6], CREAM, { shade: 'bevel' });
  a.set(X + 1, 33 + by, PINK[2]); a.set(X + 2, 33 + by, PINK[3]); a.set(X + 1, 34 + by, PINK[1]);
  // arms folded
  a.capsule(X - 5, 24 + by, X + 4, 29 + by, 2, RED);
  a.ellipse(X + 5, 29 + by, 2, 2, SKIN);
  // white collar
  a.rect(X - 6, 21 + by, 13, 3, SNOW, { r: 1 });
  // head + hair bun
  const hx = X + 1, hy = 14 + by;
  a.ellipse(hx - 3, hy - 7, 4, 3.5, HAIRW);
  a.ellipse(hx, hy, 7, 6.5, SKIN);
  a.poly([hx - 7, hy - 1, hx - 6, hy - 6, hx, hy - 7, hx + 6, hy - 5, hx + 7, hy - 2, hx + 3, hy - 4, hx - 3, hy - 3, hx - 5, hy + 2], HAIRW, { shade: 'bevel' });
  // round glasses
  for (const ex of [hx, hx + 4]) { a.set(ex - 1, hy, GOLD[1]); a.set(ex + 1, hy, GOLD[1]); a.set(ex, hy - 1, GOLD[1]); a.set(ex, hy + 1, GOLD[1]); }
  if (f) { a.set(hx, hy, C.eye); a.set(hx + 4, hy, C.eye); } else { a.set(hx, hy, C.eye); a.set(hx + 4, hy, C.eye); a.set(hx, hy - 1, C.white); }
  a.set(hx + 2, hy, GOLD[1]);
  a.set(hx - 2, hy + 2, C.blush); a.set(hx + 6, hy + 2, C.blush);
  // unimpressed mouth
  a.line(hx + 1, hy + 4, hx + 3, hy + 4, C.mouth);
  return a;
}

// ---------------- Reindeer ----------------
const DEER: Ramp = ['#2a1208', '#6a3a1c', '#a0643a', '#cc8e58', '#f0c088'];
export function reindeer(f: number, harness: Ramp, nose: string): Art {
  const a = new Art(48, 44), G = 42;
  const by = f ? 1 : 0;
  // back legs
  for (const x of [12, 30]) a.capsule(x, 30, x - 1, G - 2, 1.6, DEER, { shade: 1 });
  // body
  a.ellipse(22, 27 + by, 14, 8, DEER);
  a.ellipse(20, 31 + by, 9, 4, CREAM, { shade: 'soft', ol: false });
  // tail
  a.ellipse(8, 23 + by, 2.5, 2.5, CREAM, { shade: 'soft' });
  // harness + bell
  a.rect(25, 20 + by, 3, 14, harness, { shade: 'flat' });
  a.rect(9, 25 + by, 26, 2, harness, { shade: 'flat', ol: false });
  a.ellipse(27, 35 + by, 2.5, 2.5, GOLD);
  // front legs + hooves
  for (const x of [15, 33]) { a.capsule(x, 31 + by, x, G - 2, 1.7, DEER); a.rect(x - 2, G - 3, 4, 2, BROWN, { shade: 1, ol: false }); }
  // neck + head
  a.poly([30, 26 + by, 34, 12 + by, 40, 12 + by, 37, 28 + by], DEER, { shade: 'bevel' });
  a.ellipse(38, 12 + by, 5.5, 4.5, DEER);
  a.ellipse(42, 15 + by, 3.5, 2.5, DEER, { shade: 'soft' });
  a.ellipse(45, 14 + by, 1.8, 1.8, [nose, nose, nose, '#ffffff', '#ffffff'] as Ramp, { shade: 'sphere', ol: false });
  a.set(44, 13 + by, '#ffffff');
  // ear + antlers
  a.poly([34, 9 + by, 30, 6 + (f ? 1 : 0), 33, 11 + by], DEER, { shade: 'bevel' });
  const ant: Ramp = ['#3a2410', '#8a6a3a', '#c8a468', '#ecd49a', '#fff0c8'];
  a.capsule(37, 8 + by, 35, 1, 0.8, ant, { shade: 2 }); a.capsule(36, 4, 32, 2, 0.8, ant, { shade: 2 });
  a.capsule(40, 8 + by, 42, 1, 0.8, ant, { shade: 2 }); a.capsule(41, 4, 45, 3, 0.8, ant, { shade: 2 });
  // eye
  if (f && (f === 1)) a.line(38, 11 + by, 39, 11 + by, C.eye); else { a.set(39, 10 + by, C.eye); a.set(39, 11 + by, C.eye); a.set(40, 11 + by, C.eye); a.set(39, 10 + by, C.white); }
  return a;
}

// ---------------- Ginger Snapp ----------------
export function ginger(f: number): Art {
  const a = new Art(40, 44), G = 42, X = 20, by = f;
  // legs
  a.ellipse(X + 5, G - 5, 4, 5, GINGER, { shade: 1 }); a.ellipse(X - 5, G - 5, 4, 5, GINGER);
  a.line(X - 7, G - 3, X - 3, G - 3, SNOW[3]); a.line(X + 3, G - 3, X + 7, G - 3, SNOW[3]);
  // far (left) arm waves from behind the body, in shadow
  a.capsule(X + 5, 25 + by, X + 13, 18 - f * 2, 3, GINGER, { shade: 1 });
  a.line(X + 12, 17 - f * 2, X + 14, 20 - f * 2, SNOW[2]);
  a.ellipse(X, 28 + by, 8, 8, GINGER);
  // near (right) arm on the back edge, over the body
  a.capsule(X - 5, 25 + by, X - 12, 31 + by, 3, GINGER);
  a.line(X - 11, 29 + by, X - 11, 32 + by, SNOW[3]);
  // gumdrop buttons
  a.ellipse(X, 28 + by, 1.6, 1.6, GREEN, { shade: 3, ol: false }); a.ellipse(X, 32 + by, 1.6, 1.6, RED, { shade: 3, ol: false });
  // head
  const hx = X, hy = 13 + by;
  a.ellipse(hx, hy, 8, 7.5, GINGER);
  // icing smile + eyes
  eyes2(a, hx - 3, hy - 2, 5, f === 1 && false, C.white);
  a.set(hx - 3, hy - 2, SNOW[3]); a.set(hx + 2, hy - 2, SNOW[3]);
  a.set(hx - 3, hy - 1, C.eye); a.set(hx + 2, hy - 1, C.eye);
  a.set(hx - 4, hy + 3, SNOW[3]); a.set(hx - 3, hy + 4, SNOW[3]); a.set(hx - 2, hy + 4, SNOW[3]); a.set(hx - 1, hy + 4, SNOW[3]); a.set(hx, hy + 4, SNOW[3]); a.set(hx + 1, hy + 4, SNOW[3]); a.set(hx + 2, hy + 3, SNOW[3]);
  a.set(hx - 5, hy + 1, C.blush); a.set(hx + 4, hy + 1, C.blush);
  // gumdrop bow tie
  a.poly([X - 6, 19 + by, X, 21 + by, X - 6, 24 + by], RED, { shade: 'bevel' });
  a.poly([X + 6, 19 + by, X, 21 + by, X + 6, 24 + by], GREEN, { shade: 'bevel' });
  a.ellipse(X, 21.5 + by, 1.8, 1.8, GOLD, { shade: 3 });
  return a;
}

// ---------------- Frostwhisker the hermit ----------------
const PALESKIN: Ramp = ['#2a2a5a', '#7a8ac8', '#b8d0f0', '#dceaff', '#ffffff'];
export function hermit(f: number): Art {
  const a = new Art(44, 46), G = 44, X = 22, by = f;
  // 3/4 view facing right (rig.ts): the far (left) hand holds the staff out front,
  // the near (right) arm hangs over the robe.
  const B: Build = { x: X, shoulderY: 24 + by, hipY: 40, upperArm: 5, foreArm: 4.5, armR: 2.2, handR: 2.1, thigh: 2, shin: 2, legR: 2, shoulderW: 6, hipW: 4 };
  const ARM = { sleeve: BLUE, hand: PALESKIN, cuff: SNOW, thumb: false };
  const staffX = X + 12;
  a.capsule(staffX, 10, staffX, G - 1, 1.2, WOOD, { shade: 2 });
  a.ellipse(staffX, 8, 3, 3, ICE);
  a.set(staffX - 1, 7, '#ffffff');
  drawArm(a, B, L(40, 50), false, ARM);
  // robe
  a.poly([X - 6, 22 + by, X + 6, 22 + by, X + 10, G - 2, X - 10, G - 2], BLUE, { shade: 'bevel' });
  a.rect(X - 10, G - 4, 20, 3, SNOW, { r: 1 });
  // boots
  a.ellipse(X - 4, G - 1.5, 3.5, 1.5, COAL, { shade: 2 }); a.ellipse(X + 4, G - 1.5, 3.5, 1.5, COAL, { shade: 2 });
  // head: pale blue snow-elf with long ears and a long beard
  const hx = X, hy = 15 + by;
  a.poly([hx - 6, hy, hx - 14, hy - 4, hx - 6, hy + 3], PALESKIN, { shade: 'bevel' });
  a.poly([hx + 6, hy, hx + 13, hy - 4, hx + 6, hy + 3], PALESKIN, { shade: 'bevel' });
  a.ellipse(hx, hy, 7, 6.5, PALESKIN);
  // beard
  a.poly([hx - 6, hy + 1, hx + 6, hy + 1, hx + 4, hy + 12 + f, hx, hy + 17 + f, hx - 4, hy + 12 + f], SNOW, { shade: 'bevel' });
  a.line(hx - 1, hy + 6, hx, hy + 14, SNOW[1]);
  // moustache, eyes, bushy brows
  a.rect(hx - 4, hy + 1, 9, 2, SNOW, { shade: 3, ol: false });
  eyes2(a, hx - 3, hy - 2, 5, f === 1);
  a.line(hx - 4, hy - 3, hx - 2, hy - 3, SNOW[3]); a.line(hx + 1, hy - 3, hx + 4, hy - 3, SNOW[3]);
  a.set(hx, hy, PALESKIN[1]);
  // floppy blue hat with a frosty bobble
  a.poly([hx - 8, hy - 4, hx + 8, hy - 4, hx + 4, hy - 11, hx - 2, hy - 13, hx - 10, hy - 10, hx - 12, hy - 5], BLUE, { shade: 'bevel' });
  a.ellipse(hx - 12, hy - 5 + f, 2.5, 2.5, ICE);
  a.rect(hx - 8, hy - 5, 17, 3, SNOW, { r: 1 });
  drawArm(a, B, L(2, 18), true, ARM);
  return a;
}

// ---------------- Percival the penguin ----------------
export function penguin(f: number): Art {
  const a = new Art(36, 40), G = 38, X = 18, by = f;
  a.ellipse(X - 3, G - 1.5, 3.5, 1.8, ORANGE, { shade: 2 }); a.ellipse(X + 4, G - 1.5, 3.5, 1.8, ORANGE, { shade: 2 });
  // far (left) flipper behind the body, in shadow
  a.poly([X + 7, 19 + by, X + 13, 30 + by + f, X + 9, 29 + by], BLACKFUR, { shade: 1 });
  a.ellipse(X, 24 + by, 9, 12, BLACKFUR);
  a.ellipse(X + 2, 26 + by, 6, 9, SNOW, { ol: false });
  // flippers
  // near (right) flipper on the back edge, over the body
  a.poly([X - 7, 18 + by, X - 12, 31 + by - f, X - 5, 29 + by], BLACKFUR, { shade: 'bevel', olColor: '#4a4a62' });
  // head
  const hy = 11 + by;
  a.ellipse(X + 1, hy, 7.5, 7, BLACKFUR);
  a.ellipse(X + 3, hy + 1, 4, 4, SNOW, { ol: false, shade: 'soft' });
  eyes2(a, X + 1, hy - 1, 4, f === 1);
  a.poly([X + 4, hy + 2, X + 10, hy + 3, X + 4, hy + 5], ORANGE, { shade: 'bevel' });
  // red scarf + tiny shop apron string
  a.rect(X - 6, hy + 6, 14, 3, RED, { r: 1 });
  a.poly([X - 4, hy + 8, X - 1, hy + 8, X - 3, hy + 14, X - 6, hy + 13], RED, { shade: 'bevel' });
  return a;
}

// ---------------- Ticket Tess (helpdesk elf with a headset) ----------------
const BLOND: Ramp = ['#4a2a0e', '#b8761e', '#f2b83a', '#ffe070', '#fff8c8'];
const TESSTOP: Ramp = ['#0e2e3a', '#1e6a8a', '#2a9ac0', '#6ad4ea', '#c8f8ff'];
export function tess(f: number): Art {
  const a = pip({ noHat: true, hair: BLOND, by: f, pose: { nearArm: { s: 60, b: 70 + f * 10 }, farArm: { s: -8, b: 12 } }, mouth: f ? 'open' : 'smile' });
  const sw: Record<string, string> = {};
  ELF.forEach((c, i) => { sw[c] = TESSTOP[i]; });
  ['#0a2a22', '#0f5a36', '#177a46', '#2fb44e', '#7ee35c'].forEach((c, i) => { sw[c] = TESSTOP[Math.max(0, i - 1)]; });
  a.swap(sw);
  const hx = 33, hy = 24 + f;
  // hair cap + pigtails
  a.ellipse(hx - 1, hy - 5, 8, 3.5, BLOND, { ol: 'out' });
  a.poly([hx - 2, hy - 7, hx + 7, hy - 6, hx + 6, hy - 3, hx + 3, hy - 4, hx, hy - 2, hx - 2, hy - 4], BLOND, { shade: 'bevel', ol: false });
  a.ellipse(hx - 9, hy + 2, 3, 4, BLOND);
  a.set(hx - 8, hy - 2, PINK[2]); a.set(hx - 9, hy - 2, PINK[2]);
  // headset: band, earcup, mic boom
  a.line(hx - 6, hy - 8, hx + 3, hy - 9, COAL[2]);
  a.ellipse(hx - 6, hy, 2, 2.5, COAL, { shade: 'soft' });
  a.line(hx - 5, hy + 2, hx, hy + 5, COAL[2]); a.set(hx + 1, hy + 5, C.red);
  return a;
}

// ---------------- Santa ----------------
export function santa(f: number): Art {
  const a = new Art(44, 46), G = 44, X = 22, by = f;
  // 3/4 view facing right (rig.ts): right arm/leg near (viewer's left), left arm/leg far.
  const B: Build = { x: X, shoulderY: 23 + by, hipY: 37, upperArm: 5.5, foreArm: 5, armR: 2.8, handR: 2.6, thigh: 2.5, shin: 2.5, legR: 3, shoulderW: 9, hipW: 5 };
  const ARM = { sleeve: RED, hand: GREEN, cuff: SNOW, thumb: false };
  const LEG = { leg: RED, foot: (a2: Art, k: Pt, near: boolean) => a2.rect(k[0] - 4, k[1] - 1, 9, 4, near ? COAL : (['#08060d', '#08060d', '#18141f', '#18141f', '#2a2534'] as Ramp), { r: 1, shade: near ? 'bevel' : 2 }) };
  drawArm(a, B, L(8 + f * 2, 20), false, ARM);
  drawLeg(a, B, L(-3), false, LEG);
  drawLeg(a, B, L(3), true, LEG);
  // suit: round belly
  a.ellipse(X, 30 + by, 12, 11, RED);
  a.rect(X - 1, 21 + by, 3, 18, SNOW, { shade: 'flat', ol: false });
  a.rect(X - 12, 31 + by, 24, 4, COAL, { shade: 'bevel' });
  a.rect(X - 2, 30 + by, 5, 6, GOLD, { shade: 'bevel' });
  a.set(X, 32 + by, COAL[2]); a.set(X, 33 + by, COAL[2]);
  a.rect(X - 11, 38 + by, 22, 3, SNOW, { r: 1 });
  // head, beard, hat
  const hx = X + 1, hy = 13 + by;
  a.ellipse(hx, hy, 7, 6.5, SKIN);
  a.poly([hx - 8, hy, hx + 8, hy, hx + 7, hy + 7, hx + 2, hy + 12, hx - 3, hy + 12, hx - 8, hy + 7], SNOW, { shade: 'bevel' });
  a.rect(hx - 4, hy + 1, 10, 2, SNOW, { shade: 3, ol: false });
  a.set(hx + 1, hy + 4, C.mouth); a.set(hx + 2, hy + 4, C.mouth);
  eyes2(a, hx - 1, hy - 3, 4, f === 1);
  a.set(hx + 1, hy - 1, SKIN[1]); a.set(hx + 2, hy - 1, C.blush); a.set(hx - 3, hy - 1, C.blush); a.set(hx + 6, hy - 1, C.blush);
  a.poly([hx - 7, hy - 5, hx + 7, hy - 5, hx + 2, hy - 13, hx - 4, hy - 13, hx - 11, hy - 8], RED, { shade: 'bevel' });
  a.ellipse(hx - 11, hy - 6, 2.5, 2.5, SNOW);
  a.rect(hx - 8, hy - 6, 17, 3, SNOW, { r: 1 });
  // near (right) arm over the belly
  drawArm(a, B, L(-6, 25), true, ARM);
  return a;
}

// ---------------- the Snow Owl ----------------
export function owl(f: number): Art {
  const a = new Art(36, 40), G = 38, X = 18, by = f === 2 ? 0 : f;
  // branch
  a.rect(2, G - 3, 32, 3, WOOD, { r: 1 });
  a.set(30, G - 4, GREEN[2]); a.set(31, G - 5, GREEN[3]);
  // talons
  a.set(X - 3, G - 5, GOLD[1]); a.set(X - 2, G - 5, GOLD[1]); a.set(X + 2, G - 5, GOLD[1]); a.set(X + 3, G - 5, GOLD[1]);
  // body + wings
  a.ellipse(X, 22 + by, 10, 12, SNOW);
  a.poly([X - 10, 18 + by, X - 7, 32 + by, X - 3, 30 + by], SNOW, { shade: 1 });
  a.poly([X + 10, 18 + by, X + 7, 32 + by, X + 3, 30 + by], SNOW, { shade: 1 });
  // speckles
  for (const [dx, dy] of [[-4, 4], [3, 6], [-1, 9], [5, 2], [-5, 10]]) a.set(X + dx, 22 + by + dy, SNOW[1]);
  // head tufts + face
  const hy = 11 + by;
  a.ellipse(X, hy, 9, 7.5, SNOW);
  a.poly([X - 8, hy - 4, X - 9, hy - 10, X - 4, hy - 6], SNOW, { shade: 'bevel' });
  a.poly([X + 8, hy - 4, X + 9, hy - 10, X + 4, hy - 6], SNOW, { shade: 'bevel' });
  const blink = f === 2;
  for (const ex of [X - 4, X + 4]) {
    if (blink) { a.line(ex - 2, hy, ex + 2, hy, GOLD[0]); continue; }
    a.ellipse(ex, hy, 3, 3, GOLD, { shade: 3 });
    a.set(ex, hy, C.eye); a.set(ex + 1, hy, C.eye); a.set(ex, hy + 1, C.eye); a.set(ex + 1, hy + 1, C.eye); a.set(ex, hy, C.white);
  }
  a.poly([X - 1, hy + 2, X + 2, hy + 2, X + 0.5, hy + 5], ORANGE, { shade: 'bevel' });
  // scholarly: tiny graduation tassel
  a.rect(X - 5, hy - 9, 11, 2, COAL, { shade: 'flat' });
  a.line(X + 5, hy - 8, X + 7, hy - 3, GOLD[2]);
  return a;
}

const HARNESS_RED: Ramp = RED;
const HARNESS_BLUE: Ramp = BLUE;
void STEEL; void LILAC;

export function npcFrames(): Record<string, Art> {
  const f: Record<string, Art> = {};
  const two = (base: string, fn: (i: number) => Art) => { f[`${base}_0`] = fn(0); f[`${base}_1`] = fn(1); f[base] = f[`${base}_0`]; };
  two('mrsclaus', mrsClaus);
  two('comet', i => reindeer(i, HARNESS_RED, '#ff3b3b'));
  two('dasher', i => reindeer(i, HARNESS_BLUE, '#2a1208'));
  f.reindeer = f.comet; f.reindeer_0 = f.comet_0; f.reindeer_1 = f.comet_1;
  two('ginger', ginger);
  two('hermit', hermit);
  two('penguin', penguin);
  two('tess', tess);
  two('santa', santa);
  f.owl_0 = owl(0); f.owl_1 = owl(1); f.owl_2 = owl(2); f.owl = f.owl_0;
  return f;
}
