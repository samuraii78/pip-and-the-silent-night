// Offline rendering for checks and previews: renders songs and sound effects
// through the same graph as the game, measures peak/RMS, and encodes WAV.
import { buildGraph, songData, SFX_GAIN } from './engine';
import { SongPlayer } from './player';
import { RECIPES, type SfxName } from './sfx';
import { Ambience, type AmbienceId } from './ambience';

export interface Levels { peak: number; rms: number; silentRatio: number; seconds: number }

function offline(seconds: number, sampleRate: number): OfflineAudioContext {
  return new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
}

/** Render `seconds` of a song (layers: level overrides, e.g. { deep: 1, surface: 0 }). */
export async function renderSong(id: string, seconds: number, layers: Record<string, number> = {}, sampleRate = 44100): Promise<AudioBuffer> {
  const data = songData(id);
  if (!data) throw new Error('No song ' + id);
  const ctx = offline(seconds, sampleRate);
  const g = buildGraph(ctx);
  const p = new SongPlayer(g.synth, data, g.musicIn, g.reverbIn, 0.02);
  for (const [k, v] of Object.entries(layers)) p.setLayer(k, v, 0, 0.005);
  p.scheduleUntil(seconds);
  return ctx.startRendering();
}

export async function renderSfx(name: SfxName, param = 0.5, sampleRate = 44100): Promise<AudioBuffer> {
  const ctx = offline(2, sampleRate);
  const g = buildGraph(ctx);
  const trim = ctx.createGain();
  trim.gain.value = SFX_GAIN[name] ?? 1;
  trim.connect(g.sfxIn);
  RECIPES[name](g.synth, 0.01, { dry: trim, rev: g.reverbIn, revAmt: 0.12 }, name === 'blip' ? 600 : param);
  return ctx.startRendering();
}

export async function renderAmbience(id: AmbienceId, seconds: number, sampleRate = 44100): Promise<AudioBuffer> {
  const ctx = offline(seconds, sampleRate);
  const g = buildGraph(ctx);
  const a = new Ambience(g.synth, id, g.ambIn, { dry: g.ambIn, rev: g.reverbIn, revAmt: 0.5 }, 0);
  a.tick(seconds);
  return ctx.startRendering();
}

export function measure(buf: AudioBuffer): Levels {
  let peak = 0, sum = 0, n = 0, quietBlocks = 0, blocks = 0;
  const block = Math.floor(buf.sampleRate * 0.1);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i += block) {
      let bs = 0;
      const end = Math.min(d.length, i + block);
      for (let j = i; j < end; j++) {
        const v = d[j];
        const a = Math.abs(v);
        if (a > peak) peak = a;
        sum += v * v;
        bs += v * v;
      }
      n += end - i;
      blocks++;
      if (Math.sqrt(bs / (end - i)) < 0.002) quietBlocks++;
    }
  }
  return { peak, rms: Math.sqrt(sum / Math.max(1, n)), silentRatio: quietBlocks / Math.max(1, blocks), seconds: buf.duration };
}

/** 16-bit PCM WAV, mixed to mono and resampled (nearest) to `rate` to keep files small. */
export function encodeWav(buf: AudioBuffer, rate = 22050): Uint8Array {
  const ratio = buf.sampleRate / rate;
  const len = Math.floor(buf.length / ratio);
  const chans = [];
  for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
  const out = new DataView(new ArrayBuffer(44 + len * 2));
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + len * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) {
    // Average over the source window: a cheap anti-aliasing filter.
    const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let v = 0;
    for (const d of chans) { let s = 0; for (let j = a; j < b; j++) s += d[j] || 0; v += s / (b - a); }
    v /= chans.length;
    out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true);
  }
  return new Uint8Array(out.buffer);
}
