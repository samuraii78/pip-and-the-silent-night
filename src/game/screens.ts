// Menu screens rendered as DOM overlays: title, level intro, level clear,
// pause, victory with initials entry, and the online boards.
import type { Game } from './game';
import type { LevelInfo } from '../world/level';
import { LEVELS } from '../world/level';
import type { input as Input } from '../engine/input';
import { fmtTime, fmtTimePrecise, escapeHtml } from './hud';
import { fetchScores, fetchTimes, submitScore } from '../api/leaderboard';
import { line } from './script';
import { bonusButtons, bonusMenu } from './bonus';

const CHALLENGE_NAMES: Record<string, string[]> = {
  '1': ['Find all 7 gifts', 'Solve both puzzles', 'Squash every Glitch Bug', 'Close both tickets inside SLA', 'Finish without being hit'],
  '2': ['Find all 7 gifts', 'Solve both puzzles', 'Update every outdated module', 'Close all tickets inside SLA', 'Beat the Yeti without a hit'],
  '3': ['Find all 6 gifts', 'Solve both puzzles', 'Unmask all 3 Phishing Elves', 'Close every ticket', 'Beat the Baron in under 60 s']
};

export class Screens {
  private el: HTMLElement;
  private onConfirm: (() => void) | null = null;
  private initials: string[] | null = null;
  private initialsIdx = 0;
  private resumePause: (() => void) | null = null;

  constructor(root: HTMLElement, private game: Game) {
    this.el = document.createElement('div');
    this.el.className = 'screen';
    root.appendChild(this.el);
    this.el.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
      if (b) this.act(b.dataset.act!);
    });
  }

  private open(html: string, onConfirm: (() => void) | null): void {
    this.el.innerHTML = `<div class="panel">${html}</div>`;
    this.el.classList.add('show');
    this.onConfirm = onConfirm;
    this.game.hud.show(false);
  }

  close(): void { this.el.classList.remove('show'); this.el.innerHTML = ''; this.onConfirm = null; this.initials = null; }

  update(inp: typeof Input): void {
    if (this.initials) {
      const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const cur = L.indexOf(this.initials[this.initialsIdx]);
      if (inp.pressed('up')) this.initials[this.initialsIdx] = L[(cur + 1) % 26];
      if (inp.pressed('down')) this.initials[this.initialsIdx] = L[(cur + 25) % 26];
      if (inp.pressed('right')) this.initialsIdx = Math.min(2, this.initialsIdx + 1);
      if (inp.pressed('left')) this.initialsIdx = Math.max(0, this.initialsIdx - 1);
      for (let i = 0; i < 26; i++) if (inp.keyPressed('Key' + L[i])) { this.initials[this.initialsIdx] = L[i]; this.initialsIdx = Math.min(2, this.initialsIdx + 1); }
      this.renderInitials();
      if (inp.keyPressed('Enter')) this.onConfirm?.();
      return;
    }
    if (inp.pressed('confirm')) this.onConfirm?.();
  }

  private act(a: string): void {
    if (a === 'start') { this.close(); this.game.startRun('1', true); }
    else if (a.startsWith('level')) { this.close(); this.game.startRun(a.slice(5), false); }
    else if (a === 'boards') this.boards();
    else if (a === 'title') this.title();
    else if (a === 'confirm') this.onConfirm?.();
  }

  title(): void {
    this.game.scene = 'title';
    const prologue = ['PR-01', 'PR-03', 'PR-04', 'PR-05', 'PR-06'].map(id => line(id));
    this.open(`
      <h1>Pip and the Silent Night</h1>
      <p class="lede">${prologue.map(l => `<b>${escapeHtml(l.who)}:</b> ${escapeHtml(l.text)}`).join('<br>')}</p>
      <div class="buttons">
        <button data-act="start" class="primary">Start run ▶</button>
        <button data-act="boards">High scores</button>
      </div>
      <div class="levels">Practice a level (not ranked): ${Object.values(LEVELS).map(l => `<button data-act="level${l.id}">${l.id} · ${escapeHtml(l.name)}</button>`).join('')}</div>
      <p class="keys">Arrows move · Z / Space jump · X hammer · C cocoa · V gadget · E talk, use · Esc pause · M mute</p>`, () => { this.close(); this.game.startRun('1', true); });
  }

  levelIntro(info: LevelInfo, done: () => void): void {
    this.open(`<div class="kicker">Level ${info.id} · ${escapeHtml(info.subtitle)}</div><h1>${escapeHtml(info.name)}</h1>
      <p class="lede">Find at least ${info.giftsNeeded} gifts, beat the boss, then head for the exit.</p>
      <div class="buttons"><button data-act="confirm" class="primary">Go! ▶</button></div>`, () => { this.close(); done(); });
  }

  levelClear(game: Game, next: (() => void) | null): void {
    const s = game.state;
    const ch = s.challenges[s.levelId] || [];
    const names = CHALLENGE_NAMES[s.levelId] || [];
    this.open(`<div class="kicker">Level ${s.levelId} clear</div><h1>${escapeHtml(game.level.info.name)}</h1>
      <div class="stats">
        <div><span>Time</span><b>${fmtTime(s.level.timeMs)}</b></div>
        <div><span>Gifts</span><b>${s.level.gifts}/${s.level.giftsTotal}</b></div>
        <div><span>Tickets closed</span><b>${s.level.ticketsClosed}/${s.level.ticketsTotal}</b></div>
        <div><span>Pixie dust</span><b>${s.dust}</b></div>
        <div><span>Score</span><b>${s.score.toLocaleString()}</b></div>
      </div>
      <h2>Challenges</h2>
      <ul class="challenges">${names.map((n, i) => `<li class="${ch[i] ? 'done' : ''}">${ch[i] ? '★' : '☆'} ${escapeHtml(n)}${ch[i] ? ' <em>bonus round unlocked</em>' : ''}</li>`).join('')}</ul>
      ${ch.some(Boolean) ? '<p class="note">Each challenge unlocks a bonus round. Rounds pay pixie dust the first time. ↑ ↓ choose · Enter play.</p>' : ''}
      <div class="buttons">${bonusButtons(game)}<button data-act="confirm" class="primary">${next ? 'Next level ▶' : 'Finish'}</button></div>`,
      () => { this.close(); if (next) next(); else this.title(); });
    game.scene = 'clear';
    bonusMenu(game, this.el, () => this.levelClear(game, next));
  }

  pause(resume: () => void): void {
    this.resumePause = resume;
    this.open(`<h1>Paused</h1><p class="lede">Esc to resume.</p><div class="buttons"><button data-act="confirm" class="primary">Resume</button><button data-act="title">Quit to title</button></div>`, () => this.closePause());
  }

  closePause(): void { this.close(); const r = this.resumePause; this.resumePause = null; r?.(); }

  victory(game: Game): void {
    const s = game.state;
    const ranked = s.fullRun;
    this.initials = ranked ? ['P', 'I', 'P'] : null;
    this.initialsIdx = 0;
    this.open(`<div class="kicker">Santa is free!</div><h1>Christmas is saved</h1>
      <div class="stats">
        <div><span>Total time</span><b>${fmtTime(s.totalMs)}</b></div>
        <div><span>Score</span><b>${s.score.toLocaleString()}</b></div>
        ${Object.entries(s.splits).map(([k, v]) => `<div><span>Level ${k}</span><b>${fmtTime(v)}</b></div>`).join('')}
      </div>
      ${ranked ? `<h2>Enter your initials</h2><div class="initials"></div><p class="note">Type letters or use arrows, then Enter.</p>` : '<p class="note">Practice runs are not ranked. Start from the title screen for the high score board.</p>'}
      <div class="buttons"><button data-act="confirm" class="primary">${ranked ? 'Submit score' : 'Back to title'}</button></div>`,
      async () => {
        if (!ranked) { this.title(); return; }
        const initials = this.initials!.join('');
        this.initials = null;
        const full = Object.keys(s.challenges).every(k => (s.challenges[k] || []).every(Boolean));
        const ok = await submitScore({ initials, score: s.score, totalMs: Math.round(s.totalMs), splits: s.splits, category: full ? 'full' : 'any' });
        this.boards(ok ? undefined : 'Could not reach the score server. Is `npm run dev` running?');
      });
    this.renderInitials();
  }

  private renderInitials(): void {
    const box = this.el.querySelector('.initials');
    if (!box || !this.initials) return;
    box.innerHTML = this.initials.map((c, i) => `<span class="${i === this.initialsIdx ? 'cur' : ''}">${c}</span>`).join('');
  }

  async boards(error?: string): Promise<void> {
    this.game.scene = 'menu';
    this.open('<h1>Nice List</h1><p class="lede">Loading…</p>', () => this.title());
    const [scores, times] = await Promise.all([fetchScores(), fetchTimes()]);
    const row = (e: { initials: string; score: number; totalMs: number; category: string }, i: number) =>
      `<tr><td>${i + 1}</td><td>${escapeHtml(e.initials)}</td><td class="num">${e.score.toLocaleString()}</td><td class="num">${fmtTimePrecise(e.totalMs)}</td><td>${e.category === 'full' ? '100%' : 'Any%'}</td></tr>`;
    this.open(`<h1>Nice List</h1>${error ? `<p class="error">${escapeHtml(error)}</p>` : ''}
      <div class="boards">
        <div><h2>High scores</h2><table><tr><th>#</th><th>Elf</th><th>Score</th><th>Time</th><th></th></tr>${scores.slice(0, 10).map(row).join('') || '<tr><td colspan="5">No scores yet. Be the first!</td></tr>'}</table></div>
        <div><h2>Best times</h2><table><tr><th>#</th><th>Elf</th><th>Score</th><th>Time</th><th></th></tr>${times.slice(0, 10).map(row).join('') || '<tr><td colspan="5">No runs yet.</td></tr>'}</table></div>
      </div>
      <div class="buttons"><button data-act="title" class="primary">Back</button></div>`, () => this.title());
  }
}
