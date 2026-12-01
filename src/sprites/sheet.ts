// Dev page (/sprites.html): every HD sprite on the three level backdrops, for review
// and for the contact sheet in docs/screenshots/sprites/. Not part of the game build.
// ?zoom=3 (default 2) · ?only=pip,bug (name prefixes) · ?all (keep alias duplicates)
import { buildAll } from './index';
import type { Art } from './pixel';

const q = new URLSearchParams(location.search);
const zoom = Number(q.get('zoom') || 2);
const only = (q.get('only') || '').split(',').filter(Boolean);
const BGS = ['#16203f', '#0f2a3a', '#2a1838'];
const SECTIONS: [string, RegExp][] = [
  ['Pip', /^(pip|swoosh|hammer_held)/],
  ['Enemies', /^(snowman|snowball|nutcracker|bug|egg|bat|yeti|ghost|imp|phish)/],
  ['Bosses', /^(queen|grump|baron|coal_shield)/],
  ['NPCs', /^(mrsclaus|comet|dasher|reindeer|ginger|hermit|penguin|tess|santa|owl)/],
  ['Items, tools, checkpoints, props', /./]
];
const defs = buildAll();
const seen = new Set<Art>();
const root = document.getElementById('sheet')!;
const rows = new Map<string, HTMLElement>();
for (const [title] of SECTIONS) {
  const h = document.createElement('h2'); h.textContent = title; root.appendChild(h);
  const row = document.createElement('div'); row.className = 'g'; root.appendChild(row);
  rows.set(title, row);
}
let i = 0;
for (const [name, d] of Object.entries(defs)) {
  if (only.length && !only.some(f => name.startsWith(f))) continue;
  if (!q.has('all') && seen.has(d.art)) continue;
  seen.add(d.art);
  const section = SECTIONS.find(([, re]) => re.test(name))![0];
  const b = d.art.bounds();
  const cell = document.createElement('div'); cell.className = 'c'; cell.style.background = BGS[i++ % 3];
  const c = document.createElement('canvas');
  const x0 = b ? Math.max(0, b.x0 - 1) : 0, y0 = b ? Math.max(0, b.y0 - 1) : 0;
  const w = b ? Math.min(d.art.w, b.x1 + 2) - x0 : 1, hh = b ? Math.min(d.art.h, b.y1 + 2) - y0 : 1;
  c.width = w; c.height = hh;
  c.getContext('2d')!.putImageData(new ImageData(d.art.rgba(), d.art.w, d.art.h), -x0, -y0);
  c.style.width = w * zoom + 'px';
  cell.appendChild(c);
  const s = document.createElement('span'); s.textContent = name; cell.appendChild(s);
  rows.get(section)!.appendChild(cell);
}
(window as unknown as { sheetReady: boolean }).sheetReady = true;
