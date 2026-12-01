// @ts-nocheck -- kept identical to the design canvas generator; typed wrapper is generateLevel().
// Level layout generator, ported 1:1 from the design canvas (LevelMap component),
// so the game plays the same maps the design shows. Each level is a 96 x 26 grid
// of tile characters (see world/tiles.ts for the legend) plus a decor layer.
/* eslint-disable @typescript-eslint/no-explicit-any */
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
  ['=',36,8,5,4],['.',37,9,3,3],['C',36,11],['G',38,11],
  ['.',50,12,6,1],['^',50,13,6,1],['c',51,9,2,1],['c',54,9,2,1],['r',68,11],['e',76,10,1,2],
  ['L',18,6,1,6],['-',17,6,10,1],['-',29,4,7,1],['s',32,3],['G',34,3],['G',24,5],['o',41,1],['m',38,3,3,1],['m',44,5,3,1],['w',48,0,2,8],
  ['c',50,4,4,1],['S',54,4,8,1],['G',58,3],['-',62,5,10,1],['?',66,4],['T',60,11],['c',74,6,3,1],['-',77,6,3,1],['-',85,5,6,1],['C',86,3,4,2],['Z',85,4],
  ['P',2,11],['1',4,11],['H',7,11],['u',14,11],['k',26,7],['$',33,11],['2',44,11],['s',58,11],['u',72,11],['G',64,11],
  ['*',12,11],['*',30,3],['*',64,4],['*',68,4],['*',48,2],
  ['Q',0,5],['n',20,11],['n',53,11],['Q',80,5],['A',17,11],['A',29,3],['A',80,11],['p',48,11],['U',50,12,6,1],['+',30,3],['+',38,9],['+',70,4],['p',61,10],['U',62,6,1,4],['T',82,11],['M',88,10,2,2],['X',94,11]
 ],
 '2': [
  ['I',13,12,2,2],['.',13,14,2,1],['L',62,12,1,5],['L',86,12,1,5],
  ['L',7,6,1,6],['~',6,6,22,1],['b',20,4],['G',18,5],['m',29,5,3,1],['~',34,4,16,1],['G',46,3],['?',50,3],['b',44,2],
  ['c',51,5,4,1],['~',56,6,18,1],['G',64,5],['b',66,4],['c',76,7,3,1],['-',79,7,3,1],['I',86,1,5,2],['Z',85,2],
  ['v',12,1],['v',16,1],['v',24,1],['v',38,1],['v',42,1],['v',60,1],['v',68,1],['w',34,5,1,7],
  ['P',2,11],['1',4,11],['F',8,11],['s',22,11],['?',24,11],['$',28,11],['.',30,12,4,2],['^',30,13,4,1],
  ['T',37,11],['I',40,9,1,3],['G',44,11],['2',46,11],['q',40,8],['y',54,11],['s',66,11],['r',72,11],
  ['Q',27,5],['n',5,5],['n',73,11],['Q',90,5],['A',26,11],['A',35,3],['A',82,11],['p',78,11],['W',26,18,22,5],['p',49,11],['U',50,10],['U',51,9,1,2],['U',52,8,1,3],['M',88,10,2,2],['X',94,11]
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
    if (Wd(cx) > 3 && R() < 0.3) fill(g, ['=', X(cx) + 1 + Math.floor(R() * (Wd(cx) - 2)), r0(cy) + 1]);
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
  spec.items.forEach(it => { const c = map(it[1]); const dx = Math.min(Wd(c) - 1, it[3] === undefined ? 1 : it[3]); g[r0(it[2]) + 1][X(c) + dx] = it[0]; });
  (spec.shafts || []).forEach(sx => { for (let y = 14; y <= 16; y++) if (g[y][sx] === '=') g[y][sx] = '.'; });
}

export const SCENE: any = {
 '1': { far: '#2a3468', mountains: [[10, 9, 6], [38, 11, 7], [70, 12, 8]], trees: [[1, 11, 4], [15, 11, 5], [34, 7, 3], [43, 11, 4], [48, 11, 3], [57, 11, 3], [61, 11, 5], [78, 11, 4], [91, 11, 3]],
   houses: [[0, 11, 6, 3], [66, 11, 6, 3]], lamps: [[9, 11], [41, 11], [74, 11]], fence: [[12, 11, 6]], aurora: true, under: ['#5a3a28', '#d9d2c0'] },
 '2': { far: '#163a4e', stalactites: [[3, 2], [9, 1], [14, 3], [21, 2], [27, 1], [33, 2], [40, 3], [47, 1], [53, 2], [58, 3], [64, 1], [71, 2], [77, 3], [82, 1], [92, 2]],
   falls: [[52, 1, 11]], crystals: [[11, 11], [19, 11], [35, 11], [49, 11], [58, 11], [69, 11], [83, 11]], racks: [[74, 8, 4]], mushrooms: [[5, 11], [26, 11], [60, 11]], under: ['#7fe6ff', '#9d7bff'] },
 '3': { far: '#2c1d38', towers: [[3, 4], [18, 3], [35, 4], [56, 3], [92, 5]], hall: [6, 11, 80], windows: [9, 17, 31, 39, 47, 55, 67, 75], banners: [12, 24, 35, 43, 51, 60, 72], torches: [7, 20, 33, 41, 58, 66, 79], chandelier: 88, under: ['#6d6385', '#ff8a1f'] }
};
/** A piece of scenery in tile units; drawn by src/art/decor.ts (play depth) or src/art/background.ts (far/mid). */
export interface SceneObj { kind: string; x: number; y: number; w?: number; h?: number; v?: number }
export interface Scene { objs: SceneObj[]; stars: [number, number][]; aurora: boolean; far: string }
// Turns SCENE into explicit objects at the same tile positions the design canvas uses.
// The random draws (stars, underground decor) follow the same sequence as the canvas.
function paintScene(g: string[][], lv: string, R: () => number): Scene {
  const sc = SCENE[lv]; const objs: SceneObj[] = []; const stars: [number, number][] = [];
  if (!sc) return { objs, stars, aurora: false, far: '#000000' };
  const add = (kind: string, x: number, y: number, o: Partial<SceneObj> = {}) => objs.push({ kind, x, y, ...o });
  for (let k = 0; k < 40; k++) { const x = Math.floor(R() * W), y = Math.floor(R() * 5) + (lv === '2' ? 1 : 0); stars.push([x, y]); }
  (sc.mountains || []).forEach(m => add('mountain', m[0], 11, { w: m[1], h: m[2] }));
  (sc.towers || []).forEach((t, i) => add('tower', t[0], 4, { h: t[1], v: i }));
  if (sc.hall) add('hall', sc.hall[0], sc.hall[1], { w: sc.hall[2] });
  (sc.windows || []).forEach(x => add('window', x, 7));
  (sc.banners || []).forEach(x => add('banner', x, 6));
  (sc.torches || []).forEach(x => add('torch', x, 9));
  if (sc.chandelier) add('chandelier', sc.chandelier, 5);
  (sc.houses || []).forEach((h, i) => add('house', h[0], h[1], { w: h[2], h: h[3], v: i }));
  (sc.trees || []).forEach(t => add('tree', t[0], t[1], { h: t[2] }));
  (sc.fence || []).forEach(f => add('fence', f[0], f[1], { w: f[2] }));
  (sc.lamps || []).forEach(l => add('lamp', l[0], l[1]));
  (sc.stalactites || []).forEach(st => add('stalactite', st[0], 1, { h: st[1] }));
  (sc.falls || []).forEach(f => add('fall', f[0], f[1], { h: f[2] - f[1] + 1 }));
  (sc.racks || []).forEach(r => add('rack', r[0], r[1], { w: r[2], h: 4 }));
  (sc.crystals || []).forEach(c => add('crystal', c[0], c[1]));
  (sc.mushrooms || []).forEach(m => add('mushroom', m[0], m[1]));
  const taken = new Set<string>();
  for (let y = 15; y < 24; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && g[y - 1][x] === '=' && R() < 0.18) {
    const v = R() < 0.6 ? 0 : 1;
    if (taken.has(x + ',' + y)) continue; taken.add(x + ',' + y);
    add('under', x, y, { v });
  }
  return { objs, stars, aurora: !!sc.aurora, far: sc.far };
}

export interface GeneratedLevel {
  id: string;
  grid: string[][];
  scene: Scene;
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
  const scene = paintScene(g, lv, rng(99 + lv.charCodeAt(0)));
  return { id: lv, grid: g, scene, theme: THEME[lv] || THEME['1'] };
}
