import { rollDice } from "./CatalogEngine.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";
import { evaluate } from "./ModifierEngine.js";
import { spend } from "./ResourceEngine.js";

export function recoveryOptions(char) {
  const s = situation(char);
  const options = [];
  if (s.incapable || s.polymorphed) return options;
  const add = (name, maximum = 1, unit = "use", condition, cost = 1) => {
    const available = char.resources[name]?.currentUses;
    if (!s.feature(name) || available < cost || !available) return;
    options.push({ name, max: Math.min(maximum, available), unit, condition, cost });
  };
  add("Healing Light", Math.max(1, char.abilityScores.getModifier("charisma")), "d6");
  add("Warrior of the Gods", 7, "d12");
  add("Wholeness of Body");
  add("Healing Hands");
  add("Tireless");
  add("Adrenaline Rush");
  add("Lay on Hands", 100, "HP");
  const cures = char.revised ? ["poisoned"] : ["poisoned","disease"];
  if (s.feature("Restoring Touch")) cures.push("blinded", "charmed", "deafened", "frightened", "paralyzed", "stunned");
  for (const condition of new Set([...char.conditions,...s.effects.flatMap(e => e.conditions || [])])) {
    if (cures.includes(condition)) add("Lay on Hands", 1, "use", condition, 5);
    if (s.feature("Self-Restoration") && s.restoreTurn !== s.turn && ["charmed","frightened","poisoned"].includes(condition))
      options.push({ name: "Self-Restoration", max: 1, condition, cost: 0 });
  }
  if (s.feature("Dark One's Blessing")) options.push({ name: "Dark One's Blessing", max: 1, cost: 0 });
  return options;
}

export function recover(char, action) {
  const { name, condition } = action;
  const option = recoveryOptions(char).find(o => o.name === name && o.condition === condition);
  if (!option) invalid("Recovery unavailable");
  const amount = bounded(action.amount ?? 1, 1, option.max);
  const state = char.encounter;
  if (option.cost) spend(char, name, option.cost * amount);
  if (condition) {
    char.conditions = char.conditions.filter(c => c !== condition);
    state.effects = state.effects.filter(e => !e.conditions?.includes(condition));
    if (name === "Self-Restoration") state.restoreTurn = state.turn;
    state.lastRecovery = name + " removed " + condition;
    return;
  }
  const die = expression => {
    state.lastRoll = { title: name, ...rollDice(expression) };
    return state.lastRoll.total;
  };
  const pb = char.calculateProficiencyBonus();
  const monk = char.getClassLevel("Monk");
  const wisdom = char.abilityScores.getModifier("wisdom");
  let gain;
  switch (name) {
    case "Healing Light": gain = die(amount + "d6"); break;
    case "Warrior of the Gods": gain = die(amount + "d12"); break;
    case "Wholeness of Body":
      gain = char.revised ? die("1d" + (monk >= 17 ? 12 : monk >= 11 ? 10 : 8)) + wisdom : 3 * monk;
      break;
    case "Healing Hands": gain = char.getFeature(name).source.sourceId.endsWith("|VGM") ? char.getTotalLevel() : die(pb + "d4"); break;
    case "Tireless": gain = die("1d8") + wisdom; break;
    case "Adrenaline Rush": gain = pb; break;
    case "Dark One's Blessing": gain = char.getClassLevel("Warlock") + char.abilityScores.getModifier("charisma"); break;
    case "Lay on Hands": gain = amount; break;
  }
  const temporary = ["Tireless","Adrenaline Rush","Dark One's Blessing"].includes(name);
  const key = temporary ? "tempHitPoints" : "currentHitPoints";
  const before = char[key];
  gain = Math.max(1, gain);
  char[key] = temporary ? Math.max(before, gain) : Math.max(before, Math.min(evaluate(char).effectiveHP, before + gain));
  state.lastRecovery = name + " · +" + (char[key] - before) + (temporary ? " temporary HP" : " HP");
}

export function startTurn(char) {
  const s = situation(char);
  const heroism = s.effects.find(e => e.key === "Heroism");
  if (heroism?.heroism > char.tempHitPoints) {
    char.tempHitPoints = heroism.heroism;
    if (heroism.source === "PHB") char.encounter.heroismTemp = heroism.heroism;
  }
  if (s.feature("Survivor") && s.bloodied && char.currentHitPoints > 0) {
    const before = char.currentHitPoints;
    char.currentHitPoints = Math.max(before, Math.min(evaluate(char).effectiveHP, before + 5 + char.abilityScores.getModifier("constitution")));
    char.encounter.lastRecovery = "Survivor · +" + (char.currentHitPoints - before) + " HP";
  }
}
