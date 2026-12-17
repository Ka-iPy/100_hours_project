import { randomInt } from "node:crypto";

import { bounded, invalid } from "./ConditionEngine.js";
import { d20Test } from "./RollEngine.js";

const fields = ["Success", "Fail"].flatMap(key => [1, 2, 3].map(i => "deathSave" + key + i));
const count = (char, group) => fields.slice(group * 3, group * 3 + 3).filter(key => char[key]).length;

function lifeState(char) {
  // Import the six editable boxes once, then keep old sheets and exports in sync.
  return char.encounter.life ??= {
    successes: count(char, 0), failures: count(char, 1), stable: false, dead: false,
  };
}

export function updateDeathSaves(char, changes) {
  const status = syncLife(char);
  if (status.hp > 0 || status.dead) return;
  const life = lifeState(char);
  let changed = false;
  for (const key of fields) {
    if (!Object.hasOwn(changes, key)) continue;
    if (typeof changes[key] !== "boolean") invalid("Invalid death save");
    if (char[key] !== changes[key]) changed = true;
    char[key] = changes[key];
  }
  if (!changed) return;
  life.successes = count(char, 0);
  life.failures = count(char, 1);
  life.stable = false;
  syncLife(char);
}

export function resetDeathSaves(char) {
  const life = lifeState(char);
  Object.assign(life, { successes: 0, failures: 0, stable: false, recoveryRounds: 0, deferred: false });
  delete life.saveTurn;
  for (const key of fields) char[key] = false;
}

export function setStableRecoveryHours(char, hours) {
  lifeState(char).recoveryRounds = bounded(hours, 1, 4) * 600;
}

function stabilize(char) {
  resetDeathSaves(char);
  lifeState(char).stable = true;
  setStableRecoveryHours(char, randomInt(1, 5));
}

export function syncLife(char) {
  const life = lifeState(char);
  const beyond = !char.currentHitPoints && char.encounter.effects.some(e => e.key === "Rage") &&
    !!char.getFeature?.("Rage Beyond Death");
  if (char.exhaustion >= 6) life.cause = "Exhaustion";
  if (life.failures >= 3 && !char.currentHitPoints && !beyond) life.cause ??= "Failed death saves";
  if (life.dead || life.cause) {
    life.dead = true;
    char.currentHitPoints = 0;
    Object.assign(life, { successes: 0, failures: 3, stable: false, recoveryRounds: 0 });
  } else if (char.currentHitPoints > 0) {
    if (life.stable || life.successes || life.failures || life.deferred) resetDeathSaves(char);
  } else if (life.successes >= 3) stabilize(char);
  life.deferred = beyond && !life.dead && life.failures >= 3;
  life.beyond = beyond && !life.dead;
  if (!char.currentHitPoints && !life.beyond) {
    if (!char.conditions.includes("unconscious")) {
      life.autoUnconscious = true;
      char.conditions.push("unconscious");
    }
  } else if (life.autoUnconscious) {
    char.conditions = char.conditions.filter(c => c !== "unconscious");
    delete life.autoUnconscious;
  }
  fields.forEach((key, i) => { char[key] = (i < 3 ? life.successes : life.failures) > i % 3; });
  const unconscious = char.conditions.includes("unconscious");
  const state = life.dead ? "dead" : life.stable ? "stable" : life.beyond ? "raging at zero" :
    unconscious ? "unconscious" : "conscious";
  const needsSave = !char.currentHitPoints && !life.dead && !life.stable && !life.deferred;
  return { ...life, state, hp: char.currentHitPoints, unconscious, needsSave,
    canRoll: needsSave && life.saveTurn !== char.encounter.turn };
}

export const lifeStatus = syncLife;

export function harmAtZero(char, { before, damage, critical = false, max = char.maxHitPoints }) {
  const life = lifeState(char);
  if (!life.dead && char.currentHitPoints === 0 && damage > 0) {
    if (damage - before >= max) life.cause = "Massive damage";
    else if (before > 0) resetDeathSaves(char);
    else {
      if (life.stable) resetDeathSaves(char);
      life.failures = Math.min(3, life.failures + (critical ? 2 : 1));
    }
  }
  return syncLife(char);
}

export function heal(char, amount, max = char.maxHitPoints) {
  bounded(amount, 0, 100000);
  if (syncLife(char).dead) invalid("Dead creatures must be revived before healing");
  const before = char.currentHitPoints;
  char.currentHitPoints = Math.max(before, Math.min(max, before + amount));
  return { ...syncLife(char), healed: char.currentHitPoints - before };
}

export function tickLife(char, rounds = 1) {
  const life = lifeState(char);
  if (life.stable && (life.recoveryRounds -= bounded(rounds, 0, 1000000)) <= 0) {
    return { ...heal(char, 1), recovered: true };
  }
  return syncLife(char);
}

const periapt = char => char.equipment?.find(e => e.equipped && e.attuned && e.quantity > 0 &&
  e.item.name === "Periapt of Wound Closure" && !char.encounter.effects.some(e => e.form))?.item;

export function startLifeTurn(char) {
  const life = syncLife(char);
  if (!life.needsSave || periapt(char)?.source !== "DMG") return;
  stabilize(char);
  syncLife(char);
  char.encounter.lastRecovery = "Periapt of Wound Closure · stabilized";
}

function deathSave(char, roll, usePeriapt) {
  const state = char.encounter;
  // A death save has no associated ability. Keep the player's selected check unchanged.
  const roller = Object.create(char);
  roller.encounter = { ...state, roll: "save", check: "death", skill: "none", against: "none",
    spellSource: false, magical: false, toolProficient: false, toolAbility: null };
  const report = d20Test(roller, 10, typeof roll === "function" ? roll : roll == null ? undefined : () => bounded(roll, 1, 20));
  const defy = char.revised && char.getFeature("Survivor");
  const natural = report.natural;
  const change = usePeriapt && natural < 10 && periapt(char)?.source === "XDMG";
  const life = lifeState(char);
  report.title = "Death saving throw";
  if (change) {
    report.total += 10 - report.value;
    report.value = 10;
    report.explanation += " · Periapt of Wound Closure changed the roll to 10";
  }
  const cling = char.getFeature("Cling to Life");
  if (natural >= (cling ? 16 : defy ? 18 : 20)) {
    report.success = true;
    char.currentHitPoints = 1;
    resetDeathSaves(char);
    report.explanation += cling ? " · Cling to Life restored 1 HP" : defy ? " · Defy Death restored 1 HP" : " · Restored 1 HP";
  } else if (change || natural !== 1 && report.total >= 10) {
    life.successes++;
    report.success = true;
  } else {
    report.success = false;
    life.failures = Math.min(3, life.failures + (natural === 1 ? 2 : 1));
  }
  state.lastTest = report;
  life.lastRoll = { roll: natural, success: report.success, total: report.total };
  if (report.adjustments.some(a => a.source === "Resistance")) {
    state.effects = state.effects.filter(e => !(e.key === "Resistance" && e.source === "PHB"));
  }
}

export function lifeAction(char, action, roll, max = char.maxHitPoints) {
  const type = typeof action === "string" ? action : action.type;
  const status = syncLife(char);
  if (type === "revive") {
    if (!status.dead) invalid("Only dead creatures can be revived");
    const amount = bounded(action.amount, 1, max);
    if (typeof action.source !== "string" || !action.source.trim() || action.source.length > 100) invalid("Record the source of revival");
    char.exhaustion = Math.min(5, char.exhaustion);
    char.encounter.life = { dead: false, autoUnconscious: status.autoUnconscious, revivedBy: action.source.trim() };
    resetDeathSaves(char);
    char.currentHitPoints = amount;
    char.encounter.lastRecovery = action.source.trim() + " · revived with " + amount + " HP";
  } else if (type === "heal") {
    const result = heal(char, roll ?? action.amount, max);
    char.encounter.lastRecovery = "External healing · +" + result.healed + " HP";
    return result;
  } else {
    if (status.dead || status.hp > 0 || status.deferred) invalid("Requires a living creature at zero HP");
    if (status.stable) invalid("Stable creatures do not make death saves");
    if (type === "stabilize") stabilize(char);
    else if (type === "death-save") {
      if (roll == null && !status.canRoll) invalid("Already rolled this turn");
      deathSave(char, roll, action.periapt !== false);
      if (roll == null) lifeState(char).saveTurn = char.encounter.turn;
    } else invalid("Unknown life action");
  }
  return syncLife(char);
}
