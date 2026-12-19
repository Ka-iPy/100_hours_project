import { rulesFor } from "./RulesetResolver.js";

// A level after the first character level adds the average die roll (rounded
// up), even if it is the first level in a new class. Each gain has a floor.
export function classHitPoints(faces, level, constitution, primary) {
  const average = Math.floor(faces / 2) + 1;
  return (primary ? Math.max(1, faces + constitution) : 0)
    + (level - Number(primary)) * Math.max(1, average + constitution);
}

export function sidekickHP(char, mod = char.abilityScores.getModifier("constitution")) {
  const { baseHP, baseConstitution, dice, rolls } = char.sidekick;
  const adjusted = baseHP + dice * (mod - Math.floor((baseConstitution - 10) / 2));
  return Math.max(1, adjusted) + rolls.reduce((sum, face) => sum + Math.max(1, face + mod), 0);
}

// Recompute the contribution of Constitution from the actual Hit Dice. At
// very low scores a flat change per level would count gains below the floor.
export function constitutionDelta(char, previous) {
  const modifier = char.abilityScores.getModifier("constitution");
  if (modifier === previous) return 0;
  if (char.sidekick) return sidekickHP(char, modifier) - sidekickHP(char, previous);
  const dice = Object.entries(char.hitDice);
  if (!dice.length) return (modifier - previous) * char.getTotalLevel();
  // Pools are inserted in class order, including in persisted sheets.
  return dice.reduce((delta, [key, count], i) => {
    const faces = Number(key.slice(1));
    if (!Number.isInteger(faces) || !faces) return delta;
    return delta + classHitPoints(faces, count, modifier, i === 0) - classHitPoints(faces, count, previous, i === 0);
  }, 0);
}

export const hitPointBonus = effects => Math.max(0, ...effects.map(e => e.hpBonus || 0));

export function hitPointLimit(char) {
  const maximum = char.maxHitPoints + hitPointBonus(char.encounter.effects);
  return rulesFor(char).exhaustion(char.exhaustion).halfHP ? Math.floor(maximum / 2) : maximum;
}

// Overlapping copies of Aid change current HP only by the difference
// between the strongest active bonuses. Keep wounds when a copy expires.
export function syncHitPointBonus(char, actor) {
  const store = actor || char.encounter;
  const bonus = hitPointBonus(store.effects);
  const delta = bonus - (store.aidBonus || 0);
  if (!delta) return 0;
  if (actor) actor.hp = Math.max(0, actor.hp + delta);
  else char.currentHitPoints = Math.max(0, char.currentHitPoints + delta);
  if (bonus) store.aidBonus = bonus;
  else delete store.aidBonus;
  return delta;
}
