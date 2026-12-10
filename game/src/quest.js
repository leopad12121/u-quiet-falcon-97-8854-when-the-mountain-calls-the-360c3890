// quest.js — the seed sets exactly ONE quest, and the clue is mechanically
// true: it names the real region and feature where the objective waits, plus
// the gear the last gate demands. No decoy quests, no lying clues.
export const QUESTS = {
  relic: {
    kind: 'relic', title: 'RECOVER THE RELIC',
    goal: 'Take the Sun Relic (*) from the shrine in Region 9, then return west to the Region 1 exit.',
    objectiveName: 'the Sun Relic', feature: 'the shrine',
  },
  curse: {
    kind: 'curse', title: 'BREAK THE CURSE',
    goal: 'Shatter the Curse Stone (&) in Region 9 (strike it 3 times), then return west to the Region 1 exit.',
    objectiveName: 'the Curse Stone', feature: 'the black altar',
  },
  beast: {
    kind: 'beast', title: 'DRIVE OUT THE BEAST',
    goal: 'Slay the Crown Beast (B) in Region 9, then return west to the Region 1 exit.',
    objectiveName: 'the Crown Beast', feature: 'its bone nest',
  },
};
export function questForSeed(seed, regionNames) {
  const kinds = ['relic', 'curse', 'beast'];
  const q = QUESTS[kinds[Math.abs(seed) % 3]];
  const clue = `TRUE CLUE: ${q.objectiveName} waits at ${q.feature} in Region 9, ${regionNames[8]}, ` +
    `beyond the curse-mist (%). The ward-charm in Region 5, ${regionNames[4]}, is the only safe way through.`;
  return { ...q, clue, done: false, objectiveRegion: 9 };
}
