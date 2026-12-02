// Pixel sprites, ported from the design canvas (Sprite component).
// Each sprite is rows of palette characters; '.' is transparent.
export const PAL: Record<string, string> ={k:'#1a1220',w:'#f4f8ff',W:'#bcd0e8',r:'#d8283c',R:'#8e1328',g:'#2fa84f',G:'#1b6b38',s:'#f2c29a',S:'#c98e6a',y:'#ffd447',Y:'#c9922a',b:'#a0683c',B:'#5a3620',o:'#ff8a1f',c:'#7fd3ff',C:'#3a8fd0',p:'#7a4fa8',P:'#4a2a6e',n:'#3b3b4a',N:'#8a8aa3',e:'#ff3b3b',m:'#ff4fd8',q:'#d9c8ff',Q:'#8f7ad6',z:'#e88aa0'};
export const SPR: Record<string, string[]> = {
pip:["..........ww....",".........gww....","........ggg.....","......gggg......",".....gggggg.....","....yyyyyyyy....","....ssssssss....","...sskssksss....","....sszsszss....",".....sssRss.....","....gggggggg....","...sgGgyyGgs....","....BBByyBBB....","....gggggggg....","....rr...rr.....","...kkk...kkk...."],
snowman:[".....kkkkk......",".....kkkkk......","....kkkkkkk.....","....wkwwwkww....","....wewwwew.....","....wwwwwwooo...","....wkkkkkw.....",".....wwwww......","...rrrrrrrrr....","..wwwwwwrrww....",".bwwwwkwwwwwb...","b.wwwwwwwwww.b..","..wwwwwkwwwww...","..wwwwwwwwwWW...","...wwwwwwwWW....","....WWWWWWW....."],
nutcracker:[".....kkkkkk.....",".....kkkkkk.....",".....kkyykk.....","....yyyyyyyy....",".....ssssss.....",".....skssks.....",".....ssssss.....",".....wkkkkw.....",".....wwwwww.....","...rrrrrrrrr....","..srryyyyyrrs...","..s.rrryrrr.s.N.","....rrrrrrr...N.","....CCC.CCC.....","....CC...CC.....","...kkk...kkk...."],
queen:["...y..y..y......","...yyyyyyy......","....k....k......",".....k..k.......","...gggggggg.....","..gekgggekgg....",".gmggggggggmg...","kgGgGgGgGgGgGk..",".gGgmgGgGgmgG...","ggGgGgGgGgGgGg..",".gggggggggggg...","..gmggggggmg....","...k.k.k.k.k....","..k..k.k.k..k...",".k...k...k...k..","................"],
owl:["................","...W.......W....","...WWwwwwwWW....","..WwwwwwwwwwW...","..WwyyWWWyywW...","..WykyWwWykyW...","..WwyyWoWyywW...","..WwwwwoowwwW...","..WwwkwwwkwwW...","..WwwwwkwwwwW...","...WwkwwwkwW....","...WwwwkwwwW....","....WwwwwwW.....","....yy...yy.....","..BBBBBBBBBBBB..","................"],
sign:["................","................","..bbbbbbbbbb....","..bBBBBBBBBbb...","..bBwwwwwwBbbb..","..bBBBBBBBBbb...","..bbbbbbbbbb....",".....BB.........",".....BB.........",".....BB.........",".....BB.........",".....BB.........","....WBBW........","...WWWWWW.......","................","................"],
pole:[".......y........","......yyy.......",".......y........","......rr........","......rw........","......ww........","......wr........","......rr........","......rw........","......ww........","......wr........","......rr........","......rw........","......ww........",".....kkkk.......","....kkkkkk......"],
dispenser:["..........RRRR..........",".........rrrrrr.........","........RRRRRRRR........",".......kkkkWWkkkk.......","......kkwwWWWWWWkk......","....kkWwWwWWWWWWWWkk....","....kWwwwWWWWWWWWWWk....","...kWwoowmwmoowmwCWWk...","..kkWwoommmmoommCCWWkk..","..kWWwgCCrrCCmmwCggWWk..","..kWwggCCrrCCmmCCggWWk..",".kkWwywrggmmoowmwoggWkk.",".kWWyyrrggmmoommooggWWk.",".kWwmggmmyyrrwoCCwywyWk.",".kkmmggmmyyrrooCCyyyykk.","..kWmmmmwmwmyyggCCwrWk..","..kWmmmmmmmmyyggCCrrWk..","..kkWmmwyrrwgmmwCyyWkk..","...kWmmyyrrggmmCCyyWk...","....kWWWwooowCggWWWk....","....kkWWooooCCggWWkk....","......kkWWWWWWWWkk......",".....RRRRRRRRRRRRRR.....",".....rrrrrrrrrrrrrr.....",".....Rrrrrrrrrrrrrr.....",".....RrrrNNNNNwrrrr.....","....RrrrrNNnnNNrrrrr....","....RrrrrNNnnNNrrrrr....","...RrrrrrNNNNNNrrrrrr...","...Rrrrrrrrrrrrrrrrrr...","...Rrrrrrrkmmkrrrrrrr...","...Rrrrrrrkkkkrrrrrrr...","..Rrrrrrrrrrrrrrrrrrrr..","...RRRRRRRRRRRRRRRRRR...","....kk............kk....","....kk............kk...."],
mailbox:["................","....rrrrrr......","...rrrrrrrr.....","...rkkkkkkr.....","...rrrrrrrr..y..","...rrrwrrrr.yy..","...rrrrrrrr..y..","...rrrrrrrr..k..","...rrrrrrrr..k..","......BB........","......BB........","......BB........","......BB........","....WWWWWW......","...WWWWWWWW.....","................"],
bug:["................","................","................","................","................","....k....k......",".....k..k.......","....gggggg......","...gekggekg.....","..gmggggggmg....",".kgGgGgGgGgk....","..gGgmgGgGg.....","..gggggggggg....","...k.k..k.k.....","..k..k..k..k....","................"],
bat:["................","................","................","................","b..............b","bb............bb","bbb..bbbbbb..bbb","bbbbbbebbebbbbbb",".bbbbbbbbbbbbbb.","..bbbbwwwwbbbb..","......bbbb......","................"],
yeti:["....wwwwwww.....","...wwwwwwwww....","..wwWccccccWw...","..wwceccccecw...","..wwccccccccw...","..wwckwwwwkcw...","..wwwckkkkcww...",".wwwwwwwwwwwww..","wwwwWwwwwwwWwww.","wwc.wwwwwwww.cww","wc..wwwwwwww..cw","....wwwwwwww....","....wwwWWwww....","....www..www....","...cwww..wwwc...","...ccc....ccc..."],
ghost:["................","....QQQQQQ......","...QqqqqqqQ.....","..QqqkqqkqqQ....","..QqqkqqkqqQ....","..QqqqqqqqqQ....","..QqqqkkqqqQ....","..QqqqqqqqqQ....","..QqqqqqqqqQ....","..QqQqqQqqQQ....","..Q.Q.QQ.Q.Q....","................"],
imp:["................","................","................","................","...k........k...","...kk......kk...","....kkkkkkkk....","...kknnnnnnkk...","...knonnnnonk...","...knnnnnnnnk...","...kknoooonkk...","....kkkkkkkk....","...k.kkkkkk.k...",".....kk..kk.....","....kkk..kkk....","................"],
baron:[".....kkkkkk.....",".....kkkkkk.....",".....kkkkkk.....",".....kPPPPk.....","...kkkkkkkkkk...",".....NNNNNN.....","...NNNeNNyNNN...","....NNNNNNYN....",".....NkkkkN.....",".....NNNNNN.....","...ppppwwpppp...","..pppppwwppppp..","..N.pppPPppp.N..","....ppp..ppp....","....kkk..kkk....","...kkkk..kkkk..."],
mrsclaus:["................",".....WWWWW......","....WWWWWWW.....","....WsssssW.....","....skssksW.....","....sssssss.....",".....szRzs......","....wwwwwww.....","...rrrrrrrrr....","..srrrwwwrrrs...","...rrrwwwrrr....","...rrrwwwrrr....","..rrrrwwwrrrr...","..rrrrrrrrrrr...","..wwwwwwwwwww...","....kk...kk....."],
reindeer:[".b...b..........",".bb.bb..........","..bbb...........","..bBBb..........",".bBBBBb.........",".bBkBBB.........",".BBBBBBk........","..rryr..........","..BBBBBBBBBBBb..","..BBwBBBBBBBBB..","...BBBBBBBBBBB..","...BBBBBBBBBBB..","...B.B....B.B...","...B.B....B.B...","...k.k....k.k...","................"],
ginger:["................",".....bbbbb......","....bbbbbbb.....","....bwbbbwb.....","....bbbbbbb.....","....bwwwwwb.....",".....bbbbb......","..bbbbbbbbbbb...",".bwbbbrbbbbwb...","..bb.bbbbb.bb...",".....bbrbb......",".....bbbbb......","....bbb.bbb.....","....bb...bb.....","...bwb...bwb....","...bbb...bbb...."],
hermit:["..........ww....",".........Cww....","........CCC.....","......CCCC......",".....CCCCCC.....","....wwwwwwww....","....ssssssss....","...sskssksss....","....WWWWWWWW....","....WWWWWWWW....","....WWWWWWW.....","...sCWWWWWCs....","....CWWWWWC.....","....CCCCCCC.....","....bb...bb.....","...BBB...BBB...."],
penguin:["................","................","................","......kkkk......",".....kkkkkk.....",".....kwkkwk.....",".....kkookk.....",".....kkkkkk.....","....rrrrrrrr....","...kkwwwwwwkk...","...kkwwwwwwkk...","....kwwwwwwk....","....kwwwwwwk....",".....kwwwwk.....",".....oo..oo.....","................"],
santa:["........rrw.....",".......rrrw.....",".....rrrrr......","....wwwwwww.....","....sssssss.....","....skssksS.....","...wwssszssw....","...wwwwwwwww....","....wwwwwww.....","...rrrwwwrrr....","..rrrrrwrrrrr...","..srrkkykkrrs...","...rrrrwrrrr....","...rrrr.rrrr....","...kkk...kkk....","..kkkk...kkkk..."],
tess:["................","....yyyyyy......","...yyyyyyyy.....","..kyssssssyk....","..kyskssksyk....","..k.ssssss.k....","..kk.sRRs.kk....","...k.ssss.......","....gggggg......","...gggCggggg....","..sgggCgggggs...","....gggggg......","....BBBBBB......","....gggggg......","....rr..rr......","...kkk..kkk....."],
gift:["...y...y....","....y.y.....",".rrrryrrrr..",".rrrryrrrr..",".yyyyyyyyy..",".RRRRyRRRR..",".rrrryrrrr..",".rrrryrrrr..",".rrrryrrrr..",".RRRRyRRRR.."],
hammer:["............",".rwrwrwrw...",".wrwrwrwr...",".rwrwrwrw...",".....w......",".....r......",".....w......",".....r......",".....w......",".....r......","....kkk....."],
torch:["....o.......","...ooy......","...oyo......","....y.......","..wwwww.....","..wbbbwww...","..wwwwww.w..","..wwwwwww...","..wwwww.....","............"],
boots:["............","...gg.......","...gg.......","...gg..y....","...gggggy...","..gggggggg..","..kkkkkkkk..","............"],
swatter:["..gggggg....","..gGgGgG....","..ggggggg...","..gGgGgG....","..gggggg....","....bb......","....bb......","....bb......","....bb......","....kk......"],
goggles:["............","............","kkkkkkkkkkkk","kcckkkkkcckk","kcCckkkkcCck","kcckkkkkcckk",".kk......kk.","............"],
heart:[".rr.rr.","rrwrrrr","rrrrrrr",".rrrrr.","..rrr..","...r..."],
grapple:["....yy......","...y..y.....","...y..y.....","....yy......",".....g......","....g.......","...g........","....g.......",".....g......","....g.......","...rr.......","..rrrr......"],
globe:["...wwwww....","..wcccccw...",".wcwccwccw..",".wcccwcccw..",".wccgggccw..","..wcgGgcw...","...wwwww....","..BBBBBBB...","..bbbbbbb..."],
wrench:["..NN..NN....","..NN..NN....","..NNNNNN....","...NNNN.....","....NN......","....NN......","....NN......","....NN......","....NN......","....kk......"],
shield:["..CCCCCCC...","..CwwwwwC...","..CwrrrwC...","..CwrwrwC...","..CwrrrwC...","...CwwwC....","....CwC.....",".....C......"],
sled:["............","..rrrrrrrr..","..rRRRRRRr..","..rrrrrrrr..","...y....y...","yyyyyyyyyyy.","y..........."],
pass:["............","..yyyyyyyy..","..yYYYYYYy..","..yYkkkkYy..","..yYYYYYYy..","..yYkkYYYy..","..yyyyyyyy..","....rrrr...."],
ribbon:["..rrr.rrr...",".r...r...r..",".r...r...r..","..rrrrrrr...","....rrr.....","...rr.rr....","..rr...rr..."],
bomb:["......y.....",".....y......","....ww......","...rwrwr....","..rwrwrwr...","..wrwrwrw...","..rwrwrwr...","...wrwrw....","....rrr....."],
spread:["............","o..o..o.....",".o.o.o......","..ooo.......","..wwwww.....","..wbbbwww...","..wwwwww.w..","..wwwwww....","..wwwww....."],
dust:["....m....","...mqm...","..mqwqm..",".mqwwwqm.","..mqwqm..","...mqm...","....m...."],
ticket:["cccccccccc..","cwwwwwwwwc..","cwkkkkkkwc..","cwwwwwwwwc..","cwkkkkwwwc..","cwwwwwwwwc..","ccccccrrcc..","......rr...."],
module:["NNNNNNNNNN","NnnnnnnnnN","NnwwnnwnnN","NnwnwnwnnN","NnwnwnwwnN","NnwwnnnwnN","NnnnnnnnnN","NNNNNNNNNN"]
};
export const ALIAS: Record<string, [string, Record<string, string>?]> = {phish:['pip',{g:'#8f2f9c',G:'#5a1a5e',y:'#ff4fd8'}],giftg:['gift',{r:'#2fa84f',R:'#1b6b38'}],giftb:['gift',{r:'#3a8fd0',R:'#1f5a8a',y:'#f4f8ff'}],comet:['reindeer'],dasher:['reindeer',{r:'#3a8fd0'}]};

SPR.pip_run1 = [...SPR.pip.slice(0, 14), '....rr....rr....', '...kk......kk...'];
SPR.pip_run2 = [...SPR.pip.slice(0, 14), '.....rr.rr......', '.....kk.kk......'];
SPR.pip_jump = [...SPR.pip.slice(0, 14), '...rr....rr.....', '..kk.......kk...'];
SPR.pip_climb = [...SPR.pip.slice(0, 10), '...sgggggggs....', '...s.yyyyyy.s...', '....BBByyBBB....', '....gggggggg....', '....rr...rr.....', '....kk...kk.....'];

import { buildAll, ANIMS } from '../sprites/index';

const cache = new Map<string, HTMLCanvasElement>();

/**
 * High-detail sprites authored at 2x (32 px per tile). When a name is registered
 * here, drawSprite uses it instead of the 1x pixel data above and draws it at half
 * size in world units, so it lands on exact screen pixels at RENDER_SCALE 2.
 * `nominal` is the scale callers already pass for that sprite (bosses are drawn
 * with scale 2, the gumball machine with 0.5): at that scale the art is 1:1.
 */
const hd = new Map<string, { img: HTMLCanvasElement | HTMLImageElement; nominal: number }>();
export function registerHdSprite(name: string, img: HTMLCanvasElement | HTMLImageElement, nominal = 1): void { hd.set(name, { img, nominal }); }
export function hasHdSprite(name: string): boolean { ensureHd(); return hd.has(name); }

let hdBuilt = false;
/** Build every procedural HD sprite (src/sprites) the first time one is needed. */
function ensureHd(): void {
  if (hdBuilt || typeof document === 'undefined') return;
  hdBuilt = true;
  for (const [name, def] of Object.entries(buildAll())) {
    if (hd.has(name)) continue;
    const c = document.createElement('canvas');
    c.width = def.art.w; c.height = def.art.h;
    c.getContext('2d')!.putImageData(new ImageData(def.art.rgba(), def.art.w, def.art.h), 0, 0);
    registerHdSprite(name, c, def.nominal ?? 1);
    if (def.facesLeft) HD_FACES_LEFT.add(name);
  }
}

/**
 * Animation frame for a base name at tick t (60 Hz frames, e.g. entity.t or
 * game.frame). Names without an animation are returned unchanged, so this is
 * always safe to wrap around a sprite name: anim('nutcracker', this.t).
 */
export function anim(base: string, t: number): string {
  const a = ANIMS[base];
  if (!a) return base;
  return a.frames[Math.floor(Math.max(0, t) / a.ticks) % a.frames.length];
}

/** The HD canvas for a name (2x art, for CSS-sized icons), else the 1x canvas. */
export function spriteHd(name: string): HTMLCanvasElement {
  ensureHd();
  const h = hd.get(name);
  return h && h.img instanceof HTMLCanvasElement ? h.img : sprite(name);
}

/** Square head-and-shoulders crop of a sprite for dialogue portraits. */
const portraits = new Map<string, HTMLCanvasElement>();
export function portrait(name: string): HTMLCanvasElement {
  ensureHd();
  const hit = portraits.get(name);
  if (hit) return hit;
  const bust = hd.get(name + '_bust') || hd.get(name);
  if (!bust) return sprite(name);
  const src = bust.img as HTMLCanvasElement;
  const g = src.getContext('2d')!;
  const d = g.getImageData(0, 0, src.width, src.height).data;
  let x0 = src.width, y0 = src.height, x1 = -1, y1 = -1;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (d[(y * src.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const out = document.createElement('canvas');
  if (x1 < 0) { portraits.set(name, out); return out; }
  // Tall sprites: take the top square (the head); wide ones: the whole width.
  const size = Math.min(Math.max(x1 - x0 + 1, 36), y1 - y0 + 1, 60);
  const cx = Math.round((x0 + x1 + 1) / 2);
  out.width = size; out.height = size;
  out.getContext('2d')!.drawImage(src, cx - Math.round(size / 2), y0, size, size, 0, 0, size, size);
  portraits.set(name, out);
  return out;
}

/** Render a named sprite to an offscreen canvas at 1x, cached (callers draw it at its natural size). */
export function sprite(name: string): HTMLCanvasElement {
  const hit = cache.get(name);
  if (hit) return hit;
  let key = name;
  let ov: Record<string, string> = {};
  if (ALIAS[name]) { key = ALIAS[name][0]; ov = ALIAS[name][1] || {}; }
  const rows = SPR[key] || SPR.pip;
  const w = Math.max(...rows.map(r => r.length));
  const c = document.createElement('canvas');
  c.width = w; c.height = rows.length;
  const g = c.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = ov[row[x]] || PAL[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  cache.set(name, c);
  return c;
}

/** HD sprites whose artwork faces left. */
export const HD_FACES_LEFT = new Set<string>();
/** 1x sprites whose artwork faces left (everything else faces right). */
const FACES_LEFT = new Set(['pip', 'pip_run1', 'pip_run2', 'pip_jump', 'pip_climb', 'phish', 'reindeer', 'comet', 'dasher', 'santa', 'hermit']);

/**
 * Draw a sprite with its bottom-centre at (x, y) in world pixels.
 * faceLeft: true when the character is moving or looking left; the artwork's
 * own facing is accounted for here so callers never think about it.
 */
/**
 * While true, drawSprite paints white silhouettes (enemy hit flash). Cheaper than
 * ctx.filter, which drops Chrome's canvas off its fast path and causes frame hitches.
 */
let whiteOut = false;
export function withWhiteSprites(fn: () => void): void {
  whiteOut = true;
  try { fn(); } finally { whiteOut = false; }
}
const whiteCache = new WeakMap<CanvasImageSource, HTMLCanvasElement>();
function white(img: HTMLCanvasElement | HTMLImageElement): HTMLCanvasElement {
  let c = whiteCache.get(img);
  if (!c) {
    c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    whiteCache.set(img, c);
  }
  return c;
}

export function drawSprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, faceLeft = false, scale = 1): void {
  ensureHd();
  const hdDef = hd.get(name);
  // HD art declares its own facing via the HD_FACES_LEFT set (default: faces right).
  const flip = faceLeft !== (hdDef ? HD_FACES_LEFT.has(name) : FACES_LEFT.has(name));
  const base = hdDef ? hdDef.img : sprite(name);
  const img = whiteOut ? white(base) : base;
  const k = hdDef ? 0.5 / hdDef.nominal : 1;
  const w = img.width * scale * k, h = img.height * scale * k;
  // Snap to screen pixels (half world units at RENDER_SCALE 2).
  const dx = Math.round((x - w / 2) * 2) / 2, dy = Math.round((y - h) * 2) / 2;
  if (flip) {
    ctx.save();
    ctx.translate(dx + w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(img, dx, dy, w, h);
  }
}
