// Dev page (/sprites.html): every HD sprite on the three level backdrops, for review
// and for the contact sheet in docs/screenshots/sprites/. Not part of the game build.
import { buildAll } from './index';

const BGS = ['#16203f', '#0f2a3a', '#2a1838'];
const defs = buildAll();
const zoom = Number(new URLSearchParams(location.search).get('zoom') || 3);
const filter = new URLSearchParams(location.search).get('only') || '';
const groups = new Map<string, string[]>();
for (const name of Object.keys(defs)) {
  if (filter && !filter.split(',').some(f => name.startsWith(f))) continue;
  const g = name.split('_')[0];
  if (!groups.has(g)) groups.set(g, []);
  groups.get(g)!.push(name);
}
const root = document.getElementById('sheet')!;
let gi = 0;
for (const [g, names] of groups) {
  const h = document.createElement('h2'); h.textContent = g; root.appendChild(h);
  const row = document.createElement('div'); row.className = 'g'; root.appendChild(row);
  for (const n of names) {
    const d = defs[n];
    const b = d.art.bounds();
    const cell = document.createElement('div'); cell.className = 'c'; cell.style.background = BGS[gi % 3];
    const c = document.createElement('canvas');
    const x0 = b ? Math.max(0, b.x0 - 1) : 0, y0 = b ? Math.max(0, b.y0 - 1) : 0;
    const w = b ? Math.min(d.art.w, b.x1 + 2) - x0 : 1, hh = b ? Math.min(d.art.h, b.y1 + 2) - y0 : 1;
    c.width = w; c.height = hh;
    const full = new ImageData(d.art.rgba(), d.art.w, d.art.h);
    c.getContext('2d')!.putImageData(full, -x0, -y0);
    c.style.width = w * zoom + 'px';
    cell.appendChild(c);
    const s = document.createElement('span'); s.textContent = n; cell.appendChild(s);
    row.appendChild(cell);
  }
  gi++;
}
(window as unknown as { sheetReady: boolean }).sheetReady = true;
