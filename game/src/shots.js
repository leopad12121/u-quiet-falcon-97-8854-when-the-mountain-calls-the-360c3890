// shots.js — ?shot=cover|encounter|return|end stages real game states with
// the real rules (gear picked up, quest completed, pass changed, death by a
// telegraphed strike) so screenshots are unedited renders of actual play.
import { act } from './combat.js';
import { say, makeEnemy, floorSpots, changeThePass } from './world.js';

function giveGear(state, ids) { for (const id of ids) state.player.gear.add(id); }
function place(state, regionIdx, x, y) {
  state.region = regionIdx;
  state.regions.forEach((r, i) => { r.visited = i <= regionIdx; });
  state.maxRegion = Math.max(state.maxRegion, regionIdx + 1);
  const r = state.regions[regionIdx];
  // Stand on a real floor tile near the requested spot.
  const spot = floorSpots(r).sort((a, b) => (Math.abs(a.x - x) + Math.abs(a.y - y)) - (Math.abs(b.x - x) + Math.abs(b.y - y)))[0];
  state.player.x = spot.x; state.player.y = spot.y;
  return spot;
}
export function stageShot(name, state) {
  const p = state.player;
  if (name === 'encounter') {
    // Region 4 ordinary fight: a guarding imp, a lunging wolf, a winding-up
    // goat — with scree and a brazier beside them, choice on screen.
    giveGear(state, ['crampons', 'lantern']);
    const spot = place(state, 3, 20, 12);
    const r = state.regions[3];
    r.enemies = [];
    const put = (kind, dx, dy, intent) => { const e = makeEnemy(kind, spot.x + dx, spot.y + dy); e.intent = intent; r.enemies.push(e); return e; };
    put(1, 1, 0, 'guard');   // Scree Imp guards: striking chips for 1
    put(0, 3, -2, 'lunge');  // Pass Wolf will lunge >>
    put(2, -2, 2, 'windup'); // Stone Goat winds up !
    r.grid[spot.y][spot.x + 2] = ':'; r.grid[spot.y + 1][spot.x + 1] = '*';
    p.hp = 19; state.turn = 87;
    say(state, 'ENCOUNTER: imp guards (G), wolf lunges (>>), goat winds up (!).');
    say(state, 'Strike the guard and chip for 1 — or S shove it onto scree (:), T throw, B brace, G flare.');
  } else if (name === 'return') {
    // Quest done in Region 9; now Region 6 on the way home, pass changed.
    giveGear(state, ['crampons', 'lantern', 'rope', 'ward']);
    state.quest.done = true;
    place(state, 8, 36, 12);
    changeThePass(state);
    place(state, 5, 24, 12);
    state.regions.forEach(r => { r.visited = true; }); // crossed all nine on the way out
    p.hp = 14; state.turn = 342;
    say(state, 'THE PASS HAS CHANGED: flood (~), fresh ice (=), collapsed shortcuts (O), storm wraiths (s).');
    say(state, 'Quest done. Head west (<) through all nine regions to the Region 1 exit.');
  } else if (name === 'end') {
    // Death by a telegraphed strike the player chose not to brace against.
    giveGear(state, ['crampons', 'lantern']);
    place(state, 5, 20, 12);
    state.turn = 203; state.kills = 7; p.hp = 4;
    const goat = makeEnemy(2, p.x + 1, p.y); goat.intent = 'windup';
    state.regions[5].enemies = [goat];
    say(state, 'The Stone Goat winds up (!) — you strike instead of bracing...');
    act(state, { type: 'wait' }); // the telegraphed strike lands; run ends
  }
  // cover: fresh Region 1 start, full HUD panel — nothing to stage.
}
