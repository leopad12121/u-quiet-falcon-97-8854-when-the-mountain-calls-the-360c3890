// main.js — boot: ?seed=N fixes the pass, ?shot=cover|encounter|return|end
// stages a screenshot scene. Keyboard turns and click-to-walk drive act().
import { createGame, here, tileAt, isSolid } from './world.js';
import { act } from './combat.js';
import { draw, VIEW } from './render.js';
import { actionForKey, tileForClick } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1 + Math.floor(Math.random() * 99999);
const state = createGame(seed);
const canvas = document.getElementById('game');
canvas.width = VIEW.w; canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const paint = () => { draw(ctx, state); status.textContent = state.log[state.log.length - 1] || ''; };

const shot = params.get('shot');
if (shot) {
  stageShot(shot, state);
  paint(); requestAnimationFrame(() => { paint(); window.__shotReady = true; });
} else {
  paint();
  addEventListener('keydown', (ev) => {
    if (ev.key === 'R') { location.search = `?seed=${1 + Math.floor(Math.random() * 99999)}`; return; }
    const action = actionForKey(ev.key);
    if (action) { ev.preventDefault(); act(state, action); paint(); }
  });
  canvas.addEventListener('click', (ev) => { // click-to-walk: greedy steps, one turn each
    const target = tileForClick(canvas, ev);
    for (let steps = 0; steps < 24; steps++) {
      const p = state.player;
      if (p.x === target.x && p.y === target.y) break;
      const dx = Math.sign(target.x - p.x), dy = Math.sign(target.y - p.y);
      const tries = [[dx, dy], [dx, 0], [0, dy]].filter(([a, b]) => a || b);
      let moved = false;
      for (const [a, b] of tries) {
        if (!isSolid(tileAt(here(state), p.x + a, p.y + b))) { act(state, { type: 'move', dx: a, dy: b }); moved = true; break; }
      }
      if (!moved || state.phase === 'dead' || state.phase === 'won') break;
    }
    paint();
  });
}
window.__game = state; // for headless play-tests
