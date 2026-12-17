import { distance } from "./Areas.js";
import { invalid, situation } from "./ConditionEngine.js";
import { sizes } from "./Creatures.js";
import { damageRoll } from "./EncounterDamage.js";
import { testParticipant } from "./EncounterRolls.js";
import { expireAfter, followZones, zoneEvents } from "./Ongoing.js";
import { actorData, moveTo, applyCondition, position, sameSide, self } from "./Participants.js";
import { spend } from "./ResourceEngine.js";

const strikes = {
  Poison: { cost: 1, ability: "constitution", condition: "poisoned", repeat: true },
  Trip: { cost: 1, ability: "dexterity", condition: "prone", maxSize: "L" },
  Withdraw: { cost: 1 },
  Daze: { cost: 2, ability: "constitution", next: true },
  "Knock Out": { cost: 6, ability: "constitution", condition: "unconscious", repeat: true, untilDamage: true },
  Obscure: { cost: 3, ability: "dexterity", condition: "blinded", next: true },
};
const hasKit = char => char.equipment.some(e => e.quantity > 0 && e.item.name === "Poisoner's Kit");

export function strikeOptions(char) {
  const s = situation(char);
  if (!s.feature("Cunning Strike")) return [];
  return Object.entries(strikes).flatMap(([name, spec]) =>
    spec.cost > 1 && !s.feature("Devious Strikes") ? [] : [{ name, cost: spec.cost, requiresKit: name === "Poison" && !hasKit(char) }]);
}

export function validateStrikes(char, action) {
  const choices = action.strikes ?? [];
  const available = strikeOptions(char);
  const cap = situation(char).feature("Improved Cunning Strike") ? 2 : 1;
  if (!Array.isArray(choices) || choices.length > cap || new Set(choices).size !== choices.length ||
      choices.some(name => !available.some(c => c.name === name && !c.requiresKit)) ||
      choices.length && action.sneak === false) invalid("Choose eligible Cunning Strike effects.");
  return choices;
}

export function applyStrikes(char, actor, target, choices, roll) {
  const dc = 8 + char.abilityScores.getModifier("dexterity") + char.calculateProficiencyBonus();
  const data = actorData(char, target);
  return choices.map(name => {
    if (name === "Withdraw") {
      actor.budget.withdraw = Math.floor(actorData(char, actor).speed.walk / 2);
      return { name, movement: actor.budget.withdraw };
    }
    const { ability, condition, repeat, next, maxSize, untilDamage } = strikes[name];
    if (maxSize && sizes.indexOf(data.size) > sizes.indexOf(maxSize)) return { name, tooLarge: true };
    const save = testParticipant(char, target, { ability, dc, context: { against: condition || "none" } }, roll);
    const result = { name, save };
    if (save.success) return result;
    const options = { caster: actor.id, untilDamage, boardOnly: true };
    if (next) options.expires = expireAfter(target);
    if (repeat) Object.assign(options, { remaining: 10, tickActor: actor.id, born: char.encounter.turn,
      repeat: { phase: "end", save: { ability, dc } } });
    if (condition) result.condition = applyCondition(target, data, condition, "Cunning Strike", options);
    else data.effects.push({ key: "Daze", name, ...options });
    return result;
  });
}

export function markDamage(char, actor, target, critical, roll, spell = false) {
  if (actor.id !== self) return [];
  const result = [];
  for (const effect of char.encounter.effects) {
    if (!effect.targets?.includes(target.id)) continue;
    const name = effect.key.replace(/^external\|/, "");
    if (name === "Hunter's Mark" && (!spell || effect.source === "XPHB")) {
      const dice = char.revised && situation(char).feature("Foe Slayer") ? "1d10" : "1d6";
      result.push({ ...damageRoll(dice, effect.source === "XPHB" ? "force" : "piercing", critical, roll), name });
    }
    if (name === "Hex") result.push({ ...damageRoll("1d6", "necrotic", critical, roll), name });
  }
  return result;
}

export function extraDamage(char, actor, target, attack, test, action, roll) {
  const { critical } = test;
  const s = situation(char);
  const ownTurn = s.board.active === actor.id;
  const result = markDamage(char, actor, target, critical, roll);
  const add = (name, dice, type = attack.type) => {
    if (dice) result.push({ ...damageRoll(dice, type, critical, roll), name });
  };
  const once = name => {
    if (actor.budget.used.includes(name)) return false;
    actor.budget.used.push(name);
    return true;
  };
  const sneak = test.benefits.some(b => b.name === "Sneak Attack") && action.sneak !== false;
  const choices = action.strikes || [];
  if (sneak) {
    const cost = choices.reduce((n, name) => n + strikes[name].cost, 0);
    const dice = Math.ceil(char.getClassLevel("Rogue") / 2) - cost;
    if (dice < 0) invalid("Not enough Sneak Attack dice.");
    spend(char, "Sneak Attack");
    if (dice) add("Sneak Attack", dice + "d6");
    if (s.feature("Assassinate") && char.revised && s.round === 1) add("Assassinate", char.getClassLevel("Rogue"));
  } else if (choices.length) invalid("Cunning Strike requires an eligible Sneak Attack.");
  for (const { name, value } of test.benefits) {
    if (name === "Rage") add(name, value);
    if (!ownTurn) continue;
    if (["Divine Fury","Frenzy","Giant's Might","Celestial Revelation"].includes(name) && once(name)) {
      const type = name === "Divine Fury" ? action.divine === "necrotic" ? "necrotic" : "radiant" :
        name === "Celestial Revelation" ? "radiant" : attack.type;
      add(name, value, type);
    }
  }
  if (!attack.ranged && (s.feature("Radiant Strikes") || s.feature("Improved Divine Smite") && !attack.unarmed))
    add("Radiant Strikes", "1d8", "radiant");
  if (ownTurn && s.feature("Colossus Slayer") && actorData(char, target).hp < target.maxHP && once("Colossus Slayer"))
    add("Colossus Slayer", "1d8");
  if (s.active("Symbiotic Entity") && !attack.ranged) add("Symbiotic Entity", "1d6", "necrotic");
  return result;
}

export function displace(char, actor, target, amount, roll) {
  const vector = ["x", "y", "z"].map(key => target.position[key] - actor.position[key]);
  const length = distance(actor.position, target.position);
  if (!length) invalid("Choose different positions first.");
  const before = target.position;
  const steps = vector.map(value => Math.sign(amount) * value / length * 5);
  const limit = amount < 0 ? Math.min(-amount, length - 5) : amount;
  const events = [];
  for (let n = 5; n <= limit; n += 5) {
    const to = position(Object.fromEntries(["x", "y", "z"].map((key, i) =>
      [key, before[key] + 5 * Math.round(n * steps[i] / 25)])));
    if (char.encounter.board.actors.some(a => a !== target && !distance(a.position, to))) break;
    const prior = moveTo(char, target, to);
    events.push(...zoneEvents(char, target, "enter", roll, prior), ...followZones(char, target, prior, roll));
  }
  return { before, after: target.position, events };
}

export function masteryEffect(char, actor, target, attack, action, damage, roll) {
  const { mastery: name } = attack;
  const data = actorData(char, target);
  if (!name || ["Graze","Nick"].includes(name) || action.mastery === false) return;
  if (name === "Cleave") {
    if (!attack.ranged && !actor.budget.used.includes(name)) actor.budget.cleave = { from: target.id, index: attack.index };
    return { name };
  }
  if (name === "Topple") {
    const dc = 8 + attack.mod + char.calculateProficiencyBonus();
    const save = testParticipant(char, target, { ability: "constitution", dc, context: { against: "prone" } }, roll);
    return { name, save, condition: !save.success && applyCondition(target, data, "prone", name, { boardOnly: true }) };
  }
  if (name === "Push") {
    if (sizes.indexOf(data.size) > sizes.indexOf("L")) return { name, tooLarge: true };
    const amount = action.push ?? 10;
    if (![0,5,10].includes(amount)) invalid("Choose 0, 5 or 10 feet.");
    return { name, ...displace(char, actor, target, amount, roll) };
  }
  if (name !== "Sap" && !damage?.amount) return;
  const key = "Mastery · " + name;
  const effect = { key, name, boardOnly: true, caster: actor.id, expires: expireAfter(actor, name === "Vex" ? "end" : "start") };
  const prior = data.effects.find(e => e.key === key);
  if (prior) Object.assign(prior, effect);
  else data.effects.push(effect);
  return { name };
}

export function hostile(char, actor, target) {
  if (!sameSide(actor, target)) actor.budget.hostile = true;
  const data = actorData(char, actor);
  if (data.has("charmed") && data.effects.some(e => e.caster === target.id && e.conditions?.includes("charmed")))
    invalid("Cannot attack the creature that charmed you.");
}
