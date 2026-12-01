// Layered sound effects. Each recipe schedules a handful of short voices at time t
// and returns how long it rings (used by the voice limiter).
import type { Synth, Out } from './synth';

export const SFX_NAMES = [
  // Original names (kept for existing callers)
  'jump', 'jingle', 'gift', 'dust', 'hit', 'hurt', 'break', 'melt', 'spring', 'checkpoint', 'talk', 'boss', 'win', 'buy', 'error',
  // Movement and tools
  'land', 'stepSnow', 'stepStone', 'stepIce', 'stepWood', 'hammer', 'cocoa', 'splash',
  // World
  'chest', 'tool', 'crumble', 'zap', 'lever',
  'ticketOpen', 'ticketClose', 'ticketBreach',
  // Fights
  'defeat', 'bossHit', 'bossDefeat', 'respawn',
  // UI
  'menuMove', 'menuConfirm', 'key', 'blip'
] as const;
export type SfxName = (typeof SFX_NAMES)[number];

type Recipe = (s: Synth, t: number, o: Out, p: number) => number;

const r = (a: number, b: number) => a + Math.random() * (b - a);

export const RECIPES: Record<SfxName, Recipe> = {
  jump(s, t, o) {
    s.tone(t, 0.12, o, 'pulse25', 280, 640, 0.13, 0.003);
    s.tone(t, 0.08, o, 'triangle', 560, 1100, 0.08);
    s.noise(t, 0.06, o, { type: 'highpass', f: 3000, vol: 0.03 });
    return 0.15;
  },
  jingle(s, t, o) { // double jump: a jingle-bell flourish
    s.drum('x', t, 1, o);
    s.drum('x', t + 0.05, 0.8, o);
    s.tone(t, 0.25, o, 'sine', 1568, 1568, 0.09);
    s.tone(t + 0.05, 0.3, o, 'sine', 2093, 2093, 0.08);
    s.tone(t, 0.1, o, 'pulse25', 520, 900, 0.06);
    return 0.35;
  },
  land(s, t, o, p) { // p = impact strength 0..1
    const v = 0.4 + 0.6 * Math.min(1, p);
    s.tone(t, 0.12, o, 'sine', 150, 55, 0.35 * v);
    s.noise(t, 0.09, o, { type: 'lowpass', f: 900, vol: 0.12 * v });
    return 0.14;
  },
  stepSnow(s, t, o) {
    s.noise(t, 0.07, o, { type: 'bandpass', f: r(1100, 1500), q: 1.5, vol: 0.07, attack: 0.012 });
    s.noise(t + 0.02, 0.05, o, { type: 'highpass', f: 4500, vol: 0.02 });
    return 0.08;
  },
  stepStone(s, t, o) {
    s.noise(t, 0.035, o, { type: 'bandpass', f: r(2400, 3000), q: 2, vol: 0.06 });
    s.tone(t, 0.04, o, 'sine', r(260, 320), 180, 0.08);
    return 0.05;
  },
  stepIce(s, t, o) {
    s.tone(t, 0.06, o, 'sine', r(2400, 2900), 2200, 0.035);
    s.noise(t, 0.04, o, { type: 'highpass', f: 6000, vol: 0.04 });
    return 0.07;
  },
  stepWood(s, t, o) {
    s.tone(t, 0.06, o, 'triangle', r(190, 230), 150, 0.14);
    s.noise(t, 0.03, o, { type: 'bandpass', f: 900, q: 3, vol: 0.05 });
    return 0.07;
  },
  hammer(s, t, o) { // whoosh
    s.noise(t, 0.16, o, { type: 'bandpass', f: 500, f2: 2400, q: 1.8, vol: 0.18, attack: 0.04 });
    s.tone(t, 0.12, o, 'sine', 180, 320, 0.04, 0.03);
    return 0.18;
  },
  hit(s, t, o) { // impact on something that takes damage
    s.tone(t, 0.12, o, 'sine', 170, 60, 0.4);
    s.tone(t, 0.06, o, 'square', 320, 140, 0.07);
    s.noise(t, 0.08, o, { type: 'bandpass', f: 1800, q: 0.8, vol: 0.22 });
    return 0.14;
  },
  cocoa(s, t, o) { // throw: a warm bubbly blorp
    s.tone(t, 0.1, o, 'sine', 320, 640, 0.14);
    s.tone(t + 0.05, 0.1, o, 'sine', 480, 820, 0.09);
    s.noise(t, 0.12, o, { type: 'lowpass', f: 1400, vol: 0.06, attack: 0.02 });
    return 0.18;
  },
  splash(s, t, o) {
    s.noise(t, 0.22, o, { type: 'lowpass', f: 2600, f2: 600, vol: 0.14 });
    s.tone(t + 0.02, 0.07, o, 'sine', 1300, 700, 0.05);
    s.tone(t + 0.07, 0.06, o, 'sine', 1700, 900, 0.035);
    return 0.24;
  },
  melt(s, t, o) { // ice melts: sizzle plus a falling drip
    s.noise(t, 0.35, o, { type: 'highpass', f: 5000, vol: 0.09, attack: 0.02 });
    s.tone(t, 0.25, o, 'sine', 1100, 320, 0.12);
    s.tone(t + 0.18, 0.12, o, 'sine', 1500, 900, 0.07);
    return 0.36;
  },
  break(s, t, o) { // brick break: crunch plus clattering bits
    s.noise(t, 0.25, o, { type: 'lowpass', f: 1600, f2: 300, vol: 0.32 });
    s.tone(t, 0.12, o, 'sine', 120, 45, 0.3);
    for (let i = 0; i < 4; i++) s.tone(t + 0.04 + i * r(0.03, 0.05), 0.04, o, 'square', r(260, 520), r(120, 200), 0.04);
    return 0.3;
  },
  gift(s, t, o) { // sparkly arpeggio
    const notes = [1047, 1319, 1568, 2093, 2637];
    notes.forEach((f, i) => s.bellTone(t + i * 0.045, f, 0.5, 0.05, o));
    s.tone(t, 0.18, o, 'pulse25', 523, 1047, 0.05);
    s.drum('x', t + 0.12, 0.6, o);
    return 0.5;
  },
  dust(s, t, o) {
    const f = [2093, 2349, 2637, 3136][Math.floor(Math.random() * 4)];
    s.tone(t, 0.12, o, 'sine', f, f, 0.06);
    s.tone(t + 0.03, 0.1, o, 'sine', f * 1.5, f * 1.5, 0.03);
    return 0.13;
  },
  tool(s, t, o) { // new tool: a bigger flourish
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => s.tone(t + i * 0.06, 0.22, o, 'pulse25', f, f, 0.07));
    s.bellTone(t + 0.36, 2093, 0.9, 0.07, o);
    s.drum('x', t + 0.36, 1, o);
    return 1;
  },
  chest(s, t, o) { // creak, then sparkle
    s.tone(t, 0.18, o, 'sawtooth', 90, 140, 0.04, 0.05, 'lin');
    s.noise(t, 0.15, o, { type: 'bandpass', f: 700, q: 6, vol: 0.05, attack: 0.05 });
    [1319, 1568, 2093, 2637].forEach((f, i) => s.bellTone(t + 0.18 + i * 0.05, f, 0.6, 0.05, o));
    return 0.8;
  },
  spring(s, t, o) { // boing
    s.tone(t, 0.3, o, 'sine', 180, 760, 0.25);
    s.tone(t, 0.3, o, 'triangle', 90, 380, 0.08);
    s.tone(t + 0.12, 0.2, o, 'sine', 720, 560, 0.06);
    return 0.32;
  },
  crumble(s, t, o) {
    s.noise(t, 0.4, o, { type: 'lowpass', f: 900, f2: 250, vol: 0.12, attack: 0.05 });
    for (let i = 0; i < 3; i++) s.tone(t + 0.05 + i * 0.08, 0.05, o, 'triangle', r(140, 220), 100, 0.06);
    return 0.42;
  },
  zap(s, t, o) {
    s.tone(t, 0.22, o, 'sawtooth', 62, 58, 0.06);
    s.tone(t, 0.22, o, 'square', 124, 120, 0.03);
    s.noise(t, 0.18, o, { type: 'bandpass', f: 3200, q: 3, vol: 0.05 });
    return 0.24;
  },
  lever(s, t, o) {
    s.tone(t, 0.08, o, 'square', 140, 90, 0.08);
    s.noise(t, 0.12, o, { type: 'bandpass', f: 1200, q: 2, vol: 0.12 });
    s.tone(t + 0.1, 0.2, o, 'sine', 110, 50, 0.3);
    return 0.32;
  },
  checkpoint(s, t, o) {
    [784, 988, 1175, 1568].forEach((f, i) => s.bellTone(t + i * 0.07, f, 1.0, 0.06, o));
    return 1;
  },
  talk(s, t, o) {
    s.tone(t, 0.05, o, 'pulse25', 700, 760, 0.05);
    return 0.06;
  },
  blip(s, t, o, p) { // dialogue voice; p = pitch in Hz
    s.tone(t, 0.045, o, 'pulse25', p, p * 1.06, 0.035, 0.002);
    s.tone(t, 0.04, o, 'triangle', p * 2, p * 2, 0.02);
    return 0.05;
  },
  ticketOpen(s, t, o) { // new-ticket notification: ding-dong
    s.bellTone(t, 1319, 0.5, 0.06, o);
    s.bellTone(t + 0.14, 1047, 0.6, 0.06, o);
    return 0.7;
  },
  ticketClose(s, t, o) { // resolved: rising chime and a till
    [1047, 1319, 1568].forEach((f, i) => s.tone(t + i * 0.06, 0.15, o, 'square', f, f, 0.04));
    s.bellTone(t + 0.18, 2093, 0.7, 0.07, o);
    s.drum('x', t + 0.18, 0.8, o);
    return 0.8;
  },
  ticketBreach(s, t, o) {
    s.tone(t, 0.18, o, 'square', 330, 320, 0.06);
    s.tone(t + 0.2, 0.3, o, 'square', 233, 220, 0.06);
    s.tone(t, 0.5, o, 'sawtooth', 110, 100, 0.03);
    return 0.5;
  },
  defeat(s, t, o) { // enemy poofs
    s.noise(t, 0.18, o, { type: 'bandpass', f: 1200, f2: 4000, q: 1, vol: 0.16 });
    s.tone(t, 0.15, o, 'pulse25', 880, 220, 0.06);
    s.tone(t + 0.08, 0.2, o, 'sine', 1760, 2637, 0.04);
    return 0.28;
  },
  boss(s, t, o) { // roar
    s.tone(t, 0.8, o, 'sawtooth', 110, 70, 0.12, 0.06);
    s.tone(t, 0.8, o, 'sawtooth', 116, 66, 0.1, 0.06);
    s.noise(t, 0.8, o, { type: 'lowpass', f: 900, f2: 300, vol: 0.22, attack: 0.08 });
    s.tone(t + 0.05, 0.6, o, 'square', 55, 45, 0.08, 0.1);
    return 0.85;
  },
  bossHit(s, t, o) { // metallic clang on top of the regular hit
    s.bellTone(t, 220, 0.5, 0.08, o);
    s.tone(t, 0.25, o, 'square', 180, 90, 0.06);
    s.noise(t, 0.12, o, { type: 'highpass', f: 2500, vol: 0.1 });
    return 0.5;
  },
  bossDefeat(s, t, o) {
    s.tone(t, 0.9, o, 'sine', 90, 30, 0.5);
    s.noise(t, 1.0, o, { type: 'lowpass', f: 2000, f2: 120, vol: 0.35 });
    [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => s.bellTone(t + 0.3 + i * 0.06, f, 0.8, 0.045, o));
    return 1.4;
  },
  hurt(s, t, o) {
    s.tone(t, 0.18, o, 'square', 520, 180, 0.09);
    s.tone(t + 0.02, 0.2, o, 'sawtooth', 260, 90, 0.06);
    s.noise(t, 0.1, o, { type: 'bandpass', f: 1500, vol: 0.12 });
    return 0.24;
  },
  respawn(s, t, o) { // shimmer back in
    s.tone(t, 0.5, o, 'sine', 400, 1600, 0.07, 0.05);
    [1047, 1568, 2093].forEach((f, i) => s.bellTone(t + 0.2 + i * 0.08, f, 0.6, 0.04, o));
    return 0.8;
  },
  win(s, t, o) { // puzzle solved
    [523, 659, 784, 1047].forEach((f, i) => s.tone(t + i * 0.08, 0.22, o, 'triangle', f, f, 0.2));
    s.bellTone(t + 0.32, 2093, 1, 0.07, o);
    s.drum('x', t + 0.32, 1, o);
    return 1;
  },
  error(s, t, o) { // gentle "nope"
    s.tone(t, 0.14, o, 'square', 220, 210, 0.06);
    s.tone(t + 0.15, 0.22, o, 'square', 165, 150, 0.06);
    return 0.38;
  },
  buy(s, t, o) { // ka-ching
    s.noise(t, 0.05, o, { type: 'highpass', f: 5000, vol: 0.08 });
    s.bellTone(t + 0.03, 1976, 0.7, 0.07, o);
    s.bellTone(t + 0.1, 2637, 0.8, 0.07, o);
    s.drum('x', t + 0.1, 0.8, o);
    return 0.8;
  },
  menuMove(s, t, o) {
    s.tone(t, 0.03, o, 'pulse25', 1200, 1250, 0.035);
    return 0.04;
  },
  menuConfirm(s, t, o) {
    s.tone(t, 0.07, o, 'pulse25', 880, 880, 0.05);
    s.tone(t + 0.06, 0.12, o, 'pulse25', 1320, 1320, 0.05);
    return 0.2;
  },
  key(s, t, o) { // terminal key click
    s.noise(t, 0.015, o, { type: 'highpass', f: 4000, vol: 0.1 });
    s.tone(t, 0.02, o, 'square', r(1700, 1900), 1800, 0.015);
    return 0.03;
  }
};

/** Dialogue voice pitch per speaker (Hz). Unknown speakers get a neutral voice. */
export const VOICES: Record<string, number> = {
  Pip: 760, Santa: 220, 'Baron Humbug': 180, 'Ticket Tess': 620, 'Mrs. Claus': 540, Comet: 480,
  'Ginger Snapp': 680, 'Queen Regression': 300, Frostwhisker: 260, Percival: 900,
  'Deprecated Phantom': 340, 'Grump Yeti': 140, Dasher: 450, 'Phishing Elf': 820, Narrator: 400, Sign: 0, 'Snow Owl': 360
};
