// Five-slot level store, opened from the StoreStand entity ('$').
// Keyboard: Up / Down choose · E (or Enter) buy · Esc leave. Mouse: click a row to buy.
// Rules and stock live in catalog.ts; this file renders and routes input.
import type { Game } from './game';
import { input } from '../engine/input';
import { spriteHd } from '../engine/sprites';
import { escapeHtml } from './hud';
import { line } from './script';
import { CATALOG, STORES, buy, slotStatus, consumableCount, type SlotStatus } from './catalog';

const CSS = `
.store { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(11, 15, 34, 0.6); pointer-events: auto; }
.store-box { width: 86%; background: #2a1a12; border: 0.3em solid #a0683c; padding: 0.7em 0.9em; display: flex; flex-direction: column; gap: 0.45em; }
.store-top { display: flex; justify-content: space-between; align-items: baseline; }
.store-top .name { color: #ffd447; font-size: 1.15em; }
.store-top .bal { color: #ff9cf0; }
.store-talk { display: flex; gap: 0.6em; align-items: center; }
.store-talk .face { width: 2.6em; height: 2.6em; flex: none; display: flex; align-items: center; justify-content: center; }
.store-talk .face canvas { width: 2.6em; image-rendering: pixelated; }
.store-talk .say { background: #f4f8ff; color: #12172e; padding: 0.3em 0.6em; font-family: system-ui, sans-serif; font-size: 0.72em; line-height: 1.35; min-height: 2.8em; flex: 1; display: flex; align-items: center; }
.store-rows { display: flex; flex-direction: column; gap: 0.1em; font-size: 0.85em; }
.store-row { display: grid; grid-template-columns: 1.4em minmax(0, 1fr) auto; gap: 0.5em; align-items: center; padding: 0.12em 0.5em; color: #f4f8ff; cursor: pointer; }
.store-row canvas { width: 1.2em; image-rendering: pixelated; }
.store-row.sel { background: #ffd447; color: #12172e; }
.store-row.poor { color: #8a8aa3; }
.store-row.sel.poor { color: #5a5a70; }
.store-row.out { color: #8a6a50; }
.store-row .price { white-space: nowrap; }
.store-desc { font-family: system-ui, sans-serif; font-size: 0.62em; color: #e8d6c4; min-height: 2.4em; }
.store-keys { font-family: system-ui, sans-serif; font-size: 0.58em; color: #d6b89a; }
`;

let styled = false;
function injectCss(): void {
  if (styled) return;
  styled = true;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
}

function spriteCanvas(name: string): HTMLCanvasElement {
  const img = spriteHd(name);
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.getContext('2d')!.drawImage(img, 0, 0);
  return c;
}

export class Store {
  private el: HTMLElement;
  private sel = 0;
  private speech: string;
  private flash = '';

  constructor(private game: Game, private levelId: string) {
    injectCss();
    const def = STORES[levelId] || STORES['1'];
    this.levelId = def.levelId;
    this.speech = line(def.lines.open).text;
    this.el = document.createElement('div');
    this.el.className = 'store';
    (document.getElementById('ui') || document.body).appendChild(this.el);
    this.el.addEventListener('click', e => {
      const row = (e.target as HTMLElement).closest('[data-slot]') as HTMLElement | null;
      if (row) { this.select(Number(row.dataset.slot)); this.purchase(); }
      else if ((e.target as HTMLElement).closest('[data-leave]')) this.leave();
    });
    game.scene = 'store';
    game.hud.show(false);
    game.sfx('talk');
    this.select(0, false);
    this.paint();
    game.overlay = this;
  }

  private get def() { return STORES[this.levelId]; }

  update(game: Game): void {
    const n = this.def.slots.length;
    if (input.pressed('up')) this.select((this.sel + n - 1) % n);
    else if (input.pressed('down')) this.select((this.sel + 1) % n);
    else if (input.pressed('use') || input.keyPressed('Enter')) this.purchase();
    else if (input.pressed('pause')) { this.leave(); return; }
    if (game.overlay === this) this.paint();
  }

  private select(i: number, speak = true): void {
    this.sel = i;
    this.flash = '';
    if (!speak) return;
    const st = slotStatus(this.game.state, this.levelId, i);
    this.speech = line(st === 'soldOut' ? this.def.lines.soldOut : this.def.slots[i].hover).text;
    this.game.sfx('talk');
  }

  private purchase(): void {
    const g = this.game;
    const res: SlotStatus = buy(g.state, this.levelId, this.sel);
    const tool = this.def.slots[this.sel].tool;
    if (res === 'available') {
      this.speech = line(this.def.lines.buy).text;
      this.flash = `${CATALOG[tool].name} added!`;
      g.sfx('buy');
    } else {
      g.sfx('error');
      this.speech = line(res === 'poor' ? this.def.lines.poor : res === 'full' ? this.def.lines.full : this.def.lines.soldOut).text;
    }
  }

  private leave(): void {
    const g = this.game;
    this.el.remove();
    g.overlay = null;
    g.scene = 'play';
    g.toast(`${this.def.keeper}: ${line(this.def.lines.leave).text}`, 180);
  }

  private paint(): void {
    const s = this.game.state;
    const def = this.def;
    const rows = def.slots.map((slot, i) => {
      const t = CATALOG[slot.tool];
      const st = slotStatus(s, this.levelId, i);
      const qty = t.consumable ? ` ×${t.perBuy}` : '';
      const have = t.consumable ? ` <small>(have ${consumableCount(s, slot.tool)}/${t.maxStack})</small>` : '';
      let label = `${escapeHtml(t.name)}${qty}${have}`;
      let price = `${t.price}`;
      if (st === 'soldOut') { label = `${escapeHtml(t.name)} · Back next Christmas`; price = 'SOLD'; }
      else if (st === 'full') price = 'FULL';
      else if (st === 'poor') label += ` · need ${t.price}`;
      const cls = ['store-row', i === this.sel ? 'sel' : '', st === 'poor' ? 'poor' : '', st === 'soldOut' || st === 'full' ? 'out' : ''].join(' ');
      return `<div class="${cls}" data-slot="${i}"><span class="ic" data-sprite="${t.sprite}"></span><span>${i === this.sel ? '▶ ' : ''}${label}</span><span class="price">${price}</span></div>`;
    }).join('');
    const cur = def.slots[this.sel];
    const desc = cur.note || CATALOG[cur.tool].description;
    const key = [s.dust, this.sel, this.speech, this.flash, rows].join('|');
    if (this.el.dataset.key === key) return;
    this.el.dataset.key = key;
    this.el.innerHTML = `<div class="store-box">
      <div class="store-top"><span class="name">${escapeHtml(def.name)}</span><span class="bal">${s.dust} dust</span></div>
      <div class="store-talk"><div class="face"></div><div class="say">“${escapeHtml(this.speech)}”</div></div>
      <div class="store-rows">${rows}</div>
      <div class="store-desc">${this.flash ? `<b>${escapeHtml(this.flash)}</b> ` : ''}${escapeHtml(desc)}</div>
      <div class="store-keys">↑ ↓ choose · E buy · Esc leave <button data-leave style="font-size:1em;margin-left:0.6em;padding:0 0.6em">Leave</button></div>
    </div>`;
    this.el.querySelector('.face')!.appendChild(spriteCanvas(def.sprite));
    this.el.querySelectorAll('[data-sprite]').forEach(n => n.appendChild(spriteCanvas((n as HTMLElement).dataset.sprite!)));
  }
}

export function openStore(game: Game, levelId: string): Store {
  return new Store(game, levelId);
}
