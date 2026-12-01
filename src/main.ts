// Entry point: register entities, mount the game.
import './style.css';
import './entities/common';
import './entities/enemies';
import './levels';
import { Game, VIEW_W, VIEW_H } from './game/game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ui = document.getElementById('ui') as HTMLElement;

function fit(): void {
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / VIEW_W, (window.innerHeight - 8) / VIEW_H)));
  const frame = document.getElementById('frame') as HTMLElement;
  frame.style.width = VIEW_W * scale + 'px';
  frame.style.height = VIEW_H * scale + 'px';
  frame.style.setProperty('--scale', String(scale));
}
window.addEventListener('resize', fit);
fit();

const game = new Game(canvas, ui);
// Exposed for local testing from the browser console and smoke tests.
(window as unknown as { pip: Game }).pip = game;
game.start();
