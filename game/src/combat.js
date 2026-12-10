// combat.js — ordinary encounters are a real choice, not bump-attack spam.
// Every foe telegraphs its intent (! wind-up, G guard, >> lunge) a turn early,
// and terrain fights too: shove a wolf onto scree (:) or into a brazier (*),
// throw stones (T) to break a guard, brace (B) to halve a telegraphed hit,
// flare the lantern / pulse the ward (G), or retreat through a chokepoint.
import { here, tileAt, isSolid, say, changeThePass, HAZARDS, GEAR, W, H } from './world.js';
import { dist } from './rng.js';

const enemyAt = (r, x, y) => r.enemies.find(e => e.x === x && e.y === y && e.hp > 0);
export const nearestEnemy = (state, maxD = 99) =>
  here(state).enemies.filter(e => e.hp > 0).sort((a, b) => dist(a, state.player) - dist(b, state.player))
    .find(e => dist(e, state.player) <= maxD) || null;

function hurtPlayer(state, dmg, cause) {
  const p = state.player;
  if (p.braced) { dmg = Math.ceil(dmg / 2); say(state, `Braced: the hit lands for only ${dmg}.`); }
  p.hp -= dmg; state.cause = cause;
  if (p.hp <= 0) { p.hp = 0; state.phase = 'dead'; say(state, `You fall: ${cause}. Death ends the run.`); }
}
function hurtEnemy(state, e, dmg, how) {
  if (e.intent === 'guard' && how === 'strike') { dmg = 1; say(state, `${e.name} guards: your strike only chips for 1. Throw (T) or shove (S) instead!`); }
  e.hp -= dmg;
  if (e.hp <= 0) {
    say(state, `${e.name} is defeated (${how}).`); state.kills++;
    if (e.beast) completeQuest(state);
  }
}
export function completeQuest(state) {
  if (state.quest.done) return;
  state.quest.done = true;
  say(state, `QUEST COMPLETE: ${state.quest.title}.`);
  changeThePass(state);
}

// One player action = one turn. Returns true if the turn was spent.
export function act(state, action) {
  if (state.phase === 'won' || state.phase === 'dead') return false;
  const r = here(state), p = state.player;
  let spent = false;
  if (action.type === 'move') spent = tryMove(state, action.dx, action.dy);
  else if (action.type === 'wait') { say(state, 'You wait, watching intents (! wind-up, G guard, >> lunge).'); spent = true; }
  else if (action.type === 'brace') { p.braced = true; say(state, 'You brace: next hit halved, and you cannot be shoved.'); spent = true; }
  else if (action.type === 'shove') spent = shove(state);
  else if (action.type === 'throw') spent = throwStone(state);
  else if (action.type === 'gear') spent = gearAbility(state);
  if (spent && state.phase !== 'dead' && state.phase !== 'won') { state.turn++; enemyTurn(state); p.braced = false; }
  return spent;
}

function tryMove(state, dx, dy) {
  const r = here(state), p = state.player;
  p.lastDir = { x: dx, y: dy };
  const nx = p.x + dx, ny = p.y + dy, foe = enemyAt(r, nx, ny);
  if (foe) { // bump-attack: simple, but guard and wind-up punish it
    const dmg = state.rng.int(3, 5);
    say(state, `You strike the ${foe.name} for ${dmg}.`);
    hurtEnemy(state, foe, dmg, 'strike');
    return true;
  }
  const curse = r.items.find(i => i.kind === 'curse' && i.x === nx && i.y === ny);
  if (curse) {
    curse.hp--; say(state, `You strike the Curse Stone (&): ${curse.hp} crack${curse.hp === 1 ? '' : 's'} left.`);
    if (curse.hp <= 0) { r.items = r.items.filter(i => i !== curse); completeQuest(state); }
    return true;
  }
  const t = tileAt(r, nx, ny);
  if (isSolid(t)) { say(state, t === 'T' ? 'Pines block you. Find the gap.' : 'Rock blocks you.'); return false; }
  const need = HAZARDS[t];
  if (need && !p.gear.has(need)) {
    const g = GEAR.find(g2 => g2.id === need);
    say(state, `BLOCKED: ${t} danger needs the ${g.name} (Region ${g.region}). It drives you back, bleeding.`);
    hurtPlayer(state, 2, `the ${t} hazard without the ${g.name}`);
    return true;
  }
  p.x = nx; p.y = ny;
  if (t === '=' && !p.gear.has('crampons')) { // ice slide (only where ice is not the gate)
    const sx = p.x + dx, sy = p.y + dy;
    if (!isSolid(tileAt(r, sx, sy)) && !enemyAt(r, sx, sy)) { p.x = sx; p.y = sy; say(state, 'Ice! You slide a tile further. Crampons would grip.'); }
  }
  if (t === '~') say(state, 'Floodwater drags at your boots.');
  if (t === '*') { say(state, 'Brazier flames scorch you for 2.'); hurtPlayer(state, 2, 'brazier flames'); }
  pickup(state);
  return travel(state, t);
}

function pickup(state) {
  const r = here(state), p = state.player;
  const item = r.items.find(i => i.x === p.x && i.y === p.y);
  if (!item) return;
  if (item.kind === 'gear') {
    p.gear.add(item.gearId);
    const g = GEAR.find(g2 => g2.id === item.gearId);
    say(state, `GEAR FOUND: ${g.name} — now you can ${g.unlocks}.`);
  } else if (item.kind === 'food') { p.hp = Math.min(p.maxHp, p.hp + 6); say(state, 'Trail ration: +6 HP.'); }
  else if (item.kind === 'stones') { p.stones += 4; say(state, 'Sling stones: +4.'); }
  else if (item.kind === 'relic') { say(state, 'You take the Sun Relic (*) from the shrine.'); completeQuest(state); }
  if (item.kind !== 'curse') r.items = r.items.filter(i => i !== item);
}

function travel(state, t) {
  const p = state.player;
  if (t === '>' && state.region < 8) {
    state.region++; const r = here(state); r.visited = true;
    p.x = r.west.x + 1; p.y = r.west.y; state.maxRegion = Math.max(state.maxRegion, r.n);
    say(state, `Region ${r.n}/9: ${r.name}.`);
  } else if (t === '<') {
    if (state.region === 0) {
      if (state.quest.done) { state.phase = 'won'; say(state, 'You walk out of the pass, quest done. VICTORY.'); }
      else say(state, 'The way home. Leaving now abandons the quest — finish it in Region 9 first.');
    } else {
      state.region--; const r = here(state);
      p.x = r.east.x - 1; p.y = r.east.y;
      say(state, `Back to Region ${r.n}/9: ${r.name}${state.phase === 'return' ? ' — changed by the storm' : ''}.`);
    }
  }
  return true;
}

function shove(state) { // S: push nearest adjacent foe; terrain does the damage
  const r = here(state), p = state.player;
  const foe = nearestEnemy(state, 1);
  if (!foe) { say(state, 'Shove (S) needs a foe beside you.'); return false; }
  const dx = Math.sign(foe.x - p.x), dy = Math.sign(foe.y - p.y);
  const nx = foe.x + dx, ny = foe.y + dy, t = tileAt(r, nx, ny);
  if (isSolid(t) || enemyAt(r, nx, ny)) { say(state, `You slam the ${foe.name} into the rock for 3 and break its intent.`); foe.intent = 'stalk'; hurtEnemy(state, foe, 3, 'shove'); return true; }
  foe.x = nx; foe.y = ny; foe.intent = 'stalk';
  if (t === ':') { say(state, `Shoved onto scree (:): the ${foe.name} tumbles for 4!`); hurtEnemy(state, foe, 4, 'scree'); }
  else if (t === '*') { say(state, `Shoved into the brazier (*): the ${foe.name} burns for 5!`); hurtEnemy(state, foe, 5, 'brazier'); }
  else if (t === '~' || t === 'v') { say(state, `Shoved into the ${t === '~' ? 'flood' : 'chasm'}: the ${foe.name} takes 4.`); hurtEnemy(state, foe, 4, 'shove'); }
  else say(state, `You shove the ${foe.name} back and cancel its telegraphed intent.`);
  return true;
}
function throwStone(state) { // T: ranged, breaks guard, limited stones
  const p = state.player, foe = nearestEnemy(state, 5);
  if (!foe) { say(state, 'Throw (T): no foe within 5 tiles.'); return false; }
  if (p.stones <= 0) { say(state, 'No sling stones left. Find more (o).'); return false; }
  p.stones--;
  const dmg = foe.intent === 'guard' ? 4 : 3;
  say(state, `Stone flies: ${foe.name} hit for ${dmg}${foe.intent === 'guard' ? ' — guard broken!' : ''} (${p.stones} stones left).`);
  if (foe.intent === 'guard') foe.intent = 'stalk';
  hurtEnemy(state, foe, dmg, 'thrown stone');
  return true;
}
function gearAbility(state) { // G: lantern flare blinds, ward pulse repels
  const p = state.player;
  if (p.gear.has('ward')) {
    let hit = 0;
    for (const e of here(state).enemies) if (e.hp > 0 && dist(e, p) <= 2) { e.intent = 'stalk'; hurtEnemy(state, e, 2, 'ward pulse'); hit++; }
    say(state, `Ward-charm pulse: ${hit} foe(s) repelled and their intents broken.`);
    return true;
  }
  if (p.gear.has('lantern')) {
    let hit = 0;
    for (const e of here(state).enemies) if (e.hp > 0 && dist(e, p) <= 3) { e.intent = 'stalk'; hit++; }
    say(state, `Lantern flare: ${hit} foe(s) blinded, telegraphed intents cancelled.`);
    return true;
  }
  say(state, 'Gear ability (G) needs the Storm Lantern (Region 3) or Ward-Charm (Region 5).');
  return false;
}

// Enemies act on last turn's telegraph, then declare the next one.
function enemyTurn(state) {
  const r = here(state), p = state.player;
  for (const e of r.enemies) {
    if (e.hp <= 0 || state.phase === 'dead') continue;
    const d = dist(e, p);
    if (d > 9) { e.intent = 'stalk'; continue; } // too far to care
    if (e.intent === 'windup' && d <= 1) { say(state, `${e.name}'s telegraphed strike lands for ${e.atk + 2}! Brace (B) or step away next time.`); hurtPlayer(state, e.atk + 2, `a ${e.name}'s telegraphed strike`); }
    else if (e.intent === 'lunge' && d <= 3 && d > 1) {
      stepToward(state, e); stepToward(state, e);
      if (dist(e, p) <= 1) { say(state, `${e.name} lunges (>>) and bites for ${e.atk}!`); hurtPlayer(state, e.atk, `a ${e.name}'s lunge`); }
      else say(state, `${e.name} lunges (>>) but falls short.`);
    } else if (e.intent === 'guard') { /* holds, daring you to waste a strike */ }
    else if (d <= 1) { say(state, `${e.name} hits you for ${e.atk}.`); hurtPlayer(state, e.atk, `a ${e.name}`); }
    else stepToward(state, e);
    // Declare next intent by style, so the player can plan around it.
    const d2 = dist(e, p);
    if (e.style === 'windup') e.intent = d2 <= 1 ? 'windup' : 'stalk';
    else if (e.style === 'guard') e.intent = d2 <= 2 ? (state.rng.chance(0.6) ? 'guard' : 'stalk') : 'stalk';
    else e.intent = (d2 >= 2 && d2 <= 3) ? 'lunge' : 'stalk';
  }
  r.enemies = r.enemies.filter(e => e.hp > 0);
}
function stepToward(state, e) {
  const r = here(state), p = state.player;
  const opts = [[Math.sign(p.x - e.x), Math.sign(p.y - e.y)], [Math.sign(p.x - e.x), 0], [0, Math.sign(p.y - e.y)]];
  for (const [dx, dy] of opts) {
    if (!dx && !dy) continue;
    const nx = e.x + dx, ny = e.y + dy, t = tileAt(r, nx, ny);
    if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && !isSolid(t) && !enemyAt(r, nx, ny) && !(nx === p.x && ny === p.y)) { e.x = nx; e.y = ny; return; }
  }
}
export const INTENT_LABEL = { stalk: 'stalks', windup: '! WIND-UP: heavy strike next turn', guard: 'G GUARD: strikes chip, throw/shove!', lunge: '>> LUNGE next turn: step aside or brace' };
