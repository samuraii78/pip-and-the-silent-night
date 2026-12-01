// Elf-OS terminal: a full-screen, menu-driven green-screen overlay used by puzzles
// (Flooded Vault pump, drawbridge winch, server-farm patch). Commands are picked
// from buttons (arrows + Enter / E, or mouse), never typed. Puzzles own the logic;
// this file only renders and routes input.
import type { Game } from './game';
import { input } from '../engine/input';
import { escapeHtml } from './hud';

export interface TerminalCommand {
  label: string;
  /** Typed out on screen when chosen, e.g. "valve 2 --open". */
  command: string;
  /** Run the command; return the output lines to print (prefix "!" for an error line). */
  run: () => string[];
}

export interface TerminalSpec {
  title: string;
  /** Status shown at the top right, e.g. "WATER 62%". Called on every redraw. */
  status?: () => string;
  /** Static or dynamic body above the log, e.g. an ASCII pipe diagram. */
  body?: () => string[];
  commands: () => TerminalCommand[];
  /** Return true to close automatically after a command (puzzle solved). */
  done?: () => boolean;
}

const EASTER_EGGS: [string, string][] = [
  ['rm -rf humbug', "Nice try. He's read-only."],
  ['make coffee', 'Cocoa only. This is the North Pole.'],
  ['sudo give presents', 'Santa is not in the sudoers file. Yet.'],
  ['ping santa', "Request timed out. He's a bit tied up."],
  ['help', 'Have you tried turning the sleigh off and on again?']
];

export class Terminal {
  private el: HTMLElement | null = null;
  private log: string[] = [];
  private sel = 0;
  private spec: TerminalSpec | null = null;
  private onClose: (() => void) | null = null;
  private showMore = false;

  open(game: Game, spec: TerminalSpec, onClose?: () => void): void {
    this.spec = spec;
    this.onClose = onClose || null;
    this.log = ['ELF-OS 7.0 ready.'];
    this.sel = 0;
    this.showMore = false;
    this.el = document.createElement('div');
    this.el.className = 'terminal';
    document.getElementById('ui')!.appendChild(this.el);
    this.el.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('[data-i]') as HTMLElement | null;
      if (b) { this.sel = Number(b.dataset.i); this.choose(game); }
    });
    game.scene = 'menu';
    game.hud.show(false);
    this.render();
    const tick = () => {
      if (!this.el) return;
      const opts = this.options();
      if (input.pressed('left') || input.pressed('up')) this.sel = (this.sel + opts.length - 1) % opts.length;
      if (input.pressed('right') || input.pressed('down')) this.sel = (this.sel + 1) % opts.length;
      if (input.keyPressed('Enter') || input.pressed('use')) this.choose(game);
      else if (input.pressed('pause')) this.close(game);
      if (this.el) { this.render(); requestAnimationFrame(tick); }
    };
    requestAnimationFrame(tick);
  }

  private options(): { label: string; act: () => void }[] {
    const spec = this.spec!;
    if (this.showMore) {
      return [...EASTER_EGGS.map(([cmd, out]) => ({ label: cmd, act: () => { this.log.push('> ' + cmd, out); } })), { label: 'BACK', act: () => { this.showMore = false; this.sel = 0; } }];
    }
    return [
      ...spec.commands().map(c => ({ label: c.label, act: () => { this.log.push('> ' + c.command, ...c.run()); } })),
      { label: 'MORE…', act: () => { this.showMore = true; this.sel = 0; } },
      { label: 'EXIT', act: () => { this.closePending = true; } }
    ];
  }

  private closePending = false;

  private choose(game: Game): void {
    const opts = this.options();
    opts[Math.min(this.sel, opts.length - 1)].act();
    this.log = this.log.slice(-9);
    if (this.closePending || this.spec?.done?.()) { this.closePending = false; this.close(game); }
  }

  close(game: Game): void {
    this.el?.remove();
    this.el = null;
    game.scene = 'play';
    const cb = this.onClose; this.onClose = null; cb?.();
  }

  private render(): void {
    if (!this.el || !this.spec) return;
    const spec = this.spec;
    const opts = this.options();
    this.el.innerHTML = `<div class="crt">
      <div class="crt-top"><span>${escapeHtml(spec.title)}</span><span>${escapeHtml(spec.status?.() || '')}</span></div>
      <pre class="crt-body">${(spec.body?.() || []).map(escapeHtml).join('\n')}</pre>
      <div class="crt-log">${this.log.map(l => l.startsWith('!') ? `<div class="err">${escapeHtml(l.slice(1))}</div>` : `<div>${escapeHtml(l)}</div>`).join('')}<div>&gt; _</div></div>
      <div class="crt-opts">${opts.map((o, i) => `<button data-i="${i}" class="${i === this.sel ? 'on' : ''}">${i === this.sel ? '▶ ' : ''}${escapeHtml(o.label)}</button>`).join('')}</div>
    </div>`;
  }
}

export const terminal = new Terminal();
