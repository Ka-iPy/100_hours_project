import { randomInt } from "node:crypto";

import { bounded, invalid, situation } from "./ConditionEngine.js";
import { evaluate } from "./ModifierEngine.js";
import { rulesFor } from "./RulesetResolver.js";

const die = sides => randomInt(1, sides + 1);

export function hitDieState(char) {
  return Object.fromEntries(Object.entries(char.hitDice).map(([name, max]) => {
    const used = char.usedHitDice[name] || 0;
    return [name, { max, used, available: max - used }];
  }));
}

// In 2014 a multiclass character chooses which pool to recover first.
export function restoreHitDice(char, order = []) {
  const keys = Object.keys(char.hitDice);
  if (!Array.isArray(order) || order.length !== new Set(order).size || !order.every(k => keys.includes(k)))
    invalid("Choose the order of Hit Dice to recover");
  let budget = Math.max(1, Math.floor((char.getTotalLevel() + (char.sidekick?.dice || 0)) * rulesFor(char).hitDiceRecovery));
  const refill = {};
  for (const key of new Set([...order, ...keys])) {
    const spent = char.usedHitDice[key] || 0;
    const amount = Math.min(budget, spent);
    char.usedHitDice[key] = spent - amount;
    budget -= amount;
    if (amount) refill[key] = amount;
  }
  return refill;
}

export function hitDieRecovery(sides, face, modifier, { revised, durable, doubled, speedy }) {
  bounded(face, 1, sides);
  const floor = durable ? Math.max(2 * modifier, 2) : revised ? 1 : 0;
  const gained = Math.max(face + (speedy ? 0 : modifier), floor) * (doubled ? 2 : 1);
  return { face, modifier: speedy ? 0 : modifier, floor, doubled, gained };
}

export function spendHitDice(char, amounts, options = {}, roll = die) {
  const s = situation(char);
  const { speedy, manual } = options;
  if (char.encounter.life?.dead || !char.currentHitPoints && char.revised) invalid("Cannot spend Hit Dice in this state");
  if (!amounts || typeof amounts !== "object" || Array.isArray(amounts)) invalid("Choose Hit Dice to spend");
  const state = hitDieState(char);
  const wanted = Object.entries(amounts);
  const durable = s.feature("Durable")?.source.sourceId;
  const doubled = s.items.some(e => e.item.name === "Periapt of Wound Closure" && e.attuned);
  const total = wanted.reduce((sum, [name, amount]) => {
    if (!/^d(4|6|8|10|12)$/.test(name) || !Object.hasOwn(state, name)) invalid("Unknown Hit Die");
    return sum + bounded(amount, 1, state[name].available);
  }, 0);
  if (!total || total > 20 || (speedy || manual != null) && total !== 1) invalid("Choose a valid number of Hit Dice");
  if (speedy && (!durable?.endsWith("|XPHB") || s.incapable)) invalid("Speedy Recovery is unavailable");
  const modifier = char.abilityScores.getModifier("constitution");
  const dice = [];
  for (const [name, amount] of wanted) {
    const sides = Number(name.slice(1));
    for (let i = 0; i < amount; i++) dice.push({ name, ...hitDieRecovery(sides, manual ?? roll(sides), modifier, {
      revised: char.revised, durable: durable?.endsWith("|PHB"), doubled, speedy,
    }) });
  }
  const bonuses = [];
  if (!speedy && options.meal) {
    if (!s.feature("Chef") || !options.ingredients || !char.equipment.some(e => e.item.name.toLowerCase() === "cook's utensils"))
      invalid("Chef requires ingredients and cook's utensils.");
    bonuses.push({ name: "Chef", roll: roll(8) });
  }
  if (!speedy && options.song) {
    if (!s.feature("Song of Rest") || s.has("deafened") || s.silenced) invalid("Song of Rest is unavailable");
    const sides = 6 + 2 * [9, 13, 17].filter(at => char.getClassLevel("Bard") >= at).length;
    bonuses.push({ name: "Song of Rest", roll: roll(sides) });
  }
  for (const [name, amount] of wanted) char.useHitDice(name, amount);
  const gained = dice.reduce((n, d) => n + d.gained, 0) + bonuses.reduce((n, b) => n + b.roll, 0);
  const healed = Math.max(0, Math.min(evaluate(char).effectiveHP - char.currentHitPoints, gained));
  char.currentHitPoints += healed;
  const title = speedy ? "Speedy Recovery" : "Hit Dice";
  char.encounter.lastRoll = { title, expression: dice.map(d => "1" + d.name).join(" + "),
    dice: dice.map(d => d.face), breakdown: dice, bonuses, total: gained };
  char.encounter.lastRecovery = title + " · +" + healed + " HP";
  return { dice, bonuses, gained, healed };
}
