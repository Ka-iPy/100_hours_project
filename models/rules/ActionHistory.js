import { createHash } from "node:crypto";

import { invalid } from "./ConditionEngine.js";

// Keep the live class instances and all their aliases, even on rejection.
// Rule actions mutate these plain fields and arrays, never the catalog entries.
function checkpoint(character) {
  const saved = new Map();
  function visit(value) {
    if (!value || typeof value !== "object" || saved.has(value) || Object.isFrozen(value)) return;
    const fields = Array.isArray(value) ? value.slice() : { ...value };
    saved.set(value, fields);
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
    } else {
      for (const [key, field] of Object.entries(value)) {
        if (!["item", "availableOptions", "featureChoices", "history"].includes(key)) visit(field);
      }
    }
  }
  visit(character);
  return () => {
    for (const [value, fields] of saved) {
      if (Array.isArray(value)) value.length = fields.length;
      else for (const key of Object.keys(value)) if (!Object.hasOwn(fields, key)) delete value[key];
      Object.assign(value, fields);
    }
  };
}

const conflict = () => {
  throw Object.assign(new Error("That request ID was already used for a different action."), { status: 409 });
};
function normalized(value, depth = 0) {
  if (depth > 10) invalid("Rule input is too deeply nested");
  if (Array.isArray(value)) return value.map(v => normalized(v, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort()
    .map(k => [k, normalized(value[k], depth + 1)]));
  return value;
}

export function actionRequest(action, revision, id) {
  if (!action || typeof action !== "object" || Array.isArray(action) || typeof action.type !== "string") invalid("Invalid rule action");
  if (id != null && (typeof id !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(id))) invalid("Invalid request ID");
  const input = JSON.stringify(normalized(action));
  if (input.length > 32000) invalid("Rule input is too large");
  const digest = createHash("sha256").update(JSON.stringify([revision, input])).digest("hex");
  return { id, digest };
}

export function replay(char, request) {
  if (!request?.id) return;
  const existing = char.encounter.history?.find(e => e.id === request.id);
  if (existing && existing.digest !== request.digest) conflict();
  return existing;
}

function values(char) {
  const record = {
    HP: char.currentHitPoints, "Temporary HP": char.tempHitPoints, AC: char.armorClass.calculate(),
    Speed: char.speed.calculate(), Exhaustion: char.exhaustion, Conditions: char.conditions.join(", "),
    Effects: char.encounter.effects.map(e => e.name || e.key).join(", "),
  };
  for (const [name, res] of Object.entries(char.resources)) record[name] = res.currentUses;
  for (const [name, book] of Object.entries(char.spellbooks)) {
    if (!book.sharedSlots) for (const [level, slot] of Object.entries(book.slots.slots))
      record[name + " · level " + level + " slots"] = slot.max - slot.used;
  }
  for (const [die, total] of Object.entries(char.hitDice)) record["Hit Dice · " + die] = total - (char.usedHitDice[die] || 0);
  for (const [coin, n] of Object.entries(char.currency)) record[coin] = n;
  for (const actor of char.encounter.board?.actors || []) {
    const { x, y, z } = actor.position;
    record[actor.name + " #" + actor.id + " position"] = [x, y, z].join(", ");
    if (actor.id === "self") continue;
    record[actor.name + " #" + actor.id + " HP"] = actor.hp;
    record[actor.name + " #" + actor.id + " conditions"] = [...new Set([...actor.conditions, ...actor.effects.flatMap(e => e.conditions || [])])].join(", ");
  }
  return record;
}

const outcomes = ["lastItem", "lastArtifice", "lastStudy", "lastTest", "lastRoll", "lastCast", "lastRecovery", "lastDefense", "lastFeature", "lastTrade", "depletion",
  "lastAction", "lastRest"];
const compact = (value, size) => {
  const json = JSON.stringify(value);
  if (json.length <= size) return JSON.parse(json);
  return { summary: json.slice(0, size), truncated: true };
};

export function transact(char, action, apply, options = {}) {
  const request = options.request || actionRequest(action, char.revision);
  const existing = replay(char, request);
  if (existing) return existing;
  const restore = checkpoint(char);
  const before = values(char);
  const previous = Object.fromEntries(outcomes.map(key => [key, char.encounter[key]]));
  const entry = Number.isInteger(action.index) ? char.equipment[action.index] : null;
  const item = entry && { name: entry.item.name, source: entry.item.source, charges: entry.charges ?? entry.item.charges, quantity: entry.quantity };
  try {
    apply();
    if (options.simulate) return;
    const after = values(char);
    const changes = [];
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (before[key] !== after[key]) changes.push({ key, from: before[key] ?? null, to: after[key] ?? null });
    }
    if (item) {
      const remaining = char.equipment.includes(entry);
      if (!remaining || item.quantity !== entry.quantity) changes.push({ key: item.name, from: item.quantity, to: remaining ? entry.quantity : 0 });
      const left = entry.charges ?? entry.item.charges;
      if (item.charges != null && item.charges !== left) changes.push({ key: item.name + " charges", from: item.charges, to: left });
    }
    const state = char.encounter;
    const results = Object.fromEntries(outcomes.filter(k => state[k] != null && previous[k] !== state[k]).map(k => [k, state[k]]));
    const feature = typeof action.name === "string" && char.getFeature(action.name);
    const source = results.lastArtifice?.source || feature?.source?.sourceId || action.id || (item && item.name + "|" + item.source) || action.book;
    const event = { ...request, at: new Date().toISOString(), revision: char.revision, round: state.round, turn: state.turn,
      type: action.type, source, input: compact(action, 1800), changes: changes.slice(0, 50), results: compact(results, 6000) };
    state.history = [...(state.history || []).slice(-49), event];
    return event;
  } catch (error) {
    restore();
    throw error;
  }
}
