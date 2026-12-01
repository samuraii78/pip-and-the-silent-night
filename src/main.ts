// Entry point: register entities, mount the game.
import './style.css';
import './entities/common';
import './entities/enemies';
import './levels';
import { Game, VIEW_W, VIEW_H, RENDER_SCALE } from './game/game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.width = VIEW_W * RENDER_SCALE;
canvas.height = VIEW_H * RENDER_SCALE;
const ui = document.getElementById('ui') as HTMLElement;

function fit(): void {
  const cw = VIEW_W * RENDER_SCALE, ch = VIEW_H * RENDER_SCALE;
  const fitScale = Math.min(window.innerWidth / cw, (window.innerHeight - 8) / ch);
  // Integer scaling keeps pixels crisp; below 1x, shrink smoothly rather than crop.
  const scale = fitScale >= 1 ? Math.floor(fitScale) : fitScale;
  const frame = document.getElementById('frame') as HTMLElement;
  frame.style.width = cw * scale + 'px';
  frame.style.height = ch * scale + 'px';
  // HUD/menus size their text in world units (5px per unit of --scale).
  frame.style.setProperty('--scale', String(scale * RENDER_SCALE));
}
window.addEventListener('resize', fit);
fit();

const game = new Game(canvas, ui);
// Exposed for local testing from the browser console and smoke tests.
(window as unknown as { pip: Game }).pip = game;
game.start();
