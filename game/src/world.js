// world.js — the seeded mountain pass: NINE connected regions in a chain,
// west exit in Region 1, objective in Region 9. Gear found early gates the
// danger of later regions; finishing the quest changes the whole pass.
import { createRng, clamp, dist } from './rng.js';
import { questForSeed } from './quest.js';

export const W = 42, H = 24;
export const REGION_NAMES = ['Pine Gate', 'Goat Stairs', 'Lantern Hollow', 'Rope Bridge', 'Ward Shrine',
  'Glass Icefield', 'The Dark Cut', 'Chasm Teeth', 'Howling Crown'];
export const GEAR = [
  { id: 'crampons', glyph: 'c', name: 'Crampons', region: 2, unlocks: 'cross ice (=) in Region 6 without sliding' },
  { id: 'lantern', glyph: 'l', name: 'Storm Lantern', region: 3, unlocks: 'enter shadow (;) in Region 7; G = flare' },
  { id: 'rope', glyph: 'r', name: 'Climbing Rope', region: 4, unlocks: 'cross the chasm (v) in Region 8' },
  { id: 'ward', glyph: 'w', name: 'Ward-Charm', region: 5, unlocks: 'walk curse-mist (%) in Region 9; G = pulse' },
];
// Hazard tile -> gear that makes it safe. Without the gear it blocks and hurts.
export const HAZARDS = { '=': 'crampons', ';': 'lantern', 'v': 'rope', '%': 'ward' };
export const GATE_REGION = { 6: '=', 7: ';', 8: 'v', 9: '%' };
const SOLID = new Set(['#', '^', 'T', 'O']);
export const isSolid = (t) => SOLID.has(t);

const ENEMY_KINDS = [
  { glyph: 'w', name: 'Pass Wolf', hp: 7, atk: 3, color: '#e8b04b', style: 'lunge' },
  { glyph: 'i', name: 'Scree Imp', hp: 6, atk: 2, color: '#7ee08a', style: 'guard' },
  { glyph: 'g', name: 'Stone Goat', hp: 10, atk: 4, color: '#c9c9d6', style: 'windup' },
  { glyph: 's', name: 'Storm Wraith', hp: 8, atk: 4, color: '#8fd8ff', style: 'lunge' },
];

function genRegion(rng, idx) { // idx 0..8
  const g = Array.from({ length: H }, () => Array(W).fill('#'));
  // A winding west->east corridor, widened into clearings: always connected.
  let y = rng.int(9, 14);
  const path = [];
  for (let x = 1; x < W - 1; x++) {
    y = clamp(y + rng.int(-2, 2), 3, H - 4);
    for (let dy = -2; dy <= 2; dy++) for (let dx = 0; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < W - 1 && yy > 0 && yy < H - 1 && Math.abs(dy) + (dx ? 1 : 0) <= 2) g[yy][xx] = '.';
    }
    path.push({ x, y });
  }
  // Side clearings (loot / ambush pockets), carved back to the corridor.
  for (let n = 0; n < 5; n++) {
    const cx = rng.int(4, W - 5), cy = rng.int(3, H - 4), r = rng.int(2, 3);
    for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++)
      if (xx > 0 && yy > 0 && xx < W - 1 && yy < H - 1 && Math.abs(xx - cx) + Math.abs(yy - cy) <= r + 1) g[yy][xx] = '.';
    let { x, y: yy } = { x: cx, y: cy };
    const target = path[Math.min(path.length - 1, Math.max(0, cx - 1))];
    while (yy !== target.y) { g[yy][x] = '.'; yy += Math.sign(target.y - yy); }
    g[yy][x] = '.';
  }
  const floors = () => { const f = []; for (let yy = 1; yy < H - 1; yy++) for (let xx = 1; xx < W - 1; xx++) if (g[yy][xx] === '.') f.push({ x: xx, y: yy }); return f; };
  const scatter = (tile, count, nearPath) => {
    const f = rng.shuffle(floors().filter(p => p.x > 3 && p.x < W - 4));
    let placed = 0;
    for (const p of f) { if (placed >= count) break; if (!nearPath && path.some(q => dist(p, q) <= 1)) continue; g[p.y][p.x] = tile; placed++; }
  };
  // Character per region: pines low, scree mid, peaks and braziers high.
  scatter('T', idx < 3 ? 26 : 8, false);
  scatter('^', idx > 4 ? 18 : 6, false);
  scatter(':', 10 + idx, true);          // scree: shove foes onto it
  scatter('*', idx >= 2 ? 3 : 1, true);  // braziers: fire hurts everyone
  scatter('~', idx === 0 || idx === 3 ? 8 : 2, false);
  scatter(',', idx < 3 ? 30 : 8, true);
  scatter('O', 5, false);
  // The gate: a full-height hazard band the corridor must cross.
  const gate = GATE_REGION[idx + 1];
  if (gate) for (let yy = 1; yy < H - 1; yy++) for (let xx = 29; xx <= 31; xx++) if (g[yy][xx] !== '#') g[yy][xx] = gate;
  if (idx === 5) scatter('=', 40, true);       // icefield sprawls
  if (idx === 6) scatter(';', 60, true);       // the Dark Cut is mostly shadow
  if (idx === 8) scatter('%', 30, true);       // curse-mist thickens at the crown
  // Exits: west mouth and east mouth on the corridor ends.
  const west = { x: 1, y: path[0].y }, east = { x: W - 2, y: path[path.length - 1].y };
  g[west.y][west.x] = '<'; g[east.y][east.x] = '>';
  for (const p of [west, east]) for (let dy = -1; dy <= 1; dy++) if (g[p.y + dy][p.x] === '#') g[p.y + dy][p.x] = '.';
  return { grid: g, west, east, path, items: [], enemies: [], visited: false };
}

export function createGame(seed) {
  const rng = createRng(seed);
  const regions = REGION_NAMES.map((name, i) => ({ n: i + 1, name, ...genRegion(rng, i) }));
  const quest = questForSeed(seed, REGION_NAMES);
  const state = {
    seed, rng, regions, quest, region: 0, phase: 'outward', // outward | return | won | dead
    turn: 0, log: [], cause: '', maxRegion: 1, kills: 0,
    player: { x: regions[0].west.x + 1, y: regions[0].west.y, hp: 26, maxHp: 26, stones: 6, gear: new Set(), braced: false, lastDir: { x: 1, y: 0 } },
  };
  regions[0].visited = true;
  // Gear sits in its named region, off the corridor so you must detour for it.
  for (const gear of GEAR) {
    const r = regions[gear.region - 1];
    const spots = rng.shuffle(floorSpots(r).filter(p => p.x > 6 && p.x < 26));
    const p = spots[0]; r.items.push({ ...p, kind: 'gear', gearId: gear.id, glyph: gear.glyph, label: gear.name });
  }
  // Provisions and stones sprinkled along the way.
  for (const r of regions) {
    const spots = rng.shuffle(floorSpots(r).filter(p => p.x > 4 && p.x < W - 5));
    r.items.push({ ...spots[0], kind: 'food', glyph: '!', label: 'Trail Ration (+6 HP)' });
    r.items.push({ ...spots[1], kind: 'stones', glyph: 'o', label: 'Sling Stones (+4)' });
  }
  // Objective in Region 9, east of the curse-mist gate.
  const crown = regions[8];
  const objSpot = floorSpots(crown).filter(p => p.x > 33).sort((a, b) => b.x - a.x)[0];
  if (quest.kind === 'relic') crown.items.push({ ...objSpot, kind: 'relic', glyph: '*', label: 'the Sun Relic' });
  if (quest.kind === 'curse') crown.items.push({ ...objSpot, kind: 'curse', glyph: '&', label: 'the Curse Stone', hp: 3 });
  if (quest.kind === 'beast') crown.enemies.push(makeEnemy('beast', objSpot.x, objSpot.y));
  for (const r of regions) spawnEnemies(state, r, 2 + Math.floor(r.n / 3));
  say(state, `The mountain calls. Seed ${seed}: ${quest.title}.`);
  say(state, quest.clue);
  return state;
}

export function floorSpots(r) {
  const f = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (r.grid[y][x] === '.' || r.grid[y][x] === ',') f.push({ x, y });
  return f;
}
export function makeEnemy(kind, x, y) {
  if (kind === 'beast') return { x, y, glyph: 'B', name: 'Crown Beast', hp: 18, maxHp: 18, atk: 5, color: '#ff5d5d', style: 'windup', intent: 'stalk', beast: true };
  const k = ENEMY_KINDS[kind % ENEMY_KINDS.length];
  return { x, y, glyph: k.glyph, name: k.name, hp: k.hp, maxHp: k.hp, atk: k.atk, color: k.color, style: k.style, intent: 'stalk' };
}
export function spawnEnemies(state, r, count, storm = false) {
  const spots = state.rng.shuffle(floorSpots(r).filter(p => p.x > 8 && !r.enemies.some(e => e.x === p.x && e.y === p.y)));
  for (let i = 0; i < Math.min(count, spots.length); i++) {
    const kind = storm ? 3 : state.rng.int(0, 2);
    r.enemies.push(makeEnemy(kind, spots[i].x, spots[i].y));
  }
}
export const here = (state) => state.regions[state.region];
export const tileAt = (r, x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? '#' : r.grid[y][x];
export function say(state, msg) { state.log.push(msg); if (state.log.length > 40) state.log.shift(); }

// THE PASS HAS CHANGED: storm, flood, fresh ice, collapsed shortcuts, wraiths.
export function changeThePass(state) {
  state.phase = 'return';
  for (const r of state.regions) {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const t = r.grid[y][x], roll = state.rng.next();
      if ((t === '.' || t === ',') && y > H - 8 && roll < 0.35) r.grid[y][x] = '~';       // paths flood
      else if (t === '.' && r.n >= 5 && roll < 0.18) r.grid[y][x] = '=';                  // freeze-over
      else if (t === ',' && roll < 0.4) r.grid[y][x] = ':';                               // storm scree
    }
    // Shortcuts collapse: rubble seals some side clearings (corridor stays open).
    const spots = state.rng.shuffle(floorSpots(r).filter(p => p.x > 5 && p.x < W - 6 && !r.path.some(q => dist(p, q) <= 1)));
    for (const p of spots.slice(0, 6)) r.grid[p.y][p.x] = 'O';
    spawnEnemies(state, r, 2, true); // storm wraiths hunt the way home
  }
  say(state, 'THE PASS HAS CHANGED: storm rises, paths flood and freeze, shortcuts collapse.');
  say(state, 'Now get home: west through all nine regions to the Region 1 exit (<).');
}
