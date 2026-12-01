// Per-level colour ramps (dark -> light, hue-shifted: shadows lean cool/violet,
// lights lean warm). Foreground materials get the widest, most saturated
// ramps; back walls and decor use narrower, darker, cooler ones so whatever
// you can stand on always reads first.
import type { RGB } from './bitmap';

export interface Palette {
  /** Exposed ground ('#'). */
  ground: RGB[];
  /** Built blocks above ground ('='). */
  block: RGB[];
  mortar: RGB;
  /** Underground walls ('=' at row 14 and below). */
  rock: RGB[];
  /** Back wall behind open underground cells (darkest, low contrast). */
  back: RGB[];
  /** Back wall inside above-ground structures. */
  inside: RGB[];
  snow: RGB[];
  ice: RGB[];
  /** Dark outline on exposed edges of foreground terrain. */
  outline: RGB;
  /** Rim light colour on standable tops. */
  rim: RGB;
  /** Midground decor tint (decor is mixed towards this to sit back). */
  haze: RGB;
  ground_style: 'snow' | 'icerock' | 'cobble';
  block_style: 'stone' | 'icerock' | 'castle';
  rock_style: 'earth' | 'crystal' | 'dungeon';
  /** Ladder and plank wood. */
  wood: RGB[];
}

const SNOW: RGB[] = [0x2c3466, 0x46549a, 0x7084c6, 0xa3b7e8, 0xd3e1fa, 0xf4f8ff, 0xffffff];
const ICE: RGB[] = [0x0f2a52, 0x173f78, 0x2363a6, 0x3a8fd0, 0x62bbee, 0x9adcff, 0xd2f2ff, 0xffffff];
const WOOD: RGB[] = [0x2a1418, 0x4a2622, 0x6e3e2c, 0x925a38, 0xb27a48, 0xd09c62];

export const PALETTES: Record<string, Palette> = {
  '1': {
    ground: [0x1c0f17, 0x32191c, 0x4d2b25, 0x6b4130, 0x8a5a3c, 0xa8774c],
    block: [0x1c1f36, 0x30375a, 0x48527e, 0x646fa0, 0x8590bd, 0xaab4d8],
    mortar: 0x161428,
    rock: [0x170e15, 0x281820, 0x3c2629, 0x553730, 0x6f4b3b, 0x8b6249],
    back: [0x120b15, 0x1c1320, 0x271b2c, 0x332438, 0x3f2d45],
    inside: [0x0e0c1c, 0x161328, 0x1e1a34, 0x272241],
    snow: SNOW, ice: ICE, outline: 0x0b0714, rim: 0xffffff, haze: 0x27305e,
    ground_style: 'snow', block_style: 'stone', rock_style: 'earth', wood: WOOD
  },
  '2': {
    ground: [0x0a1320, 0x13243a, 0x1d3a55, 0x2a5170, 0x3c6b8b, 0x5288a6],
    block: [0x0d1626, 0x172a42, 0x22405e, 0x30597b, 0x447698, 0x5f95b4],
    mortar: 0x0a1220,
    rock: [0x08111c, 0x10203a, 0x1a3252, 0x26476a, 0x355e82, 0x4a789a],
    back: [0x06101c, 0x0b1a2a, 0x112538, 0x183146, 0x203d55],
    inside: [0x061018, 0x0a1822, 0x0f202c, 0x142836],
    snow: [0x23466a, 0x3a6a92, 0x5f93ba, 0x8cbedc, 0xbfe2f4, 0xe8f8ff, 0xffffff],
    // Muted, one step darker than the shared ICE ramp: the ice floor is the most common
    // surface here and must sit under the characters, not outshine them.
    ice: [0x0a1a30, 0x122a48, 0x1b3c62, 0x26507c, 0x346794, 0x4a80aa, 0x86b4d6, 0xcfe6f6], outline: 0x050b16, rim: 0xe0fbff, haze: 0x123448,
    ground_style: 'icerock', block_style: 'icerock', rock_style: 'crystal', wood: WOOD
  },
  '3': {
    ground: [0x170f1c, 0x2a1d30, 0x403046, 0x58465e, 0x726079, 0x8f7e96],
    block: [0x1a1326, 0x2c2240, 0x43375c, 0x5d4f7b, 0x7a6c9a, 0x9d92ba],
    mortar: 0x120c1a,
    rock: [0x100b16, 0x1c1526, 0x2a2136, 0x3a2f48, 0x4d405c, 0x625474],
    back: [0x0a0711, 0x110c1a, 0x191224, 0x21192f, 0x2a203a],
    inside: [0x120c1c, 0x1a1228, 0x221934, 0x2b2140],
    snow: SNOW, ice: ICE, outline: 0x0a0610, rim: 0xffe0b8, haze: 0x2a1c3c,
    ground_style: 'cobble', block_style: 'castle', rock_style: 'dungeon', wood: WOOD
  }
};

export function palette(id: string): Palette {
  return PALETTES[id] || PALETTES['1'];
}

/** Shared accent colours (hazards, tools, lights). */
export const ACC = {
  danger: [0x3a0a1a, 0x7a1430, 0xc42640, 0xff4a5a, 0xff9a9a],
  steel: [0x161a2a, 0x2e3550, 0x525c80, 0x8a94b8, 0xc8d0ea, 0xffffff],
  candyRed: [0x4a0a1c, 0x8a1630, 0xc8243e, 0xf04a5a, 0xff8a92],
  candyWhite: [0x6a6c92, 0xa8b0d2, 0xdfe6f8, 0xffffff],
  gold: [0x3a2008, 0x7a4a10, 0xc08018, 0xf0b428, 0xffe070, 0xfff6c0],
  grey: [0x1c1e2a, 0x34384c, 0x50566e, 0x707892, 0x96a0b8, 0xc4ccdc],
  fire: [0x3a0808, 0x8a1a08, 0xd84010, 0xff7a1a, 0xffb83a, 0xfff07a],
  cookie: [0x2a1208, 0x4e260e, 0x7a4418, 0xa86a2c, 0xcf9248, 0xeebc72],
  icing: [0xb8c4e8, 0xf4f8ff, 0xffffff],
  green: [0x0a2414, 0x124a28, 0x1e7a3c, 0x34a858, 0x6cd884],
  cyan: 0x3ff0e0
};
