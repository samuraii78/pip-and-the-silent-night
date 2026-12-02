// Items, pickups, tool icons, checkpoints and props at 2x.
import { Art, type Ramp } from './pixel';
import { RED, GREEN, BLUE, GOLD, SNOW, PINK, WOOD, COAL, ORANGE, STEEL, ICE, GINGER, BROWN, GLASS, CREAM, LILAC, PLUM, MINT, ELF, C, SOOT } from './palette';
import { hammerIcon } from './pip';

// ---------------- gifts ----------------
export function gift(box: Ramp, ribbon: Ramp): Art {
  const a = new Art(24, 22), G = 22;
  a.rect(2, 9, 20, G - 9, box, { r: 1 });
  a.rect(1, 6, 22, 5, box, { r: 1 });
  // ribbon cross
  a.rect(10, 6, 4, G - 6, ribbon, { shade: 'cyl', ol: false });
  a.rect(1, 7, 22, 2, ribbon, { shade: 'flat', ol: false });
  a.line(1, 7, 22, 7, ribbon[3]);
  // bow loops
  a.ellipse(8, 4, 4, 3, ribbon);
  a.ellipse(16, 4, 4, 3, ribbon);
  a.ellipse(12, 5, 2, 2, ribbon, { shade: 3 });
  // shine
  a.set(4, 12, box[4]); a.set(4, 13, box[3]); a.set(5, 12, box[3]);
  return a;
}

// ---------------- pixie dust ----------------
export function dust(f: number): Art {
  const a = new Art(18, 16), cx = 9, cy = 8;
  const r = [5, 6, 5, 4][f % 4];
  // four-point star
  a.poly([cx, cy - r - 1, cx + 1.6, cy - 1.6, cx + r + 1, cy, cx + 1.6, cy + 1.6, cx, cy + r + 1, cx - 1.6, cy + 1.6, cx - r - 1, cy, cx - 1.6, cy - 1.6], PINK, { shade: 'sphere' });
  a.set(cx, cy, '#ffffff'); a.set(cx - 1, cy - 1, '#ffffff');
  const tw = [[2, 2], [15, 3], [14, 13], [3, 12]][f % 4];
  a.set(tw[0], tw[1], LILAC[3]);
  return a;
}

// ---------------- customer ticket ----------------
export function ticket(): Art {
  const a = new Art(26, 20);
  a.rect(1, 2, 22, 15, SNOW, { r: 1 });
  a.rect(1, 2, 22, 4, BLUE, { shade: 'bevel' });
  a.set(3, 3, SNOW[3]); a.set(4, 3, SNOW[3]);
  for (const [y, w] of [[8, 14], [11, 10], [14, 12]] as const) a.line(4, y, 4 + w, y, SNOW[1]);
  // red priority tag hanging off the corner
  a.poly([18, 12, 24, 12, 24, 19, 21, 17, 18, 19], RED, { shade: 'bevel' });
  a.set(21, 14, '#ffffff');
  return a;
}

// ---------------- tool icons (24×24) ----------------
function torch(): Art {
  const a = new Art(24, 24);
  // cocoa mug with a flame of hot cocoa steam
  a.rect(4, 11, 12, 11, RED, { r: 2 });
  a.ellipse(18, 16, 3.5, 3.5, RED, { shade: 2 });
  a.ellipse(18, 16, 1.5, 1.5, RED, { shade: 0, ol: false });
  a.rect(5, 11, 10, 2, BROWN, { shade: 3, ol: false });
  a.rect(5, 15, 10, 2, SNOW, { shade: 3, ol: false });
  a.poly([7, 10, 9, 3, 11, 7, 13, 1, 15, 10], ORANGE, { shade: 'sphere' });
  a.poly([9, 10, 11, 6, 13, 10], GOLD, { shade: 4, ol: false });
  return a;
}
function boots(): Art {
  const a = new Art(24, 24);
  a.rect(6, 6, 7, 11, ELF, { r: 1 });
  a.poly([5, 14, 13, 14, 20, 15, 22, 12, 23, 15, 21, 20, 5, 20], ELF, { shade: 'bevel' });
  a.rect(5, 5, 9, 3, SNOW, { r: 1 });
  a.rect(5, 19, 17, 2, GOLD, { shade: 'flat' });
  a.ellipse(22, 11, 2, 2, GOLD);
  a.set(21, 10, '#ffffff');
  return a;
}
function swatter(): Art {
  const a = new Art(24, 24);
  a.capsule(12, 22, 12, 13, 1.3, WOOD, { shade: 'cyl' });
  a.rect(5, 2, 14, 12, GREEN, { r: 2 });
  for (let x = 7; x < 18; x += 3) a.line(x, 4, x, 11, GREEN[1]);
  for (let y = 5; y < 12; y += 3) a.line(7, y, 17, y, GREEN[1]);
  a.set(6, 3, GREEN[4]);
  return a;
}
function goggles(): Art {
  const a = new Art(24, 24);
  a.rect(1, 10, 22, 3, COAL, { shade: 'flat' });
  for (const x of [7, 17]) {
    a.ellipse(x, 12, 5.5, 5, STEEL);
    a.ellipse(x, 12, 3.5, 3.2, ['#0e2a4a', '#1e6aa0', '#3ac0ff', '#9af0ff', '#ffffff'], { ol: false });
    a.set(x - 1, 10, '#ffffff');
  }
  a.rect(11, 11, 2, 2, STEEL, { shade: 1, ol: false });
  return a;
}
function heart(): Art {
  const a = new Art(24, 24);
  a.ellipse(7.5, 9, 6, 6, GINGER); a.ellipse(16.5, 9, 6, 6, GINGER, { ol: 'out' });
  a.poly([2, 11, 22, 11, 12, 22], GINGER, { shade: 'bevel', ol: 'out' });
  a.paint(Art.union(a.ellipseMask(7.5, 9, 6, 6), a.ellipseMask(16.5, 9, 6, 6), a.polyMask([2, 11, 22, 11, 12, 22])), GINGER, { shade: 'sphere' });
  // icing outline + red candy
  for (const [x, y] of [[4, 7], [5, 5], [7, 4], [9, 5], [15, 5], [17, 4], [19, 5], [20, 7], [20, 10], [18, 14], [15, 17], [12, 19], [9, 17], [6, 14], [4, 10]]) a.set(x, y, SNOW[3]);
  a.ellipse(12, 11, 2.5, 2.5, RED, { shade: 3 });
  return a;
}
function grapple(): Art {
  const a = new Art(24, 24);
  // tinsel coil + hook bauble
  for (let i = 0; i < 6; i++) a.ellipse(13 + (i % 2), 16 - i * 0, 6 - i * 0.2, 2, i % 2 ? GOLD : PINK, { shade: 'soft' });
  a.paint(a.capsuleMask(13, 16, 13, 6, 1), GOLD, { shade: 3 });
  a.ellipse(8, 18, 2, 2, GOLD, { ol: true });
  a.capsule(13, 5, 9, 2, 1.2, STEEL, { shade: 3 });
  a.capsule(9, 2, 6, 5, 1.2, STEEL, { shade: 3 });
  a.ellipse(14, 20, 4, 4, RED);
  a.set(13, 19, '#ffffff');
  return a;
}
function globe(): Art {
  const a = new Art(24, 24);
  a.rect(4, 17, 16, 6, WOOD, { r: 1 });
  a.rect(5, 18, 14, 1, GOLD, { shade: 'flat', ol: false });
  a.ellipse(12, 10, 8, 8, GLASS, { shade: 'soft' });
  // tiny tree and snow inside
  a.poly([12, 6, 15, 13, 9, 13], GREEN, { shade: 'bevel', ol: false });
  a.rect(5, 13, 14, 3, SNOW, { shade: 2, ol: false, clip: true });
  for (const [x, y] of [[8, 7], [15, 5], [17, 9], [10, 4]]) a.set(x, y, '#ffffff');
  a.set(8, 5, '#ffffff'); a.set(7, 6, '#ffffff');
  return a;
}
function wrench(): Art {
  const a = new Art(24, 24);
  a.capsule(6, 20, 15, 9, 2, STEEL);
  a.ellipse(17, 7, 5, 5, STEEL);
  a.paint(a.polyMask([17, 7, 23, 3, 22, 0, 16, 2]), STEEL, { shade: 0, ol: false });
  a.clear(18, 5); a.clear(19, 4); a.clear(20, 3); a.clear(19, 5); a.clear(18, 4);
  a.ellipse(6, 20, 2.5, 2.5, RED);
  return a;
}
function shield(): Art {
  const a = new Art(24, 24);
  a.poly([3, 3, 21, 3, 21, 12, 12, 22, 3, 12], BLUE, { shade: 'sphere' });
  a.poly([6, 6, 18, 6, 18, 12, 12, 18, 6, 12], SNOW, { shade: 'bevel', ol: false });
  a.rect(10, 7, 4, 10, RED, { shade: 'bevel', ol: false });
  a.rect(7, 10, 10, 4, RED, { shade: 'bevel', ol: false });
  return a;
}
function sled(): Art {
  const a = new Art(28, 16);
  a.rect(3, 2, 20, 6, RED, { r: 1 });
  for (let x = 6; x < 22; x += 5) a.line(x, 3, x, 6, RED[1]);
  a.capsule(7, 8, 7, 11, 1, GOLD, { shade: 3 }); a.capsule(19, 8, 19, 11, 1, GOLD, { shade: 3 });
  a.capsule(2, 12, 24, 12, 1.2, GOLD, { shade: 'bevel' });
  a.capsule(24, 12, 26, 9, 1.2, GOLD, { shade: 'bevel' });
  return a;
}
function pass(): Art {
  const a = new Art(24, 24);
  a.line(8, 0, 11, 5, RED[2]); a.line(16, 0, 13, 5, RED[2]);
  a.rect(4, 5, 16, 18, GOLD, { r: 2 });
  a.rect(7, 9, 6, 7, SNOW, { shade: 'bevel' });
  a.ellipse(10, 11, 1.8, 1.8, ORANGE, { shade: 3, ol: false });
  a.line(15, 10, 17, 10, GOLD[0]); a.line(15, 13, 17, 13, GOLD[0]);
  a.line(7, 19, 17, 19, GOLD[0]);
  a.rect(10, 4, 4, 3, STEEL, { shade: 'flat' });
  return a;
}
function bomb(): Art {
  const a = new Art(24, 22);
  a.ellipse(12, 13, 8, 8, SNOW);
  // peppermint swirl
  const m = a.ellipseMask(12, 13, 8, 8);
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    if (!m[y * a.w + x]) continue;
    const ang = Math.atan2(y + 0.5 - 13, x + 0.5 - 12);
    if (Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8 + 0.5) % 2 === 0) a.set(x, y, a.get(x, y) === (0x1000000 | 0x8b9bd0) ? RED[1] : RED[2]);
  }
  a.ellipse(12, 13, 2, 2, SNOW, { shade: 3, ol: false });
  a.set(8, 8, '#ffffff');
  a.rect(10, 3, 4, 3, STEEL, { shade: 'flat' });
  a.line(12, 3, 14, 0, WOOD[2]); a.set(15, 0, GOLD[4]); a.set(14, 1, ORANGE[3]);
  return a;
}
function ribbon(): Art {
  const a = new Art(24, 20);
  a.ellipse(7, 7, 5, 4, RED); a.ellipse(17, 7, 5, 4, RED);
  a.poly([10, 9, 6, 19, 9, 17, 12, 11], RED, { shade: 'bevel' });
  a.poly([14, 9, 18, 19, 15, 17, 12, 11], RED, { shade: 'bevel' });
  a.ellipse(12, 8, 2.5, 2.5, RED, { shade: 3 });
  return a;
}
function spread(): Art {
  const a = torch();
  a.set(3, 2, ORANGE[3]); a.set(20, 2, ORANGE[3]); a.set(1, 5, ORANGE[2]); a.set(22, 5, ORANGE[2]);
  return a;
}
export function moduleBlock(): Art {
  const a = new Art(24, 20);
  a.rect(1, 1, 22, 18, STEEL, { shade: 'bevel' });
  a.rect(3, 3, 18, 14, COAL, { shade: 2, ol: false });
  // "v1" in green terminal text + a warning stripe
  a.stamp(5, 6, ['x.x.xx', 'x.x..x', 'x.x..x', '.x...x'], { x: MINT[3] });
  a.rect(3, 13, 18, 3, GOLD, { shade: 'flat', ol: false });
  for (let x = 3; x < 21; x += 3) { a.set(x, 13, COAL[2]); a.set(x + 1, 14, COAL[2]); a.set(x + 2, 15, COAL[2]); }
  return a;
}

// ---------------- checkpoints ----------------
/** Wooden arrow signpost: points right (onward) when lit; callers flip it when untouched. */
export function signpost(on: boolean, f = 0): Art {
  const a = new Art(32, 34), G = 32;
  a.rect(14, 10, 4, G - 10, WOOD, { shade: 'cyl' });
  a.ellipse(16, G - 1, 6, 1.5, SNOW, { shade: 2 });
  a.poly([4, 6, 22, 6, 28, 11, 22, 16, 4, 16], WOOD, { shade: 'bevel' });
  for (const y of [9, 13]) a.line(6, y, 20, y, WOOD[1]);
  a.stamp(8, 9, on ? ['xxxxxxx.', '......xx', 'xxxxxxx.'] : ['xxxxx...'], { x: on ? GOLD[3] : WOOD[1] });
  // snow cap (shaken off when lit)
  if (!on) { a.rect(4, 4, 18, 3, SNOW, { r: 1 }); a.rect(14, 8, 4, 2, SNOW, { shade: 3, ol: false }); }
  else if (f) { a.set(6, 3, SNOW[3]); a.set(12, 2, SNOW[3]); a.set(25, 4, SNOW[3]); }
  else { a.set(8, 4, SNOW[3]); a.set(18, 3, SNOW[3]); a.set(26, 6, SNOW[3]); }
  return a;
}
/** Swirly candy pole: stripes spin and the star lights when lit. */
export function candyPole(on: boolean, f: number): Art {
  const a = new Art(28, 40), G = 38, X = 14;
  a.rect(X - 3, 9, 7, G - 9, SNOW, { shade: 'cyl' });
  // diagonal stripes, offset by frame
  for (let y = 9; y < G; y++) for (let x = X - 3; x < X + 4; x++) {
    if (((y + x + (on ? f * 2 : 0)) % 6) < 3) {
      const c = a.get(x, y);
      if (c) a.set(x, y, x === X - 3 ? RED[3] : x >= X + 2 ? RED[1] : RED[2]);
    }
  }
  a.ellipse(X, G - 1, 8, 2, ICE, { shade: 2 });
  // star
  const pts: number[] = [];
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.4 : 6; const ang = -Math.PI / 2 + (i * Math.PI) / 5; pts.push(X + 0.5 + Math.cos(ang) * r, 6 + Math.sin(ang) * r); }
  a.poly(pts, on ? GOLD : (['#2a2438', '#5a5070', '#8a80a0', '#b0a8c4', '#d8d0e8'] as Ramp), { shade: 'sphere' });
  if (on) {
    const glow = f % 2 ? GOLD[4] : GOLD[3];
    for (const [dx, dy] of [[-9, 6], [10, 6], [0, -3], [-7, 0], [8, 0], [-6, 12], [7, 12]]) a.set(X + dx, 6 + dy - 6 + 6, glow);
  }
  return a;
}
/** Gumball machine (Humbug Keep): glass globe of peppermint and berry gumballs. */
export function gumball(on: boolean, f: number): Art {
  const a = new Art(32, 48), G = 46, X = 16;
  // base: red cast-iron stand
  a.poly([X - 9, 26, X + 9, 26, X + 11, G - 3, X - 11, G - 3], RED, { shade: 'bevel' });
  a.rect(X - 12, G - 4, 24, 3, RED, { r: 1, shade: 'bevel' });
  a.rect(X - 10, G - 1, 4, 1, COAL, { shade: 2, ol: false }); a.rect(X + 6, G - 1, 4, 1, COAL, { shade: 2, ol: false });
  // coin plate + knob
  a.rect(X - 5, 29, 10, 9, STEEL, { r: 1 });
  a.ellipse(X, 33, 3, 3, STEEL, { shade: 'sphere' });
  a.rect(X - 3, 32 + (on && f ? 1 : 0), 6, 2, STEEL, { shade: 1, ol: false });
  // chute + gumball
  a.rect(X - 3, 39, 6, 3, COAL, { shade: 'bevel' });
  if (on) a.ellipse(X, 40, 1.8, 1.8, f % 2 ? PINK : RED, { shade: 'sphere' });
  // lid
  a.rect(X - 7, 4, 14, 3, RED, { r: 1 });
  a.ellipse(X, 3, 2.5, 2, GOLD, { shade: 'sphere' });
  // glass globe
  const cy = 16, r = 11;
  a.ellipse(X, cy, r, r - 0.5, GLASS, { shade: 2 });
  // gumballs: deterministic pile, peppermint (white/red), berry (pink/purple), mint
  const cols: Ramp[] = [RED, PINK, SNOW, MINT, PLUM, GOLD, BLUE];
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const balls: [number, number, Ramp][] = [];
  for (let row = 0; row < 5; row++) {
    const y = cy + 8 - row * 3.6;
    for (let x = X - 9 + (row % 2) * 2; x <= X + 9; x += 4) {
      if (Math.hypot(x - X, y - cy) > r - 2.5) continue;
      balls.push([x, y, cols[Math.floor(rnd() * cols.length)]]);
    }
  }
  const glass = a.ellipseMask(X, cy, r - 1, r - 1.5);
  for (const [bx, by, c] of balls) {
    const m = Art.and(a.ellipseMask(bx, by, 2.2, 2.2), glass);
    a.paint(m, c, { shade: 'sphere', ol: false });
    if (c === SNOW) { a.set(bx, by - 1, RED[2]); a.set(bx + 1, by, RED[2]); }
  }
  // empty top air + glass shine
  for (const [dx, dy] of [[-6, -6], [-7, -4], [-5, -7], [-7, -2], [-6, -5]]) a.set(X + dx, cy + dy, '#ffffff');
  a.set(X + 6, cy + 5, GLASS[3]); a.set(X + 7, cy + 3, GLASS[3]);
  // ring under the globe
  a.rect(X - 8, 26, 16, 2, GOLD, { shade: 'bevel' });
  if (on) for (const [dx, dy] of [[-13, 10], [13, 6], [-12, 2]]) a.set(X + dx, cy + dy + (f ? -1 : 0), GOLD[4]);
  return a;
}
/** Santa's mailbox: flag pops up when the letter is posted. */
export function mailbox(on: boolean): Art {
  const a = new Art(32, 34), G = 32;
  a.rect(13, 18, 5, G - 18, WOOD, { shade: 'cyl' });
  a.ellipse(15.5, G - 1, 7, 1.5, SNOW, { shade: 2 });
  // rounded box
  a.paint(Art.union(a.rectMask(5, 8, 20, 12), a.ellipseMask(15, 9, 10, 5)), RED, { shade: 'bevel' });
  a.rect(8, 11, 14, 2, COAL, { shade: 'flat', ol: false });
  a.stamp(10, 15, ['x.x.xxx', 'xxx.x.x', 'x.x.xxx'], { x: GOLD[3] });
  a.rect(4, 4, 22, 3, SNOW, { r: 1 });
  // flag
  if (on) { a.capsule(27, 18, 27, 4, 0.8, STEEL, { shade: 3 }); a.rect(27, 3, 5, 4, GOLD, { shade: 'bevel' }); }
  else { a.capsule(27, 16, 27, 12, 0.8, STEEL, { shade: 3 }); a.rect(27, 15, 4, 3, GOLD, { shade: 1 }); }
  return a;
}

// ---------------- props ----------------
export function chest(open: boolean): Art {
  const a = new Art(32, 30), G = 30;
  a.rect(3, 14, 26, G - 14, WOOD, { shade: 'bevel' });
  for (const x of [6, 24]) a.rect(x, 14, 3, G - 14, GOLD, { shade: 'cyl', ol: false });
  if (open) {
    a.rect(5, 12, 22, 3, PINK, { shade: 'sphere', ol: false });
    for (const [x, y] of [[9, 8], [16, 5], [22, 9], [13, 10]]) { a.set(x, y, PINK[3]); a.set(x, y - 1, '#ffffff'); }
    a.rect(3, 2, 26, 9, WOOD, { r: 2, shade: 1 });
    a.rect(5, 4, 22, 6, BROWN, { shade: 1, ol: false });
  } else {
    a.rect(2, 6, 28, 10, WOOD, { r: 3 });
    for (const x of [6, 24]) a.rect(x, 6, 3, 10, GOLD, { shade: 'cyl', ol: false });
    a.rect(13, 12, 6, 7, GOLD, { shade: 'bevel' });
    a.set(15, 15, COAL[1]); a.set(16, 15, COAL[1]); a.set(15, 16, COAL[1]);
  }
  return a;
}
export function notice(): Art {
  const a = new Art(28, 30), G = 30;
  a.rect(12, 14, 4, G - 14, WOOD, { shade: 'cyl' });
  a.rect(2, 2, 24, 15, WOOD, { r: 1 });
  a.rect(4, 4, 20, 11, CREAM, { shade: 2, ol: false });
  for (const [y, w] of [[6, 14], [9, 16], [12, 10]] as const) a.line(6, y, 6 + w, y, WOOD[1]);
  a.rect(2, 0, 24, 3, SNOW, { r: 1 });
  return a;
}
export function lever(on: boolean): Art {
  const a = new Art(24, 30), G = 28;
  const [hx, hy] = on ? [18, 8] : [6, 8];
  a.capsule(12, G - 6, hx, hy, 1.2, STEEL, { shade: 'bevel' });
  a.ellipse(hx, hy - 1, 3, 3, on ? GOLD : RED);
  a.rect(3, G - 7, 18, 7, WOOD, { r: 1 });
  a.rect(9, G - 9, 6, 3, STEEL, { shade: 'bevel' });
  a.set(5, G - 5, GOLD[3]); a.set(18, G - 5, GOLD[3]);
  return a;
}
export function cage(): Art {
  const a = new Art(48, 54), G = 52;
  const bar: Ramp = ['#14121c', '#3b3b4a', '#6a6a82', '#9a9ab4', '#d0d0e4'];
  for (let x = 4; x <= 43; x += 6) a.rect(x, 6, 3, G - 8, bar, { shade: 'cyl' });
  a.rect(1, 3, 46, 5, bar, { r: 1 });
  a.rect(1, G - 4, 46, 4, bar, { r: 1 });
  a.ellipse(24, 2, 4, 3, bar);
  // padlock
  a.rect(20, 26, 8, 7, GOLD, { r: 1 });
  a.set(23, 28, COAL[1]); a.set(24, 28, COAL[1]); a.set(23, 29, COAL[1]);
  a.capsule(21, 26, 21, 23, 1, STEEL, { shade: 3 }); a.capsule(27, 26, 27, 23, 1, STEEL, { shade: 3 }); a.capsule(21, 22, 27, 22, 1, STEEL, { shade: 3 });
  return a;
}
export function coal(f: number): Art {
  const a = new Art(14, 14);
  a.poly([3, 4, 7, 2, 11, 4, 12, 9, 8, 12, 3, 10], COAL, { shade: 'bevel' });
  const g = f ? ORANGE[3] : ORANGE[2];
  a.set(6, 6, g); a.set(7, 6, ORANGE[4]); a.set(8, 8, g); a.set(5, 9, ORANGE[1]);
  return a;
}
/** A flying blob of hot cocoa from the Cocoa Torch: cocoa with a glowing core and a flickering flame trail (moving right). */
export function cocoa(f: number): Art {
  const a = new Art(18, 14);
  // flame trail behind it
  a.poly([9, 4, 1, f ? 5 : 3, 4, 7, 0, f ? 9 : 10, 9, 11], ORANGE, { shade: 'sphere' });
  a.poly([9, 6, 4, 7, 9, 9], GOLD, { shade: 4, ol: false });
  // the cocoa blob with a hot core and a cream highlight
  a.ellipse(11, 7.5, 4.5, 4, BROWN);
  a.ellipse(11.5, 7, 2.2, 1.8, ORANGE, { shade: 3, ol: false });
  a.set(10, 5, SNOW[3]); a.set(11, 5, SNOW[3]);
  a.set(f ? 15 : 14, 2, SNOW[2]); a.set(f ? 14 : 15, 1, SNOW[3]);
  return a;
}

export function itemFrames(): Record<string, Art> {
  const f: Record<string, Art> = {};
  f.gift = gift(RED, GOLD);
  f.giftg = gift(GREEN, SNOW);
  f.giftb = gift(BLUE, SNOW);
  for (let i = 0; i < 4; i++) f[`dust_${i}`] = dust(i);
  f.dust = f.dust_0;
  f.ticket = ticket();
  f.hammer = hammerIcon();
  f.torch = torch(); f.boots = boots(); f.swatter = swatter(); f.goggles = goggles(); f.heart = heart();
  f.grapple = grapple(); f.globe = globe(); f.wrench = wrench(); f.shield = shield(); f.sled = sled();
  f.pass = pass(); f.bomb = bomb(); f.ribbon = ribbon(); f.spread = spread(); f.module = moduleBlock();
  f.sign = signpost(false); f.sign_on_0 = signpost(true, 0); f.sign_on_1 = signpost(true, 1); f.sign_on = f.sign_on_0;
  f.pole = candyPole(false, 0);
  for (let i = 0; i < 3; i++) f[`pole_on_${i}`] = candyPole(true, i);
  f.pole_on = f.pole_on_0;
  f.dispenser = gumball(false, 0); f.dispenser_on_0 = gumball(true, 0); f.dispenser_on_1 = gumball(true, 1); f.dispenser_on = f.dispenser_on_0;
  f.mailbox = mailbox(false); f.mailbox_on = mailbox(true);
  f.chest = chest(false); f.chest_open = chest(true);
  f.notice = notice();
  f.lever = lever(false); f.lever_on = lever(true);
  f.cage = cage();
  f.coal_0 = coal(0); f.coal_1 = coal(1); f.coal = f.coal_0;
  f.cocoa_0 = cocoa(0); f.cocoa_1 = cocoa(1); f.cocoa = f.cocoa_0;
  return f;
}
void SOOT; void C;
