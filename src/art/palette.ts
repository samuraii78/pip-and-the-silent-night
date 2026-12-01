// Per-level colour ramps (dark -> light). Ramps are sampled with ordered
// dithering, so a handful of steps gives smooth, crisp 16-bit style shading.
import type { RGB } from './pixbuf';

export interface Palette {
  /** Exposed earth ('#'). */
  earth: RGB[];
  /** Stone bricks above ground ('='). */
  brick: RGB[];
  /** Mortar between bricks. */
  mortar: RGB;
  /** Natural rock / dungeon masonry underground ('=' below row 14). */
  rock: RGB[];
  /** Back wall behind empty underground cells. */
  back: RGB[];
  snow: RGB[];
  ice: RGB[];
  /** Floor finish on top of exposed earth: 'snow' or 'flagstone'. */
  floor: 'snow' | 'flag';
  /** Underground style. */
  under: 'roots' | 'crystal' | 'dungeon';
  /** Tint of the soft light from above that hits top surfaces. */
  rim: RGB;
}

const SNOW: RGB[] = [0x34406e, 0x5a6aa2, 0x8b9dd0, 0xbccbee, 0xe4ecfb, 0xfbfdff];
const ICE: RGB[] = [0x163e6a, 0x1f5f95, 0x2f86bf, 0x5fc3f0, 0x9fe3ff, 0xd8f6ff, 0xffffff];

export const PALETTES: Record<string, Palette> = {
  '1': {
    earth: [0x1e110d, 0x321c14, 0x4a2c1e, 0x63402b, 0x7d5638, 0x9a7050],
    brick: [0x23253a, 0x3a3d5c, 0x55597e, 0x737a9f, 0x959cbe, 0xbcc2dc],
    mortar: 0x1c1d2e,
    rock: [0x0c0a0c, 0x171214, 0x231b1c, 0x312626, 0x413334, 0x564546],
    back: [0x0a0709, 0x110c0f, 0x191216, 0x22181c, 0x2c1f22],
    snow: SNOW, ice: ICE, floor: 'snow', under: 'roots', rim: 0xbfd2ff
  },
  '2': {
    earth: [0x0f1820, 0x182a37, 0x243d4e, 0x335366, 0x466c80, 0x5f889c],
    brick: [0x16232e, 0x24394a, 0x355266, 0x4a6c82, 0x638aa0, 0x86aec2],
    mortar: 0x0f1820,
    rock: [0x070e14, 0x0d1a24, 0x152735, 0x1f3646, 0x2b4759, 0x3c5d70],
    back: [0x04090d, 0x081118, 0x0d1922, 0x13222d, 0x1a2c38],
    snow: [0x2a4a66, 0x4a7494, 0x7aa6c4, 0xb2d6ea, 0xe2f4fc, 0xffffff], ice: ICE, floor: 'snow', under: 'crystal', rim: 0x9fe3ff
  },
  '3': {
    earth: [0x150f1c, 0x231a2e, 0x342843, 0x473859, 0x5c4b70, 0x75648a],
    brick: [0x1c1626, 0x2f2740, 0x463c5c, 0x5f5479, 0x7b7096, 0xa198b8],
    mortar: 0x141019,
    rock: [0x110c18, 0x1e1628, 0x2c2238, 0x3b2f4a, 0x4c3e5e, 0x625174],
    back: [0x050308, 0x08060c, 0x0d0912, 0x130e19, 0x1a1322],
    snow: SNOW, ice: ICE, floor: 'flag', under: 'dungeon', rim: 0xffc890
  }
};

export function palette(id: string): Palette {
  return PALETTES[id] || PALETTES['1'];
}
