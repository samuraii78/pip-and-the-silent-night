import { describe, it, expect } from 'vitest';
import { SONGS } from '../src/audio/tracks';
import { compileSong, compileChannel, noteToMidi, tokenize, figureLine, padLine } from '../src/audio/song';
import { chooseSong, chooseDuck, chooseLayers, chooseAmbience, surfaceOf, MUTE_FIELD_SILENCE, type Moment } from '../src/audio/choose';
import { SFX_NAMES, RECIPES } from '../src/audio/sfx';
import { play, toggleMute, toggleMusic, isMuted, isMusicOn } from '../src/engine/audio';

const base: Moment = { scene: 'play', levelId: '1', boss: null, baronPhase: 0, muteFieldFrames: -1, underground: false, musicBoxPlaying: false };

describe('song format', () => {
  it('parses notes', () => {
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('F#4')).toBe(66);
    expect(noteToMidi('Bb3')).toBe(58);
    expect(Number.isNaN(noteToMidi('H2'))).toBe(true);
  });

  it('holds, rests and repeats', () => {
    const ev = compileChannel({ inst: 'lead', notes: 'C4 - . E4', res: 2 }, 16);
    expect(ev.map(e => [e.step, e.len, e.midi[0]])).toEqual([[0, 4, 60], [6, 2, 64], [8, 4, 60], [14, 2, 64]]);
  });

  it('builds chord helpers', () => {
    expect(tokenize(figureLine(['C'], '0 1 2 0o', 4))).toEqual(['C4', 'E4', 'G4', 'C5']);
    expect(tokenize(padLine(['Am'], 16, 3, 16))).toEqual(['A3,C4,E4']);
  });
});

describe('soundtrack', () => {
  const required = ['title', 'woods', 'caves', 'keep', 'boss', 'baron', 'bonus', 'store', 'fanfare', 'clear', 'respawn'];
  it('has every track', () => {
    for (const id of required) expect(SONGS[id], id).toBeTruthy();
  });

  for (const [id, song] of Object.entries(SONGS)) {
    it(`${id}: compiles, fills its bars evenly and stays in a playable range`, () => {
      const c = compileSong(song);
      expect(c.steps).toBe(song.bar * song.bars);
      for (const ch of song.channels) {
        const len = tokenize(ch.notes).length * (ch.res || 1);
        // Patterns either span the song exactly or repeat a whole number of times.
        expect(c.steps % len, `${id}/${ch.inst} pattern length ${len}`).toBe(0);
      }
      for (const ch of c.channels) {
        expect(ch.events.length, `${id}/${ch.inst} has notes`).toBeGreaterThan(0);
        for (const e of ch.events) {
          expect(e.step + e.len).toBeLessThanOrEqual(c.steps);
          for (const m of e.midi) { expect(m).toBeGreaterThanOrEqual(26); expect(m).toBeLessThanOrEqual(100); }
        }
      }
      if (song.loop) expect(c.duration).toBeGreaterThan(10);
      else expect(c.duration).toBeLessThan(12);
    });
  }

  it('gives the caves a surface and an underground layer, and the Baron his phase layers', () => {
    expect(compileSong(SONGS.caves).layers.sort()).toEqual(['deep', 'surface']);
    expect(compileSong(SONGS.baron).layers.sort()).toEqual(['intense', 'main', 'p3']);
  });
});

describe('music direction', () => {
  it('picks a song per scene, level and boss', () => {
    expect(chooseSong({ ...base, scene: 'title', levelId: null })).toBe('title');
    expect(chooseSong({ ...base, levelId: '1' })).toBe('woods');
    expect(chooseSong({ ...base, levelId: '2' })).toBe('caves');
    expect(chooseSong({ ...base, levelId: '3' })).toBe('keep');
    expect(chooseSong({ ...base, boss: 'boss' })).toBe('boss');
    expect(chooseSong({ ...base, levelId: '3', boss: 'baron' })).toBe('baron');
    expect(chooseSong({ ...base, scene: 'store' })).toBe('store');
    expect(chooseSong({ ...base, scene: 'bonus' })).toBe('bonus');
    expect(chooseSong({ ...base, scene: 'menu' })).toBeUndefined(); // terminals keep the level music
    expect(chooseSong({ ...base, scene: 'menu', levelId: null })).toBe('title');
  });

  it('crossfades the caves underground', () => {
    expect(chooseLayers({ ...base, levelId: '2' }, 'caves')).toEqual({ surface: 1, deep: 0 });
    expect(chooseLayers({ ...base, levelId: '2', underground: true }, 'caves')).toEqual({ surface: 0.15, deep: 1 });
  });

  it('silences the music in the mute field, then brings it back with the bells', () => {
    const m: Moment = { ...base, levelId: '3', boss: 'baron', baronPhase: 3, muteFieldFrames: 10 };
    expect(chooseDuck(m).level).toBeLessThan(0.1);
    expect(chooseLayers(m, 'baron')).toEqual({ intense: 1, p3: 0 });
    const back = { ...m, muteFieldFrames: MUTE_FIELD_SILENCE + 1 };
    expect(chooseDuck(back).level).toBe(1);
    expect(chooseLayers(back, 'baron')).toEqual({ intense: 1, p3: 1 });
    expect(chooseLayers({ ...m, baronPhase: 1, muteFieldFrames: -1 }, 'baron')).toEqual({ intense: 0, p3: 0 });
  });

  it('ducks for pause and terminals, and plays ambience only in levels', () => {
    expect(chooseDuck({ ...base, scene: 'paused' }).level).toBeLessThan(1);
    expect(chooseDuck({ ...base, scene: 'menu' }).level).toBeLessThan(1);
    expect(chooseDuck(base).level).toBe(1);
    expect(chooseAmbience(base)).toBe('woods');
    expect(chooseAmbience({ ...base, scene: 'store' })).toBeNull();
    expect(chooseAmbience({ ...base, scene: 'title', levelId: null })).toBeNull();
  });

  it('maps footstep surfaces', () => {
    expect(surfaceOf('#', '1', false)).toBe('Snow');
    expect(surfaceOf('~', '2', false)).toBe('Ice');
    expect(surfaceOf('-', '3', false)).toBe('Wood');
    expect(surfaceOf('#', '3', false)).toBe('Stone');
    expect(surfaceOf('#', '3', true)).toBe('Wood');
  });
});

describe('sound effects', () => {
  it('keeps every original effect name and has a recipe for each', () => {
    for (const n of ['jump', 'jingle', 'gift', 'dust', 'hit', 'hurt', 'break', 'melt', 'spring', 'checkpoint', 'talk', 'boss', 'win', 'buy', 'error'])
      expect(SFX_NAMES).toContain(n);
    for (const n of SFX_NAMES) expect(typeof RECIPES[n]).toBe('function');
  });

  it('never throws without WebAudio, and toggles settings', () => {
    expect(() => play('jump')).not.toThrow();
    const m = isMuted();
    expect(toggleMute()).toBe(!m);
    expect(toggleMute()).toBe(m);
    const on = isMusicOn();
    expect(toggleMusic()).toBe(on);
    expect(isMusicOn()).toBe(!on);
    toggleMusic();
  });
});
