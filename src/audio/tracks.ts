// The soundtrack. Every melody here is either original or a public-domain carol
// (all written well before 1929) in a new arrangement:
//   Title: "Stille Nacht" (Gruber, 1818) as a music-box quote, framed by original bars.
//   Peppermint Woods: original A section + "Jingle Bells" chorus (Pierpont, 1857).
//   Frostbite Caverns: original; the underground layer ghosts the opening of
//     "God Rest Ye Merry Gentlemen" (traditional, 18th century).
//   Humbug Keep: the "Shchedryk" ostinato (Leontovych, 1916) under an original sneaky tune.
//   Bonus rounds: "Deck the Halls" (traditional Welsh, 18th century) at double speed.
//   Bosses, Baron, store waltz, fanfares and stings: original.
import { type Song, padLine, figureLine, stabLine, rep } from './song';

// ---------------------------------------------------------------- title (6/8)

const TITLE_CHORDS = ['C', 'Am', 'C', 'C', 'G7', 'C', 'F', 'C', 'F', 'C', 'G7', 'C', 'G7', 'C', 'F', 'G7'];
const title: Song = {
  id: 'title', bpm: 84, bar: 12, bars: 16, loop: true,
  channels: [
    // Music box: two original bars, "Stille Nacht", then an original turnaround.
    { inst: 'celesta', vol: 0.75, rev: 0.45, notes: [
      'E5 - - G5 - - C6 - - B5 - -', 'A5 - - E5 - - C5 - - - - -',
      'G4 - - A4 G4 - E4 - - - - -', 'G4 - - A4 G4 - E4 - - - - -',
      'D5 - - - D5 - B4 - - - - -', 'C5 - - - C5 - G4 - - - - -',
      'A4 - - - A4 - C5 - - B4 A4 -', 'G4 - - A4 G4 - E4 - - - - -',
      'A4 - - - A4 - C5 - - B4 A4 -', 'G4 - - A4 G4 - E4 - - - - -',
      'D5 - - - D5 - F5 - - D5 B4 -', 'C5 - - - - - E5 - - - - -',
      'C5 - G4 - E4 - G4 - - F4 D4 -', 'C4 - - - - - - - - - - -',
      'A4 - C5 - F5 - A5 - - G5 F5 -', 'D5 - - - - - G5 - - - - -'
    ].join(' | ') },
    { inst: 'pad', vol: 0.5, rev: 0.6, notes: padLine(TITLE_CHORDS, 12, 3, 12), res: 12 },
    // Gentle broken-chord harp line on the off-beats.
    { inst: 'glock', vol: 0.22, rev: 0.6, pan: 0.35, res: 2, notes: figureLine(TITLE_CHORDS, '. 2o 1o . 0o 2o', 4) },
    { inst: 'bass', vol: 0.5, res: 6, notes: figureLine(TITLE_CHORDS, '0 2', 2) },
    { inst: 'drums', vol: 0.35, rev: 0.3, res: 6, notes: rep('x? x?', 16) }
  ]
};

// ---------------------------------------------------------------- Peppermint Woods

const WOODS_CHORDS = [
  'C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'C',
  'C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G7',
  'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'
];
const woods: Song = {
  id: 'woods', bpm: 136, bar: 16, bars: 24, loop: true,
  channels: [
    { inst: 'pulse', vol: 0.8, rev: 0.25, res: 2, notes: [
      // Original A section
      'E5 - G5 - C6 - G5 -', 'A5 - G5 E5 - - C5 -', 'F5 - A5 - C6 - A5 G5', 'G5 - - - D5 - E5 F5',
      'E5 - G5 - C6 - D6 -', 'E6 - D6 C6 A5 - - -', 'F5 - A5 - G5 - B5 -', 'C6 - - - - - . .',
      // Jingle Bells chorus
      'E5 - E5 - E5 - - -', 'E5 - E5 - E5 - - -', 'E5 - G5 - C5 - - D5', 'E5 - - - - - . .',
      'F5 - F5 - F5 - - F5', 'F5 - E5 - E5 - E5 E5', 'E5 - D5 - D5 - E5 -', 'D5 - - - G5 - . .',
      'E5 - E5 - E5 - - -', 'E5 - E5 - E5 - - -', 'E5 - G5 - C5 - - D5', 'E5 - - - - - . .',
      'F5 - F5 - F5 - - F5', 'F5 - E5 - E5 - E5 E5', 'G5 - G5 - F5 - D5 -', 'C5 - - - - - . .'
    ].join(' | ') },
    // Glockenspiel echo in the chorus, an octave up and an eighth late.
    { inst: 'glock', vol: 0.25, rev: 0.4, pan: 0.4, res: 2, notes: rep('. . . . . . . .', 8) + ' | ' + [
      '. E6 . E6 . E6 . .', '. E6 . E6 . E6 . .', '. E6 . G6 . C6 . D6', '. E6 . . . . . .',
      '. F6 . F6 . F6 . .', '. F6 . E6 . E6 . .', '. E6 . D6 . D6 . E6', '. D6 . . . G6 . .'
    ].join(' | ') + ' | ' + rep('. . . . . . . .', 8) },
    // Bouncy off-beat chords.
    { inst: 'pizz', vol: 0.45, rev: 0.2, pan: -0.3, res: 2, notes: stabLine(WOODS_CHORDS, '. x . x . x . x', 4) },
    { inst: 'bass', vol: 0.6, res: 4, notes: figureLine(WOODS_CHORDS, '0 2u 0 2u', 2) },
    { inst: 'pad', vol: 0.3, rev: 0.5, res: 16, notes: padLine(WOODS_CHORDS, 16, 4, 16) },
    { inst: 'drums', vol: 0.55, rev: 0.15, notes: rep('k . x . s . x x k . x . s . x x?', 22) + ' | ' + rep('k . x . s . x . k k x . s s x! x', 1) + ' | ' + rep('k . x . s . x x k . x . o . . .', 1) }
  ]
};

// ---------------------------------------------------------------- Frostbite Caverns

const CAVE_CHORDS = ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A', 'Dm', 'Dm', 'F', 'C', 'Bb', 'Gm', 'A', 'A'];
const caves: Song = {
  id: 'caves', bpm: 84, bar: 16, bars: 16, loop: true, quietLayers: ['deep'],
  channels: [
    // Surface: icy, sparse melody over crystal plucks.
    { inst: 'tri', vol: 0.55, rev: 0.6, res: 2, layer: 'surface', notes: [
      'A5 - - - - - . .', '. . F5 - E5 - D5 -', 'F5 - - - - - . .', '. . D5 - C5 - Bb4 -',
      'D5 - - - G5 - - -', 'F5 - - - D5 - - -', 'E5 - - - C#5 - E5 -', 'A4 - - - - - - -',
      'D6 - - - A5 - - -', 'C6 - - - A5 - F5 -', 'A5 - - - C6 - - -', 'G5 - - - E5 - - -',
      'F5 - - - D5 - Bb4 -', 'D5 - - - G4 - - -', 'C#5 - - - E5 - - -', 'A4 - - - - - . .'
    ].join(' | ') },
    { inst: 'crystal', vol: 0.35, rev: 0.75, pan: 0.45, res: 2, layer: 'surface', notes: figureLine(CAVE_CHORDS, '0o . 2o . 1o . . .', 4) },
    { inst: 'pad', vol: 0.32, rev: 0.7, res: 16, layer: 'surface', notes: padLine(CAVE_CHORDS, 16, 3, 16) },
    { inst: 'bass', vol: 0.4, res: 8, layer: 'surface', notes: figureLine(CAVE_CHORDS, '0 0', 2) },
    { inst: 'drums', vol: 0.25, rev: 0.6, layer: 'surface', notes: rep('. . . . . . . . . . x? . . . . .', 16) },
    // Underground: darker, lower; a ghost of "God Rest Ye Merry Gentlemen".
    { inst: 'bassoon', vol: 0.5, rev: 0.6, res: 4, layer: 'deep', notes: rep('. . . .', 8) + ' | ' + [
      'D4 A4 A4 G4', 'F4 E4 D4 C4', 'D4 E4 F4 G4', 'A4 - - -'
    ].join(' | ') + ' | ' + rep('. . . .', 4) },
    { inst: 'crystal', vol: 0.3, rev: 0.85, pan: -0.5, res: 2, layer: 'deep', notes: figureLine(CAVE_CHORDS, '0 . . . . . 2 .', 4) },
    { inst: 'darkpad', vol: 0.55, rev: 0.6, res: 16, layer: 'deep', notes: padLine(CAVE_CHORDS, 16, 3, 16) },
    { inst: 'sub', vol: 0.45, res: 16, layer: 'deep', notes: figureLine(CAVE_CHORDS, '0', 2) },
    { inst: 'drums', vol: 0.35, rev: 0.5, layer: 'deep', notes: rep('k? . . . . . . . k? . . . . . . .', 16) }
  ]
};

// ---------------------------------------------------------------- Humbug Keep (3/4)

const KEEP_CHORDS = ['Am', 'Am', 'G', 'G', 'F', 'F', 'E', 'E', 'Am', 'Am', 'Dm', 'Dm', 'F', 'E', 'Am', 'E'];
/** The Shchedryk four-note cell, fitted to each chord: 3rd, 2nd, 3rd, root (as written in 1916, in minor). */
function shchedryk(ch: string): string {
  const cells: Record<string, string> = {
    Am: 'C5 - B4 C5 A4 -', G: 'B4 - A4 B4 G4 -', F: 'A4 - G4 A4 F4 -', E: 'B4 - A4 B4 G#4 -', Dm: 'F4 - E4 F4 D4 -'
  };
  return cells[ch];
}
const keep: Song = {
  id: 'keep', bpm: 132, bar: 12, bars: 16, loop: true,
  channels: [
    { inst: 'pizz', vol: 0.6, rev: 0.3, pan: -0.25, res: 2, notes: KEEP_CHORDS.map(shchedryk).join(' | ') },
    { inst: 'thin', vol: 0.55, rev: 0.35, pan: 0.2, res: 2, gate: 0.6, notes: rep('. . . . . .', 8) + ' | ' + [
      'A5 - . . E5 .', 'F5 E5 D5 . C5 .', 'D5 - . . A4 .', 'F5 . E5 . D5 .',
      'C5 - . . A4 .', 'B4 . G#4 . B4 .', 'A4 - . . E5 .', 'E5 - D5 - B4 -'
    ].join(' | ') },
    { inst: 'bassoon', vol: 0.75, res: 2, gate: 0.55, notes: figureLine(KEEP_CHORDS, '0u . 2u . 0u 2u', 3) },
    { inst: 'darkpad', vol: 0.35, rev: 0.5, res: 12, notes: padLine(KEEP_CHORDS, 12, 3, 12) },
    { inst: 'drums', vol: 0.4, rev: 0.25, notes: rep('k . . . t . . . t . h? .', 15) + ' | k . t . t . s . s . s! .' }
  ]
};

// ---------------------------------------------------------------- boss (Queen and Yeti)

const BOSS_CHORDS = ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'C', 'B7', 'Am', 'Em', 'C', 'D', 'Am', 'B7', 'Em', 'B7'];
const boss: Song = {
  id: 'boss', bpm: 152, bar: 16, bars: 16, loop: true,
  channels: [
    { inst: 'lead', vol: 0.75, rev: 0.2, res: 2, notes: [
      'E5 - - E5 G5 - F#5 E5', 'B5 - - - A5 - G5 -', 'G5 - E5 - C5 - E5 -', 'F#5 - - - D5 - A5 -',
      'E5 - - E5 G5 - B5 -', 'E6 - - - D6 - B5 -', 'C6 - B5 - A5 - G5 -', 'F#5 - - - D#5 - B4 -',
      'A5 - - - C6 - B5 A5', 'G5 - - - B5 - E5 -', 'E5 - G5 - C6 - B5 -', 'A5 - - - F#5 - D5 -',
      'C6 - B5 A5 E6 - - -', 'D#6 - - - B5 - F#5 -', 'E5 - G5 - B5 - E6 -', 'D#6 - - - . - B5 -'
    ].join(' | ') },
    { inst: 'pulse', vol: 0.35, rev: 0.2, pan: 0.35, notes: figureLine(BOSS_CHORDS, '0 1 2 1o 0 1 2 1o 0 1 2 1o 0 1 2 1o', 4) },
    { inst: 'bass', vol: 0.65, res: 2, notes: figureLine(BOSS_CHORDS, '0 0 0o 0 0 0 0o 2', 2) },
    { inst: 'brass', vol: 0.4, rev: 0.25, pan: -0.3, res: 2, notes: stabLine(BOSS_CHORDS, 'x! - . . . . x .', 4) },
    { inst: 'drums', vol: 0.6, rev: 0.1, notes: rep('k . x . s . x x k . k x s . x x', 7) + ' | k . x . s . x x k k s . s s s! s' }
  ]
};

// ---------------------------------------------------------------- Baron Humbug

const BARON_CHORDS = ['Cm', 'Cm', 'Ab', 'G', 'Cm', 'Fm', 'Ab', 'Cm', 'Fm', 'Cm', 'Ab', 'Bb', 'Fm', 'G', 'Cm', 'G'];
const baron: Song = {
  id: 'baron', bpm: 160, bar: 16, bars: 16, loop: true, quietLayers: ['intense', 'p3'],
  channels: [
    { inst: 'brass', vol: 0.8, rev: 0.25, res: 2, notes: [
      'C5 - - - G4 - C5 Eb5', 'D5 - C5 - G4 - - -', 'C5 - - - Eb5 - Ab5 -', 'G5 - - - F5 - D5 B4',
      'C5 - Eb5 - G5 - C6 -', 'Ab5 - - G5 F5 - C5 -', 'Eb5 - F5 - D5 - B4 -', 'C5 - - - - - . .',
      'F5 - - F5 Ab5 - C6 -', 'G5 - - - Eb5 - C5 -', 'Ab5 - G5 - F5 - Eb5 -', 'D5 - - - Bb4 - D5 F5',
      'Ab5 - - - C6 - Ab5 F5', 'B5 - - - G5 - D5 B4', 'C6 - G5 - Eb5 - C5 -', 'B4 - D5 - G5 - - -'
    ].join(' | ') },
    { inst: 'organ', vol: 0.55, rev: 0.4, pan: -0.25, res: 2, notes: stabLine(BARON_CHORDS, '. x . x . x . x', 4) },
    { inst: 'bass', vol: 0.65, res: 2, notes: figureLine(BARON_CHORDS, '0 0o 0 0o 0 0o 2 1', 2) },
    { inst: 'drums', vol: 0.55, notes: rep('k . h . s . h k k . h . s . h h', 15) + ' | k . s . s . s s k k s s s! s s s' },
    // Phase 2+: driving arpeggios and sixteenth hats.
    { inst: 'thin', vol: 0.32, rev: 0.25, pan: 0.4, layer: 'intense', notes: figureLine(BARON_CHORDS, '0o 2 1 2 0o 2 1 2 0o 2 1 2 0o 2 1 2', 4) },
    { inst: 'drums', vol: 0.4, layer: 'intense', notes: rep('h h h h h h h h h h h h h h h h', 16) },
    // Phase 3, after the mute field breaks: the bells fight back.
    { inst: 'bell', vol: 0.45, rev: 0.5, layer: 'p3', res: 4, notes: figureLine(BARON_CHORDS, '0o 2 1 2', 4) },
    { inst: 'drums', vol: 0.5, layer: 'p3', res: 2, notes: rep('x x x x x x x x!', 16) }
  ]
};

// ---------------------------------------------------------------- bonus rounds

const BONUS_CHORDS = ['F', 'F', 'C7', 'F', 'F', 'F', 'C7', 'F', 'C7', 'F', 'C', 'C', 'F', 'F', 'Bb', 'F'];
const bonus: Song = {
  id: 'bonus', bpm: 170, bar: 16, bars: 16, loop: true,
  channels: [
    // "Deck the Halls"
    { inst: 'pulse', vol: 0.75, rev: 0.15, res: 2, notes: [
      'C6 - - Bb5 A5 - G5 -', 'F5 - G5 - A5 - F5 -', 'G5 A5 Bb5 G5 A5 - - G5', 'F5 - E5 - F5 - . .',
      'C6 - - Bb5 A5 - G5 -', 'F5 - G5 - A5 - F5 -', 'G5 A5 Bb5 G5 A5 - - G5', 'F5 - E5 - F5 - . .',
      'G5 - - A5 Bb5 - G5 -', 'A5 - - Bb5 C6 - G5 -', 'A5 B5 C6 - D6 E6 F6 -', 'E6 - D6 - C6 - . .',
      'C6 - - Bb5 A5 - G5 -', 'F5 - G5 - A5 - F5 -', 'D6 D6 D6 D6 C6 - - Bb5', 'A5 - G5 - F5 - . .'
    ].join(' | ') },
    { inst: 'thin', vol: 0.3, pan: -0.35, notes: figureLine(BONUS_CHORDS, '0 1 2 0o 2 1 0 1 0 1 2 0o 2 1 0 1', 4) },
    { inst: 'bass', vol: 0.6, res: 2, notes: figureLine(BONUS_CHORDS, '0 0o 0 0o 2u 2 2u 2', 2) },
    { inst: 'drums', vol: 0.55, notes: rep('k x x x s x x x k x k x s x x x', 15) + ' | k x s x s x s x k k s s c c c! c' }
  ]
};

// ---------------------------------------------------------------- store (3/4 jazz waltz)

const STORE_CHORDS = ['Fmaj7', 'Dm7', 'Gm7', 'C7', 'Am7', 'D7', 'Gm7', 'C7', 'Fmaj7', 'F7', 'Bbmaj7', 'Bbm6', 'Am7', 'D7', 'C7', 'F6'];
const store: Song = {
  id: 'store', bpm: 138, bar: 12, bars: 16, loop: true, swing: 0.3,
  channels: [
    { inst: 'flute', vol: 0.6, rev: 0.35, res: 2, notes: [
      'A5 - - - G5 A5', 'C6 - - - A5 -', 'Bb5 - A5 - G5 -', 'E5 - - - C5 -',
      'E5 - G5 - C6 -', 'F#5 - - - A5 -', 'G5 - - - F5 G5', 'Bb5 - - - . .',
      'A5 - C6 - E6 -', 'Eb6 - - - C6 -', 'D6 - - - A5 -', 'Db6 - - - G5 -',
      'C6 - B5 - A5 -', 'F#5 - A5 - C6 -', 'Bb5 - A5 - G5 E5', 'F5 - - - . .'
    ].join(' | ') },
    { inst: 'keys', vol: 0.5, rev: 0.3, pan: 0.25, res: 4, gate: 0.7, notes: stabLine(STORE_CHORDS, '. x x', 4) },
    { inst: 'bass', vol: 0.6, res: 4, notes: figureLine(STORE_CHORDS, '0 . 2u', 2) },
    { inst: 'drums', vol: 0.35, rev: 0.2, notes: rep('k . . . h? . h . h? . h .', 16) }
  ]
};

// ---------------------------------------------------------------- one-shots

const fanfare: Song = {
  id: 'fanfare', bpm: 120, bar: 16, bars: 5, loop: false,
  channels: [
    { inst: 'brass', vol: 0.85, rev: 0.35, res: 2, notes: 'G4 - C5 - E5 - G5 - | E5 - G5 - C6 - - - | A5 - C6 - F6 - E6 D6 | C6 - - - G5 - B5 - | C6 - - - - - - .' },
    { inst: 'lead', vol: 0.35, rev: 0.35, pan: 0.3, res: 2, notes: 'E4 - G4 - C5 - E5 - | C5 - E5 - G5 - - - | F5 - A5 - C6 - C6 B5 | G5 - - - D5 - F5 - | E5 - - - - - - .' },
    { inst: 'glock', vol: 0.3, rev: 0.6, notes: '. . . . . . . . . . . . . . . . | C6 E6 G6 C7 . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | C7 G6 E6 C6 E6 G6 C7 . . . . . . . . .' },
    { inst: 'pad', vol: 0.4, rev: 0.6, res: 16, notes: 'C4,E4,G4 | C4,E4,G4 | F4,A4,C5 | G3,B3,D4,F4 | C4,E4,G4' },
    { inst: 'bass', vol: 0.6, res: 4, notes: 'C3 . G2 . | C3 . G2 . | F2 . A2 . | G2 . G2 . | C2 - - .' },
    { inst: 'drums', vol: 0.55, rev: 0.4, notes: 'k . x . s . x . k . x . s . x x | k . x . s . x . k . x . s s s s | k . x . s . x . k . x . s . x x | k . x . s . x . k . k . s s s! s | k! . . . o . . . . . . . . . . .' }
  ]
};

const clear: Song = {
  id: 'clear', bpm: 150, bar: 16, bars: 3, loop: false,
  channels: [
    { inst: 'pulse', vol: 0.8, rev: 0.35, res: 2, notes: 'C5 E5 G5 C6 - E6 D6 C6 | D6 - B5 G5 - D6 - - | C6 - - - - - - .' },
    { inst: 'glock', vol: 0.35, rev: 0.6, notes: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | C7 G6 E6 C6 E6 G6 C7 . . . . . . . . .' },
    { inst: 'bass', vol: 0.55, res: 4, notes: 'C3 . E3 . | G2 . B2 . | C3 - - .' },
    { inst: 'drums', vol: 0.5, res: 2, notes: 'k x s x k x s x | k x s x k s s s! | k! . o . . . . .' }
  ]
};

const respawn: Song = {
  id: 'respawn', bpm: 120, bar: 16, bars: 1, loop: false,
  channels: [
    { inst: 'celesta', vol: 0.8, rev: 0.5, res: 2, notes: 'E5 C5 A4 F4 - G4 - -' },
    { inst: 'pad', vol: 0.35, rev: 0.6, res: 8, notes: 'F3,A3,C4 G3,B3,D4' }
  ]
};

const bossDown: Song = {
  id: 'bossDown', bpm: 140, bar: 16, bars: 2, loop: false,
  channels: [
    { inst: 'brass', vol: 0.8, rev: 0.35, res: 2, notes: 'G5 - G5 G5 C6 - - - | E6 - - - - - - .' },
    { inst: 'bell', vol: 0.4, rev: 0.6, res: 4, notes: 'C5 E5 G5 C6 | C6 - - .' },
    { inst: 'drums', vol: 0.55, res: 2, notes: 's s s s k! . o . | . . . . . . . .' }
  ]
};

export const SONGS: Record<string, Song> = { title, woods, caves, keep, boss, baron, bonus, store, fanfare, clear, respawn, bossDown };
export type SongId = keyof typeof SONGS;
