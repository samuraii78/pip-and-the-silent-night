// "The Carol Lock": the music box in the great hall plays the phrase; the bell keypad
// on the ramparts (station 'p' by the vault firewall) opens the vault when Pip plays it back.
import { Entity } from '../../entities/entity';
import type { Game } from '../../game/game';
import { line } from '../../game/script';
import { escapeHtml } from '../../game/hud';
import { l3 } from './state';
import { BELL_COLORS, BELL_NAMES, BELL_COUNT } from './carol';
import { playBell, playSour } from './bells';
import { openFirewall } from './firewalls';

const NOTE_GAP = 30;

/** Wind-up music box. Plays the Carol Lock phrase with sound and floating coloured notes. */
export class MusicBox extends Entity {
  kind = 'musicbox';
  useLabel = 'Wind up';
  layer = 0;
  private playT = -1;
  private notes: { bell: number; t: number }[] = [];
  constructor(x: number, y: number) { super(x + 2, y + 8); this.w = 12; this.h = 8; }

  onUse(game: Game): void {
    if (this.playT >= 0) return;
    const start = () => { this.playT = 0; l3.heardTune = true; };
    if (!l3.said.has('musicbox')) { l3.said.add('musicbox'); game.say([line('L3-CL-04')], start); }
    else start();
  }

  update(): void {
    this.t++;
    for (const n of this.notes) n.t++;
    this.notes = this.notes.filter(n => n.t < 70);
    if (this.playT < 0) return;
    const phrase = l3.carol.phrase;
    if (this.playT % NOTE_GAP === 10) {
      const i = Math.floor(this.playT / NOTE_GAP);
      if (i < phrase.length) { playBell(phrase[i]); this.notes.push({ bell: phrase[i], t: 0 }); }
    }
    this.playT++;
    if (this.playT > phrase.length * NOTE_GAP + 20) this.playT = -1;
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y), open = this.playT >= 0;
    ctx.fillStyle = '#8a5a35'; ctx.fillRect(x, y + 2, 12, 6);
    ctx.fillStyle = '#ffd447'; ctx.fillRect(x, y + 2, 12, 1); ctx.fillRect(x + 5, y + 4, 2, 2);
    ctx.fillStyle = '#a0683c';
    if (open) ctx.fillRect(x, y - 4, 2, 6); else ctx.fillRect(x, y, 12, 2);
    if (open) { // a tiny twirling dancer
      ctx.fillStyle = '#ff9cf0'; ctx.fillRect(x + 6 + ((game.frame >> 3) % 2), y - 2, 1, 4); ctx.fillRect(x + 5, y, 3, 1);
    }
    // Wind-up key
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(x + 12, y + 4, 2, 1); ctx.fillRect(x + 13, y + 3 + ((game.frame >> 4) % 2), 1, 3);
    ctx.font = '6px monospace';
    ctx.textAlign = 'center';
    for (const n of this.notes) {
      const ny = y - 6 - n.t * 0.5, nx = x + 6 + Math.sin(n.t / 8) * 4;
      ctx.globalAlpha = Math.max(0, 1 - n.t / 70);
      ctx.fillStyle = BELL_COLORS[n.bell];
      ctx.fillRect(Math.round(nx) - 2, Math.round(ny), 3, 2); ctx.fillRect(Math.round(nx), Math.round(ny) - 5, 1, 5); ctx.fillRect(Math.round(nx) + 1, Math.round(ny) - 5, 2, 1);
      ctx.fillText(String(n.bell + 1), Math.round(nx) + 6, Math.round(ny) + 1);
      ctx.globalAlpha = 1;
    }
  }
}

/** Bell keypad next to the rampart vault. */
export class CarolStation extends Entity {
  kind = 'station';
  useLabel = 'Bells';
  layer = 0;
  private flashT = 0;
  constructor(x: number, y: number) { super(x + 1, y + 4); this.w = 14; this.h = 12; }

  update(): void { this.t++; if (this.flashT > 0) this.flashT--; }

  onUse(game: Game): void {
    const lock = l3.carol;
    if (lock.solved) { game.toast('The vault is open. The bells look very pleased with themselves.', 120); return; }
    if (lock.cooldown > 0) { game.toast(`The bells are sulking. Try again in ${Math.ceil(lock.cooldown / 60)} s.`, 90); return; }
    if (!l3.said.has('carol')) {
      l3.said.add('carol');
      const lines = [line('L3-CL-01')];
      if (!l3.heardTune) lines.push(line('L3-CL-02'));
      game.say(lines, () => this.open(game));
    } else this.open(game);
  }

  private open(game: Game): void {
    openKeypad(game, solved => {
      if (!solved) return;
      this.flashT = 120;
      game.state.level.puzzlesSolved.add('carol');
      const vault = l3.firewalls.find(f => f.vault);
      if (vault) openFirewall(game, vault, 'The vault firewall hums the tune back and melts away.');
      game.burst(this.cx, this.y, '#ffd447', 20, 2);
      game.say([line('L3-CL-03')]);
    });
  }

  draw(ctx: CanvasRenderingContext2D, game: Game): void {
    const x = Math.round(this.x), y = Math.round(this.y);
    ctx.fillStyle = '#5a3620'; ctx.fillRect(x + 1, y + 4, 12, 8);
    ctx.fillStyle = '#3b3b4a'; ctx.fillRect(x, y + 2, 14, 3);
    for (let i = 0; i < BELL_COUNT; i++) {
      const lit = l3.carol.solved ? (game.frame >> 3) % BELL_COUNT === i || this.flashT > 0 : true;
      ctx.fillStyle = lit ? BELL_COLORS[i] : '#3b3b4a';
      ctx.fillRect(x + 1 + i * 3, y, 2, 2);
    }
    if (l3.carol.cooldown > 0) { ctx.fillStyle = '#d8283c'; ctx.fillRect(x + 6, y + 7, 2, 2); }
    else { ctx.fillStyle = '#00e5c0'; ctx.fillRect(x + 6, y + 7, 2, 2); }
  }
}

// ---------------- keypad overlay ----------------

const CSS = `
.carol-pad { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(11,15,34,0.72); pointer-events: auto; }
.carol-box { background: #24142e; border: 0.35em solid #c9a8ff; padding: 0.8em 1.2em; display: flex; flex-direction: column; gap: 0.5em; align-items: center; min-width: 70%; }
.carol-title { color: #ffd447; font-size: 1.2em; letter-spacing: 0.1em; }
.carol-sub { font-family: system-ui, sans-serif; font-size: 0.75em; color: #d6dcf5; }
.carol-slots { display: flex; gap: 0.4em; font-size: 1.1em; }
.carol-slots span { width: 1.4em; text-align: center; border-bottom: 0.12em solid #6d6385; }
.carol-bells { display: flex; gap: 0.6em; }
.carol-bells button { width: 3.2em; height: 3.6em; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 0.1em; background: #12172e; border: 0.15em solid transparent; color: #f4f8ff; }
.carol-bells button.sel { border-color: #f4f8ff; }
.carol-bells button.lit { transform: translateY(-0.2em); filter: brightness(1.5); }
.carol-bells i { display: block; width: 1.6em; height: 1.6em; clip-path: polygon(35% 0, 65% 0, 75% 20%, 80% 70%, 100% 85%, 100% 100%, 0 100%, 0 85%, 20% 70%, 25% 20%); }
.carol-bells b { font-weight: 400; font-size: 0.8em; }
.carol-msg { font-family: system-ui, sans-serif; font-size: 0.8em; min-height: 1.3em; color: #f4f8ff; }
.carol-foot { font-family: system-ui, sans-serif; font-size: 0.65em; color: #b9c2e8; }
.carol-foot button { font-size: 1em; padding: 0.1em 0.6em; margin-left: 0.6em; }
`;
let cssDone = false;

/** Open the bell keypad. Keyboard: 1–5 strike a bell, ←/→ pick (and hear) one, Enter/Space/E strike, Esc leave. Mouse works too. */
export function openKeypad(game: Game, done: (solved: boolean) => void): void {
  if (!cssDone) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); cssDone = true; }
  const lock = l3.carol;
  const el = document.createElement('div');
  el.className = 'carol-pad';
  document.getElementById('ui')!.appendChild(el);
  game.scene = 'menu';
  game.hud.show(false);
  let sel = 0, lit = -1, closed = false, litTimer = 0;
  let msg = l3.heardTune ? 'Play the music box tune back on the bells.' : 'What was the tune? The music box in the great hall knows it.';

  const render = () => {
    const slots = lock.phrase.map((_, i) => i < lock.entered.length ? BELL_NAMES[lock.entered[i]] : '?');
    el.innerHTML = `<div class="carol-box">
      <div class="carol-title">THE CAROL LOCK</div>
      <div class="carol-sub">Repeat the tune the music box played</div>
      <div class="carol-slots">${slots.map(s => `<span>${escapeHtml(s)}</span>`).join('')}</div>
      <div class="carol-bells">${BELL_NAMES.map((n, i) => `<button data-bell="${i}" class="${i === sel ? 'sel' : ''} ${i === lit ? 'lit' : ''}"><i style="background:${BELL_COLORS[i]}"></i><b>${i + 1} · ${n}</b></button>`).join('')}</div>
      <div class="carol-msg">${escapeHtml(msg)}</div>
      <div class="carol-foot">Tries ${'●'.repeat(lock.triesLeft)}${'○'.repeat(Math.max(0, lock.maxTries - lock.triesLeft))} · ←/→ listen to a bell (free) · 1–5 or Enter strike it · Esc to leave<button data-close="1">Leave</button></div>
    </div>`;
  };

  const close = (solved: boolean) => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    window.clearTimeout(litTimer);
    el.remove();
    game.scene = 'play';
    done(solved);
  };

  const strike = (b: number) => {
    if (closed || lock.solved || lock.cooldown > 0) return;
    sel = b;
    lit = b;
    window.clearTimeout(litTimer);
    litTimer = window.setTimeout(() => { lit = -1; if (!closed) render(); }, 220);
    const r = lock.strike(b);
    if (r === 'ok') { playBell(b); msg = `${BELL_NAMES[b]}... keep going.`; }
    else if (r === 'solved') { playBell(b); msg = 'The lock hums along, and clicks open!'; window.setTimeout(() => close(true), 900); }
    else if (r === 'wrong') { playBell(b); window.setTimeout(playSour, 260); msg = `Not quite: the bells went sour. ${lock.triesLeft} ${lock.triesLeft === 1 ? 'try' : 'tries'} left.`; }
    else if (r === 'locked') { playBell(b); window.setTimeout(playSour, 260); msg = 'Three wrong tunes. The bells are sulking for 20 seconds.'; window.setTimeout(() => { close(false); game.toast('The bells are sulking. Give them 20 seconds.', 150); }, 1100); }
    render();
  };

  // Capture phase: keys pressed here don't reach the game's own input while the keypad is open.
  const onKey = (e: KeyboardEvent) => {
    const c = e.code;
    let handled = true;
    const digit = /^(?:Digit|Numpad)([1-5])$/.exec(c);
    if (e.repeat) { /* swallow */ }
    else if (digit) strike(Number(digit[1]) - 1);
    // Moving the selection rings the bell softly, so the notes can be found by ear for free.
    else if (c === 'ArrowLeft' || c === 'KeyA') { sel = (sel + BELL_COUNT - 1) % BELL_COUNT; playBell(sel); render(); }
    else if (c === 'ArrowRight' || c === 'KeyD') { sel = (sel + 1) % BELL_COUNT; playBell(sel); render(); }
    else if (c === 'Enter' || c === 'Space' || c === 'KeyE' || c === 'KeyZ') strike(sel);
    else if (c === 'Escape') close(false);
    else handled = false;
    if (handled) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    const b = t.closest('[data-bell]') as HTMLElement | null;
    if (b) strike(Number(b.dataset.bell));
    else if (t.closest('[data-close]')) close(false);
  });
  render();
}

