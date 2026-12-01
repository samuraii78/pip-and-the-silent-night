// Watches the running game once per fixed update and drives the audio from its
// state: songs per scene/level/boss, cave layers, ducking, ambience, foley
// (footsteps, landings, crumbles, zappers) and event stings (respawn, level clear,
// boss down). Reading state here keeps gameplay files free of audio code.
import type { Game } from '../game/game';
import { input } from '../engine/input';
import { TILE } from '../world/tiles';
import { zapperOn } from '../world/level';
import { engine, songData } from './engine';
import { chooseSong, chooseAmbience, chooseDuck, chooseLayers, surfaceOf, type Moment } from './choose';
import type { SfxName } from './sfx';

const UNDERGROUND_Y = 14 * TILE;
const STEP_PX = 13;
const MENU_SCENES = new Set(['title', 'clear', 'victory', 'menu', 'intro', 'paused']);

const moment: Moment = { scene: 'title', levelId: null, boss: null, baronPhase: 0, muteFieldFrames: -1, underground: false, musicBoxPlaying: false };

const prev = {
  scene: '',
  game: null as Game | null,
  level: null as unknown,
  respawns: 0,
  bossDefeated: false,
  bossHp: -1,
  bossRef: null as unknown,
  onGround: true,
  landT: 99,
  vy: 0,
  stepAcc: 0,
  crumbleKey: -1,
  zapOn: 0,
  muteFieldStart: -1
};

const STEP_SFX: Record<string, SfxName> = { Snow: 'stepSnow', Stone: 'stepStone', Ice: 'stepIce', Wood: 'stepWood' };

/** Call at the top of Game.update(), before input.endFrame(). */
export function audioFrame(game: Game): void {
  try { frame(game); } catch (e) { engine.errors.length < 20 && engine.errors.push('director: ' + String((e as Error)?.message || e)); }
}

function frame(game: Game): void {
  const scene = game.scene;
  const lv = game.level as Game['level'] | undefined;
  const inLevel = !!lv && scene !== 'title';
  // A fresh level (or a new run) resets the trackers.
  if (lv !== prev.level) {
    prev.level = lv;
    prev.respawns = game.state.level.respawns;
    prev.bossDefeated = game.state.level.bossDefeated;
    prev.bossHp = -1; prev.bossRef = null; prev.muteFieldStart = -1; prev.crumbleKey = -1; prev.zapOn = 0;
  }

  // ---- the boss fight (scan every 6 frames; entity lists are small) ----
  if (inLevel && (game.frame % 6 === 0 || prev.bossRef)) scanBoss(game);
  moment.scene = scene;
  moment.levelId = inLevel ? lv!.id : null;
  moment.underground = inLevel && !!game.player && game.player.bottom > UNDERGROUND_Y;

  // ---- scene transitions with stings ----
  if (scene !== prev.scene) {
    if (scene === 'clear' && (prev.scene === 'bonus' || prev.scene === 'clear')) {
      engine.setSong('title', 1.5);
    } else if (scene === 'clear') {
      const dur = songData('clear')!.duration;
      if (engine.musicOn) { engine.setSong(null, 0.4); engine.sting('clear', 1); engine.setSong('title', 2.5, dur + 0.4); }
      else engine.play('win');
    } else if (scene === 'victory') {
      const dur = songData('fanfare')!.duration;
      if (engine.musicOn) { engine.setSong(null, 0.4); engine.sting('fanfare', 1); engine.setSong('title', 3, dur + 0.6); }
      else engine.play('win');
    } else if (scene === 'paused' || prev.scene === 'paused') engine.play('menuMove');
    prev.scene = scene;
  }

  // ---- music and ambience ----
  if (scene !== 'clear' && scene !== 'victory') {
    const song = chooseSong(moment);
    if (song !== undefined) engine.setSong(song, song === 'caves' || song === 'keep' || song === 'woods' ? 2.2 : 1.2);
  }
  const cur = engine.currentSong;
  const layers = chooseLayers(moment, cur);
  for (const k in layers) engine.setLayer(k, layers[k], k === 'p3' ? 3 : 2.5);
  const duck = chooseDuck(moment);
  engine.setDuck(duck.level, duck.cutoff, moment.muteFieldFrames >= 0 ? 2.5 : 0.6);
  engine.setAmbience(chooseAmbience(moment));
  engine.setAmbienceDepth(moment.underground ? 1 : 0);

  // ---- menu clicks ----
  if (MENU_SCENES.has(scene) && !game.overlay) menuSounds(scene);

  if (!inLevel || !game.player) return;
  const s = game.state.level;

  // ---- events read from run state ----
  if (s.respawns > prev.respawns) {
    engine.play('respawn');
    if (engine.musicOn) engine.sting('respawn', 0.3);
  }
  prev.respawns = s.respawns;
  // (Enemy and boss defeat sounds play from Game.pop(); here only the music sting.)
  if (s.bossDefeated && !prev.bossDefeated && engine.musicOn) engine.sting('bossDown', 0.15);
  prev.bossDefeated = s.bossDefeated;

  if (scene === 'play') foley(game);
}

function scanBoss(game: Game): void {
  let boss: { awake?: boolean; dead: boolean; hp: number; phase?: number } | null = null;
  const list = game.entities;
  for (let i = 0; i < list.length; i++) {
    const e = list[i] as unknown as { kind?: string; awake?: boolean; dead: boolean; hp: number; phase?: number };
    if (e.kind === 'boss' && !e.dead && e.awake) { boss = e; break; }
  }
  if (!boss || game.state.level.bossDefeated) {
    moment.boss = null; moment.baronPhase = 0; moment.muteFieldFrames = -1;
    prev.bossRef = null; prev.bossHp = -1;
  } else {
    const isBaron = typeof boss.phase === 'number';
    moment.boss = isBaron ? 'baron' : 'boss';
    moment.baronPhase = isBaron ? boss.phase! : 0;
    if (isBaron && boss.phase === 3) {
      if (prev.muteFieldStart < 0) prev.muteFieldStart = game.frame;
      moment.muteFieldFrames = game.frame - prev.muteFieldStart;
    } else moment.muteFieldFrames = -1;
    if (prev.bossRef === boss && boss.hp < prev.bossHp) engine.play('bossHit');
    prev.bossRef = boss;
    prev.bossHp = boss.hp;
  }
  // The music box in the Keep: duck the music so the tune can be heard.
  let box = false;
  if (game.level.id === '3') {
    for (let i = 0; i < list.length; i++) {
      const e = list[i] as unknown as { kind?: string; playT?: number };
      if (e.kind === 'musicbox' && (e.playT ?? -1) >= 0) { box = true; break; }
    }
  }
  moment.musicBoxPlaying = box;
}

function menuSounds(scene: string): void {
  const moved = input.pressed('up') || input.pressed('down') || input.pressed('left') || input.pressed('right');
  const confirmed = input.pressed('confirm');
  if (!moved && !confirmed) return;
  if (scene === 'menu' && typeof document !== 'undefined' && document.querySelector('.terminal')) { engine.play('key'); return; }
  if (confirmed) engine.play('menuConfirm');
  else engine.play('menuMove');
}

function foley(game: Game): void {
  const p = game.player;
  const lv = game.level;
  // Phase 3 mute field: Pip's own sounds are silenced too.
  const muted = moment.muteFieldFrames >= 0;
  const tx = Math.floor(p.cx / TILE), ty = Math.floor((p.bottom + 1) / TILE);
  const under = lv.tile(tx, ty);
  const onPlatform = !!p.standingOn;
  if (!muted) {
    // Player.onLand() sets landT to 0 on the frame Pip touches down.
    if (p.landT === 0 && prev.landT !== 0 && prev.vy > 1.5) {
      const strength = Math.min(1, (prev.vy - 1.5) / 5);
      engine.play('land', strength);
      engine.play(STEP_SFX[surfaceOf(under, lv.id, onPlatform)], 0, 0.8);
      prev.stepAcc = 0;
    } else if (p.onGround && !p.climbing && Math.abs(p.vx) > 0.4) {
      prev.stepAcc += Math.abs(p.vx);
      if (prev.stepAcc >= STEP_PX) {
        prev.stepAcc = 0;
        engine.play(STEP_SFX[surfaceOf(under, lv.id, onPlatform)], 0, 0.7);
      }
    } else if (p.climbing && Math.abs(p.vy) > 0.2) {
      prev.stepAcc += Math.abs(p.vy);
      if (prev.stepAcc >= 10) { prev.stepAcc = 0; engine.play('stepWood', 0, 0.6); }
    }
    // Crumbling planks creak once per plank.
    if (p.onGround && under === 'c') {
      const key = ty * 1000 + tx;
      if (key !== prev.crumbleKey) { prev.crumbleKey = key; engine.play('crumble'); }
    }
  }
  prev.onGround = p.onGround;
  prev.landT = p.landT;
  prev.vy = p.vy;

  // Zappers near Pip: a buzz when one switches on.
  if (game.frame % 4 === 0) {
    let on = 0;
    let near = 99;
    for (let y = ty - 6; y <= ty + 4; y++) {
      for (let x = tx - 9; x <= tx + 9; x++) {
        if (lv.tile(x, y) !== 'e' || !zapperOn(game.frame, x)) continue;
        on++;
        near = Math.min(near, Math.abs(x - tx) + Math.abs(y - ty));
      }
    }
    if (on > prev.zapOn) engine.play('zap', 0, Math.max(0.25, 1 - near / 12));
    prev.zapOn = on;
  }
}

/** Dialogue typewriter: one voice blip per few characters, pitched per speaker. */
export function dialogueBlip(who: string): void { engine.voice(who); }
