// Song data format and compiler for the procedural soundtrack.
//
// A song is a set of channels. Each channel is a string of tokens, one token per
// `res` sixteenth-note steps:
//   C5  F#4  Bb3     a note (sharps with #, flats with b)
//   C4,E4,G4         a chord
//   -                hold the previous note one more token
//   .                rest
//   k s h o x t c    drum hits (kick, snare, hat, open hat, sleigh bells, woodblock tick, clap)
// A trailing ! accents a token, a trailing ? plays it softly. | is a bar line and ignored.
// Channels shorter than the song repeat to fill it. Everything is compiled once
// into flat event lists, so the scheduler never parses or allocates per note.

export type Inst =
  | 'lead' | 'pulse' | 'thin' | 'tri' | 'flute' | 'brass' | 'organ'
  | 'pad' | 'darkpad' | 'bass' | 'bassoon' | 'sub'
  | 'celesta' | 'glock' | 'crystal' | 'pizz' | 'keys' | 'bell'
  | 'drums';

export interface Channel {
  inst: Inst;
  notes: string;
  /** Sixteenth-note steps per token (2 = eighth notes). Default 1. */
  res?: number;
  vol?: number;
  /** Reverb send, 0..1. */
  rev?: number;
  pan?: number;
  /** Fraction of a held note that sounds (staccato < 1). Default 0.92. */
  gate?: number;
  /** Layer name, for crossfading variants of the same song (default 'main'). */
  layer?: string;
}

export interface Song {
  id: string;
  bpm: number;
  /** Sixteenth steps per bar (16 for 4/4, 12 for 3/4 and 6/8). */
  bar: number;
  bars: number;
  loop: boolean;
  /** Delay the off-beat sixteenths by this fraction of a step (0..0.5). */
  swing?: number;
  channels: Channel[];
  /** Layers that start silent (mixed in later by the director). */
  quietLayers?: string[];
}

export interface NoteEvent {
  step: number;
  /** Length in steps. */
  len: number;
  /** MIDI notes, or a drum code for the drum channel. */
  midi: number[];
  drum: string;
  vel: number;
}

export interface CompiledChannel extends Required<Omit<Channel, 'notes' | 'res'>> { events: NoteEvent[] }
export interface CompiledSong { song: Song; steps: number; stepDur: number; duration: number; channels: CompiledChannel[]; layers: string[] }

const NOTE_BASE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 'C4' -> 60. Returns NaN for anything that isn't a note. */
export function noteToMidi(n: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
  if (!m) return NaN;
  return 12 * (Number(m[3]) + 1) + NOTE_BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export function midiToFreq(m: number): number { return 440 * Math.pow(2, (m - 69) / 12); }

const DRUMS = 'kshoxtc';

export function tokenize(s: string): string[] {
  return s.split(/\s+/).filter(t => t && t !== '|');
}

/** Compile one channel's token string into events over `steps` sixteenths. */
export function compileChannel(ch: Channel, steps: number): NoteEvent[] {
  const toks = tokenize(ch.notes);
  const res = ch.res || 1;
  const events: NoteEvent[] = [];
  if (!toks.length) return events;
  const patLen = toks.length * res;
  let last: NoteEvent | null = null;
  for (let base = 0; base < steps; base += patLen) {
    last = null;
    for (let i = 0; i < toks.length; i++) {
      const step = base + i * res;
      if (step >= steps) break;
      let tok = toks[i];
      if (tok === '-') { if (last) last.len = Math.min(steps - last.step, last.len + res); continue; }
      last = null;
      if (tok === '.') continue;
      let vel = 0.8;
      if (tok.endsWith('!')) { vel = 1; tok = tok.slice(0, -1); } else if (tok.endsWith('?')) { vel = 0.5; tok = tok.slice(0, -1); }
      if (ch.inst === 'drums') {
        for (const d of tok) if (!DRUMS.includes(d)) throw new Error(`Unknown drum '${d}' in ${tok}`);
        events.push({ step, len: res, midi: [], drum: tok, vel });
        continue;
      }
      const midi = tok.split(',').map(noteToMidi);
      if (midi.some(n => Number.isNaN(n))) throw new Error(`Bad note token '${tok}'`);
      last = { step, len: res, midi, drum: '', vel };
      events.push(last);
    }
  }
  return events;
}

export function compileSong(song: Song): CompiledSong {
  const steps = song.bar * song.bars;
  const stepDur = 60 / song.bpm / 4;
  const layers = new Set<string>();
  const channels = song.channels.map(ch => {
    const layer = ch.layer || 'main';
    layers.add(layer);
    return {
      inst: ch.inst, vol: ch.vol ?? 0.5, rev: ch.rev ?? 0.2, pan: ch.pan ?? 0, gate: ch.gate ?? 0.92, layer,
      events: compileChannel(ch, steps)
    };
  });
  return { song, steps, stepDur, duration: steps * stepDur, channels, layers: [...layers] };
}

// ---------------- composition helpers ----------------

const CHORD_SHAPES: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], dim: [0, 3, 6], sus: [0, 5, 7], aug: [0, 4, 8]
};

/** 'F#m7' -> root pitch class and intervals. */
export function chordParts(name: string): { root: number; shape: number[] } {
  const m = /^([A-G])(#|b)?(.*)$/.exec(name);
  if (!m || !(m[3] in CHORD_SHAPES)) throw new Error(`Bad chord ${name}`);
  const root = (NOTE_BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  return { root, shape: CHORD_SHAPES[m[3]] };
}

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export function midiName(m: number): string { return NAMES[m % 12] + (Math.floor(m / 12) - 1); }

/** Chord notes voiced upward from the root in `octave`. */
export function chordMidi(name: string, octave: number): number[] {
  const { root, shape } = chordParts(name);
  return shape.map(i => 12 * (octave + 1) + root + i);
}

/** A held chord per bar: tokens at `res` resolution. */
export function padLine(chords: string[], barSteps: number, octave = 4, res = 4): string {
  const per = barSteps / res;
  return chords.map(c => [chordMidi(c, octave).map(midiName).join(','), ...Array(per - 1).fill('-')].join(' ')).join(' | ');
}

/**
 * Pattern per bar from chord tones. Figure items: chord-tone index (0 = root,
 * 1 = third...), +12 adds an octave via 'o' suffix, '.' rest, '-' hold. e.g. '0 2 1o 2'.
 */
export function figureLine(chords: string[], figure: string, octave: number): string {
  const figs = tokenize(figure);
  return chords.map(c => {
    const notes = chordMidi(c, octave);
    return figs.map(f => {
      if (f === '.' || f === '-') return f;
      const acc = f.endsWith('!') ? '!' : f.endsWith('?') ? '?' : '';
      const core = acc ? f.slice(0, -1) : f;
      const up = core.endsWith('o') ? 12 : core.endsWith('u') ? -12 : 0;
      const idx = parseInt(core, 10);
      const n = notes[idx % notes.length] + 12 * Math.floor(idx / notes.length) + up;
      return midiName(n) + acc;
    }).join(' ');
  }).join(' | ');
}

/** Chord stabs (all chord tones at once) following a rhythm figure: 'x' plays, '.' rests, '-' holds. */
export function stabLine(chords: string[], figure: string, octave: number): string {
  const figs = tokenize(figure);
  return chords.map(c => {
    const ch = chordMidi(c, octave).map(midiName).join(',');
    return figs.map(f => (f.startsWith('x') ? ch + f.slice(1) : f)).join(' ');
  }).join(' | ');
}

export function rep(s: string, n: number): string { return Array(n).fill(s).join(' | '); }
