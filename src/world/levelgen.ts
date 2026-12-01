// @ts-nocheck -- kept identical to the design canvas generator; typed wrapper is generateLevel().
// Level layout generator, ported 1:1 from the design canvas (LevelMap component),
// so the game plays the same maps the design shows. Each level is a 96 x 26 grid
// of tile characters (see world/tiles.ts for the legend) plus a decor layer.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Decor = [string, number] | null;
export const W = 96, H = 26;
const CH = 3;
export const BASE: any = {
 '1': [['#',0,12,96,2],['=',0,14,96,12]],
 '2': [['=',0,0,96,1],['~',0,12,96,1],['#',0,13,96,1],['=',0,14,96,12]],
 '3': [['#',0,12,96,2],['=',0,14,96,12]]
};
export const MAZE: any = {
 '1': { seed: 1207, loops: 5, ice: false, shafts: [10, 11, 46, 86],
   gates: [['C',8,0],['C',15,2],['C',3,1],['Y',18,0]],
   items: [['K',2,2],['A',11,1,0],['+',10,1],['Q',4,1],['n',13,0],['Q',20,2],['G',9,2],['G',16,1],['?',13,2],['u',5,0],['u',12,1],['u',18,2],['k',7,1],['^',10,0,0],['^',14,1,0],['^',4,2,0],['*',1,2],['*',6,2],['*',11,0],['*',19,1],['*',20,2],['u',-1,0,0],['u',-1,0,1],['Z',-1,0,2]] },
 '2': { seed: 2214, loops: 5, ice: true, shafts: [13, 14, 62, 86],
   gates: [['I',4,0],['I',10,1],['D',17,1],['I',7,2],['D',20,1]],
   items: [['Q',2,0],['A',11,0,0],['p',6,1,0],['n',8,1],['Q',17,2],['G',6,2],['G',12,0],['G',18,2],['?',15,1],['u',3,1],['u',9,2],['q',14,2],['v',8,0,0],['v',11,2,0],['v',16,0,0],['*',2,2],['*',13,1],['*',19,0],['*',5,1],['D',-1,1,0],['Z',-1,1,2]] },
 '3': { seed: 3391, loops: 6, ice: false, shafts: [21, 22, 42, 86],
   gates: [['!',11,1],['!',16,0],['C',6,2],['Y',19,1],['!',20,1]],
   items: [['Q',3,0],['A',11,2,0],['%',15,1],['n',10,2],['Q',19,0],['K',13,2],['G',8,1],['G',15,2],['?',17,2],['i',5,1],['i',12,0],['i',18,1],['e',9,0,0],['e',14,1,0],['^',3,2,0],['^',10,2,0],['*',2,1],['*',7,0],['*',16,2],['*',19,2],['Z',-1,1,2]] }
};
export const OPS: any = {
 '1': [
  ['C',10,12,2,2],['.',10,14,2,1],['L',46,12,1,5],['L',86,12,1,5],
  ['=',22,8,9,4],['L',21,8,1,4],['.',23,11,7,1],['C',22,11],['C',30,11],
  ['=',36,8,5,4],['.',37,9,3,3],['C',36,11],['C',40,11],['G',38,11],['-',34,9,2,1],
  ['.',50,12,6,1],['^',50,13,6,1],['c',51,9,2,1],['c',54,9,2,1],['r',68,11],['e',76,10,1,2],
  ['L',18,6,1,6],['-',17,6,10,1],['-',29,4,7,1],['s',32,3],['G',34,3],['G',24,5],['o',41,1],['m',38,3,3,1],['m',44,5,3,1],['w',48,0,2,8],
  ['c',50,4,4,1],['S',54,4,8,1],['G',58,3],['-',62,5,10,1],['?',66,4],['T',60,11],['c',74,6,3,1],['-',77,6,3,1],['-',85,5,6,1],['C',86,3,4,2],['Z',85,4],
  ['P',2,11],['1',4,11],['H',7,11],['u',14,11],['k',26,7],['$',33,11],['2',44,11],['s',58,11],['u',72,11],['G',64,11],
  ['*',12,11],['*',30,3],['*',64,4],['*',68,4],['*',48,2],
  ['Q',26,5],['n',20,11],['n',49,11],['Q',79,5],['A',17,11],['A',29,3],['A',80,11],['p',48,11],['U',50,12,6,1],['+',30,3],['+',38,9],['+',70,4],['p',61,11],['U',62,6,1,4],['T',82,11],['M',88,10,2,2],['X',94,11]
 ],
 '2': [
  ['I',13,12,2,2],['.',13,14,2,1],['L',62,12,1,5],['L',86,12,1,5],
  ['~',6,6,22,1],['L',7,6,1,6],['b',20,4],['G',18,5],['m',29,5,3,1],['~',35,4,15,1],['G',46,3],['?',50,3],['b',44,2],
  ['c',51,5,4,1],['~',56,6,18,1],['G',64,5],['b',66,4],['c',76,7,3,1],['-',79,7,3,1],['I',86,1,5,2],['Z',85,2],
  ['v',12,1],['v',16,1],['v',24,1],['v',38,1],['v',42,1],['v',60,1],['v',68,1],['w',34,2,1,10],
  ['P',2,11],['1',4,11],['F',8,11],['s',22,11],['?',24,11],['$',28,11],['.',30,12,4,2],['^',30,13,4,1],
  ['T',37,11],['I',40,9,1,3],['G',44,11],['2',46,11],['q',40,8],['y',54,11],['s',66,11],['r',72,11],
  ['Q',27,5],['n',6,5],['n',73,11],['Q',81,6],['A',26,11],['A',35,3],['A',82,11],['p',78,11],['W',26,18,22,5],['p',49,11],['U',50,10],['U',51,9,1,2],['U',52,8,1,3],['M',88,10,2,2],['X',94,11]
 ],
 '3': [
  ['C',21,12,2,2],['.',21,14,2,1],['L',42,12,1,5],['L',86,12,1,5],
  ['L',13,5,1,7],['=',14,5,27,1],['=',46,5,16,1],['c',62,5,4,1],['=',66,5,5,1],['m',41,4,3,1],['o',43,1],['i',24,4],['G',30,4],['?',50,4],['f',58,4],['e',20,4],['e',54,4],
  ['=',71,1,8,1],['=',71,5,8,1],['=',78,2,1,3],['!',71,2,1,3],['G',75,4],['*',73,4],['*',76,4],['S',79,5,6,1],
  ['=',86,3,5,1],['Z',88,2],['-',90,6,3,1],['w',44,6,1,6],
  ['=',26,6,4,6],['C',26,11,4,1],['P',2,11],['1',4,11],['J',8,11],['f',18,11],['f',36,11],['e',23,10,1,2],
  ['^',46,11,11,1],['m',47,9,2,1],['c',51,9,2,1],['m',54,8,2,1],['G',49,7],['b',52,6],
  ['$',63,11],['2',62,11],['G',58,11],['?',70,11],['r',78,11],
  ['Q',15,4],['n',10,11],['n',64,4],['Q',37,4],['A',11,11],['A',47,4],['A',79,11],['%',34,4],['%',67,11],['p',69,4],['.',80,12,4,2],['W',80,13,4,1],['U',80,12,4,1],['R',84,7,1,5],['p',76,11],['-',82,8,4,1],['B',88,10,2,2],['@',94,11]
 ]
};
export const THEME: any = {
 '1': { sky: '#1d2550', under: '#1a1420', dirt: '#6b4a3a', stone: '#8a8fb0', deep: '#3d2a24' },
 '2': { sky: '#0f2a3a', under: '#0a1820', dirt: '#3f5668', stone: '#577388', deep: '#22394a' },
 '3': { sky: '#24142e', under: '#140b1a', dirt: '#4a3f5c', stone: '#6d6385', deep: '#2e2538' }
};
export const COL: any = { '~':'#9fe3ff', I:'#5fc3f0', C:'#e2445a', '^':'#cfe9ff', '-':'#b07a48', L:'#2fa84f', T:'#ff8a1f', D:'#9a9a9a', S:'rgba(255,255,255,0.35)', '!':'#ff6a00', o:'#ffd447', M:'#c43cff', B:'#c43cff', m:'#ff5a6e', c:'#d9a066', w:'rgba(160,220,255,0.28)', Y:'#b07800', e:'#b6ff3b', U:'rgba(0,229,192,0.4)', W:'rgba(60,140,255,0.6)', R:'#8a5a35' };
export const DOT: any = { G:'#ffd447', '*':'#ff9cf0', '?':'#4fa3ff', P:'#4ee07a', X:'#ffffff', '$':'#ff5fbf', '1':'#4ee07a', '2':'#4ee07a', s:'#ff3b3b', k:'#ff3b3b', u:'#ff4fd8', b:'#ff3b3b', q:'#c9b4ff', i:'#ff3b3b', f:'#c04ad8', y:'#ff3b3b', '@':'#e23a4e', H:'#ffffff', F:'#ffffff', J:'#ffffff', Z:'#ffe14a', v:'#ffffff', r:'#cfd8ff', K:'#ffb000', Q:'#e0a030', n:'#c8a070', p:'#00e5c0', '+':'#fff6a0', '%':'#a6f0ff', A:'#ff8fa0' };
export function rng(a: number) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function fill(g: string[][], o: any[]) {
  const w = o[3] || 1, h = o[4] || 1;
  for (let j = o[2]; j < o[2] + h; j++) for (let i = o[1]; i < o[1] + w; i++) if (j >= 0 && j < H && i >= 0 && i < W) g[j][i] = o[0];
}
function carveMaze(g: string[][], spec: any, variant: number) {
  const R = rng(spec.seed + variant * 977);
  const cols = []; let x = 5;
  while (true) { const w = 2 + Math.floor(R() * 4); if (x + w > 91) break; cols.push([x, w]); x += w + 1; }
  cols[cols.length - 1][1] = 91 - cols[cols.length - 1][0];
  const CW = cols.length;
  const east = [], south = [], seen = [], crawl = [];
  for (let y = 0; y < CH; y++) { east.push(new Array(CW).fill(false)); south.push(new Array(CW).fill(false)); seen.push(new Array(CW).fill(false)); crawl.push(new Array(CW).fill(false).map(() => R() < 0.18)); }
  const start = [Math.floor(R() * CW), Math.floor(R() * CH)];
  const stack = [start]; seen[start[1]][start[0]] = true;
  while (stack.length) {
    const cur = R() < 0.25 ? stack[Math.floor(R() * stack.length)] : stack[stack.length - 1];
    const x0 = cur[0], y0 = cur[1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => [x0 + d[0], y0 + d[1]]).filter(p => p[0] >= 0 && p[0] < CW && p[1] >= 0 && p[1] < CH && !seen[p[1]][p[0]]);
    if (!nb.length) { stack.splice(stack.indexOf(cur), 1); continue; }
    const wt = nb.concat(nb.filter(p => p[1] === y0), nb.filter(p => p[1] === y0)); const n = wt[Math.floor(R() * wt.length)];
    if (n[0] !== x0) east[y0][Math.min(x0, n[0])] = true; else south[Math.min(y0, n[1])][x0] = true;
    seen[n[1]][n[0]] = true; stack.push(n);
  }
  for (let k = 0; k < spec.loops; k++) east[Math.floor(R() * CH)][Math.floor(R() * (CW - 1))] = true;
  const r0 = cy => 15 + cy * 3, X = cx => cols[cx][0], Wd = cx => cols[cx][1];
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
    fill(g, ['.', X(cx), r0(cy), Wd(cx), 2]);
    if (crawl[cy][cx] && Wd(cx) > 2) fill(g, ['=', X(cx) + 1, r0(cy), Wd(cx) - 2, 1]);
    // Floor bump; never under a crawlspace ceiling, which would wall the cell off (same RNG draws either way).
    if (Wd(cx) > 3 && R() < 0.3) { const bx = X(cx) + 1 + Math.floor(R() * (Wd(cx) - 2)); if (!crawl[cy][cx]) fill(g, ['=', bx, r0(cy) + 1]); }
    if (spec.ice) fill(g, ['~', X(cx), r0(cy) + 2, Wd(cx), 1]);
    if (east[cy][cx] && cx < CW - 1) { if (R() < 0.2) fill(g, ['.', X(cx) + Wd(cx), r0(cy) + 1]); else fill(g, ['.', X(cx) + Wd(cx), r0(cy), 1, 2]); }
  }
  for (let cy = 0; cy < CH - 1; cy++) for (let cx = 0; cx < CW; cx++) {
    if (south[cy][cx]) {
      const lx = X(cx) + Math.floor(R() * Wd(cx));
      if (R() < 0.2) fill(g, ['.', X(cx), r0(cy) + 2, Wd(cx), 1]);
      fill(g, ['L', lx, r0(cy), 1, 5]);
    } else if (R() < 0.12) {
      fill(g, ['.', X(cx) + Math.floor(R() * Wd(cx)), r0(cy) + 2]);
    }
  }
  const map = cx => cx < 0 ? CW + cx : Math.min(CW - 1, Math.round(cx * (CW - 1) / 21));
  spec.gates.forEach(gt => {
    let c = map(gt[1]); while (c < CW - 1 && east[gt[2]][c]) c++;
    if (c < CW - 1) { east[gt[2]][c] = true; fill(g, [gt[0], X(c) + Wd(c), r0(gt[2]), 1, 2]); }
  });
  // Items stand on the floor: if a drop-hole opened under one, close that tile.
  spec.items.forEach(it => { const c = map(it[1]); const dx = Math.min(Wd(c) - 1, it[3] === undefined ? 1 : it[3]); g[r0(it[2]) + 1][X(c) + dx] = it[0]; if (g[r0(it[2]) + 2][X(c) + dx] === '.') g[r0(it[2]) + 2][X(c) + dx] = '='; });
  (spec.shafts || []).forEach(sx => { for (let y = 14; y <= 16; y++) if (g[y][sx] === '=') g[y][sx] = '.'; });
}

export const SCENE: any = {
 '1': { far: '#2a3468', mountains: [[10, 9, 6], [38, 11, 7], [70, 12, 8]], trees: [[1, 11, 4], [15, 11, 5], [34, 7, 3], [43, 11, 4], [48, 11, 3], [57, 11, 3], [61, 11, 5], [78, 11, 4], [91, 11, 3]],
   houses: [[0, 11, 6, 3], [66, 11, 6, 3]], lamps: [[9, 11], [41, 11], [74, 11]], fence: [[12, 11, 6]], aurora: true, under: ['#5a3a28', '#d9d2c0'] },
 '2': { far: '#163a4e', stalactites: [[3, 2], [9, 1], [14, 3], [21, 2], [27, 1], [33, 2], [40, 3], [47, 1], [53, 2], [58, 3], [64, 1], [71, 2], [77, 3], [82, 1], [92, 2]],
   falls: [[52, 1, 11]], crystals: [[11, 11], [19, 11], [35, 11], [49, 11], [58, 11], [69, 11], [83, 11]], racks: [[74, 8, 4]], mushrooms: [[5, 11], [26, 11], [60, 11]], under: ['#7fe6ff', '#9d7bff'] },
 '3': { far: '#2c1d38', towers: [[3, 4], [18, 3], [35, 4], [56, 3], [92, 5]], hall: [6, 11, 80], windows: [9, 17, 31, 39, 47, 55, 67, 75], banners: [12, 24, 35, 43, 51, 60, 72], torches: [7, 20, 33, 41, 58, 66, 79], chandelier: 88, belltower: [86, 3, 5], under: ['#6d6385', '#ff8a1f'] }
};
function paintScene(D: Decor[][], g: string[][], lv: string, R: () => number) {
  const sc = SCENE[lv]; if (!sc) return;
  const put = (x: number, y: number, c: string, sp?: number) => { if (x >= 0 && x < W && y >= 0 && y < H && !D[y][x]) D[y][x] = [c, sp || 0]; };
  for (let k = 0; k < 40; k++) { const x = Math.floor(R() * W), y = Math.floor(R() * 5) + (lv === '2' ? 1 : 0); put(x, y, lv === '2' ? '#7fe6ff' : '#f4f8ff', -4); }
  if (sc.aurora) for (let x = 0; x < W; x++) put(x, 1 + Math.round(Math.sin(x / 7)), 'rgba(80,230,170,0.25)');
  (sc.fence || []).forEach(f => { for (let i = 0; i < f[2]; i++) put(f[0] + i, f[1], i % 2 ? '#f4f8ff' : '#e2445a', -3); });
  (sc.lamps || []).forEach(l => { put(l[0], l[1] - 2, '#ffd447', -2); put(l[0], l[1] - 1, '#4a4a5a', -4); put(l[0], l[1], '#4a4a5a', -4); });
  (sc.houses || []).forEach(h => {
    const [x, b, w, hh] = h;
    for (let j = 0; j < 2; j++) for (let i = j; i < w - j; i++) put(x + i, b - hh - j, j ? '#f4f8ff' : '#b8364a');
    for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) put(x + i, b - j, (j === 1 && (i === 1 || i === w - 2)) ? '#ffd447' : (j === 0 && i === Math.floor(w / 2)) ? '#5a3620' : '#c0784a');
  });
  (sc.trees || []).forEach(t => {
    const [x, b, h] = t; put(x, b, '#5a3620');
    for (let j = 1; j <= h; j++) { const half = Math.floor((h - j + 1) / 2); for (let i = -half; i <= half; i++) put(x + i, b - j, j === h ? '#d8e6ff' : (i === -half && j % 2 ? '#d8e6ff' : '#1f6b45')); }
  });
  (sc.mountains || []).forEach(m => { const [cx, hw, h] = m; for (let j = 0; j < h; j++) { const half = Math.round(hw * (j + 1) / h); for (let i = -half; i <= half; i++) put(cx + i, 11 - h + 1 + j, j === 0 ? '#c9d6f5' : sc.far); } });
  (sc.stalactites || []).forEach(st => { for (let j = 0; j < st[1]; j++) put(st[0], 1 + j, '#577388', j === st[1] - 1 ? -3 : 0); });
  (sc.falls || []).forEach(f => { for (let j = f[1]; j <= f[2]; j++) { put(f[0], j, 'rgba(190,240,255,0.45)'); put(f[0] + 1, j, 'rgba(190,240,255,0.3)'); } });
  (sc.crystals || []).forEach(c => { put(c[0], c[1], '#7fe6ff', -2); put(c[0] + 1, c[1], '#3a8fd0', -3); put(c[0], c[1] - 1, '#bff4ff', -4); });
  (sc.mushrooms || []).forEach(m => { put(m[0], m[1], '#9d7bff', -3); });
  (sc.racks || []).forEach(r => { for (let i = 0; i < r[2]; i++) for (let j = 0; j < 4; j++) put(r[0] + i, r[1] + j, (j + i) % 3 === 0 ? '#4ee07a' : '#3a3f52', (j + i) % 3 === 0 ? -4 : 0); });
  if (sc.hall) for (let x = sc.hall[0]; x < sc.hall[0] + sc.hall[2]; x++) for (let y = 6; y <= sc.hall[1]; y++) put(x, y, '#2f2540');
  (sc.towers || []).forEach(t => { for (let y = 4 - t[1] + 1; y <= 4; y++) { put(t[0], y, sc.far); put(t[0] + 1, y, sc.far); } put(t[0], 4 - t[1], '#d8283c', -3); });
  (sc.windows || []).forEach(x => { put(x, 7, '#5fc3f0'); put(x, 8, '#c9a8ff'); });
  (sc.banners || []).forEach(x => { for (let j = 6; j <= 8; j++) put(x, j, '#a8243a'); });
  (sc.torches || []).forEach(x => { put(x, 9, '#ff8a1f', -3); });
  if (sc.chandelier) { put(sc.chandelier, 6, '#ffd447', -2); put(sc.chandelier + 1, 6, '#ffd447', -2); put(sc.chandelier, 5, '#6d6385', -4); }
  for (let y = 15; y < 24; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && g[y - 1][x] === '=' && R() < 0.18) put(x, y, sc.under[R() < 0.6 ? 0 : 1], -3);
}

export interface GeneratedLevel {
  id: string;
  grid: string[][];
  decor: Decor[][];
  theme: { sky: string; under: string; dirt: string; stone: string; deep: string };
}

/** Build the tile grid for a level. `variant` rerolls the underground maze. */
export function generateLevel(lv: string, variant = 0): GeneratedLevel {
  const g: string[][] = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill('.'));
  (BASE[lv] || BASE['1']).forEach((o: any[]) => fill(g, o));
  carveMaze(g, MAZE[lv] || MAZE['1'], variant);
  (OPS[lv] || OPS['1']).forEach((o: any[]) => {
    if (o[0] === 'W' && o[2] >= 14) {
      for (let j = o[2]; j < o[2] + o[4]; j++) for (let i = o[1]; i < o[1] + o[3]; i++) if (g[j][i] === '.') g[j][i] = 'W';
    } else fill(g, o);
  });
  const D: Decor[][] = [];
  for (let y = 0; y < H; y++) D.push(new Array(W).fill(null));
  paintScene(D, g, lv, rng(99 + lv.charCodeAt(0)));
  return { id: lv, grid: g, decor: D, theme: THEME[lv] || THEME['1'] };
}
