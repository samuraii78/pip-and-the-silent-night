// DOM heads-up display layered over the canvas: hearts, gifts, dust, timer,
// open tickets, tools and a toast line.
import type { Game } from './game';
import type { Ticket } from '../entities/common';
import { gadgetLabel } from './gadgets';
import { ownedGadgets } from './catalog';
import { vsBest } from '../api/run';

/** mm:ss for the HUD and menus. */
export function fmtTime(ms: number): string {
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** mm:ss.t (tenths) for speedrun boards, where finer resolution matters. */
export function fmtTimePrecise(ms: number): string {
  return `${fmtTime(ms)}.${Math.floor((ms % 1000) / 100)}`;
}

/** Signed split delta like the design's "−0:04.2" (minus = ahead), in tenths. */
export function fmtDelta(ms: number): string {
  const a = Math.abs(ms), m = Math.floor(a / 60000), sec = Math.floor((a % 60000) / 1000), ds = Math.floor((a % 1000) / 100);
  return `${ms <= 0 ? '\u2212' : '+'}${m}:${String(sec).padStart(2, '0')}.${ds}`;
}

export class Hud {
  readonly el: HTMLElement;
  private hearts: HTMLElement;
  private gifts: HTMLElement;
  private dust: HTMLElement;
  private timer: HTMLElement;
  private vsBest: HTMLElement;
  private tickets: HTMLElement;
  private tools: HTMLElement;
  private toastEl: HTMLElement;
  private last = '';

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'hud';
    this.el.innerHTML = `
      <div class="hud-left"><div class="hearts"></div><div class="gifts"></div><div class="dust"></div></div>
      <div class="tickets"></div>
      <div class="hud-right"><div class="timer"></div><div class="vsbest"></div></div>
      <div class="tools"></div>
      <div class="toast"></div>`;
    root.appendChild(this.el);
    const q = (s: string) => this.el.querySelector(s) as HTMLElement;
    this.hearts = q('.hearts'); this.gifts = q('.gifts'); this.dust = q('.dust');
    this.timer = q('.timer'); this.tickets = q('.tickets'); this.tools = q('.tools'); this.toastEl = q('.toast');
    this.vsBest = q('.vsbest');
  }

  show(on: boolean): void { this.el.style.display = on ? '' : 'none'; }

  toast(text: string): void { this.toastEl.textContent = text; this.toastEl.style.opacity = text ? '1' : '0'; }

  sync(game: Game): void {
    const s = game.state;
    this.show(true);
    const gadget = gadgetLabel(game);
    const key = [s.hearts, s.maxHearts, s.level.gifts, s.dust, [...s.tools].join(), s.consumables.globe, s.consumables.shield, gadget].join('|');
    if (key !== this.last) {
      this.last = key;
      this.hearts.innerHTML = Array.from({ length: s.maxHearts }, (_, i) => `<span class="heart${i < s.hearts ? '' : ' empty'}"></span>`).join('');
      this.gifts.textContent = `GIFTS ${s.level.gifts}/${s.level.giftsTotal} · need ${game.level.info.giftsNeeded}`;
      this.dust.textContent = `DUST ${s.dust}`;
      const t: string[] = [];
      if (s.has('hammer')) t.push(`<span>X ${s.has('swatter') ? 'Swatter' : 'Hammer'}</span>`);
      if (s.has('torch')) t.push('<span>C Cocoa</span>');
      if (s.has('boots')) t.push('<span>Z×2 Boots</span>');
      if (gadget) t.push(`<span>${gadget}${ownedGadgets(s).length > 1 ? ' · Shift ⇄' : ''}</span>`);
      if (s.consumables.shield) t.push(`<span>Shield ×${s.consumables.shield}</span>`);
      if (s.has('goggles')) t.push('<span>Goggles</span>');
      this.tools.innerHTML = t.join('');
    }
    const clock = fmtTime(s.level.timeMs);
    if (this.timer.textContent !== clock) this.timer.textContent = clock;
    // Live split against the best run's time for this level (tenths, redrawn only on change).
    const d = vsBest(s);
    const delta = d === null ? '' : `${fmtDelta(d)} vs best`;
    if (this.vsBest.textContent !== delta) {
      this.vsBest.textContent = delta;
      this.vsBest.className = 'vsbest' + (d === null ? '' : d <= 0 ? ' ahead' : ' behind');
    }
    const open = game.entities.filter(e => (e as { kind?: string }).kind === 'ticket' && (e as Ticket).state === 'open') as Ticket[];
    this.tickets.innerHTML = open.slice(0, 2).map(tk => {
      const total = { '1': 60, '2': 45, '3': 30 }[game.level.id] || 60;
      const pct = Math.max(0, tk.remaining / (total * 60));
      return `<div class="ticket"><div class="ticket-row"><span>${tk.code} · ${escapeHtml(tk.title)}</span><b>${Math.ceil(tk.remaining / 60)}s</b></div><div class="bar"><i style="width:${(pct * 100).toFixed(1)}%;background:${pct < 0.3 ? '#d8283c' : '#3a8fd0'}"></i></div></div>`;
    }).join('');
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
