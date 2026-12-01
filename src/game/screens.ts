// Menu screens rendered as DOM overlays: title, level intro, level clear,
// pause, victory with initials entry, and the online boards.
import type { Game } from './game';
import type { LevelInfo } from '../world/level';
import { LEVELS } from '../world/level';
import type { input as Input } from '../engine/input';
import { fmtTime, fmtTimePrecise, fmtDelta, escapeHtml } from './hud';
import { fetchScores, fetchTimes, submitRun, queueRun, flushQueue, pendingCount, type Category, type RunEntry } from '../api/leaderboard';
import { rankedSubmission, raceBest, endRankedRun, fullCategory } from '../api/run';
import { line } from './script';
import { bonusButtons, bonusMenu } from './bonus';
import { BONUS_ROUNDS } from './catalog';

/** The level's five challenges, each with the bonus round it unlocks (shown at the start and on pause). */
function challengeList(levelId: string): string {
  const names = CHALLENGE_NAMES[levelId] || [];
  return `<ul class="challenges intro">${names.map((n, i) => `<li>☆ ${escapeHtml(n)} <em>→ unlocks ${escapeHtml(BONUS_ROUNDS[i]?.name ?? 'a bonus round')}</em></li>`).join('')}</ul>`;
}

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
  /** Screen-specific keys (boards); returns true when it handled the frame. */
  private keys: ((inp: typeof Input) => boolean) | null = null;
  private boardAct: ((a: string) => void) | null = null;
  private boardsSeq = 0;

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

  close(): void { this.el.classList.remove('show'); this.el.innerHTML = ''; this.onConfirm = null; this.initials = null; this.keys = null; this.boardAct = null; this.boardsSeq++; }

  update(inp: typeof Input): void {
    if (this.initials) {
      const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const cur = L.indexOf(this.initials[this.initialsIdx]);
      let typed = false;
      for (let i = 0; i < 26; i++) if (inp.keyPressed('Key' + L[i])) { this.initials[this.initialsIdx] = L[i]; this.initialsIdx = Math.min(2, this.initialsIdx + 1); typed = true; }
      if (!typed) {
        // Arrow keys only: W/A/S/D are letters here, not directions.
        if (inp.keyPressed('ArrowUp')) this.initials[this.initialsIdx] = L[(cur + 1) % 26];
        if (inp.keyPressed('ArrowDown')) this.initials[this.initialsIdx] = L[(cur + 25) % 26];
        if (inp.keyPressed('ArrowRight')) this.initialsIdx = Math.min(2, this.initialsIdx + 1);
        if (inp.keyPressed('ArrowLeft') || inp.keyPressed('Backspace')) this.initialsIdx = Math.max(0, this.initialsIdx - 1);
      }
      this.renderInitials();
      if (inp.keyPressed('Enter')) this.onConfirm?.();
      return;
    }
    if (this.keys?.(inp)) return;
    if (inp.pressed('confirm')) this.onConfirm?.();
  }

  private act(a: string): void {
    if (a === 'start') { this.close(); this.game.startRun('1', true); }
    else if (a.startsWith('level')) { this.close(); this.game.startRun(a.slice(5), false); }
    else if (a === 'boards') this.boards();
    else if (a === 'title') this.title();
    else if (a === 'confirm') this.onConfirm?.();
    else if (a.startsWith('board:')) this.boardAct?.(a.slice(6));
  }

  title(): void {
    this.game.scene = 'title';
    this.open(`
      <h1>The Night Before Christmas</h1>
      <p class="lede">Christmas Eve. Baron Humbug has kidnapped Santa, scattered the presents and flooded the Wishlist Portal with bugs. One junior elf from the web team has until midnight to fix all of it. The story begins when you start a run.</p>
      <div class="buttons">
        <button data-act="start" class="primary">Start run ▶</button>
        <button data-act="boards">High scores</button>
      </div>
      <div class="levels">Practice a level (not ranked): ${Object.values(LEVELS).map(l => `<button data-act="level${l.id}">${l.id} · ${escapeHtml(l.name)}</button>`).join('')}</div>
      <p class="keys"><b>E talk to characters, shop, read, open</b> · Arrows move · Z / Space jump · X hammer · C cocoa · V gadget · Esc pause or skip dialogue · M mute · N music</p>`, () => { this.close(); this.game.startRun('1', true); });
  }

  levelIntro(info: LevelInfo, done: () => void): void {
    this.open(`<div class="kicker">Level ${info.id} · ${escapeHtml(info.subtitle)}</div><h1>${escapeHtml(info.name)}</h1>
      <p class="lede">Find at least ${info.giftsNeeded} gifts, beat the boss, then head for the exit.</p>
      <h2>Five challenges</h2>
      ${challengeList(info.id)}
      <p class="note">Each challenge you complete unlocks its bonus round on the level-clear screen. Bonus rounds pay pixie dust for the stores. Press Esc any time to see this list again.</p>
      <div class="buttons"><button data-act="confirm" class="primary">Go! ▶</button></div>`, () => { this.close(); done(); });
  }

  levelClear(game: Game, next: (() => void) | null, nextLabel = 'Next level ▶'): void {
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
      <div class="buttons">${bonusButtons(game)}<button data-act="confirm" class="primary">${next ? nextLabel : 'Finish'}</button></div>`,
      () => { this.close(); if (next) next(); else this.title(); });
    game.scene = 'clear';
    bonusMenu(game, this.el, () => this.levelClear(game, next, nextLabel));
  }

  pause(resume: () => void): void {
    this.resumePause = resume;
    const id = this.game.state.levelId;
    this.open(`<h1>Paused</h1><p class="lede">Esc to resume.</p>${id && CHALLENGE_NAMES[id] ? `<h2>This level's challenges</h2>${challengeList(id)}` : ''}<div class="buttons"><button data-act="confirm" class="primary">Resume</button><button data-act="title">Quit to title</button></div>`, () => this.closePause());
  }

  closePause(): void { this.close(); const r = this.resumePause; this.resumePause = null; r?.(); }

  victory(game: Game): void {
    const s = game.state;
    const ranked = s.fullRun;
    const best = ranked ? raceBest() : null;
    const category = fullCategory(s);
    this.initials = ranked ? ['P', 'I', 'P'] : null;
    this.initialsIdx = 0;
    let sending = false;
    const splitRows = Object.entries(s.splits).map(([k, v]) => {
      const par = (LEVELS[k]?.parSeconds ?? 0) * 1000;
      const b = best?.splits[k];
      return `<tr><td>${escapeHtml(LEVELS[k]?.name ?? 'Level ' + k)}</td><td class="num">${clock(par)}</td><td class="num ${v <= par ? 'ahead' : 'behind'}">${clock(v)}</td>${best ? `<td class="num ${b !== undefined && v <= b ? 'ahead' : 'behind'}">${b !== undefined ? fmtDelta(v - b) : ''}</td>` : ''}</tr>`;
    }).join('');
    this.open(`<div class="kicker">Santa is free!</div><h1>Christmas is saved</h1>
      <div class="stats">
        <div><span>Total time</span><b>${fmtTimePrecise(s.totalMs)}</b></div>
        <div><span>Score</span><b>${s.score.toLocaleString()}</b></div>
        <div><span>Category</span><b>${category === 'full' ? '100%' : 'Any%'}</b></div>
      </div>
      <table class="splits"><tr><th>Split</th><th class="num">Par</th><th class="num">This run</th>${best ? `<th class="num">vs best</th>` : ''}</tr>${splitRows}</table>
      ${ranked ? `<h2>Enter your initials</h2><div class="initials"></div><p class="note">Type letters, or arrows to pick. Backspace goes back. Enter sends your run to the Nice List.</p><p class="status" role="status"></p>` : '<p class="note">Practice runs are not ranked. Start from the title screen for the Nice List.</p>'}
      <div class="buttons"><button data-act="confirm" class="primary">${ranked ? 'Send to the Nice List' : 'Back to title'}</button></div>`,
      async () => {
        if (!ranked) { this.title(); return; }
        if (sending || !this.initials) return;
        sending = true;
        const initials = this.initials.join('');
        const status = this.el.querySelector('.status') as HTMLElement | null;
        if (status) { status.className = 'status'; status.textContent = 'Sending your run to the Nice List…'; }
        const saved = this.initials;
        this.initials = null;
        const sub = rankedSubmission(s, initials);
        const out = await submitRun(sub);
        if (out.status === 'rejected' && out.field === 'initials') {
          // Let them pick again; the run and its token are still good.
          this.initials = saved;
          sending = false;
          if (status) { status.className = 'status error'; status.textContent = out.error; }
          this.renderInitials();
          return;
        }
        endRankedRun();
        if (out.status === 'ok') {
          const r = out.result.ranks;
          const where: string[] = [];
          if (r?.scores.any) where.push(`#${r.scores.any} on the high scores`);
          if (r?.times?.any) where.push(`#${r.times.any} on best times`);
          const unverified = out.result.timeVerified ? '' : ' Your time had too long off the clock to verify, so it is on the high scores only.';
          this.boards({ highlightId: out.result.id, tab: 0, notice: `You're on the Nice List${where.length ? ': ' + where.join(' and ') : ''}!${unverified}`, lastRun: sub.splits });
        } else if (out.status === 'rejected') {
          this.boards({ error: `The Nice List elves couldn't accept this run: ${out.error}`, lastRun: sub.splits });
        } else {
          queueRun(sub);
          this.boards({ error: "Couldn't reach the Nice List. Your run is saved on this device; press R on this screen to try again.", lastRun: sub.splits });
        }
      });
    this.renderInitials();
  }

  private renderInitials(): void {
    const box = this.el.querySelector('.initials');
    if (!box || !this.initials) return;
    box.innerHTML = this.initials.map((c, i) => `<span class="${i === this.initialsIdx ? 'cur' : ''}">${c}</span>`).join('');
  }

  /**
   * The Nice List: high scores and best times, Any% and 100%.
   * Left/right switch board, up/down pick a run to see its splits,
   * R retries runs saved while offline, Enter or Esc goes back.
   */
  async boards(opts: BoardsOpts = {}): Promise<void> {
    this.game.scene = 'menu';
    this.open('<h1>Nice List</h1><p class="lede">Checking it twice…</p>', () => this.title());
    const seq = this.boardsSeq;
    const live = () => this.boardsSeq === seq;
    const notices: string[] = opts.notice ? [opts.notice] : [];
    let error = opts.error || '';
    let highlightId = opts.highlightId;

    const flush = async () => {
      const rep = await flushQueue();
      if (rep.sent.length) {
        notices.push(`Sent ${rep.sent.length} saved run${rep.sent.length > 1 ? 's' : ''} to the Nice List.`);
        highlightId = rep.sent[rep.sent.length - 1].result.id;
        error = '';
      }
      for (const r of rep.rejected) notices.push(`A saved run by ${r.sub.initials} wasn't accepted: ${r.error}`);
      return rep;
    };
    if (pendingCount()) await flush();

    const TABS: { kind: 'scores' | 'times'; cat: Category; label: string }[] = [
      { kind: 'scores', cat: 'any', label: 'High scores · Any%' },
      { kind: 'scores', cat: 'full', label: 'High scores · 100%' },
      { kind: 'times', cat: 'any', label: 'Best times · Any%' },
      { kind: 'times', cat: 'full', label: 'Best times · 100%' }
    ];
    let lists: (RunEntry[] | null)[] = [];
    const load = async () => {
      lists = await Promise.all(TABS.map(t => (t.kind === 'scores' ? fetchScores(t.cat) : fetchTimes(t.cat))));
    };
    await load();
    if (!live()) return;

    let tab = opts.tab ?? 0;
    const sel = TABS.map((_, i) => Math.max(0, (lists[i] || []).findIndex(e => e.id === highlightId)));
    const VISIBLE = 10;

    const render = () => {
      const list = lists[tab];
      const offline = lists.every(l => l === null);
      const t = TABS[tab];
      const idx = Math.min(sel[tab], Math.max(0, (list?.length ?? 1) - 1));
      sel[tab] = idx;
      const start = Math.max(0, Math.min(idx - Math.floor(VISIBLE / 2), (list?.length ?? 0) - VISIBLE));
      const rows = (list || []).slice(start, start + VISIBLE);
      const head = t.kind === 'scores'
        ? '<tr><th>#</th><th>Elf</th><th class="num">Score</th><th class="num">Time</th><th>Lvl</th></tr>'
        : `<tr><th>#</th><th>Elf</th><th class="num">Time</th>${Object.keys(LEVELS).map(k => `<th class="num">L${k}</th>`).join('')}</tr>`;
      const body = rows.map((e, j) => {
        const cls = [start + j === idx ? 'sel' : '', e.id === highlightId ? 'me' : ''].join(' ').trim();
        const cells = t.kind === 'scores'
          ? `<td class="num">${e.score.toLocaleString()}</td><td class="num">${clock(e.totalMs)}</td><td>${e.levels >= Object.keys(LEVELS).length ? 'Done' : e.levels}</td>`
          : `<td class="num">${clock(e.totalMs)}</td>${Object.keys(LEVELS).map(k => `<td class="num dim">${e.splits[k] !== undefined ? clock(e.splits[k]) : '–'}</td>`).join('')}`;
        return `<tr class="${cls}" data-act="board:row${start + j}"><td>${e.rank}</td><td>${escapeHtml(e.initials)}${e.category === 'full' && t.cat === 'any' ? ' <i class="tag">100%</i>' : ''}</td>${cells}</tr>`;
      }).join('');
      const empty = offline ? "Can't reach the Nice List right now." : list === null ? "Couldn't load this board." : t.kind === 'scores' ? 'No scores yet. Be the first!' : 'No finished runs yet. Be the first!';
      const pending = pendingCount();
      this.el.innerHTML = `<div class="panel nicelist">
        <h1>Nice List</h1>
        ${error ? `<p class="error">${escapeHtml(error)}</p>` : ''}
        ${notices.map(n => `<p class="notice">${escapeHtml(n)}</p>`).join('')}
        <div class="tabs" role="tablist">${TABS.map((x, i) => `<button role="tab" aria-selected="${i === tab}" class="${i === tab ? 'on' : ''}" data-act="board:tab${i}">${x.label}</button>`).join('')}</div>
        <div class="board-grid">
          <table class="board">${head}${body || `<tr><td colspan="6" class="dim">${empty}</td></tr>`}</table>
          <div class="detail">${list && list[idx] ? detail(list[idx], opts.lastRun) : ''}</div>
        </div>
        <p class="keys">← → board · ↑ ↓ pick a run · ${pending ? `R retry ${pending} saved run${pending > 1 ? 's' : ''} · ` : ''}Enter back</p>
        <div class="buttons"><button data-act="title" class="primary">Back</button>${pending ? `<button data-act="board:retry">Retry saved runs (${pending})</button>` : ''}</div>
      </div>`;
    };

    let busy = false;
    const retry = async () => {
      if (busy || !pendingCount()) return;
      busy = true;
      error = '';
      notices.length = 0;
      notices.push('Sending saved runs…');
      render();
      notices.length = 0;
      const rep = await flush();
      if (!live()) return;
      if (rep.left) error = "Still can't reach the Nice List. Your runs stay saved on this device.";
      await load();
      if (!live()) return;
      TABS.forEach((_, i) => { const f = (lists[i] || []).findIndex(e => e.id === highlightId); if (f >= 0) sel[i] = f; });
      busy = false;
      render();
    };

    this.boardAct = a => {
      if (a.startsWith('tab')) tab = Number(a.slice(3));
      else if (a.startsWith('row')) sel[tab] = Number(a.slice(3));
      else if (a === 'retry') { void retry(); return; }
      render();
    };
    this.keys = inp => {
      const n = lists[tab]?.length ?? 0;
      let changed = true;
      if (inp.pressed('left')) tab = (tab + TABS.length - 1) % TABS.length;
      else if (inp.pressed('right')) tab = (tab + 1) % TABS.length;
      else if (inp.pressed('up')) sel[tab] = Math.max(0, sel[tab] - 1);
      else if (inp.pressed('down')) sel[tab] = Math.min(Math.max(0, n - 1), sel[tab] + 1);
      else if (inp.keyPressed('KeyR')) { void retry(); changed = false; }
      else if (inp.pressed('pause') || inp.pressed('confirm')) { this.title(); return true; }
      else changed = false;
      if (changed) render();
      return true;
    };
    render();
  }
}

interface BoardsOpts {
  error?: string;
  notice?: string;
  /** Run id to highlight (the player's new entry). */
  highlightId?: number;
  /** 0 high scores Any%, 1 high scores 100%, 2 best times Any%, 3 best times 100%. */
  tab?: number;
  /** The player's own splits, to compare against the selected run. */
  lastRun?: Record<string, number>;
}

/** The boards' clock: mm:ss.t (tenths). */
const clock = fmtTimePrecise;

/** Splits of one run against par and, if there is one, the player's last run. */
function detail(e: RunEntry, last?: Record<string, number>): string {
  const ids = Object.keys(LEVELS);
  const lastTotal = last ? Object.values(last).reduce((a, b) => a + b, 0) : 0;
  const cmp = (mine: number | undefined, theirs: number | undefined) =>
    mine === undefined || theirs === undefined ? '<td></td>' : `<td class="num ${mine <= theirs ? 'ahead' : 'behind'}">${clock(mine)}</td>`;
  const rows = ids.map(k => {
    const par = LEVELS[k].parSeconds * 1000;
    const v = e.splits[k];
    return `<tr><td>${escapeHtml(LEVELS[k].name)}</td><td class="num dim">${clock(par)}</td><td class="num ${v !== undefined && v <= par ? 'ahead' : ''}">${v !== undefined ? clock(v) : '–'}</td>${last ? cmp(last[k], v) : ''}</tr>`;
  }).join('');
  const parTotal = ids.reduce((a, k) => a + LEVELS[k].parSeconds * 1000, 0);
  const date = new Date(e.at);
  return `<h2>#${e.rank} ${escapeHtml(e.initials)} · ${e.category === 'full' ? '100%' : 'Any%'}</h2>
    <table class="splits"><tr><th>Split</th><th class="num">Par</th><th class="num">Run</th>${last ? '<th class="num">Yours</th>' : ''}</tr>${rows}
    <tr class="total"><td>Total</td><td class="num dim">${clock(parTotal)}</td><td class="num">${clock(e.totalMs)}</td>${last ? cmp(lastTotal, e.levels >= ids.length ? e.totalMs : undefined) : ''}</tr></table>
    <p class="note">${e.score.toLocaleString()} points · ${isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}${e.timeVerified ? '' : ' · time not verified'}</p>`;
}
