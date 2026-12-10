# u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leopad12121/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leopad12121/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original ASCII roguelike. A seeded mountain pass of **nine connected regions**; one `@` adventurer on keyboard turns. Each seed sets exactly one quest — recover a relic, break a curse, or drive out a beast — with a clue that is mechanically true. Gear found in the pass gates its danger (crampons for ice, a lantern for shadow, rope for the chasm, a ward-charm for curse-mist). Ordinary foes telegraph their intents (`!` wind-up, `G` guard, `>>` lunge), so every fight is a choice: strike, shove onto scree or into a brazier, throw a stone, brace, flare your gear, or retreat. Finish the quest and the pass changes — storm, flood, fresh ice, collapsed shortcuts, wraiths — and you must walk all nine regions home. Death ends the run; the outcome screen reports quest, seed, regions, turns and cause.

All ASCII art drawn in code; no external assets. No network requests; static files only.

## How to play

```sh
node serve.ts        # then open http://localhost:8080  (add ?seed=N for a fixed pass)
```

- Move: arrows / WASD / vi keys `hjkl` + `yubn` diagonals; `.` wait; click a tile to walk there
- `S` shove · `T` throw stone · `B` brace · `G` gear ability (lantern flare / ward pulse) · `R` new seed
- Cross east (`>`) through Regions 1–9, detour for gear before each hazard gate, do the quest in Region 9, then return west to the Region 1 exit (`<`) to win.

## Layout

- `game/src/rng.js` seeded RNG · `quest.js` the one quest + true clue · `world.js` nine regions, gear gates, the changed pass · `combat.js` telegraphed intents and player verbs · `render.js` ASCII canvas + HUD panel · `input.js` keyboard/mouse · `shots.js` `?shot=` screenshot staging · `main.js` boot
- `main.ts` hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=r0rj39pd&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
