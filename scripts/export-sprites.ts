// Writes docs/export/sprites-hd.json for the design canvas (see src/sprites/export.ts).
// Run: npm run export:sprites
import { writeFileSync, mkdirSync } from 'node:fs';
import { exportSprites } from '../src/sprites/export';

mkdirSync('docs/export', { recursive: true });
const out = exportSprites();
writeFileSync('docs/export/sprites-hd.json', JSON.stringify(out, null, 1) + '\n');
console.log(`wrote docs/export/sprites-hd.json: ${Object.keys(out.sprites).length} sprites, ${Object.keys(out.palette).length} colours`);
