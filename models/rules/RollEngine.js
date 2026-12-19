import { randomInt } from "node:crypto";

import { bounded, invalid, situation } from "./ConditionEngine.js";
import { spend } from "./ResourceEngine.js";
import { evaluate } from "./ModifierEngine.js";

export function d20Test(char, target, roll = sides => randomInt(1, sides + 1), deferBonus = false, indomitable = false) {
  const result = testOnce(char, target, roll, deferBonus);
  if (!indomitable || char.encounter.roll !== "save" || result.success !== false || !result.dice.length) return result;
  if (!situation(char).feature("Indomitable")) invalid("Indomitable unavailable.");
  spend(char, "Indomitable");
  const bonus = char.revised ? char.getClassLevel("Fighter") : 0;
  const reroll = testOnce(char, target, roll, deferBonus, bonus);
  reroll.indomitable = { original: result.total, dice: result.dice, bonus };
  reroll.explanation = "Indomitable · first total " + result.total + " · " + reroll.explanation;
  return reroll;
}

function testOnce(char, target, roll, deferBonus, rerollBonus = 0) {
  if (target != null) bounded(target, 0, 1000);
  const s = situation(char);
  const report = evaluate(char);
  const active = report.rows.filter(row => row.active);
  const mode = report.rollMode;
  const title = (s.skill === "none" ? s.check : s.skill) + " " + s.roll;
  if (mode === "Automatic failure") return { title, mode, success: false, dice: [], adjustments: [], explanation: mode };
  const attack = s.roll === "attack";
  const save = s.roll === "save";
  const death = save && s.check === "death";
  const score = death ? 10 : s.form?.[s.check] ?? char.abilityScores.getTotal(s.check);
  const modifier = Math.floor((score - 10) / 2);
  const pb = char.calculateProficiencyBonus();
  let base = modifier;
  if (death) {
    if (s.feature("Diamond Soul") || s.feature("Disciplined Survivor")) base += pb;
  } else if (s.polymorphed) {
    const bonus = s.skill !== "none" ? s.form.skills?.[s.skill] : save ? s.form.saves?.[s.check.slice(0, 3)] : null;
    if (bonus != null) base = Number(bonus);
  } else if (s.roll === "initiative") base = char.calculateInitiative();
  else if (s.skill !== "none") {
    base = char.skillModifier(s.skill, s.check) + modifier - char.abilityScores.getModifier(s.check);
    const beast = Number(s.form?.skills?.[s.skill]);
    if (Number.isFinite(beast)) base = Math.max(base, beast);
  } else if (save) {
    base += char.saveBonus(s.check);
    const beast = Number(s.form?.saves?.[s.check.slice(0, 3)]);
    if (Number.isFinite(beast)) base = Math.max(base, beast);
  } else if (attack && s.spellAttack) base += pb + report.spellAttack;
  else if (s.proficient) base += pb;
  if (s.toolProficient) {
    const skill = char.proficiencies.skills[s.skill];
    const multiplier = s.feature("Tool Expertise") || s.toolExpertise || skill?.expertise ? 2 : 1;
    const bonus = char.skillBenefits(s.skill).order ? Math.max(1, char.abilityScores.getModifier("wisdom")) : 0;
    base = modifier + multiplier * pb + bonus;
  }
  if (attack && Number.isFinite(s.attackBonus)) base = s.attackBonus;
  base += s.testBonus || 0;
  const dice = [roll(20)];
  if (mode !== "Normal") dice.push(roll(20));
  let natural = mode === "Advantage" ? Math.max(...dice) : Math.min(...dice);
  if (natural === 1 && active.some(r => r.kind === "reroll" && r.value === "Natural 1")) {
    natural = roll(20);
    dice.push(natural);
  }
  let value = Math.min(report.maximum, Math.max(report.minimum, natural));
  const adjustments = rerollBonus ? [{ source: "Indomitable", value: rerollBonus }] : [];
  let pending;
  for (const row of active) {
    if (row.kind !== "dice" || !["Bless","Bane","Guidance","Resistance"].includes(row.source.sourceName)) continue;
    if (deferBonus && ["Guidance", "Resistance"].includes(row.source.sourceName)) {
      const effect = s.effects.find(e => e.key === row.source.sourceName && e.source === "PHB");
      if (effect?.instance) {
        pending = { name: effect.key, instance: effect.instance, turn: s.turn };
        continue;
      }
    }
    adjustments.push({ source: row.source.sourceName, value: (row.source.sourceName === "Bane" ? -1 : 1) * roll(4) });
  }
  const modifiers = base + Number(report.bonus) + adjustments.reduce((n, a) => n + a.value, 0);
  const floor = Math.max(...active.filter(row => row.kind === "minimumTotal").map(row => row.value));
  const threshold = active.find(row => row.kind === "criticalThreshold")?.value ?? 20;
  const hit = () => attack && natural >= threshold ? true : attack && natural === 1 ? false :
    target == null ? null : Math.max(value + modifiers, floor) >= target;
  let seeking;
  if (s.seekMiss && s.spellAttack && attack && hit() === false) {
    seeking = { natural, total: Math.max(value + modifiers, floor) };
    natural = roll(20);
    dice.push(natural);
    value = Math.min(report.maximum, Math.max(report.minimum, natural));
  }
  const sum = value + modifiers;
  const total = Math.max(sum, floor);
  const critical = attack && natural >= threshold;
  const success = hit();
  const explanation = [seeking && "Seeking Spell", "d20 " + dice.join(", "), "used " + value, "base " + base, "situational " + report.bonus,
    ...adjustments.map(a => a.source + " " + a.value), total !== sum && "minimum total " + total].filter(Boolean).join(" · ");
  return { title, mode, dice, adjustments, pending, seeking, sum, natural, base, value, total, critical, target, success, explanation };
}

export function claimBonus(char, roll = sides => randomInt(1, sides + 1)) {
  const state = char.encounter;
  const report = state.lastTest;
  const pending = report?.pending;
  const effect = pending && state.effects.find(e => e.instance === pending.instance && e.key === pending.name);
  if (!effect || pending.turn !== state.turn) invalid("The pending bonus has expired");
  const value = roll(4);
  report.adjustments.push({ source: effect.key, value });
  report.explanation += " · " + effect.key + " +" + value;
  report.total = Math.max(report.total, report.sum + value);
  if (report.target != null) report.success = report.total >= report.target;
  delete report.pending;
  state.effects = state.effects.filter(e => e !== effect);
}
