// Enemies at 2x: Snowball Snowman, Nutcracker Sentry, Glitch Bug, Ginger-bat,
// Yeti Cub, Deprecated Phantom, Malware Imp, Phishing Elf, plus their projectiles.
// Every builder draws facing right, feet resting on row G-1 of its canvas.
import { Art, type Ramp } from './pixel';
import { SNOW, COAL, ORANGE, RED, WOOD, GOLD, SKIN, BLUE, STEEL, PINK, GREEN, GINGER, FUR, ICE, LILAC, SOOT, PLUM, C, ELF } from './palette';
import { pip } from './pip';
import { drawArm, L, type Build } from './rig';

const eye = (a: Art, x: number, y: number, col = C.eye, glint = true) => {
  a.set(x, y, col); a.set(x + 1, y, col); a.set(x, y + 1, col); a.set(x + 1, y + 1, col);
  if (glint) a.set(x, y, C.white);
};

// ---------------- Snowball Snowman ----------------
export function snowman(pose: 'idle0' | 'idle1' | 'throw0' | 'throw1'): Art {
  const a = new Art(40, 42), G = 40;
  const by = pose === 'idle1' ? 1 : 0;
  const lean = pose === 'throw1' ? 1 : pose === 'throw0' ? -1 : 0;
  // stick arms (behind)
  const bx = 20;
  // far (left) stick arm, behind the body on its front edge
  const farArm = pose === 'throw1' ? [bx + 5, 23, bx + 12, 28] : [bx + 6, 24, bx + 14, 19 + by];
  a.capsule(farArm[0], farArm[1], farArm[2], farArm[3], 1, WOOD, { shade: 1 });
  a.line(farArm[2] - 1, farArm[3], farArm[2] + 1, farArm[3] - 3, WOOD[0]);
  a.ellipse(bx, G - 8, 11, 8.5, SNOW);
  a.ellipse(bx + lean, G - 19 + by, 8.5, 7, SNOW);
  // coal buttons
  for (const yy of [G - 21 + by, G - 17 + by, G - 10]) { a.set(bx + 1 + lean, yy, COAL[2]); a.set(bx + 2 + lean, yy, COAL[1]); }
  // head
  const hx = bx + 1 + lean * 2, hy = G - 29 + by;
  a.ellipse(hx, hy, 7, 6.5, SNOW);
  // scarf
  a.rect(hx - 7, hy + 4, 15, 4, RED, { r: 1 });
  a.poly([hx - 5, hy + 6, hx - 1, hy + 6, hx - 3, hy + 14, hx - 7, hy + 13], RED, { shade: 'bevel' });
  for (let x = hx - 5; x < hx + 7; x += 3) a.set(x, hy + 5, RED[3]);
  a.set(hx - 4, hy + 11, GOLD[3]); a.set(hx - 5, hy + 12, GOLD[3]);
  // coal top hat
  a.rect(hx - 8, hy - 6, 17, 3, COAL, { r: 1 });
  a.rect(hx - 5, hy - 14, 11, 9, COAL);
  a.rect(hx - 5, hy - 8, 11, 2, RED, { shade: 'flat', ol: false });
  a.set(hx - 3, hy - 12, COAL[4]); a.set(hx - 3, hy - 11, COAL[3]);
  // face: coal eyes, carrot nose, coal smile (or grit when throwing)
  eye(a, hx + 1, hy - 2, COAL[1]); eye(a, hx + 5, hy - 2, COAL[1]);
  a.set(hx + 1, hy - 4, COAL[1]); a.set(hx + 2, hy - 4, COAL[1]); a.set(hx + 5, hy - 4, COAL[1]); a.set(hx + 6, hy - 4, COAL[1]);
  a.poly([hx + 3, hy, hx + 13, hy + 1.5, hx + 3, hy + 2.5], ORANGE, { shade: 'bevel' });
  if (pose.startsWith('throw')) a.line(hx + 1, hy + 3, hx + 6, hy + 3, COAL[1]);
  else { a.set(hx, hy + 3, COAL[2]); a.set(hx + 2, hy + 4, COAL[2]); a.set(hx + 4, hy + 4, COAL[2]); a.set(hx + 6, hy + 3, COAL[2]); }
  // front arm
  // near (right) stick arm from the back edge, drawn over the body: it does the throwing
  if (pose === 'throw0') {
    a.capsule(bx - 6, G - 20, bx - 12, G - 33, 1, WOOD, { shade: 3 });
    a.ellipse(bx - 13, G - 35, 3.5, 3.5, SNOW);
  } else if (pose === 'throw1') {
    a.capsule(bx - 6, G - 20, bx + 9, G - 26, 1, WOOD, { shade: 3 });
    a.line(bx + 9, G - 26, bx + 11, G - 29, WOOD[2]); a.line(bx + 9, G - 26, bx + 12, G - 25, WOOD[2]);
  } else {
    a.capsule(bx - 6, G - 20 + by, bx - 15, G - 15 + by, 1, WOOD, { shade: 3 });
    a.line(bx - 15, G - 15 + by, bx - 17, G - 18 + by, WOOD[2]); a.line(bx - 15, G - 15 + by, bx - 17, G - 13 + by, WOOD[2]);
  }
  return a;
}

export function snowball(): Art {
  const a = new Art(14, 14);
  a.ellipse(7, 7, 5, 5, SNOW);
  a.set(5, 5, '#ffffff');
  return a;
}

// ---------------- Nutcracker Sentry ----------------
export function nutcracker(step: number): Art {
  const a = new Art(36, 44), G = 42, X = 18;
  const s = [0, 1, 0, -1][step % 4];
  const bob = step % 2 ? -1 : 0;
  // legs: blue trousers, black boots
  const leg = (dx: number, lift: number, front: boolean) => {
    a.rect(X + dx - 2, G - 9 + bob, 5, 7 - lift, front ? BLUE : (['#0e1238', '#1e4488', '#2a6cc0', '#3d93ea', '#86d6ff'] as Ramp));
    a.rect(X + dx - 3 + (front ? 0 : 0), G - 3 - lift, 7, 3, COAL, { r: 1 });
    a.set(X + dx + 1, G - 3 - lift, COAL[4]);
  };
  leg(3 + s * 2, s < 0 ? 1 : 0, false);
  leg(-3 - s * 2, s > 0 ? 1 : 0, true);
  // 3/4 view facing right (rig.ts): far (left) arm on the coat's front edge holds the sabre.
  const B: Build = { x: X + 0.5, shoulderY: G - 19 + bob, hipY: G - 9, upperArm: 4.5, foreArm: 4, armR: 1.8, handR: 1.9, thigh: 3, shin: 3, legR: 2, shoulderW: 7, hipW: 3 };
  const ARM = { sleeve: RED, hand: SNOW, thumb: false };
  const farHand = drawArm(a, B, L(30, 50 + s * 10), false, ARM);
  a.capsule(farHand[0] + 1, farHand[1] - 1, farHand[0] + 6, farHand[1] - 15, 0.9, STEEL, { shade: 3 });
  a.rect(farHand[0] - 2, farHand[1] - 2, 6, 2, GOLD, { shade: 'flat' });
  // coat
  a.rect(X - 7, G - 21 + bob, 15, 13, RED, { r: 1 });
  // cross belts and buttons
  a.line(X - 6, G - 20 + bob, X + 6, G - 10 + bob, SNOW[3]);
  a.line(X - 5, G - 20 + bob, X + 7, G - 10 + bob, SNOW[1]);
  a.rect(X - 7, G - 11 + bob, 15, 2, COAL, { shade: 'flat', ol: false });
  a.rect(X - 1, G - 12 + bob, 3, 4, GOLD, { shade: 'bevel', ol: false });
  // epaulettes
  a.rect(X - 9, G - 21 + bob, 5, 3, GOLD, { r: 1 });
  a.rect(X + 5, G - 21 + bob, 5, 3, GOLD, { r: 1 });
  // head: square wooden face, big jaw
  const hy = G - 30 + bob;
  a.rect(X - 5, hy, 11, 10, SKIN, { r: 1 });
  a.rect(X - 4, hy + 6, 10, 4, SNOW, { shade: 'flat' });
  a.line(X - 3, hy + 7, X + 4, hy + 7, SNOW[1]);
  for (let x = X - 3; x <= X + 4; x += 2) a.set(x, hy + 8, SNOW[1]);
  // moustache
  a.rect(X - 2, hy + 5, 8, 2, SNOW, { shade: 3, ol: false });
  a.set(X - 3, hy + 6, SNOW[3]); a.set(X + 6, hy + 6, SNOW[3]);
  eye(a, X - 1, hy + 2); eye(a, X + 3, hy + 2);
  a.set(X - 3, hy + 4, C.blush); a.set(X + 5, hy + 4, C.blush);
  // tall shako hat
  a.rect(X - 6, hy - 11, 13, 12, COAL, { r: 1 });
  a.rect(X - 6, hy - 3, 13, 2, GOLD, { shade: 'flat', ol: false });
  a.rect(X - 6, hy - 1, 13, 2, COAL, { shade: 1, ol: false });
  a.poly([X - 2, hy - 9, X + 1, hy - 12, X + 4, hy - 9, X + 1, hy - 6], GOLD, { shade: 'bevel' });
  a.ellipse(X + 1, hy - 13, 2, 2.5, RED, { shade: 'soft' });
  a.set(X - 4, hy - 9, COAL[4]);
  // near (right) arm swinging at the back edge, over the coat
  drawArm(a, B, L(-4 - s * 12, 15), true, ARM);
  return a;
}

// ---------------- Glitch Bug ----------------
const BUGSHELL: Ramp = ['#2a0a3a', '#7a1a8a', '#c43cff', '#ff7ae8', '#ffe0ff'];
export function bug(step: number, small = false): Art {
  const w = small ? 24 : 32, h = small ? 24 : 30;
  const a = new Art(w, h);
  const G = h - 8;
  const k = small ? 0.66 : 1;
  const X = w / 2;
  const legs = [-6, -1, 4].map(v => v * k);
  const ph = step % 4;
  // body
  a.ellipse(X - 1, G - 5 * k - 2, 9 * k, 5 * k, BUGSHELL);
  // legs: three pairs, alternating
  legs.forEach((lx, i) => {
    const sw = (i + ph) % 2 ? 1 : -1;
    const kx = X + lx + sw, ky = G - 3;
    a.line(X + lx, G - 4, kx, ky, BUGSHELL[0]);
    a.line(kx, ky, kx + sw - 1, G - 1, BUGSHELL[0]);
  });
  // shell split line + spots
  a.line(X - 1, G - 10 * k, X - 1, G - 2, BUGSHELL[1]);
  a.set(X - 5 * k, G - 7 * k, GREEN[3]); a.set(X - 4 * k, G - 7 * k, GREEN[3]);
  a.set(X + 2 * k, G - 5 * k, GREEN[3]);
  if (!small) { a.set(X - 6, G - 4, GREEN[2]); a.set(X + 3, G - 8, GREEN[3]); a.set(X + 4, G - 8, GREEN[2]); }
  // head
  a.ellipse(X + 8 * k, G - 5 * k, 4 * k + 0.5, 3.5 * k + 0.5, GREEN);
  a.set(X + 9 * k, G - 6 * k, C.red); a.set(X + 10 * k, G - 6 * k, C.red); a.set(X + 9 * k, G - 7 * k, '#ffffff');
  // antennae
  const aw = ph % 2;
  a.line(X + 8 * k, G - 8 * k, X + 10 * k + aw, G - 13 * k, GREEN[0]);
  a.line(X + 10 * k, G - 8 * k, X + 14 * k, G - 11 * k - aw, GREEN[0]);
  a.set(X + 10 * k + aw, G - 13 * k, PINK[2]); a.set(X + 14 * k, G - 11 * k - aw, PINK[2]);
  // glitch: a sliced, shifted band on odd frames
  if (ph === 3) {
    const yy = Math.round(G - 6 * k);
    const row: number[] = [];
    for (let x = 0; x < w; x++) row.push(a.get(x, yy));
    for (let x = 0; x < w; x++) { if (row[x]) a.set(Math.min(w - 1, x + 2), yy, row[x]); }
    a.set(X - 9 * k, yy, '#7fe8ff'); a.set(X - 8 * k, yy, '#7fe8ff');
  }
  return a;
}

export function bugEgg(stage: number): Art {
  const a = new Art(20, 22), G = 21;
  const wob = stage === 1 ? 1 : 0;
  a.ellipse(10 + wob, G - 9, 7, 9, LILAC);
  a.set(7 + wob, G - 12, PINK[2]); a.set(8 + wob, G - 12, PINK[2]); a.set(12 + wob, G - 7, PINK[2]); a.set(12 + wob, G - 6, PINK[2]);
  a.set(7 + wob, G - 5, PINK[3]);
  if (stage >= 2) {
    a.line(9 + wob, G - 17, 11 + wob, G - 13, LILAC[0]);
    a.line(11 + wob, G - 13, 8 + wob, G - 10, LILAC[0]);
    a.line(8 + wob, G - 10, 10 + wob, G - 7, LILAC[0]);
  }
  return a;
}

// ---------------- Ginger-bat ----------------
export function bat(f: number): Art {
  const a = new Art(40, 26), X = 20, Y = 12;
  const wing = [-6, -1, 4, -1][f % 4]; // wing tip height
  const mid = [-2, 0, 2, 1][f % 4];
  for (const s of [-1, 1]) {
    const pts = [X + s * 4, Y - 2, X + s * 10, Y - 4 + mid, X + s * 18, Y + wing - 4, X + s * 17, Y + wing + 1, X + s * 13, Y + mid + 2, X + s * 10, Y + mid + 5, X + s * 7, Y + 3, X + s * 4, Y + 4];
    a.poly(pts, GINGER, { shade: 'bevel' });
    // icing scallop along the wing
    a.line(X + s * 6, Y + 1, X + s * 10, Y - 1 + mid, SNOW[3]);
    a.line(X + s * 10, Y - 1 + mid, X + s * 15, Y + wing - 2, SNOW[3]);
  }
  // body + ears
  a.poly([X - 5, Y - 4, X - 4, Y - 9, X - 1, Y - 5, X + 1, Y - 5, X + 4, Y - 9, X + 5, Y - 4], GINGER, { shade: 'bevel' });
  a.ellipse(X, Y, 5.5, 5.5, GINGER);
  // icing smile and gumdrop eyes
  a.set(X - 3, Y - 1, RED[2]); a.set(X - 2, Y - 1, RED[3]); a.set(X + 2, Y - 1, RED[2]); a.set(X + 3, Y - 1, RED[3]);
  a.set(X - 2, Y + 2, SNOW[3]); a.set(X - 1, Y + 3, SNOW[3]); a.set(X, Y + 3, SNOW[3]); a.set(X + 1, Y + 2, SNOW[3]);
  a.set(X - 1, Y + 4, '#ffffff'); a.set(X, Y + 4, '#ffffff');
  return a;
}

// ---------------- Yeti Cub ----------------
const CUBFACE: Ramp = ['#14306a', '#2a6ab8', '#4aa0e8', '#8ad6ff', '#e4faff'];
export function yetiCub(pose: 'walk0' | 'walk1' | 'walk2' | 'walk3' | 'charge0' | 'charge1'): Art {
  const a = new Art(40, 38), G = 36, X = 20;
  const charge = pose.startsWith('charge');
  const step = Number(pose.slice(-1));
  const s = charge ? (step ? 1 : -1) * 2 : [0, 1, 0, -1][step];
  const lean = charge ? 4 : 0;
  const by = charge ? 2 : step % 2 ? -1 : 0;
  // legs
  a.ellipse(X + 4 + s, G - 3, 4, 3.5, FUR, { shade: 1 as const });
  a.ellipse(X + 5 + s, G - 1.5, 3.5, 1.5, CUBFACE, { shade: 2, ol: false });
  // far (left) arm: front edge, behind the body, in shadow
  a.ellipse(X + 9 + lean, G - 10 + by + (charge ? -2 : -s), 3.5, 5, FUR, { shade: 1 });
  a.set(X + 9 + lean, G - 6 + by + (charge ? -2 : -s), CUBFACE[1]);
  // body: shaggy round
  a.ellipse(X + lean / 2, G - 11 + by, 10, 9.5, FUR);
  // fur tufts at the edges
  for (const [dx, dy] of [[-10, -5], [-9, 1], [-5, -9], [4, -9]]) a.ellipse(X + lean / 2 + dx, G - 11 + by + dy, 2.5, 2.5, FUR, { shade: 'soft', ol: 'out' });
  a.ellipse(X - 4 - s, G - 3, 4, 3.5, FUR);
  a.ellipse(X - 3 - s, G - 1.5, 3.5, 1.5, CUBFACE, { shade: 2, ol: false });
  // face patch
  const fx = X + 3 + lean, fy = G - 14 + by + (charge ? 3 : 0);
  a.ellipse(fx, fy, 6, 5, CUBFACE);
  if (charge) { a.line(fx - 3, fy - 3, fx, fy - 1, CUBFACE[0]); a.line(fx + 2, fy - 1, fx + 5, fy - 3, CUBFACE[0]); }
  eye(a, fx - 2, fy - 1); eye(a, fx + 2, fy - 1);
  if (charge) { a.rect(fx - 2, fy + 2, 5, 2, ['#3a0a1e', '#7a1e2e', '#7a1e2e', '#ff6b6b', '#ff6b6b'], { shade: 'flat', ol: false }); a.set(fx - 1, fy + 2, '#ffffff'); a.set(fx + 2, fy + 2, '#ffffff'); }
  else { a.set(fx - 1, fy + 2, CUBFACE[0]); a.set(fx, fy + 3, CUBFACE[0]); a.set(fx + 1, fy + 2, CUBFACE[0]); }
  // little horns
  a.poly([fx - 5, fy - 6, fx - 8, fy - 12, fx - 3, fy - 8], ICE, { shade: 'bevel' });
  a.poly([fx + 3, fy - 7, fx + 5, fy - 13, fx + 6, fy - 6], ICE, { shade: 'bevel' });
  // near (right) arm: back edge, over the body
  a.ellipse(X - 7 + lean, G - 11 + by + (charge ? 2 : s), 3.5, 5, FUR);
  a.set(X - 7 + lean, G - 7 + by + (charge ? 2 : s), CUBFACE[2]);
  return a;
}

// ---------------- Deprecated Phantom ----------------
export function phantom(f: number): Art {
  const a = new Art(32, 34), X = 15, G = 32;
  const by = [0, -1, -1, 0][f % 4];
  const top = 5 + by;
  const pts: number[] = [X - 10, G - 12 + by, X - 10, top + 9, X - 6, top + 2, X, top, X + 6, top + 2, X + 10, top + 9, X + 10, G - 10 + by];
  // wavy hem, shifting each frame
  for (let i = 0; i <= 5; i++) {
    const x = X + 10 - i * 4;
    const down = (i + f) % 2 === 0;
    pts.push(x, G - (down ? 4 : 9) + by);
  }
  a.poly(pts, LILAC, { shade: 'sphere' });
  // hollow eyes and an "o" mouth
  const ey = top + 9;
  a.rect(X - 4, ey, 3, 4, PLUM, { shade: 1, ol: false });
  a.rect(X + 3, ey, 3, 4, PLUM, { shade: 1, ol: false });
  a.set(X - 3, ey + 1, C.cyan); a.set(X + 4, ey + 1, C.cyan);
  a.ellipse(X + 1, ey + 8, 2, 2.5, PLUM, { shade: 1, ol: false });
  // "deprecated" tag: a little v1 label hanging off, struck through
  a.rect(X + 6, top + 16 + by, 9, 6, CREAMTAG, { shade: 'bevel' });
  a.line(X + 8, top + 18 + by, X + 9, top + 20 + by, SOOT[1]); a.line(X + 10, top + 18 + by, X + 9, top + 20 + by, SOOT[1]);
  a.line(X + 12, top + 18 + by, X + 12, top + 20 + by, SOOT[1]);
  a.line(X + 7, top + 19 + by, X + 13, top + 19 + by, RED[2]);
  // shimmer sparks
  const sp = [[X - 12, top + 6], [X + 12, top + 2], [X - 8, G - 2], [X + 9, G - 4]][f % 4];
  a.set(sp[0], sp[1] + by, '#ffffff');
  return a;
}
const CREAMTAG: Ramp = ['#3a2a1e', '#b49a7a', '#eedcbc', '#fff6e2', '#ffffff'];

// ---------------- Malware Imp ----------------
export function imp(pose: 'idle0' | 'idle1' | 'crouch' | 'hop'): Art {
  const a = new Art(28, 30), G = 28, X = 14;
  const by = pose === 'crouch' ? 2 : pose === 'idle1' ? 1 : pose === 'hop' ? -1 : 0;
  const ry = pose === 'crouch' ? 6.5 : pose === 'hop' ? 8.5 : 7.5;
  // feet
  if (pose === 'hop') { a.capsule(X - 3, G - 6, X - 5, G - 2, 1.4, SOOT); a.capsule(X + 3, G - 6, X + 4, G - 2, 1.4, SOOT); }
  else { a.ellipse(X - 4, G - 2, 3, 2, SOOT); a.ellipse(X + 4, G - 2, 3, 2, SOOT); }
  const cy = G - 4 - ry + by - (pose === 'hop' ? 3 : 0);
  // horns
  a.poly([X - 6, cy - 3, X - 9, cy - 11, X - 3, cy - 6], COALR, { shade: 'bevel' });
  a.poly([X + 4, cy - 6, X + 9, cy - 11, X + 7, cy - 3], COALR, { shade: 'bevel' });
  // far (left) arm on the front edge, behind the body
  a.capsule(X + 6, cy + 2, X + 10, cy + (pose === 'hop' ? -3 : 5), 1, SOOT, { shade: 1 });
  // sooty body with smoke wisps
  a.ellipse(X, cy, 8, ry, SOOT);
  a.set(X - 9, cy + 2, SOOT[3]); a.set(X - 10, cy + 1, SOOT[2]); a.set(X + 9, cy - 1, SOOT[2]);
  // glowing eyes + grin
  a.rect(X - 4, cy - 2, 3, 2, ORANGE, { shade: 3, ol: false }); a.rect(X + 2, cy - 2, 3, 2, ORANGE, { shade: 3, ol: false });
  a.set(X - 4, cy - 2, ORANGE[4]); a.set(X + 2, cy - 2, ORANGE[4]);
  a.line(X - 3, cy + 3, X + 3, cy + 3, ORANGE[1]);
  a.set(X - 2, cy + 4, ORANGE[2]); a.set(X + 1, cy + 4, ORANGE[2]);
  // near (right) arm on the back edge, over the body
  a.capsule(X - 6, cy + 2, X - 10, cy + (pose === 'hop' ? -3 : 5), 1, SOOT);
  // tail with a pointed tip
  a.line(X - 8, cy + 5, X - 12, cy + 7, SOOT[1]); a.set(X - 13, cy + 6, PINK[2]); a.set(X - 12, cy + 6, PINK[2]);
  return a;
}
const COALR: Ramp = ['#1a0a10', '#5a1a24', '#8e2a34', '#c44a4a', '#ff8a7a'];

// ---------------- Phishing Elf ----------------
const PHISH: Ramp = ['#24082e', '#5a1a6e', '#8f2f9c', '#c45ad0', '#f0b0ff'];
export function phishElf(unmasked: boolean, f = 0): Art {
  const a = pip({ by: f, pose: { nearArm: { s: 8 - f * 3, b: 14 }, farArm: { s: -8 + f * 3, b: 14 } }, mouth: unmasked ? 'grit' : 'smile' });
  const swap: Record<string, string> = {};
  ELF.forEach((c, i) => { swap[c] = PHISH[i]; });
  ['#0a2a22', '#0f5a36', '#177a46', '#2fb44e', '#7ee35c'].forEach((c, i) => { swap[c] = PHISH[Math.max(0, i - 1)]; });
  swap[GOLD[2]] = PINK[2]; swap[GOLD[3]] = PINK[3];
  a.swap(swap);
  if (unmasked) {
    // red glowing eyes, sly brows, soot-grey skin
    a.swap({ [SKIN[2]]: '#a69ab8', [SKIN[3]]: '#c8bcd8', [SKIN[1]]: '#6e6284', [SKIN[0]]: '#2a1e3a', [SKIN[4]]: '#e0d8f0', [C.blush]: '#a69ab8' });
    const hx = 33, ey = 23 + f;
    for (const ex of [hx + 1, hx + 5]) { a.set(ex, ey - 1, C.red); a.set(ex, ey, C.red); a.set(ex - 1, ey, C.red); a.set(ex, ey + 1, '#8e1328'); a.set(ex - 1, ey + 1, '#8e1328'); }
    a.line(hx - 1, ey - 3, hx + 2, ey - 2, '#2a1e3a'); a.line(hx + 4, ey - 2, hx + 7, ey - 3, '#2a1e3a');
  }
  return a;
}

export function enemyFrames(): Record<string, Art> {
  const f: Record<string, Art> = {};
  f.snowman_idle_0 = snowman('idle0'); f.snowman_idle_1 = snowman('idle1');
  f.snowman_throw_0 = snowman('throw0'); f.snowman_throw_1 = snowman('throw1');
  f.snowman = f.snowman_idle_0;
  f.snowball = snowball();
  for (let i = 0; i < 4; i++) f[`nutcracker_walk_${i}`] = nutcracker(i);
  f.nutcracker = f.nutcracker_walk_0;
  for (let i = 0; i < 4; i++) { f[`bug_walk_${i}`] = bug(i); f[`bug_small_${i}`] = bug(i, true); }
  f.bug = f.bug_walk_0;
  f.bug_small = f.bug_small_0;
  for (let i = 0; i < 3; i++) f[`egg_${i}`] = bugEgg(i);
  f.egg = f.egg_0;
  for (let i = 0; i < 4; i++) f[`bat_flap_${i}`] = bat(i);
  f.bat = f.bat_flap_0;
  for (let i = 0; i < 4; i++) f[`yeti_walk_${i}`] = yetiCub(`walk${i}` as 'walk0');
  f.yeti_charge_0 = yetiCub('charge0'); f.yeti_charge_1 = yetiCub('charge1');
  f.yeti = f.yeti_walk_0;
  for (let i = 0; i < 4; i++) f[`ghost_float_${i}`] = phantom(i);
  f.ghost = f.ghost_float_0;
  f.imp_idle_0 = imp('idle0'); f.imp_idle_1 = imp('idle1'); f.imp_crouch = imp('crouch'); f.imp_hop = imp('hop');
  f.imp = f.imp_idle_0;
  f.phish_idle_0 = phishElf(false, 0); f.phish_idle_1 = phishElf(false, 1);
  f.phish_mask_0 = phishElf(true, 0); f.phish_mask_1 = phishElf(true, 1);
  f.phish = f.phish_idle_0;
  return f;
}
