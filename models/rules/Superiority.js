import { invalid, situation } from "./ConditionEngine.js";
import { spend } from "./ResourceEngine.js";

const pools = ["Superiority Dice", "Superiority Dice (Martial Adept)", "Superiority Dice (Superior Technique)", "Relentless"];
const checks = {
  Ambush: ["stealth"], "Commanding Presence": ["performance","persuasion","intimidation"],
  "Tactical Assessment": ["insight","history","investigation"],
};
const abilities = { stealth: "dexterity", performance: "charisma", persuasion: "charisma", intimidation: "charisma",
  insight: "wisdom", history: "intelligence", investigation: "intelligence" };
const independent = ["Bait and Switch","Commander's Strike","Rally"];
const reactions = ["Parry","Brace","Riposte"];
const spell = ["Disarming Attack","Distracting Strike","Goading Attack","Maneuvering Attack","Menacing Attack","Precision Attack"];

export function superiorityOptions(char) {
  if (!pools.some(p => char.resources[p])) return;
  const dice = pools.flatMap(pool => {
    const r = char.resources[pool];
    if (!r || !/^d(?:6|8|10|12)$/.test(r.detail)) return [];
    return [{ pool, sides: Number(r.detail.slice(1)), left: r.currentUses, max: r.calculateMax() }];
  });
  const choices = char.features.filter(f => f.isActive() && f.selectedOption?.group === "Maneuvers").map(f => {
    const { name } = f;
    const source = f.selectedOption.source;
    const revised = source === "XPHB";
    const kind = Object.hasOwn(checks, name) ? "check" : reactions.includes(name) ? "reaction" :
      independent.includes(name) || revised && ["Lunging Attack","Evasive Footwork"].includes(name) ? "action" :
        name === "Evasive Footwork" ? "move" : "attack";
    return { name, kind, source, revised,
      spell: ["Feinting Attack","Grappling Strike"].includes(name) || revised && spell.includes(name),
      skills: checks[name] };
  });
  return { dice, choices, dc: 8 + char.calculateProficiencyBonus() +
    Math.max(...["strength","dexterity"].map(a => char.abilityScores.getModifier(a))) };
}

export function chooseDie(char, action, name = action.maneuver) {
  const options = superiorityOptions(char);
  const choice = options?.choices.find(o => o.name === name);
  const s = situation(char);
  if (!choice || s.polymorphed || s.incapable) invalid("Maneuver unavailable.");
  const die = options.dice.find(d => d.left && (action.maneuverPool == null || d.pool === action.maneuverPool));
  if (!die) invalid("Choose an available superiority die.");
  const result = { ...choice, pool: die.pool, sides: die.sides, dc: options.dc };
  if (action.maneuverAbility) {
    if (!["strength","dexterity"].includes(action.maneuverAbility)) invalid("Use Strength or Dexterity.");
    result.dc = 8 + char.calculateProficiencyBonus() + char.abilityScores.getModifier(action.maneuverAbility);
  }
  return result;
}

export function useDie(char, choice, roll) {
  spend(char, choice.pool);
  if (roll) choice.die = roll(choice.sides);
  return choice;
}

export function addDie(test, choice) {
  const { name, die } = choice;
  test.maneuver = choice;
  (test.adjustments ??= []).push({ source: name, value: die });
  if (test.sum != null) test.sum += die;
  test.total = test.sum == null ? test.total + die : Math.max(test.total, test.sum);
  if (test.target != null && (name !== "Precision Attack" || test.natural !== 1))
    test.success = !!test.critical || test.total >= test.target;
  test.explanation = [test.explanation, name + " +" + die].filter(Boolean).join(" · ");
  return test;
}

export function maneuverCheck(char, test, { kind, skill, ability }, action, roll) {
  if (!action?.maneuver) return test;
  const choice = chooseDie(char, action);
  const initiative = kind === "initiative" && choice.name === "Ambush";
  if (!initiative && !(kind === "check" && ability === abilities[skill] && choice.skills?.includes(skill)))
    invalid("Choose a maneuver that applies to this check.");
  return addDie(test, useDie(char, choice, roll));
}
