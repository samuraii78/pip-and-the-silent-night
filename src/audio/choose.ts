// Pure rules for which music, layers and duck level fit a game moment. Kept free of
// WebAudio and DOM so it can be unit-tested.
import type { AmbienceId } from './ambience';

export const LEVEL_SONG: Record<string, string> = { '1': 'woods', '2': 'caves', '3': 'keep' };
export const LEVEL_AMBIENCE: Record<string, AmbienceId> = { '1': 'woods', '2': 'caves', '3': 'keep' };

export interface Moment {
  scene: string;
  levelId: string | null;
  /** 'boss' for the Queen and the Yeti, 'baron' for the final boss, null when no fight is on. */
  boss: 'boss' | 'baron' | null;
  /** Baron's phase (1-3) while he fights. */
  baronPhase: number;
  /** Frames since the phase-3 mute field went up (-1 when it is down). */
  muteFieldFrames: number;
  underground: boolean;
  musicBoxPlaying: boolean;
}

const GAMEPLAY = new Set(['intro', 'play', 'dialogue', 'paused', 'menu']);

/** The looping song for this moment; undefined keeps whatever plays now. */
export function chooseSong(m: Moment): string | null | undefined {
  switch (m.scene) {
    case 'title': return 'title';
    case 'store': return 'store';
    case 'bonus': return 'bonus';
    case 'clear': case 'victory': return 'title';
    case 'menu': return m.levelId ? undefined : 'title';
    case 'intro': return m.levelId ? LEVEL_SONG[m.levelId] ?? 'woods' : 'title';
    case 'play': case 'dialogue': case 'paused':
      if (!m.levelId) return 'title';
      if (m.boss) return m.boss;
      return LEVEL_SONG[m.levelId] ?? 'woods';
    default: return undefined;
  }
}

export function chooseAmbience(m: Moment): AmbienceId | null {
  if (!m.levelId || !GAMEPLAY.has(m.scene)) return null;
  return LEVEL_AMBIENCE[m.levelId] ?? null;
}

/** How long the mute field silences the music before the bells fight back (frames). */
export const MUTE_FIELD_SILENCE = 8 * 60;

/** Music duck level (0..1) and low-pass cutoff (Hz). */
export function chooseDuck(m: Moment): { level: number; cutoff: number } {
  if (m.boss === 'baron' && m.muteFieldFrames >= 0 && m.muteFieldFrames < MUTE_FIELD_SILENCE) return { level: 0.06, cutoff: 380 };
  if (m.scene === 'paused') return { level: 0.45, cutoff: 1100 };
  if (m.scene === 'menu' && m.levelId) return { level: 0.35, cutoff: 1600 };
  if (m.musicBoxPlaying) return { level: 0.2, cutoff: 2500 };
  if (m.underground && m.levelId !== '2' && GAMEPLAY.has(m.scene)) return { level: 0.85, cutoff: 2200 };
  return { level: 1, cutoff: 20000 };
}

/** Layer levels for the current song. */
export function chooseLayers(m: Moment, song: string | null): Record<string, number> {
  if (song === 'caves') return { surface: m.underground ? 0.15 : 1, deep: m.underground ? 1 : 0 };
  if (song === 'baron') {
    const p3Back = m.muteFieldFrames >= MUTE_FIELD_SILENCE;
    return { intense: m.baronPhase >= 2 ? 1 : 0, p3: p3Back ? 1 : 0 };
  }
  return {};
}

/** Footstep surface for a tile under Pip's feet. */
export function surfaceOf(tile: string, levelId: string, onPlatform: boolean): 'Snow' | 'Stone' | 'Ice' | 'Wood' {
  if (onPlatform) return 'Wood';
  if (tile === '~' || tile === 'I') return 'Ice';
  if (tile === '-' || tile === 'c' || tile === 'L' || tile === 'T') return 'Wood';
  if (levelId === '1' && (tile === '#' || tile === '=')) return 'Snow';
  return 'Stone';
}
