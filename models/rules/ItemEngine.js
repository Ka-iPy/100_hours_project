import { randomInt } from "node:crypto";

import { constitutionDelta } from "./HitPoints.js";
import { spendCharges } from "./ItemMagic.js";
import { isPotion } from "./Potions.js";
import { SourceReference, TracedModifier, STACKING_MODES } from "../TracedModifier.js";
import { invalid } from "./ConditionEngine.js";
import { prerequisites } from "./PrerequisiteEngine.js";

const marker = "Equipped ability modifier";
const stats = ["strength","dexterity","constitution","intelligence","wisdom","charisma"];

export function attunement(char, item) {
  if (!item.reqAttune) return { ok: true };
  if (!item.reqAttuneTags) return typeof item.reqAttune === "string"
    ? { manual: true, reason: item.reqAttune } : { ok: true };
  const bypass = char.getFeature("Magic Item Savant") || char.getFeature("Use Magic Device") && !char.revised;
  const groups = item.reqAttuneTags.map(tag => {
    const and = [];
    for (const [key,value] of Object.entries(tag)) {
      if (bypass && ["class","race","level","spellcasting"].includes(key)) continue;
      if (key === "class") and.push({ level: { class: value.split("|")[0], level: 1 } });
      else if (key === "race" || key === "background") and.push({ [key]: [{ name: value.split("|")[0] }] });
      else if (key === "skillProficiency" || key === "languageProficiency") and.push({ proficiency: [{ [key.replace("Proficiency","")]: value }] });
      else if (stats.some(a => a.startsWith(key))) and.push({ ability: [{ [key]: value }] });
      else and.push({ [key]: value });
    }
    return { and };
  });
  return prerequisites(char, groups);
}

export function checkAttunement(char, entry) {
  const cap = 3 + [10,14,18].filter(at => char.getClassLevel("Artificer") >= at).length;
  if (!entry.item.reqAttune || char.equipment.filter(e => e.attuned).length >= cap) invalid("Attunement unavailable");
  const test = attunement(char, entry.item);
  if (!test.ok && !test.manual) invalid(test.reason);
  if (char.equipment.some(other => other.attuned && other.item.name === entry.item.name)) invalid("Already attuned to this item");
}

export function syncItemStats(char) {
  const scores = char.abilityScores;
  const before = [scores.getModifier("dexterity"), scores.getModifier("constitution"), char.skillModifier("perception", "wisdom")];
  for (const stat of [...Object.values(scores.tracedScores), char.proficiencyBonus]) {
    stat.modifiers = stat.modifiers.filter(m => !m.conditions.includes(marker));
  }
  for (const effect of char.encounter.effects) {
    if (!effect.potion?.strength) continue;
    scores.tracedScores.strength.add(new TracedModifier({ value: effect.potion.strength, stacking: STACKING_MODES.MIN })
      .addSource(SourceReference.item(effect.name, effect.source)).addCondition(marker));
  }
  const shape = char.encounter.effects.find(e => e.form);
  const seen = new Set();
  for (const entry of char.equipment) {
    const item = entry.item;
    if (shape && (shape.key === "Polymorph" || !entry.wornInForm)) continue;
    if (isPotion(item) || !entry.equipped || entry.quantity <= 0 || item.reqAttune && !entry.attuned || seen.has(item.name)) continue;
    seen.add(item.name);
    const add = (stat, value, stacking = STACKING_MODES.STACK) => {
      if (!Number.isFinite(Number(value))) return;
      stat.add(new TracedModifier({ value: Number(value), stacking })
        .addSource(SourceReference.item(item.name, item.source)).addCondition(marker));
    };
    add(char.proficiencyBonus, item.bonusProficiencyBonus);
    for (const ability of stats) {
      const key = ability.slice(0, 3);
      const stat = scores.tracedScores[ability];
      if (item.ability?.static?.[key]) add(stat, item.ability.static[key], STACKING_MODES.MIN);
      if (item.reqAttune && item.ability?.[key]) add(stat, item.ability[key]);
    }
  }
  const dex = scores.getModifier("dexterity") - before[0];
  char.armorClass.baseValue += dex;
  char.initiative.baseValue += dex;
  char.maxHitPoints = Math.max(1, char.maxHitPoints + constitutionDelta(char, before[1]));
  char.passivePerception += char.skillModifier("perception", "wisdom") - before[2];
}

export function changeCharges(entry, event) {
  const { charges, rechargeAmount: amount, recharge } = entry.item;
  if (!Number.isInteger(charges) || charges < 1) invalid("No charges on this item");
  const current = entry.charges ?? charges;
  if (event === "useCharge") return spendCharges(entry, 1);
  if (event === "restoreCharge") {
    if (current >= charges) invalid("Item charge limit exceeded");
    if (["Planar Key", "Ring of Three Wishes"].includes(entry.item.name)) invalid("This item cannot regain charges");
    entry.charges = current + 1;
    return;
  }
  if (event !== recharge && !(event === "longRest" && recharge === "restLong")) return;
  let gain = Number.isInteger(amount) ? amount : 0;
  const dice = /^\{@dice (\d+)d(\d+)(?: ([+-]) (\d+))?\}$/.exec(amount);
  if (dice) {
    gain = (dice[3] === "-" ? -1 : 1) * Number(dice[4] || 0);
    for (let i = 0; i < Number(dice[1]); i++) gain += randomInt(1, Number(dice[2]) + 1);
  }
  entry.charges = Math.min(charges, current + Math.max(0, gain));
}
