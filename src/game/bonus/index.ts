// Bonus rounds after a level clear: each completed challenge unlocks one round.
// BonusRunner is a Game overlay (intro card -> play -> result card) that draws
// the mini-game on the main canvas; bonusMenu adds keyboard navigation to the
// level-clear screen's buttons.
import type { Game } from '../game';
import { input } from '../../engine/input';
import { escapeHtml } from '../hud';
import { BONUS_ROUNDS, bonusAlreadyPaid, payBonus, unlockedRounds } from '../catalog';
import { PALETTES } from './common';
import type { BonusGame } from './common';
import { ROUND_CLASSES } from './rounds';

const CSS = `
.bonus-hud { position: absolute; left: 0; right: 0; top: 0.5em; display: flex; justify-content: space-between; padding: 0 1em; text-shadow: 0.12em 0.12em 0 #000; pointer-events: none; }
.bonus-hud .bt { font-size: 1.3em; }
.bonus-hud .bd { color: #ff9cf0; }
.bonus-hud .bs { color: #ffd447; font-size: 0.8em; align-self: center; }
.bonus-card { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(11, 15, 34, 0.72); pointer-events: auto; }
.bonus-card .panel { max-width: 80%; text-align: center; align-items: center; }
.bonus-card .big { font-size: 2em; color: #ff9cf0; }
`;
let styled = false;
function injectCss(): void {
  if (styled) return;
  styled = true;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
}

export function createRound(levelId: string, round: number): BonusGame {
  const Cls = ROUND_CLASSES[round];
  return new Cls(levelId, PALETTES[levelId] || PALETTES['1']);
}

export class BonusRunner {
  private phase: 'intro' | 'play' | 'result' = 'intro';
  private game: BonusGame;
  private el: HTMLElement;
  private wait = 20;
  paid = 0;

  constructor(private g: Game, readonly levelId: string, readonly round: number, private done: () => void) {
    injectCss();
    this.game = createRound(levelId, round);
    this.el = document.createElement('div');
    (document.getElementById('ui') || document.body).appendChild(this.el);
    this.el.addEventListener('click', e => { if ((e.target as HTMLElement).closest('[data-go]')) this.advance(); });
    g.scene = 'bonus';
    g.hud.show(false);
    g.overlay = this;
    this.card();
  }

  private card(): void {
    const def = BONUS_ROUNDS[this.round];
    const paidBefore = bonusAlreadyPaid(this.g.state, this.levelId, this.round);
    if (this.phase === 'intro') {
      this.el.innerHTML = `<div class="bonus-card"><div class="panel">
        <div class="kicker">Bonus round · ${def.seconds} s · ${paidBefore ? 'replay for fun (dust already paid)' : `up to ${def.maxDust} dust`}</div>
        <h1>${escapeHtml(def.name)}</h1>
        <p class="lede">${escapeHtml(def.blurb)}</p>
        <p class="note">${escapeHtml(def.controls)} · Esc quits</p>
        <div class="buttons"><button class="primary" data-go>Start ▶</button></div></div></div>`;
    } else if (this.phase === 'result') {
      const got = this.game.dust;
      this.el.innerHTML = `<div class="bonus-card"><div class="panel">
        <div class="kicker">${escapeHtml(def.name)} · time!</div>
        <div class="big">+${this.paid} dust</div>
        <p class="lede">${this.paid ? `You collected ${got}${got > def.maxDust ? ` (capped at ${def.maxDust})` : ''}. Spend it at the next store!` : paidBefore && got ? `You collected ${got}. This round already paid out this run, so it's just for glory.` : 'No dust this time. Have another go!'}</p>
        <div class="buttons"><button class="primary" data-go>Back ▶</button></div></div></div>`;
    } else {
      this.el.innerHTML = `<div class="bonus-hud"><span class="bt"></span><span class="bs"></span><span class="bd"></span></div>`;
    }
  }

  private advance(): void {
    if (this.wait > 0) return;
    if (this.phase === 'intro') { this.phase = 'play'; this.card(); this.g.sfx('jingle'); }
    else if (this.phase === 'result') this.finish();
  }

  private finish(): void {
    this.el.remove();
    if (this.g.overlay === this) this.g.overlay = null;
    this.g.scene = 'clear';
    this.done();
  }

  update(g: Game): void {
    if (this.wait > 0) this.wait--;
    if (this.phase === 'play') {
      if (input.pressed('pause')) { this.phase = 'result'; this.paid = 0; this.wait = 20; this.card(); return; }
      const before = this.game.dust;
      this.game.update();
      if (this.game.dust > before) g.sfx('dust');
      if (this.game.done) {
        this.paid = payBonus(g.state, this.levelId, this.round, this.game.dust);
        g.sfx('win');
        this.phase = 'result'; this.wait = 30; this.card();
        return;
      }
      const q = (s: string) => this.el.querySelector(s) as HTMLElement | null;
      const bt = q('.bt'), bd = q('.bd'), bs = q('.bs');
      if (bt) bt.textContent = this.game.timeLeft.toFixed(1) + 's';
      if (bd) bd.textContent = `DUST ${this.game.dust}`;
      if (bs) bs.textContent = this.game.status;
    } else if (input.keyPressed('Enter') || input.pressed('confirm')) this.advance();
    else if (this.phase === 'intro' && input.pressed('pause')) { this.phase = 'result'; this.paid = 0; this.finish(); }
  }

  render(ctx: CanvasRenderingContext2D): void {
    this.game.draw(ctx);
  }
}

/**
 * Keyboard navigation for the level-clear screen: Up/Down (or Left/Right) move
 * between buttons, Enter / Z / E presses the highlighted one. Mouse still works.
 */
export class MenuNav {
  private sel = 0;
  constructor(private g: Game, private root: HTMLElement) {
    g.overlay = this;
    // Start on the first round not yet played, otherwise on "Next level".
    const bs = this.buttons();
    const fresh = bs.findIndex(b => b.dataset.bonus !== undefined && b.dataset.played === undefined);
    this.sel = fresh >= 0 ? fresh : Math.max(0, bs.length - 1);
    this.mark();
  }
  private buttons(): HTMLButtonElement[] { return [...this.root.querySelectorAll('.buttons button')] as HTMLButtonElement[]; }
  private mark(): void { this.buttons().forEach((b, i) => b.classList.toggle('primary', i === this.sel)); }
  update(g: Game): void {
    const bs = this.buttons();
    if (!this.root.isConnected || !bs.length || !this.root.closest('.show')) { if (g.overlay === this) g.overlay = null; return; }
    if (input.pressed('up') || input.pressed('left')) { this.sel = (this.sel + bs.length - 1) % bs.length; this.mark(); }
    else if (input.pressed('down') || input.pressed('right')) { this.sel = (this.sel + 1) % bs.length; this.mark(); }
    else if (input.pressed('confirm')) { g.overlay = null; bs[this.sel].click(); }
  }
}

/** HTML for the level-clear screen's bonus buttons (placed before "Next level"). */
export function bonusButtons(game: Game): string {
  const s = game.state;
  return unlockedRounds(s, s.levelId).map(i => {
    const def = BONUS_ROUNDS[i];
    const paid = bonusAlreadyPaid(s, s.levelId, i);
    return `<button data-bonus="${i}"${paid ? ' data-played' : ''}>★ ${escapeHtml(def.name)} <small>${paid ? '(played)' : `· up to ${def.maxDust} dust`}</small></button>`;
  }).join('');
}

/** Wire up the level-clear screen: bonus buttons start rounds, keyboard navigation. */
export function bonusMenu(game: Game, root: HTMLElement, reopen: () => void): void {
  root.querySelectorAll('[data-bonus]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const round = Number((b as HTMLElement).dataset.bonus);
    root.classList.remove('show');
    root.innerHTML = '';
    new BonusRunner(game, game.state.levelId, round, reopen);
  }));
  new MenuNav(game, root);
}
