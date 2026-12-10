// input.js — keyboard turns (arrows, WASD, vi keys hjkl + yubn diagonals,
// . wait, S shove, T throw, B brace, G gear, R new seed) and click-to-walk.
import { VIEW } from './render.js';
const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};
export function actionForKey(key) {
  if (key === 'S') return { type: 'shove' };
  if (key === 'T' || key === 't') return { type: 'throw' };
  if (key === 'B') return { type: 'brace' };
  if (key === 'G' || key === 'g') return { type: 'gear' };
  if (key === '.' || key === ' ') return { type: 'wait' };
  const d = DIRS[key] || DIRS[key.toLowerCase()];
  return d ? { type: 'move', dx: d[0], dy: d[1] } : null;
}
export function tileForClick(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * VIEW.w / rect.width;
  const py = (ev.clientY - rect.top) * VIEW.h / rect.height;
  return { x: Math.floor((px - VIEW.mapX) / VIEW.cellW), y: Math.floor((py - VIEW.mapY) / VIEW.cellH) };
}
