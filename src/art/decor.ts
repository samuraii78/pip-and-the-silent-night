// Play-depth scenery drawn at 1-px resolution into the cached level layer:
// pines, cottages, lamps, fences, stalactites, frozen falls, crystals,
// mushrooms, server racks, the great hall with stained glass, banners,
// torches, chandelier and underground props. Each object also reports its
// animated bits (smoke, flames, LEDs, sparkles) and its light sources.
import { PixBuf, ramp, hash2, vnoise, fbm, bayer, mix, type RGB } from './pixbuf';
import { palette } from './palette';
import { BAUBLES } from './tiles';
import type { SceneObj } from '../world/levelgen';

export interface Anim { kind: 'smoke' | 'flame' | 'led' | 'sparkle' | 'candle'; x: number; y: number; phase: number; c?: RGB }
export interface Light { x: number; y: number; r: number; c: RGB; a: number; kind: 'steady' | 'flicker' | 'pulse' }

export interface Placed {
  obj: SceneObj;
  /** Bounding box in world px. */
  x0: number; y0: number; x1: number; y1: number;
  paint(b: PixBuf): void;
  anims: Anim[];
  lights: Light[];
}

const T = 16;
const SNOW: RGB[] = [0x34406e, 0x5a6aa2, 0x8b9dd0, 0xbccbee, 0xe4ecfb, 0xfbfdff];
const PINE: RGB[] = [0x06140f, 0x0b2419, 0x123826, 0x1a4d33, 0x246642, 0x348254];
const BARK: RGB[] = [0x1a0e08, 0x2e1a0e, 0x4a2c18, 0x6a4226];
const IRON: RGB[] = [0x0e0e14, 0x1e1e28, 0x34343f, 0x50505e, 0x76768a];
const WARM: RGB[] = [0x8a3a08, 0xd06a14, 0xffa030, 0xffd060, 0xfff0b0];

function box(o: SceneObj, x0: number, y0: number, x1: number, y1: number, paint: (b: PixBuf) => void, anims: Anim[] = [], lights: Light[] = []): Placed {
  return { obj: o, x0, y0, x1, y1, paint, anims, lights };
}

// ---------------------------------------------------------------------------
// Peppermint Woods
// ---------------------------------------------------------------------------

function pine(o: SceneObj): Placed {
  const h = o.h || 3;
  const cx = o.x * T + 8, base = (o.y + 1) * T, top = (o.y - h) * T + 2;
  const tiers = h + 1;
  const maxHalf = Math.round(h * 7 + 6);
  const trunkTop = base - 14;
  return box(o, cx - maxHalf - 2, top - 2, cx + maxHalf + 2, base, b => {
    // Trunk.
    for (let y = trunkTop; y < base; y++) for (let x = cx - 2; x <= cx + 2; x++) {
      const v = x === cx - 2 ? 0.8 : x === cx + 2 ? 0.1 : 0.45 + (hash2(x, y, 3) - 0.5) * 0.4;
      b.set(x, y, ramp(BARK, v, x, y));
    }
    // Snow drift at the foot.
    for (let x = cx - 6; x <= cx + 6; x++) { const hh = 2 - Math.floor(Math.abs(x - cx) / 3); for (let k = 0; k < hh; k++) b.set(x, base - 1 - k, SNOW[k ? 4 : 3]); }
    const span = base - 8 - top;
    const tierBottom = (k: number) => top + Math.round(span * (k + 1) / tiers) + 2;
    const tierTop = (k: number) => k === 0 ? top : top + Math.round(span * k / tiers) - Math.round(span / tiers * 0.55);
    // Paint bottom tier first so upper tiers overlap.
    for (let k = tiers - 1; k >= 0; k--) {
      const yt = tierTop(k), yb = tierBottom(k);
      const bh = Math.max(4, Math.round(maxHalf * (k + 1.4) / (tiers + 0.4)));
      const th = k === 0 ? 0 : Math.round(bh * 0.28);
      const upperB = k > 0 ? tierBottom(k - 1) : -999;
      const upperHalf = k > 0 ? Math.max(4, Math.round(maxHalf * (k + 0.4) / (tiers + 0.4))) : 0;
      for (let y = yt; y <= yb + 2; y++) {
        const t = (y - yt) / Math.max(1, yb - yt);
        const half = th + (bh - th) * Math.min(1, t);
        for (let x = Math.floor(cx - half) - 1; x <= Math.ceil(cx + half) + 1; x++) {
          const dx = x - cx, ad = Math.abs(dx);
          // Drooping, jagged lower edge of the tier.
          const droop = Math.round((ad / bh) * 2.5 + Math.abs(Math.sin(x * 0.9 + k * 2)) * 2.2 + hash2(x, k, 5) * 1.2);
          if (y > yb - 2 + droop) continue;
          const jag = (hash2(x, y, 7) - 0.5) * 2.2;
          if (ad > half + jag * 0.6) continue;
          const rel = dx / Math.max(1, half);
          let v = 0.62 - rel * 0.32 - t * 0.18 + (fbm(x, y, 3, 9) - 0.5) * 0.35;
          if (y > yb - 3 + droop) v -= 0.25;
          let col = ramp(PINE, v, x, y, 0.8);
          // Snow on the slanted top edge (more on the moonlit left) and on exposed branch tops.
          const edge = half - ad;
          const snowyEdge = edge < (dx < 0 ? 2.2 : 1.2) && t < 0.92 && y > yt;
          const shelf = k > 0 && y >= upperB - 1 + Math.round(Math.abs(Math.sin(x * 0.9 + (k - 1) * 2)) * 2.2) && y <= upperB + 1 + (hash2(x, k, 11) > 0.5 ? 1 : 0) + Math.round(Math.abs(Math.sin(x * 0.9 + (k - 1) * 2)) * 2.2) && ad > upperHalf * 0.4;
          if (snowyEdge || shelf || (k === 0 && y < yt + 3)) {
            const sv = (dx < 0 ? 0.92 : 0.7) - (shelf ? 0.15 : 0) + (hash2(x, y, 13) - 0.5) * 0.2;
            col = ramp(SNOW, sv, x, y, 0.6);
          }
          b.set(x, y, col);
        }
      }
    }
    // Star-ish snow tuft at the very top.
    b.set(cx, top - 1, SNOW[5]); b.set(cx - 1, top, SNOW[4]); b.set(cx + 1, top, SNOW[3]);
  });
}

function house(o: SceneObj): Placed {
  const w = o.w || 6, hh = o.h || 3, cabin = (o.v || 0) > 0;
  const X0 = o.x * T, X1 = (o.x + w) * T - 1;
  const ground = (o.y + 1) * T, wallTop = (o.y - hh + 1) * T + 4;
  const roofTop = (o.y - hh - 1) * T + 4;
  const over = 6;
  const chimX = X0 + Math.round(w * T * 0.72);
  const anims: Anim[] = [];
  const lights: Light[] = [];
  const winY = ground - 2 * T + 2;
  const wins = [X0 + T + 2, X1 - 2 * T + 3];
  const doorX = X0 + Math.floor(w / 2) * T + 2;
  wins.forEach((wx, k) => {
    if (!(cabin && k === 0)) lights.push({ x: wx + 6, y: winY + 7, r: cabin ? 22 : 30, c: 0xffa040, a: cabin ? 0.3 : 0.45, kind: 'flicker' });
  });
  if (!cabin) for (let k = 0; k < 4; k++) anims.push({ kind: 'smoke', x: chimX + 4, y: roofTop - 10, phase: k * 40 });
  else anims.push({ kind: 'smoke', x: chimX + 4, y: roofTop - 10, phase: 0 });
  const WALL: RGB[] = cabin ? [0x1e140e, 0x34241a, 0x4c3626, 0x664a34, 0x80604a] : [0x3a0e14, 0x641a22, 0x8e2a30, 0xb04440, 0xcc6a5a];
  const ROOF: RGB[] = cabin ? [0x14100e, 0x241c18, 0x362a24, 0x4a3a30] : [0x1a1020, 0x2a1a30, 0x3e2840, 0x543a54];
  return box(o, X0 - over - 2, roofTop - 40, X1 + over + 2, ground, b => {
    // Stone foundation.
    for (let y = ground - 6; y < ground; y++) for (let x = X0; x <= X1; x++) {
      const sx = (x + (Math.floor(y / 3) & 1) * 4) % 8, sy = y % 3;
      const v = sx === 0 || sy === 0 ? 0.1 : 0.5 + (hash2(Math.floor((x + (Math.floor(y / 3) & 1) * 4) / 8), Math.floor(y / 3), 1) - 0.5) * 0.4;
      b.set(x, y, ramp([0x1e1e2a, 0x3a3a4c, 0x5a5a70, 0x7a7a92], v, x, y));
    }
    // Walls: horizontal boards / logs.
    const [wx0, wx1] = b.cx(X0, X1 + 1), [wy0, wy1] = b.cy(wallTop, ground - 6);
    for (let y = wy0; y < wy1; y++) for (let x = wx0; x < wx1; x++) {
      const by = (y - wallTop) % (cabin ? 5 : 4);
      let v = 0.55 + (vnoise(x * 0.3, y, 4, 2) - 0.5) * 0.3 + (hash2(Math.floor(x / 23), Math.floor((y - wallTop) / 4), 4) - 0.5) * 0.15;
      if (cabin) { v += by === 0 ? 0.25 : by === 4 ? -0.4 : by === 3 ? -0.15 : 0; }
      else { v += by === 0 ? 0.2 : by === 3 ? -0.35 : 0; }
      if (x - X0 < 4) v += 0.1; if (X1 - x < 4) v -= 0.25; // corner posts
      if (x - X0 === 4 || X1 - x === 4) v = 0.05;
      v -= Math.max(0, 1 - (y - wallTop) / 10) * 0.35; // eave shadow
      b.set(x, y, ramp(WALL, v, x, y));
    }
    // Log ends on the cabin corners.
    if (cabin) for (let y = wallTop + 2; y < ground - 6; y += 5) { b.set(X0 - 1, y, 0x80604a); b.set(X0 - 2, y, 0x4c3626); b.set(X1 + 1, y, 0x4c3626); b.set(X1 + 2, y, 0x34241a); }
    // Windows.
    wins.forEach((wx, k) => {
      const dark = cabin && k === 0;
      for (let y = 0; y < 14; y++) for (let x = 0; x < 12; x++) {
        const px = wx + x, py = winY + y;
        let col: RGB;
        if (x === 0 || y === 0 || x === 11 || y === 13) col = cabin ? 0x2a1c12 : 0xe8dcc8;
        else if (x === 6 || y === 6) col = cabin ? 0x2a1c12 : 0xc8b8a0;
        else if (dark) col = ramp([0x0a0a12, 0x141420, 0x1e2030], 0.5 + (y < 4 ? 0.3 : 0), px, py);
        else {
          const d = Math.hypot(x - 6, y - 7) / 7;
          col = ramp(WARM, 0.95 - d * 0.6 - (cabin ? 0.25 : 0), px, py);
        }
        b.set(px, py, col);
      }
      if (dark) { b.line(wx - 1, winY + 3, wx + 12, winY + 9, 0x6a4a30); b.line(wx - 1, winY + 4, wx + 12, winY + 10, 0x3a2818); b.line(wx - 1, winY + 10, wx + 12, winY + 4, 0x6a4a30); }
      else if (!cabin) {
        // Candle silhouette and curtains.
        b.rect(wx + 2, winY + 8, 1, 4, 0xfff6d0); b.set(wx + 2, winY + 7, 0xffffff);
        for (let y = 1; y < 13; y++) { b.set(wx + 1, winY + y, 0xa01a2a); if (y < 6) b.set(wx + 10, winY + y, 0xa01a2a); }
      }
      // Sill with snow.
      b.rect(wx - 1, winY + 14, 14, 2, cabin ? 0x34241a : 0xd8ccb8); b.rect(wx - 1, winY + 13, 14, 1, SNOW[4]); b.set(wx + 3, winY + 12, SNOW[5]);
    });
    // Door.
    const dh = 22, dy0 = ground - dh;
    for (let y = dy0; y < ground; y++) for (let x = doorX; x < doorX + 12; x++) {
      const lx = x - doorX, ly = y - dy0;
      if (ly < 3 && (lx === 0 || lx === 11) || ly < 1 && (lx === 1 || lx === 10)) continue; // arched top
      let v = 0.45 + ((lx % 4) === 0 ? -0.3 : 0) + (lx === 1 ? 0.2 : 0);
      if (lx === 0 || lx === 11 || ly === 0) v = 0.05;
      b.set(x, y, ramp(BARK, v, x, y));
    }
    b.set(doorX + 9, dy0 + 12, 0xffd447);
    if (!cabin) {
      // Wreath with a red bow.
      const wx = doorX + 6, wy = dy0 + 7;
      for (let a = 0; a < 16; a++) { const px = Math.round(wx + Math.cos(a / 16 * 6.283) * 3.5), py = Math.round(wy + Math.sin(a / 16 * 6.283) * 3.5); b.set(px, py, a % 4 === 1 ? 0xd8283c : a < 8 ? 0x2fa84f : 0x1b6b38); }
      b.set(wx - 1, wy + 4, 0xd8283c); b.set(wx + 1, wy + 4, 0xd8283c); b.set(wx, wy + 4, 0xff6a7a);
    }
    // Door step.
    b.rect(doorX - 2, ground - 2, 16, 2, 0x5a5a70); b.rect(doorX - 2, ground - 2, 16, 1, SNOW[3]);
    // Chimney.
    for (let y = roofTop - 8; y < wallTop + 4; y++) for (let x = chimX; x < chimX + 9; x++) {
      const bx = (x + ((y >> 2) & 1) * 2) % 4, by = y % 4;
      const v = bx === 0 || by === 0 ? 0.1 : 0.55 - (x - chimX) * 0.05;
      b.set(x, y, ramp([0x2a1010, 0x5a2420, 0x8a3a2c, 0xa85440], v, x, y));
    }
    b.rect(chimX - 1, roofTop - 10, 11, 3, 0x3a3a4c); b.rect(chimX - 1, roofTop - 12, 11, 2, SNOW[4]); b.set(chimX + 3, roofTop - 13, SNOW[5]);
    // Roof: trapezoid with shingles, thick snow on top, icicles under the eave.
    const roofH = wallTop - roofTop;
    for (let y = roofTop; y < wallTop + 2; y++) {
      const t = (y - roofTop) / roofH;
      const inset = Math.round((1 - t) * roofH * 0.9);
      for (let x = X0 - over + inset; x <= X1 + over - inset; x++) {
        const fromTop = y - roofTop;
        const snowDepth = 9 + Math.round(vnoise(x, 0, 9, 3) * 5);
        let col: RGB;
        if (fromTop < snowDepth) {
          let v = 0.95 - fromTop / snowDepth * 0.35 + (hash2(x, y, 5) - 0.5) * 0.12;
          if (fromTop === snowDepth - 1) v = 0.35;
          if (x - (X0 - over + inset) < 2) v -= 0.2;
          if ((X1 + over - inset) - x < 2) v -= 0.35;
          col = ramp(SNOW, v, x, y, 0.6);
        } else {
          const row = Math.floor((y - roofTop) / 3), sx = (x + (row & 1) * 3) % 6;
          let v = 0.55 - (sx === 0 ? 0.35 : 0) - ((y - roofTop) % 3 === 2 ? 0.25 : 0) + (hash2(Math.floor((x + (row & 1) * 3) / 6), row, 6) - 0.5) * 0.3;
          if (fromTop === snowDepth) v -= 0.3;
          col = ramp(ROOF, v, x, y);
        }
        if (y >= wallTop) col = SNOW[y === wallTop + 1 ? 2 : 4];
        b.set(x, y, col);
      }
    }
    // Icicles along the eave.
    for (let x = X0 - over + 1; x < X1 + over; x++) {
      if (hash2(x, o.x, 9) < 0.55 || hash2(x - 1, o.x, 9) >= 0.55) continue;
      const len = 2 + Math.floor(hash2(x, 1, 10) * 6);
      for (let k = 0; k < len; k++) b.set(x, wallTop + 2 + k, k === len - 1 ? 0xffffff : mix(0xd8f6ff, 0x5fc3f0, k / len));
    }
  }, anims, lights);
}

function lamp(o: SceneObj): Placed {
  const cx = o.x * T + 8, base = (o.y + 1) * T, top = (o.y - 2) * T + 2;
  return box(o, cx - 8, top - 3, cx + 8, base, b => {
    // Base plinth.
    b.rect(cx - 4, base - 3, 9, 3, IRON[2]); b.rect(cx - 4, base - 3, 9, 1, IRON[4]); b.rect(cx - 3, base - 5, 7, 2, IRON[2]); b.set(cx - 3, base - 5, IRON[4]);
    // Post.
    for (let y = top + 12; y < base - 5; y++) { b.set(cx - 1, y, IRON[4]); b.set(cx, y, IRON[3]); b.set(cx + 1, y, IRON[1]); }
    // Red ribbon wrapped round the post.
    for (let y = top + 16; y < base - 8; y += 4) { b.set(cx - 1, y, 0xff6a7a); b.set(cx, y + 1, 0xd8283c); b.set(cx + 1, y + 2, 0x8e1328); }
    // Bow.
    b.set(cx - 2, top + 13, 0xd8283c); b.set(cx + 2, top + 13, 0xd8283c); b.set(cx - 3, top + 12, 0xd8283c); b.set(cx + 3, top + 12, 0x8e1328); b.set(cx - 2, top + 15, 0x8e1328); b.set(cx + 2, top + 15, 0x8e1328);
    // Lantern: cap, glass, base.
    b.rect(cx - 3, top + 1, 7, 1, IRON[2]); b.rect(cx - 4, top + 2, 9, 1, IRON[3]); b.set(cx, top, IRON[3]);
    for (let y = top + 3; y < top + 10; y++) for (let x = cx - 3; x <= cx + 3; x++) {
      if (x === cx - 3 || x === cx + 3) { b.set(x, y, IRON[2]); continue; }
      const d = Math.hypot(x - cx, y - (top + 6)) / 4;
      b.set(x, y, ramp(WARM, 1 - d * 0.5, x, y));
    }
    b.set(cx, top + 6, 0xffffff);
    b.rect(cx - 3, top + 10, 7, 1, IRON[3]); b.rect(cx - 2, top + 11, 5, 1, IRON[2]);
    // Snow on the cap.
    b.rect(cx - 4, top + 1, 9, 1, SNOW[4]); b.rect(cx - 2, top, 5, 1, SNOW[5]);
  }, [], [{ x: cx, y: top + 6, r: 34, c: 0xffb040, a: 0.55, kind: 'flicker' }]);
}

function fence(o: SceneObj): Placed {
  const n = o.w || 6;
  const X0 = o.x * T, X1 = (o.x + n) * T, base = (o.y + 1) * T;
  return box(o, X0 - 2, base - 18, X1 + 2, base, b => {
    const stripe = (x: number, y: number) => ((((x + y) >> 1) & 1) === 0);
    // Rails.
    for (const ry of [base - 12, base - 6]) for (let x = X0; x < X1; x++) {
      b.set(x, ry, stripe(x, ry) ? 0xe2445a : 0xf4f8ff); b.set(x, ry + 1, stripe(x, ry + 1) ? 0x8e1328 : 0xb4bad0);
      b.set(x, ry - 1, SNOW[hash2(x, ry, 1) > 0.3 ? 4 : 3]);
    }
    // Candy-cane posts with hooks.
    for (let px = X0 + 3; px < X1; px += 8) {
      for (let y = base - 14; y < base; y++) for (let k = 0; k < 2; k++) {
        const s = stripe(px + k, y);
        b.set(px + k, y, s ? (k ? 0xa01a30 : 0xe2445a) : (k ? 0xc8cede : 0xffffff));
      }
      const hookDir = ((px - X0) >> 3) & 1 ? 1 : -1;
      const hook: [number, number][] = [[0, -15], [1, -15], [hookDir * 1 + (hookDir > 0 ? 1 : 0), -16], [hookDir * 2 + (hookDir > 0 ? 1 : 0), -16], [hookDir * 3 + (hookDir > 0 ? 1 : 0), -15], [hookDir * 3 + (hookDir > 0 ? 1 : 0), -14]];
      hook.forEach(([dx, dy], k) => b.set(px + dx, base + dy, k % 2 ? 0xe2445a : 0xffffff));
      b.set(px, base - 17, SNOW[5]); b.set(px + 1, base - 17, SNOW[4]);
    }
  });
}

// ---------------------------------------------------------------------------
// Frostbite Caverns
// ---------------------------------------------------------------------------

const CAVE: RGB[] = [0x070e14, 0x0d1a24, 0x152735, 0x1f3646, 0x2b4759, 0x3c5d70, 0x527a90];

function stalactite(o: SceneObj): Placed {
  const len = (o.h || 2) * T + 6;
  const cx = o.x * T + 8, top = o.y * T;
  const w = 7 + (o.h || 2) * 2;
  return box(o, cx - w - 8, top, cx + w + 8, top + len + 4, b => {
    const one = (ox: number, L: number, W: number, seed: number) => {
      for (let y = 0; y < L; y++) {
        const t = y / L;
        const half = W * Math.pow(1 - t, 1.3) + (vnoise(ox, y + seed * 9, 4, seed) - 0.5) * 2;
        for (let x = Math.floor(-half); x <= Math.ceil(half); x++) {
          if (Math.abs(x) > half) continue;
          const rel = x / Math.max(1, half);
          let v = 0.55 - rel * 0.35 - t * 0.1 + (fbm(ox + x, top + y, 4, seed) - 0.5) * 0.35;
          if (Math.abs(rel) > 0.85) v -= 0.25;
          // Ice glaze towards the tip.
          const iceT = t > 0.6;
          const col = iceT ? ramp([0x163e6a, 0x1f5f95, 0x2f86bf, 0x5fc3f0, 0x9fe3ff, 0xd8f6ff], v + 0.15, ox + x, top + y) : ramp(CAVE, v + 0.1, ox + x, top + y);
          b.set(ox + x, top + y, col);
        }
      }
      b.set(ox, top + L, 0xd8f6ff);
      if (hash2(ox, seed, 3) > 0.4) b.set(ox, top + L + 3, 0x9fe3ff); // drip
    };
    one(cx - w + 1, Math.round(len * 0.45), Math.round(w * 0.45), 2);
    one(cx + w - 2, Math.round(len * 0.6), Math.round(w * 0.5), 3);
    one(cx, len, w, 1);
  });
}

function frozenFall(o: SceneObj): Placed {
  const X = o.x * T, top = o.y * T, bot = (o.y + (o.h || 10)) * T;
  const anims: Anim[] = [];
  for (let k = 0; k < 6; k++) anims.push({ kind: 'sparkle', x: X + 4 + Math.floor(hash2(k, 1, 3) * 24), y: top, phase: k * 37, c: bot - top });
  return box(o, X - 20, top, X + 52, bot, b => {
    const ICEF: RGB[] = [0x0f3456, 0x1a5684, 0x2f86bf, 0x5fc3f0, 0x9fe3ff, 0xd8f6ff, 0xffffff];
    for (let y = top; y < bot; y++) {
      const t = (y - top) / (bot - top);
      const spread = 13 + Math.round(t * t * 12) + Math.round((vnoise(0, y, 10, 4) - 0.5) * 4);
      const cx = X + 16;
      for (let x = cx - spread; x <= cx + spread; x++) {
        const rel = (x - cx) / spread;
        const col0 = Math.floor((x - X) / 3);
        let v = 0.5 + (hash2(col0, 0, 5) - 0.5) * 0.4 + (vnoise(x * 2, y * 0.25, 6, 6) - 0.5) * 0.5 - Math.abs(rel) * 0.25 - rel * 0.1;
        if ((x - X) % 3 === 0) v -= 0.12;
        if (Math.abs(rel) > 0.9) v -= 0.2;
        b.blend(x, y, ramp(ICEF, v, x, y), 0.78 + (1 - Math.abs(rel)) * 0.2);
      }
    }
    // Mound of ice at the base.
    for (let x = X - 18; x < X + 50; x++) {
      const d = Math.abs(x - (X + 16)) / 34;
      const hgt = Math.round((1 - d * d) * 10);
      for (let k = 0; k < hgt; k++) b.set(x, bot - 1 - k, ramp(ICEF, 0.55 + k / 20 - (x - X) / 120, x, bot - k));
      if (hgt > 0) b.set(x, bot - hgt, 0xe8faff);
    }
    // Crack in the ceiling it pours from.
    b.rect(X + 4, top, 24, 2, 0x050a10);
  }, anims, [{ x: X + 16, y: bot - 20, r: 40, c: 0x7fe6ff, a: 0.22, kind: 'pulse' }]);
}

function crystal(o: SceneObj): Placed {
  const cx = o.x * T + 8, base = (o.y + 1) * T;
  const violet = hash2(o.x, o.y, 1) > 0.6;
  const RAMP: RGB[] = violet ? [0x2a1450, 0x4a2a8a, 0x7a4fd0, 0x9d7bff, 0xc9b4ff, 0xf0e8ff] : [0x0c3050, 0x1a5684, 0x2f86bf, 0x5fc3f0, 0x9fe3ff, 0xe8faff];
  const prisms: [number, number, number, number][] = [];
  const n = 4 + Math.floor(hash2(o.x, 2, 2) * 3);
  for (let k = 0; k < n; k++) {
    const off = Math.round((hash2(o.x, k, 3) - 0.5) * 18);
    const h = 6 + Math.floor(hash2(o.x, k, 4) * 14) + (Math.abs(off) < 5 ? 8 : 0);
    const lean = Math.round((off / 9) * 3 + (hash2(o.x, k, 5) - 0.5) * 2);
    prisms.push([off, h, lean, 2 + Math.floor(hash2(o.x, k, 6) * 2)]);
  }
  prisms.sort((a, b) => a[1] - b[1]);
  return box(o, cx - 20, base - 34, cx + 20, base, b => {
    for (const [off, h, lean, w] of prisms) {
      for (let y = 0; y < h; y++) {
        const t = y / h;
        const xo = cx + off + Math.round(lean * t);
        const tip = Math.max(0, y - (h - w - 1));
        for (let x = -w + tip; x <= w - tip; x++) {
          const face = x < 0 ? 0.85 : x === 0 ? 1 : 0.35;
          let v = face - t * 0.15 + (y < 2 ? -0.3 : 0);
          if (x === -w + tip || x === w - tip) v -= 0.25;
          b.set(xo + x, base - 1 - y, ramp(RAMP, v, xo + x, base - y, 0.6));
        }
      }
      const tx = cx + off + lean;
      b.set(tx, base - h, 0xffffff);
    }
    // Rubble at the base.
    for (let x = cx - 14; x <= cx + 14; x++) if (hash2(x, base, 7) > 0.4) b.set(x, base - 1, ramp(CAVE, 0.6, x, base));
  }, [{ kind: 'sparkle', x: cx, y: base - 20, phase: o.x * 13, c: 0 }], [{ x: cx, y: base - 10, r: 30, c: violet ? 0x9d7bff : 0x5fd8ff, a: 0.4, kind: 'pulse' }]);
}

function mushroom(o: SceneObj): Placed {
  const cx = o.x * T + 8, base = (o.y + 1) * T;
  const shrooms: [number, number, number][] = [[-5, 9, 4], [2, 13, 5], [8, 6, 3], [-9, 5, 2]];
  const CAP: RGB[] = [0x2a1450, 0x5a2a9a, 0x9d7bff, 0xc9b4ff, 0xf6eaff];
  return box(o, cx - 16, base - 22, cx + 16, base, b => {
    for (const [dx, h, r] of shrooms) {
      const sx = cx + dx;
      for (let y = 0; y < h; y++) { b.set(sx, base - 1 - y, 0xd8d0e8); b.set(sx + 1, base - 1 - y, 0x9a90b0); }
      const ty = base - h - 1;
      for (let y = -r; y <= 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
        if ((x * x) / ((r + 1.5) * (r + 1.5)) + (y * y) / (r * r + 0.5) > 1) continue;
        let v = 0.75 - y * -0.08 - x * 0.06 + (y === 1 ? -0.5 : 0);
        if (y === -r) v += 0.2;
        b.set(sx + x, ty + y, ramp(CAP, v, sx + x, ty + y, 0.5));
      }
      b.set(sx - 1, ty - r + 1, 0xffffff); b.set(sx + Math.floor(r / 2), ty - 1, 0xf6eaff);
    }
  }, [], [{ x: cx, y: base - 10, r: 28, c: 0xb080ff, a: 0.45, kind: 'pulse' }]);
}

function rack(o: SceneObj): Placed {
  const n = o.w || 4;
  const X0 = o.x * T, Y0 = o.y * T + 2, Y1 = (o.y + (o.h || 4)) * T;
  const anims: Anim[] = [];
  const LEDC: RGB[] = [0x4ee07a, 0x4ee07a, 0xffb000, 0xff3b3b, 0x4fa3ff];
  for (let k = 0; k < n; k++) {
    for (let u = Y0 + 6; u < Y1 - 6; u += 4) {
      if (hash2(k, u, 1) < 0.35) continue;
      anims.push({ kind: 'led', x: X0 + k * T + 11 + (hash2(k, u, 2) > 0.5 ? 2 : 0), y: u + 1, phase: Math.floor(hash2(k, u, 3) * 997), c: LEDC[Math.floor(hash2(k, u, 4) * LEDC.length)] });
    }
  }
  return box(o, X0 - 2, Y0 - 4, X0 + n * T + 2, Y1, b => {
    for (let k = 0; k < n; k++) {
      const x0 = X0 + k * T;
      const open = hash2(o.x, k, 5) > 0.7;
      for (let y = Y0; y < Y1; y++) for (let x = x0; x < x0 + 15; x++) {
        const lx = x - x0, ly = y - Y0;
        let v: number;
        if (lx === 0 || lx === 14 || ly === 0 || y === Y1 - 1) v = lx === 0 || ly === 0 ? 0.55 : 0.05;
        else if (lx === 1 || lx === 13) v = 0.25;
        else {
          const u = (ly - 6) % 4;
          v = ly < 5 ? 0.4 : u === 0 ? 0.08 : u === 1 ? 0.42 : 0.3;
          if (lx > 3 && lx < 9 && u === 2 && ly > 5) v = 0.12; // vents
          if (open && lx > 2 && lx < 12) v -= 0.12;
        }
        b.set(x, y, ramp([0x0c0e16, 0x1a1e2a, 0x2a3040, 0x3e4658, 0x5a647a, 0x7a86a0], v + (vnoise(x, y, 5, 6) - 0.5) * 0.1, x, y, 0.5));
      }
      // Label plate and frost on top.
      b.rect(x0 + 3, Y0 + 2, 6, 2, 0xb8c0d0); b.set(x0 + 4, Y0 + 2, 0x2a3040);
      for (let x = x0; x < x0 + 15; x++) { b.set(x, Y0 - 1, hash2(x, 1, 7) > 0.3 ? 0xd8f6ff : 0x9fe3ff); if (hash2(x, 2, 7) > 0.7) b.set(x, Y0 - 2, 0xd8f6ff); }
      // Dangling cable.
      if (open) { let cx = x0 + 6; for (let y = Y0 + 10; y < Y1 - 2; y++) { b.set(cx, y, 0xd8283c); if (hash2(cx, y, 8) > 0.7) cx += hash2(y, cx, 9) > 0.5 ? 1 : -1; } }
      for (const a of anims) if (a.x >= x0 && a.x < x0 + 16) { b.set(a.x, a.y, 0x10301a); b.set(a.x + 1, a.y, 0x0a0c12); }
    }
    // Frost icicles hanging off the front edge.
    for (let x = X0; x < X0 + n * T; x += 3) if (hash2(x, 3, 10) > 0.5) { b.set(x, Y0 + 1, 0xd8f6ff); b.set(x, Y0 + 2, 0x9fe3ff); }
  }, anims, [{ x: X0 + n * 8, y: Y0 + 30, r: 40, c: 0x4ee07a, a: 0.15, kind: 'pulse' }]);
}

// ---------------------------------------------------------------------------
// Humbug Keep
// ---------------------------------------------------------------------------

const HALL: RGB[] = [0x0c0812, 0x150f1e, 0x1e1629, 0x281e36, 0x332744, 0x403252];

function hall(o: SceneObj): Placed {
  const X0 = o.x * T, X1 = (o.x + (o.w || 80)) * T, Y0 = 6 * T, Y1 = (o.y + 1) * T;
  return box(o, X0, Y0 - 4, X1, Y1, b => {
    const [hx0, hx1] = b.cx(X0, X1), [hy0, hy1] = b.cy(Y0, Y1);
    for (let y = hy0; y < hy1; y++) for (let x = hx0; x < hx1; x++) {
      const course = Math.floor((y - Y0) / 8), off = (course & 1) * 9;
      const bx = (x + off) % 18, by = (y - Y0) % 8;
      let v = 0.5 + (hash2(Math.floor((x + off) / 18), course, 1) - 0.5) * 0.25 + (fbm(x, y, 6, 2) - 0.5) * 0.25;
      if (bx === 0 || by === 0) v = 0.12; else if (by === 1) v += 0.12;
      // Wainscot panelling on the lower part.
      if (y > Y1 - 22) { const px = (x - X0) % 24; v = 0.38 + (px === 0 ? -0.3 : px === 1 ? 0.15 : 0) + (y === Y1 - 22 ? 0.35 : 0) + (vnoise(x * 0.4, y * 2, 4, 3) - 0.5) * 0.2; }
      // Vignette under the ceiling.
      v -= Math.max(0, 1 - (y - Y0) / 14) * 0.3;
      b.set(x, y, ramp(HALL, v, x, y));
    }
    // Pillars with capitals.
    for (let px = X0 + 40; px < X1 - 16; px += 96) {
      for (let y = Y0; y < Y1; y++) for (let x = px; x < px + 10; x++) {
        const lx = x - px;
        let v = 0.62 - lx * 0.05 + (lx === 0 ? 0.2 : 0) + (lx === 9 ? -0.35 : 0) + (vnoise(x, y, 5, 4) - 0.5) * 0.2;
        if ((y - Y0) % 12 === 0) v -= 0.2;
        b.set(x, y, ramp(HALL, v, x, y));
      }
      b.rect(px - 2, Y0 + 2, 14, 3, HALL[4]); b.rect(px - 2, Y0 + 5, 14, 1, HALL[1]); b.rect(px - 2, Y1 - 4, 14, 4, HALL[3]); b.rect(px - 2, Y1 - 4, 14, 1, HALL[5]);
    }
    // Cornice along the top edge (shows where no floor covers it).
    for (let x = X0; x < X1; x++) { b.set(x, Y0, HALL[5]); b.set(x, Y0 + 1, HALL[3]); b.set(x, Y0 + 2, HALL[0]); }
    // Red carpet runner seen edge-on along the floor line.
    for (let x = X0; x < X1; x++) { b.set(x, Y1 - 1, hash2(x, 0, 5) > 0.5 ? 0x6a1020 : 0x5a0c1c); }
  });
}

const GLASS: RGB[] = [0xd8283c, 0x3f7ae0, 0xffd447, 0x2fa84f, 0x9d5ad8, 0xff8a1f];

function window_(o: SceneObj): Placed {
  const cx = o.x * T + 8, top = o.y * T - 2, bot = (o.y + 2) * T - 2;
  const w = 6; // half width
  return box(o, cx - w - 2, top - 2, cx + w + 30, (o.y + 5) * T, b => {
    // Light shaft falling to the floor (soft, dithered).
    for (let y = bot; y < (o.y + 5) * T; y++) {
      const t = (y - bot) / (3 * T);
      const sx = cx - w + Math.round(t * 18), ex = cx + w + Math.round(t * 26);
      for (let x = sx; x <= ex; x++) if (bayer(x, y) < 0.5 - t * 0.35) b.blend(x, y, 0xc8b4ff, 0.08);
    }
    for (let y = top - 2; y <= bot + 2; y++) for (let x = cx - w - 2; x <= cx + w + 2; x++) {
      const ly = y - top, lx = x - cx;
      // Pointed arch.
      const archH = 8;
      const inArch = (yy: number, ww: number) => yy >= archH || Math.abs(lx) <= ww * Math.sqrt(Math.max(0, 1 - Math.pow((archH - yy) / archH, 2))) * 1.05 - (Math.abs(lx) < 1 ? 0 : 0);
      const outer = ly >= -2 && y <= bot + 2 && inArch(ly + 2, w + 2);
      if (!outer) continue;
      const inner = ly >= 0 && y <= bot && inArch(ly, w);
      if (!inner) { b.set(x, y, lx < 0 ? HALL[5] : HALL[2]); continue; }
      // Leaded panes.
      const lead = lx === 0 || ((ly + 2) % 7 === 0) || Math.abs(lx) === w || (ly < archH && Math.abs(Math.abs(lx) - (archH - ly) * 0.4) < 0.5);
      if (lead) { b.set(x, y, 0x1a1020); continue; }
      const pane = (Math.floor((ly + 2) / 7) * 2 + (lx > 0 ? 1 : 0) + o.x) % GLASS.length;
      const base = GLASS[pane];
      const v = 0.85 - ly / 60 + (hash2(x, y, 3) - 0.5) * 0.15;
      b.set(x, y, mix(0x100818, base, v));
      if (hash2(x, y, 4) > 0.93) b.set(x, y, mix(base, 0xffffff, 0.5));
    }
    // Sill.
    b.rect(cx - w - 3, bot + 3, w * 2 + 7, 2, HALL[5]); b.rect(cx - w - 3, bot + 5, w * 2 + 7, 1, HALL[0]);
  }, [], [{ x: cx, y: top + 14, r: 26, c: 0xb090ff, a: 0.25, kind: 'steady' }]);
}

function banner(o: SceneObj): Placed {
  const cx = o.x * T + 8, top = o.y * T + 4, len = 40;
  return box(o, cx - 9, top - 2, cx + 9, top + len + 2, b => {
    // Rod.
    for (let x = cx - 9; x <= cx + 9; x++) { b.set(x, top - 1, 0xb07800); b.set(x, top, 0x5a3a08); }
    b.set(cx - 9, top - 2, 0xffd447); b.set(cx + 9, top - 2, 0xffd447);
    const R: RGB[] = [0x2a040c, 0x5a0c1c, 0x8e1328, 0xb81c30, 0xd8283c];
    for (let y = top + 1; y < top + len; y++) for (let x = cx - 7; x <= cx + 7; x++) {
      const lx = x - cx, ly = y - top;
      // Swallowtail cut at the bottom.
      if (ly > len - 9 && Math.abs(lx) < (ly - (len - 9)) * 0.9) continue;
      const fold = Math.sin((lx + 7) / 15 * Math.PI * 2.5);
      let v = 0.55 + fold * 0.25 - lx * 0.02 - ly / 160;
      let col = ramp(R, v, x, y, 0.8);
      if (Math.abs(lx) === 6) col = 0xffd447;
      if (Math.abs(lx) === 7) col = 0x8a5a08;
      if (ly === 2) col = 0xd8a020;
      b.set(x, y, col);
    }
    // Emblem: a top hat with a monocle glint in a gold ring.
    const ey = top + 15;
    for (let a = 0; a < 24; a++) b.set(Math.round(cx + Math.cos(a / 24 * 6.283) * 5), Math.round(ey + Math.sin(a / 24 * 6.283) * 5), 0xffd447);
    b.rect(cx - 2, ey - 3, 5, 4, 0x140810); b.rect(cx - 4, ey + 1, 9, 1, 0x140810); b.rect(cx - 2, ey - 1, 5, 1, 0xd8283c); b.set(cx + 2, ey + 3, 0xffffff);
  });
}

function torch(o: SceneObj): Placed {
  const cx = o.x * T + 8, y = o.y * T + 6;
  return box(o, cx - 6, y - 12, cx + 6, y + 12, b => {
    // Wall plate and bracket.
    b.rect(cx - 2, y + 2, 5, 8, IRON[2]); b.rect(cx - 2, y + 2, 5, 1, IRON[4]); b.set(cx, y + 5, IRON[4]);
    b.line(cx, y + 6, cx - 3, y + 1, IRON[3]);
    // Cup and stick.
    b.rect(cx - 5, y - 1, 5, 2, IRON[3]); b.rect(cx - 4, y + 1, 3, 1, IRON[1]); b.set(cx - 5, y - 1, IRON[4]);
    b.rect(cx - 4, y - 3, 3, 2, BARK[2]);
  }, [{ kind: 'flame', x: cx - 3, y: y - 3, phase: o.x * 17 }], [{ x: cx - 3, y: y - 7, r: 38, c: 0xff8a2a, a: 0.55, kind: 'flicker' }]);
}

function chandelier(o: SceneObj): Placed {
  const cx = o.x * T + 16, top = 4 * T, ring = o.y * T + 14;
  const anims: Anim[] = [];
  for (let k = -2; k <= 2; k++) anims.push({ kind: 'candle', x: cx + k * 6, y: ring - 6, phase: k * 11 + 5 });
  return box(o, cx - 18, top, cx + 18, ring + 8, b => {
    // Chain.
    for (let y = top; y < ring - 6; y++) b.set(cx, y, (y & 2) ? IRON[4] : IRON[2]);
    b.line(cx, ring - 8, cx - 13, ring - 1, IRON[3]); b.line(cx, ring - 8, cx + 13, ring - 1, IRON[3]);
    // Iron ring (seen edge-on) with gold trim.
    for (let x = cx - 15; x <= cx + 15; x++) { b.set(x, ring, 0xb07800); b.set(x, ring + 1, IRON[2]); b.set(x, ring + 2, IRON[1]); }
    b.set(cx, ring + 3, IRON[3]); b.set(cx, ring + 4, 0xffd447);
    // Candles.
    for (let k = -2; k <= 2; k++) { const x = cx + k * 6; b.rect(x, ring - 5, 2, 5, 0xf4ecd8); b.set(x + 1, ring - 5, 0xc8bca0); b.set(x, ring - 1, 0xffffff); }
  }, anims, [{ x: cx, y: ring - 6, r: 48, c: 0xffb040, a: 0.5, kind: 'flicker' }]);
}

// ---------------------------------------------------------------------------
// Underground props (in empty cells below a ceiling).
// ---------------------------------------------------------------------------

function under(o: SceneObj, levelId: string): Placed {
  const X = o.x * T, Y = o.y * T;
  const p = palette(levelId);
  const v = o.v || 0;
  const pick = hash2(o.x, o.y, 1);
  if (p.under === 'roots') {
    if (v === 1 && pick < 0.45) {
      // Hanging lantern.
      const cx = X + 8;
      return box(o, X, Y, X + 16, Y + 16, b => {
        for (let y = Y; y < Y + 5; y++) b.set(cx, y, IRON[3]);
        b.rect(cx - 2, Y + 5, 5, 1, IRON[2]);
        for (let y = Y + 6; y < Y + 11; y++) for (let x = cx - 2; x <= cx + 2; x++) b.set(x, y, Math.abs(x - cx) === 2 ? IRON[2] : ramp(WARM, 0.9 - Math.abs(y - (Y + 8)) * 0.15, x, y));
        b.rect(cx - 2, Y + 11, 5, 1, IRON[2]);
      }, [], [{ x: cx, y: Y + 8, r: 30, c: 0xffa040, a: 0.5, kind: 'flicker' }]);
    }
    if (v === 1) {
      // Fossil bones embedded in the back wall.
      return box(o, X, Y, X + 16, Y + 16, b => {
        const bone = [0x5a5040, 0x8a7c66, 0xb8aa90];
        const ox = X + 3, oy = Y + 9;
        for (let i = 0; i < 9; i++) b.set(ox + i, oy, bone[1]);
        for (let i = 1; i < 9; i += 2) { b.set(ox + i, oy - 2, bone[0]); b.set(ox + i, oy - 1, bone[1]); b.set(ox + i, oy + 1, bone[1]); b.set(ox + i, oy + 2, bone[0]); }
        b.rect(ox + 9, oy - 1, 3, 3, bone[2]); b.set(ox + 10, oy, 0x1a1214);
      });
    }
    // Tangled roots hanging from the ceiling.
    return box(o, X - 2, Y, X + 18, Y + 16, b => {
      const n = 3 + Math.floor(pick * 3);
      for (let k = 0; k < n; k++) {
        let x = X + 2 + Math.floor(hash2(o.x, k, 2) * 12);
        const len = 5 + Math.floor(hash2(o.y, k, 3) * 10);
        for (let y = Y; y < Y + len; y++) {
          b.set(x, y, k & 1 ? 0x3a2416 : 0x2a1a10);
          if (y === Y + len - 1) b.set(x, y, 0x5a3a24);
          if (hash2(x, y, 4) > 0.65) x += hash2(y, x, 5) > 0.5 ? 1 : -1;
        }
      }
    });
  }
  if (p.under === 'crystal') {
    if (v === 0) {
      const cx = X + 8, violet = pick > 0.6;
      const RAMP: RGB[] = violet ? [0x2a1450, 0x4a2a8a, 0x7a4fd0, 0x9d7bff, 0xc9b4ff, 0xf0e8ff] : [0x0c3050, 0x1a5684, 0x2f86bf, 0x5fc3f0, 0x9fe3ff, 0xe8faff];
      return box(o, X, Y, X + 16, Y + 16, b => {
        for (let k = 0; k < 3; k++) {
          const ox = cx - 4 + k * 4, h = 4 + Math.floor(hash2(o.x, k, 6) * 8);
          for (let y = 0; y < h; y++) {
            const w = y > h - 3 ? 0 : 1;
            for (let x = -w; x <= w; x++) b.set(ox + x, Y + y, ramp(RAMP, x < 0 ? 0.85 : x === 0 ? 0.95 : 0.4 - y / 30, ox + x, Y + y, 0.5));
          }
          b.set(ox, Y + h, 0xffffff);
        }
      }, [], [{ x: cx, y: Y + 6, r: 24, c: violet ? 0x9d7bff : 0x5fd8ff, a: 0.4, kind: 'pulse' }]);
    }
    return box(o, X, Y, X + 16, Y + 16, b => {
      for (let k = 0; k < 4; k++) {
        const x = X + 1 + Math.floor(hash2(o.x, k, 7) * 14), len = 3 + Math.floor(hash2(o.y, k, 8) * 9);
        for (let y = 0; y < len; y++) { b.set(x, Y + y, mix(0x9fe3ff, 0x2f86bf, y / len)); if (y < len / 2) b.set(x + 1, Y + y, 0x1f5f95); }
        b.set(x, Y + len, 0xffffff);
      }
    });
  }
  // Dungeon.
  if (v === 1 && pick < 0.35) {
    const cx = X + 8;
    return box(o, X, Y, X + 16, Y + 16, b => {
      b.rect(cx - 1, Y + 9, 3, 5, IRON[2]); b.set(cx, Y + 10, IRON[4]); b.line(cx, Y + 11, cx - 3, Y + 6, IRON[3]); b.rect(cx - 5, Y + 5, 5, 2, IRON[3]); b.rect(cx - 4, Y + 3, 3, 2, BARK[2]);
    }, [{ kind: 'flame', x: cx - 3, y: Y + 3, phase: o.x * 7 }], [{ x: cx - 3, y: Y + 1, r: 30, c: 0xff8a2a, a: 0.5, kind: 'flicker' }]);
  }
  if (v === 1) {
    // Cell bars on the back wall.
    return box(o, X, Y, X + 16, Y + 16, b => {
      b.rect(X, Y + 1, 16, 2, IRON[2]); b.rect(X, Y + 1, 16, 1, IRON[3]);
      for (let x = X + 2; x < X + 16; x += 4) for (let y = Y + 3; y < Y + 16; y++) { b.set(x, y, IRON[3]); b.set(x + 1, y, IRON[1]); }
    });
  }
  // Chains with a shackle.
  return box(o, X, Y, X + 16, Y + 18, b => {
    for (let k = 0; k < 2; k++) {
      const x = X + 4 + k * 7, len = 6 + Math.floor(hash2(o.x, k, 9) * 8);
      for (let y = Y; y < Y + len; y++) { if (y & 1) { b.set(x, y, IRON[4]); } else { b.set(x - 1, y, IRON[3]); b.set(x + 1, y, IRON[2]); } }
      if (k === 0) { b.set(x - 1, Y + len, IRON[3]); b.set(x + 1, Y + len, IRON[3]); b.set(x - 1, Y + len + 1, IRON[3]); b.set(x + 1, Y + len + 1, IRON[2]); b.set(x, Y + len + 2, IRON[2]); }
    }
  });
}

/** Turn scene objects into placed, paintable decor (play depth only). */
export function placeDecor(objs: SceneObj[], levelId: string): Placed[] {
  const out: Placed[] = [];
  // Painter's order: hall, windows, trees (behind cottages), then everything else as listed.
  const order = (k: string) => (k === 'hall' ? 0 : k === 'window' ? 1 : k === 'tree' ? 2 : 3);
  for (const o of [...objs].sort((a, b) => order(a.kind) - order(b.kind))) {
    switch (o.kind) {
      case 'tree': out.push(pine(o)); break;
      case 'house': out.push(house(o)); break;
      case 'lamp': out.push(lamp(o)); break;
      case 'fence': out.push(fence(o)); break;
      case 'stalactite': out.push(stalactite(o)); break;
      case 'fall': out.push(frozenFall(o)); break;
      case 'crystal': out.push(crystal(o)); break;
      case 'mushroom': out.push(mushroom(o)); break;
      case 'rack': out.push(rack(o)); break;
      case 'hall': out.push(hall(o)); break;
      case 'window': out.push(window_(o)); break;
      case 'banner': out.push(banner(o)); break;
      case 'torch': out.push(torch(o)); break;
      case 'chandelier': out.push(chandelier(o)); break;
      case 'under': out.push(under(o, levelId)); break;
    }
  }
  return out;
}

export { BAUBLES };
