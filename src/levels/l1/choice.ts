// A small DOM choice panel (portrait, question, answer buttons) used by the
// Riddling Snow Owl. Keyboard: arrows/WASD pick, E/Enter/Space/Z answer,
// 1-3 answer directly, Esc leaves. Mouse clicks work too.
// While open it swallows keydown events so the game never sees them
// (otherwise the E that answers would also re-open the owl on close).
import { portrait } from '../../engine/sprites';
import { escapeHtml } from '../../game/hud';

export interface ChoiceSpec {
  who: string;
  portrait: string;
  /** Optional line shown above the question (feedback on the last answer). */
  note?: string;
  question: string;
  options: string[];
  /** Small status line, e.g. the bridge planks. */
  footer?: string;
  onPick: (index: number) => void;
  onCancel: () => void;
}

const CSS = `
.l1-choice { position: absolute; left: 4%; right: 4%; bottom: 5%; display: flex; gap: 0.8em; background: #f4f8ff; color: #12172e;
  border: 0.3em solid #12172e; padding: 0.7em 0.9em; pointer-events: auto; }
.l1-choice .portrait { width: 3.4em; height: 3.4em; background: #12172e; flex: none; display: flex; align-items: center; justify-content: center; }
.l1-choice .portrait canvas { width: 3em; image-rendering: pixelated; }
.l1-choice .body { flex: 1; display: flex; flex-direction: column; gap: 0.35em; }
.l1-choice .who { color: #d8283c; font-weight: 700; }
.l1-choice .note { font-family: system-ui, sans-serif; font-size: 0.75em; color: #1b6b38; }
.l1-choice .q { font-family: system-ui, sans-serif; font-size: 0.9em; line-height: 1.35; }
.l1-choice .opts { display: flex; gap: 0.4em; flex-wrap: wrap; }
.l1-choice .opts button { background: #2c3566; color: #f4f8ff; font-size: 0.85em; padding: 0.2em 0.7em; }
.l1-choice .opts button.on { background: #00e5c0; color: #12172e; }
.l1-choice .foot { display: flex; justify-content: space-between; font-size: 0.65em; color: #5a6185; }
`;

let styled = false;
function ensureStyle(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.appendChild(s);
}

export class ChoicePanel {
  private el: HTMLElement | null = null;
  private spec: ChoiceSpec | null = null;
  private sel = 0;
  private onKey = (e: KeyboardEvent) => this.key(e);

  get open(): boolean { return !!this.el; }

  show(spec: ChoiceSpec): void {
    ensureStyle();
    this.spec = spec;
    this.sel = 0;
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.className = 'l1-choice';
      (document.getElementById('ui') || document.body).appendChild(this.el);
      this.el.addEventListener('click', e => {
        const b = (e.target as HTMLElement).closest('[data-i]') as HTMLElement | null;
        if (b) this.pick(Number(b.dataset.i));
      });
      window.addEventListener('keydown', this.onKey, true);
    }
    this.render(true);
  }

  close(): void {
    window.removeEventListener('keydown', this.onKey, true);
    this.el?.remove();
    this.el = null;
    this.spec = null;
  }

  private pick(i: number): void {
    const spec = this.spec;
    if (!spec) return;
    spec.onPick(i);
  }

  private key(e: KeyboardEvent): void {
    if (!this.spec) return;
    // Swallow every keydown while open; keyups still reach the game so held keys release.
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    const n = this.spec.options.length;
    switch (e.code) {
      case 'ArrowLeft': case 'ArrowUp': case 'KeyA': case 'KeyW': this.sel = (this.sel + n - 1) % n; this.render(); break;
      case 'ArrowRight': case 'ArrowDown': case 'KeyD': case 'KeyS': this.sel = (this.sel + 1) % n; this.render(); break;
      case 'KeyE': case 'Enter': case 'Space': case 'KeyZ': this.pick(this.sel); break;
      case 'Digit1': case 'Digit2': case 'Digit3': { const i = Number(e.code.slice(5)) - 1; if (i < n) this.pick(i); break; }
      case 'Escape': case 'KeyP': { const s = this.spec; this.close(); s.onCancel(); break; }
    }
  }

  private render(full = false): void {
    if (!this.el || !this.spec) return;
    const s = this.spec;
    if (full) {
      this.el.innerHTML = `<div class="portrait"></div><div class="body">
        <div class="who">${escapeHtml(s.who)}</div>
        ${s.note ? `<div class="note">${escapeHtml(s.note)}</div>` : ''}
        <div class="q">${escapeHtml(s.question)}</div>
        <div class="opts"></div>
        <div class="foot"><span>${escapeHtml(s.footer || '')}</span><span>← → choose · E answer · Esc leave</span></div>
      </div>`;
      const img = portrait(s.portrait);
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      c.getContext('2d')!.drawImage(img, 0, 0);
      this.el.querySelector('.portrait')!.appendChild(c);
    }
    this.el.querySelector('.opts')!.innerHTML = s.options
      .map((o, i) => `<button data-i="${i}" class="${i === this.sel ? 'on' : ''}">${i === this.sel ? '▶ ' : ''}${escapeHtml(o)}</button>`).join('');
  }
}
