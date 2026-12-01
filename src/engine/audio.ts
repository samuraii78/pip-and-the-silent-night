// Public audio API for gameplay code. The engine lives in src/audio/:
//   engine.ts (context, mixer, voices, settings), sfx.ts (sound effects),
//   tracks.ts + song.ts + player.ts (procedural music), ambience.ts,
//   director.ts (reads game state each frame and picks music, ambience, foley).
// M mutes everything, N toggles music only; both are remembered in localStorage.
import { engine } from '../audio/engine';
import type { SfxName } from '../audio/sfx';
import { LEVEL_SONG } from '../audio/choose';

export type Sfx = SfxName;

/** Play a sound effect by name (no-op before the first key press or without WebAudio). */
export function play(name: Sfx, vol = 1): void { engine.play(name, 0, vol); }

/** Queue music ahead before a known stall (level art build), so it can't stutter. */
export function prefillMusic(secs = 2): void { engine.prefill(secs); }

/** Start a level's song right away with a short fade (the director then keeps it). */
export function startLevelMusic(levelId: string): void {
  const id = LEVEL_SONG[levelId];
  if (id) engine.setSong(id, 0.25);
}

/** Toggle all sound. Returns true when sound is now off. */
export function toggleMute(): boolean { return engine.toggleMute(); }

/** Toggle music only (effects and ambience stay). Returns true when music is now off. */
export function toggleMusic(): boolean { return engine.toggleMusic(); }

export function isMuted(): boolean { return engine.muted; }
export function isMusicOn(): boolean { return engine.musicOn; }

// Console / test hook: window.pipAudio.state(), .render('woods', 8), .wav('woods', 8).
if (typeof window !== 'undefined') {
  (window as unknown as { pipAudio: unknown }).pipAudio = {
    state: () => engine.state(),
    engine,
    async render(kind: string, id: string, seconds = 6, layers: Record<string, number> = {}) {
      const r = await import('../audio/render');
      const buf = kind === 'sfx' ? await r.renderSfx(id as Sfx)
        : kind === 'amb' ? await r.renderAmbience(id as 'woods', seconds)
        : await r.renderSong(id, seconds, layers);
      return r.measure(buf);
    },
    async wav(kind: string, id: string, seconds = 6, layers: Record<string, number> = {}) {
      const r = await import('../audio/render');
      const buf = kind === 'amb' ? await r.renderAmbience(id as 'woods', seconds) : await r.renderSong(id, seconds, layers);
      const bytes = r.encodeWav(buf);
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(s);
    }
  };
}
