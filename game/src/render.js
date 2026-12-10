// render.js — ASCII on canvas, legible at a glance: color-coded glyphs, a
// nine-region pass strip, and a panel that always names seed, region n/9,
// quest, true clue and gear. The return journey repaints the pass in storm
// colours under a THE PASS HAS CHANGED banner.
import { W, H, GEAR, here, tileAt } from './world.js';
import { INTENT_LABEL, nearestEnemy } from './combat.js';

export const VIEW = { w: 1280, h: 720, mapX: 16, mapY: 108, cellW: 17, cellH: 20, panelX: 744 };
const TILE_STYLE = {
  '#': ['#', '#4a4a63'], '^': ['^', '#9aa3c7'], '.': ['.', '#5c6478'], ',': [',', '#4f7a4a'],
  'T': ['T', '#3fae5a'], '~': ['~', '#3fa7d6'], '=': ['=', '#bfe9ff'], ':': [':', '#c9a86a'],
  '*': ['*', '#ffb347'], ';': [';', '#6a5acd'], 'v': ['v', '#d66a6a'], '%': ['%', '#c77dff'],
  'O': ['O', '#8a8a9a'], '<': ['<', '#ffe066'], '>': ['>', '#ffe066'],
};
const isWallGlyph = (t) => t === '#' || t === '^';
const wrap = (ctx, text, x, y, maxW, lh) => {
  const words = text.split(' '); let line = '';
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = ''; }
    line += w + ' ';
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
};

export function draw(ctx, state) {
  const storm = state.phase === 'return';
  ctx.fillStyle = storm ? '#141021' : '#10141f'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textBaseline = 'top';
  // Title + pass strip: all nine regions, current lit, objective starred.
  ctx.font = 'bold 26px ui-monospace, Menlo, monospace'; ctx.fillStyle = '#ffe9b0';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 16, 8);
  ctx.font = 'bold 15px ui-monospace, monospace'; ctx.fillStyle = storm ? '#c77dff' : '#8fd8ff';
  ctx.fillText(storm ? 'THE PASS HAS CHANGED — storm, flood, collapse. Get home west!'
    : 'an ASCII roguelike of nine regions', 560, 14);
  const segW = (VIEW.w - 32) / 9;
  state.regions.forEach((r, i) => {
    const x = 16 + i * segW, cur = i === state.region;
    ctx.fillStyle = cur ? '#ffe066' : r.visited ? '#2c3a55' : '#1b2233';
    ctx.fillRect(x + 1, 42, segW - 2, 34);
    ctx.fillStyle = cur ? '#10141f' : '#c9d4ea'; ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillText(`${r.n}${i === 8 ? '*' : ''} ${r.name.toUpperCase()}`, x + 6, 46);
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillText(i === 0 ? 'exit < home' : i === 8 ? 'QUEST HERE' : cur ? 'YOU ARE HERE' : r.visited ? 'crossed' : 'ahead', x + 6, 62);
  });
  drawMap(ctx, state, storm);
  drawPanel(ctx, state, storm);
  drawLog(ctx, state);
  if (state.phase === 'won' || state.phase === 'dead') drawOutcome(ctx, state);
}

function drawMap(ctx, state, storm) {
  const r = here(state), p = state.player;
  ctx.font = 'bold 17px ui-monospace, Menlo, monospace';
  const dark = r.n === 7 && !p.gear.has('lantern');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = tileAt(r, x, y), [glyph, color] = TILE_STYLE[t] || ['?', '#fff'];
    const far = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) > 5;
    if (!isWallGlyph(t)) { ctx.fillStyle = storm ? '#1d1830' : '#18202f'; ctx.fillRect(VIEW.mapX + x * VIEW.cellW - 2, VIEW.mapY + y * VIEW.cellH - 1, 16, 19); }
    ctx.fillStyle = dark && far ? '#232338' : color;
    ctx.fillText(dark && far ? ';' : glyph, VIEW.mapX + x * VIEW.cellW, VIEW.mapY + y * VIEW.cellH);
  }
  for (const item of r.items) {
    ctx.fillStyle = item.kind === 'gear' ? '#ffe066' : item.kind === 'relic' ? '#ffd700' : item.kind === 'curse' ? '#ff5d5d' : '#a7e08a';
    ctx.fillText(item.glyph, VIEW.mapX + item.x * VIEW.cellW, VIEW.mapY + item.y * VIEW.cellH);
  }
  for (const e of r.enemies) {
    ctx.fillStyle = '#3a1420'; ctx.fillRect(VIEW.mapX + e.x * VIEW.cellW - 2, VIEW.mapY + e.y * VIEW.cellH - 1, 16, 19);
    ctx.fillStyle = e.color;
    ctx.fillText(e.glyph, VIEW.mapX + e.x * VIEW.cellW, VIEW.mapY + e.y * VIEW.cellH);
    // Telegraph above the foe: ! wind-up, G guard, >> lunge.
    const mark = e.intent === 'windup' ? '!' : e.intent === 'guard' ? 'G' : e.intent === 'lunge' ? '>>' : '';
    if (mark) { ctx.fillStyle = '#ff5d5d'; ctx.font = 'bold 14px ui-monospace, monospace';
      ctx.fillText(mark, VIEW.mapX + e.x * VIEW.cellW - 2, VIEW.mapY + e.y * VIEW.cellH - 15);
      ctx.font = 'bold 17px ui-monospace, Menlo, monospace'; }
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(VIEW.mapX + p.x * VIEW.cellW - 2, VIEW.mapY + p.y * VIEW.cellH - 1, 16, 19);
  ctx.fillStyle = '#10141f'; ctx.fillText('@', VIEW.mapX + p.x * VIEW.cellW, VIEW.mapY + p.y * VIEW.cellH);
}

function drawPanel(ctx, state, storm) {
  const x = VIEW.panelX, r = here(state), p = state.player, q = state.quest;
  let y = 88;
  ctx.fillStyle = '#171e2e'; ctx.fillRect(x - 8, 84, VIEW.w - x - 8, 500);
  ctx.font = 'bold 20px ui-monospace, monospace'; ctx.fillStyle = '#ffe9b0';
  ctx.fillText(`Region ${r.n}/9 — ${r.name}`, x, y); y += 26;
  ctx.font = 'bold 15px ui-monospace, monospace'; ctx.fillStyle = '#c9d4ea';
  ctx.fillText(`Seed ${state.seed}   Turn ${state.turn}   ${storm ? 'RETURN JOURNEY' : 'OUTWARD'}`, x, y); y += 22;
  ctx.fillStyle = p.hp <= 8 ? '#ff5d5d' : '#7ee08a';
  ctx.fillText(`HP ${p.hp}/${p.maxHp}  ${'#'.repeat(Math.max(0, Math.round(p.hp / p.maxHp * 14)))}  Stones ${p.stones}  Kills ${state.kills}`, x, y); y += 26;
  ctx.fillStyle = '#ffb347'; ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.fillText(`QUEST: ${q.title}${q.done ? ' — DONE, GO HOME' : ''}`, x, y); y += 20;
  ctx.font = '14px ui-monospace, monospace'; ctx.fillStyle = '#e6ecf7';
  y = wrap(ctx, q.goal, x, y, VIEW.w - x - 24, 18); y += 2;
  ctx.fillStyle = '#8fd8ff';
  y = wrap(ctx, q.clue, x, y, VIEW.w - x - 24, 18); y += 6;
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.fillText('GEAR (gates the danger ahead):', x, y); y += 20;
  ctx.font = '14px ui-monospace, monospace';
  for (const g of GEAR) {
    const has = p.gear.has(g.id);
    ctx.fillStyle = has ? '#7ee08a' : '#7a8499';
    y = wrap(ctx, `${has ? '[x]' : '[ ]'} ${g.glyph} ${g.name} (R${g.region}) — ${g.unlocks}`, x, y, VIEW.w - x - 24, 17);
  }
  y += 4;
  const foe = nearestEnemy(state, 6);
  if (foe) {
    ctx.fillStyle = '#ff8a8a'; ctx.font = 'bold 15px ui-monospace, monospace';
    y = wrap(ctx, `ENCOUNTER: ${foe.name} (${foe.glyph}) HP ${foe.hp}/${foe.maxHp} — ${INTENT_LABEL[foe.intent]}`, x, y, VIEW.w - x - 24, 19);
    ctx.fillStyle = '#e6ecf7'; ctx.font = '14px ui-monospace, monospace';
    y = wrap(ctx, 'YOUR CHOICE: strike (move into it) / S shove onto scree : or brazier * / T throw stone / B brace / G gear / step away', x, y, VIEW.w - x - 24, 18);
  } else {
    ctx.fillStyle = '#c9d4ea'; ctx.font = '14px ui-monospace, monospace';
    y = wrap(ctx, 'Legend: @ you  < > pass mouths  T pine  ^ peak  = ice  ; shadow  v chasm  % curse-mist  : scree  * brazier  ~ flood  ! ration  o stones', x, y, VIEW.w - x - 24, 18);
  }
  ctx.fillStyle = '#7a8499'; ctx.font = '12px ui-monospace, monospace';
  ctx.fillText('All ASCII art drawn in code; no external assets.', x, 560);
}

function drawLog(ctx, state) {
  ctx.fillStyle = '#0b0f18'; ctx.fillRect(0, 592, VIEW.w, 128);
  ctx.font = 'bold 15px ui-monospace, monospace'; ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Move: arrows / WASD / hjkl+yubn   . wait   S shove   T throw stone   B brace   G gear ability   click = walk there   R new seed', 16, 598);
  ctx.font = '15px ui-monospace, monospace'; ctx.fillStyle = '#e6ecf7';
  let y = 622;
  for (const line of state.log.slice(-4)) { if (y > 692) break; y = wrap(ctx, line, 16, y, VIEW.w - 32, 20) + 2; }
}

function drawOutcome(ctx, state) {
  const won = state.phase === 'won';
  ctx.fillStyle = 'rgba(8,10,16,0.97)'; ctx.fillRect(240, 150, 800, 420);
  ctx.strokeStyle = won ? '#ffe066' : '#ff5d5d'; ctx.lineWidth = 3; ctx.strokeRect(240, 150, 800, 420);
  ctx.font = 'bold 44px ui-monospace, monospace'; ctx.fillStyle = won ? '#ffe066' : '#ff5d5d';
  ctx.fillText(won ? 'VICTORY — THE PASS LETS YOU GO' : 'YOU DIED IN THE PASS', 280, 180);
  ctx.font = 'bold 20px ui-monospace, monospace'; ctx.fillStyle = '#e6ecf7';
  const lines = [
    `Outcome: ${won ? 'quest complete, home safe' : 'death ends the run'}`,
    `Quest: ${state.quest.title} — ${state.quest.done ? 'DONE' : 'unfinished'}`,
    `Seed: ${state.seed}    Regions reached: ${state.maxRegion}/9    Turns: ${state.turn}    Kills: ${state.kills}`,
    won ? 'You crossed nine regions, took what the seed demanded,' : `Cause of death: ${state.cause}`,
    won ? 'and walked back through a pass the storm had changed.' : 'The mountain keeps the rest of the story.',
    '',
    'Press R for a new seed, or reload with ?seed=N to retry this pass.',
    'All ASCII art drawn in code; no external assets.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 280, 250 + i * 34));
}
