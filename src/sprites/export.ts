// Writes docs/export/sprites-hd.json: one representative frame of every character,
// enemy, boss, NPC, checkpoint, tool icon and pickup, as palette + row strings
// (same names as src/engine/sprites.ts, '.' = transparent), for the design canvas.
// Written to disk by scripts/export-sprites.ts (npm run export:sprites).
import { buildAll } from './index';

export const EXPORT_NAMES = [
  'pip', 'snowman', 'nutcracker', 'bug', 'bat', 'yeti', 'ghost', 'imp', 'phish', 'baron', 'queen', 'grump', 'owl',
  'mrsclaus', 'comet', 'dasher', 'reindeer', 'ginger', 'hermit', 'penguin', 'santa', 'tess',
  'gift', 'giftg', 'giftb', 'hammer', 'torch', 'boots', 'swatter', 'goggles', 'heart', 'grapple', 'globe', 'wrench',
  'shield', 'sled', 'pass', 'bomb', 'ribbon', 'spread', 'dust', 'ticket', 'module',
  'sign', 'pole', 'dispenser', 'mailbox', 'chest', 'cage'
];

// Palette characters (one per colour): ASCII letters, digits and symbols first,
// then accented Latin and Greek letters for the rest of the shared palette.
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCharCode(a + i)).join('');
const CHARS = ('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&*+-/:;<=>?@^_~|()[]{},' +
  range(0xc0, 0xff) + range(0x100, 0x17f) + range(0x391, 0x3a9) + range(0x3b1, 0x3c9)).split('');

export function exportSprites(): { meta: object; palette: Record<string, string>; sprites: Record<string, string[]> } {
  const defs = buildAll();
  const colourToChar = new Map<number, string>();
  const palette: Record<string, string> = {};
  const sprites: Record<string, string[]> = {};
  for (const name of EXPORT_NAMES) {
    const d = defs[name];
    if (!d) throw new Error('missing HD sprite ' + name);
    const b = d.art.bounds()!;
    const rows: string[] = [];
    for (let y = b.y0; y <= b.y1; y++) {
      let row = '';
      for (let x = b.x0; x <= b.x1; x++) {
        const c = d.art.px[y * d.art.w + x];
        if (!c) { row += '.'; continue; }
        let ch = colourToChar.get(c);
        if (!ch) {
          ch = CHARS[colourToChar.size];
          if (!ch) throw new Error('palette too large');
          colourToChar.set(c, ch);
          palette[ch] = '#' + (c & 0xffffff).toString(16).padStart(6, '0');
        }
        row += ch;
      }
      rows.push(row);
    }
    sprites[name] = rows;
  }
  return {
    meta: {
      note: 'HD (2x) sprites: 1 art px = 1 screen px = half a world unit (TILE 16 units = 32 px). Cropped to their bounding box; feet on the last row. Bosses are 64 px tall and drawn at scale 2 in code (registered with nominal 2).',
      generatedBy: 'scripts/export-sprites.ts'
    },
    palette,
    sprites
  };
}

