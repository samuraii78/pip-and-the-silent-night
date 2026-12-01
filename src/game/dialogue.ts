// Typewriter dialogue box. Lines come from the script (by ID) or ad hoc.
import { portrait } from '../engine/sprites';
import { escapeHtml } from './hud';
import { dialogueBlip } from '../audio/director';

export interface Say { who: string; text: string }

const PORTRAIT: Record<string, string> = {
  Pip: 'pip', Santa: 'santa', 'Baron Humbug': 'baron', 'Ticket Tess': 'tess', 'Mrs. Claus': 'mrsclaus', Comet: 'comet',
  'Ginger Snapp': 'ginger', 'Queen Regression': 'queen', Frostwhisker: 'hermit', Percival: 'penguin',
  'Deprecated Phantom': 'ghost', 'Grump Yeti': 'yeti', Dasher: 'dasher', 'Phishing Elf': 'phish', Narrator: 'dust', Sign: 'sign', 'Snow Owl': 'owl'
};

export class Dialogue {
  private el: HTMLElement;
  private queue: Say[] = [];
  private done: (() => void) | null = null;
  private typed = 0;
  private full = '';
  private who = '';
  private timer = 0;

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'dialogue';
    this.el.style.display = 'none';
    root.appendChild(this.el);
  }

  get open(): boolean { return this.el.style.display !== 'none'; }

  show(lines: Say[], done?: () => void): void {
    this.queue = [...lines];
    this.done = done || null;
    this.el.style.display = '';
    this.next();
  }

  /** Confirm pressed: finish typing, or move to the next line. */
  /** Skip the rest of the conversation (Esc). */
  skip(): void { this.queue = []; this.typed = this.full.length; this.next(); }

  advance(): void {
    if (this.typed < this.full.length) { this.typed = this.full.length; this.render(); return; }
    this.next();
  }

  private next(): void {
    const l = this.queue.shift();
    if (!l) {
      this.el.style.display = 'none';
      window.clearInterval(this.timer);
      const d = this.done; this.done = null; d?.();
      return;
    }
    this.full = l.text;
    this.who = l.who;
    this.typed = 0;
    const p = PORTRAIT[l.who] || 'pip';
    const img = portrait(p);
    this.el.innerHTML = `<div class="portrait"></div><div class="speech"><div class="who">${escapeHtml(l.who)}</div><div class="text"></div><div class="hint">E / Space ▶</div></div>`;
    const pc = this.el.querySelector('.portrait') as HTMLElement;
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
    pc.appendChild(c);
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => {
      if (this.typed >= this.full.length) { window.clearInterval(this.timer); return; }
      this.typed = Math.min(this.full.length, this.typed + 2);
      if (this.typed % 8 === 2) dialogueBlip(this.who); // voice blip, pitched per speaker
      this.render();
    }, 16);
    this.render();
  }

  private render(): void {
    const t = this.el.querySelector('.text');
    if (t) t.textContent = this.full.slice(0, this.typed);
  }
}
