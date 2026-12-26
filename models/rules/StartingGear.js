import { randomInt } from "node:crypto";

import { Equipment } from "../Character.js";
import { SourceReference } from "../TracedModifier.js";
import { invalid } from "./ConditionEngine.js";
import { gearPool } from "./GearPools.js";
import { Tags } from "../../utils/parser.js";

const labels = {
  weaponSimple: "Simple weapon", weaponMartial: "Martial weapon", weaponSimpleMelee: "Simple melee weapon",
  weaponMartialMelee: "Martial melee weapon", instrumentMusical: "Musical instrument", setGaming: "Gaming set",
  toolArtisan: "Artisan’s tools", focusSpellcastingArcane: "Arcane focus", focusSpellcastingDruidic: "Druidic focus",
  focusSpellcastingHoly: "Holy symbol",
};
const clean = text => typeof text === "string" ? Tags.stripTags(text) : text;
const reference = item => item.name + "|" + item.source;
const info = item => ({ name: item.name, source: item.source, type: item.type, value: item.value, weight: item.weight });
const groupNames = { "holy symbol": "focusSpellcastingHoly", "druidic focus": "focusSpellcastingDruidic",
  "arcane focus": "focusSpellcastingArcane", "musical instrument": "instrumentMusical", "gaming set": "setGaming" };
const allowed = (loader, slot) => gearPool(loader, slot.types, slot.revised)
  .filter(i => !slot.only || slot.only.includes(i.name));
const trainingName = item => item.name === "Playing Cards" ? "playing card set" : item.name.toLowerCase();
const poolInfo = (loader, slot) => allowed(loader, slot).map(item =>
  slot.matching ? { ...info(item), training: trainingName(item) } : info(item));

function describe(loader, raw, slots) {
  const entry = typeof raw === "string" ? { item: raw } : raw;
  const { quantity = 1, containsValue = 0, value = 0 } = entry;
  const coins = containsValue + value;
  const [base, book] = (entry.item || "").toLowerCase().split("|");
  const key = entry.equipmentType || groupNames[base];
  const types = entry.equipmentTypes || (key && [key]);
  if (types) {
    const name = entry.displayName || types.map(t => labels[t] || t).join(" or ");
    const only = /crystal or wand/i.test(name) ? ["Crystal", "Wand"] : /\(reliquary\)/i.test(name) ? ["Reliquary"] : undefined;
    const matching = /matching your chosen proficiency|same as (?:above|chosen proficiency)/i.test(name);
    for (let n = 0; n < quantity; n++) slots.push({ slot: slots.length, name, types, matching, only,
      ...(book ? { revised: book === "xphb" } : {}) });
    return { name, type: "category", quantity, equipmentType: entry.equipmentType, types };
  }
  const [name, source] = (entry.item || "").split("|");
  const item = name && loader.getItem(name, source);
  return { name: clean(entry.displayName || entry.special || item?.name || name || coins / 100 + " gp"),
    source: item?.source || source, quantity, coins, data: item ? info(item) : null, raw: entry };
}

// Both the wizard and the builder read the same groups. Concrete picks are
// positional so two identical choices can represent two distinct copies.
export function gearPlan(loader, cls, backgrounds = []) {
  const choices = [];
  const equipment = cls?.startingEquipment;
  const add = (data, groups, category) => {
    if (!groups) return;
    const revised = ["EFA", "XPHB"].includes(data.source);
    for (const [index, group] of groups.entries()) {
      const options = Object.entries(group).map(([key, rows]) => {
        const slots = [];
        const items = rows.map(raw => describe(loader, raw, slots));
        return { key, items, slots: slots.map(slot => ({ revised, ...slot })) };
      });
      if (!options.length) continue;
      choices.push({ groupIndex: choices.length, category, owner: data.name, source: data.source, options,
        isAutomatic: options.length === 1, text: category === "class" ? clean(equipment.default?.[index]) : "" });
    }
  };
  add(cls, equipment?.defaultData, "class");
  for (const bg of backgrounds) add(bg, bg?.startingEquipment, "background");
  const match = /^\{@dice (\d+)d4( × 10)?\|/.exec(equipment?.goldAlternative || "");
  const gold = match && { dice: Number(match[1]), factor: match[2] ? 10 : 1, label: match[1] + "d4" + (match[2] || "") + " gp" };
  return { choices, goldAlternative: gold?.label, gold, additionalFromBackground: !!equipment?.additionalFromBackground };
}

export function gearDisplay(loader, plan) {
  return { ...plan, choices: plan.choices.map(group => ({ ...group, options: group.options.map(option => ({
    ...option, items: option.items.map(({ raw, ...item }) => item),
    slots: option.slots.map(slot => ({ ...slot, items: poolInfo(loader, slot) })),
  })) })) };
}

export function pendingGear(loader, record) {
  return (record?.pendingGear || []).map(slot => ({ ...slot, items: poolInfo(loader, slot) }));
}

function concrete(loader, char, slot, value) {
  const pool = allowed(loader, slot);
  if (!value && pool.length === 1) value = reference(pool[0]);
  if (!value) return;
  const item = pool.find(i => reference(i) === value);
  if (item && slot.matching && !char.proficiencies.tools.includes(trainingName(item)))
    invalid("Choose a gaming set matching your selected proficiency.");
  if (!item) invalid("Choose a valid " + slot.name + " from the offered items.");
  const { owner, source, category } = slot;
  return new Equipment({ item, equipped: true, source: new SourceReference({
    category, sourceName: owner, sourceId: owner + "|" + source, description: "Starting equipment · " + slot.name,
  }) });
}

function selectionMap(rows) {
  if (!Array.isArray(rows) || rows.length > 100) invalid("Invalid starting equipment");
  const selected = new Map();
  for (const row of rows) {
    if (!Number.isInteger(row?.groupIndex) || typeof row.choiceKey !== "string" || selected.has(row.groupIndex) ||
        row.picks != null && (!Array.isArray(row.picks) || row.picks.length > 20 ||
        row.picks.some(p => p != null && (typeof p !== "string" || p.length > 200)))) invalid("Invalid starting equipment selection");
    selected.set(row.groupIndex, row);
  }
  return selected;
}

// Resuming a draft may fill previously empty slots. Never replay a fixed
// item, an existing selection, or the starting coin award on advancement.
function resumeGear(loader, char, previous, selected) {
  const record = previous.creation;
  const choices = structuredClone(record?.equipmentChoices || []);
  const pending = [];
  const additions = [];
  const missing = record?.pendingGear || [];
  for (const [index, row] of selected) {
    const saved = choices.find(c => c.groupIndex === index);
    if (!saved || saved.choiceKey !== row.choiceKey) invalid("Starting packages cannot be changed after saving.");
    for (const [n, v] of (row.picks || []).entries()) {
      if (v && v !== saved.picks?.[n] && !missing.some(s => s.groupIndex === index && s.slot === n))
        invalid("Manage existing items on the character sheet.");
    }
  }
  for (const field of missing) {
    const { groupIndex, slot } = field;
    const value = selected.get(groupIndex)?.picks?.[slot];
    const entry = concrete(loader, char, field, value);
    if (!entry) pending.push(field);
    else {
      choices.find(c => c.groupIndex === groupIndex).picks[slot] = value;
      additions.push(entry);
    }
  }
  return { choices, pending, additions, gold: record?.startingGold };
}

export function grantStartingGear(builder, char, options) {
  const { loader } = builder;
  const selected = selectionMap(options.equipmentChoices || []);
  if (options.previous) return resumeGear(loader, char, options.previous, selected);
  const first = options.classes?.[0];
  const cls = first && loader.getClass(first.name, first.source);
  const backgrounds = char.backgrounds.map(bg => loader.getBackground(...bg.sourceId.split("|")));
  const plan = gearPlan(loader, cls, backgrounds);
  if (options.startingGold === true) {
    if (!plan.gold || selected.size) invalid("Choose starting wealth or the equipment packages.");
    const { dice, factor, label } = plan.gold;
    const rolls = options.preview ? [] : Array.from({ length: dice }, () => randomInt(1, 5));
    const amount = factor * rolls.reduce((n, roll) => n + roll, 0);
    char.currency.gp += amount;
    return { choices: [], pending: [], gold: { label, rolls, amount, source: reference(cls) } };
  }
  const choices = [];
  const pending = [];
  for (const { groupIndex, category, owner, source, options: alternatives } of plan.choices) {
    const row = selected.get(groupIndex);
    selected.delete(groupIndex);
    const option = row ? alternatives.find(o => o.key === row.choiceKey) : alternatives[0];
    if (!option || row?.picks?.length > option.slots.length) invalid("Invalid equipment package for " + owner);
    const picks = option.slots.map(s => row?.picks?.[s.slot] || "");
    choices.push({ groupIndex, choiceKey: option.key, picks });
    if (category === "background" && char.encounter.blockedOrigins?.includes(owner + "|" + source)) continue;
    const origin = new SourceReference({ category, sourceName: owner, sourceId: owner + "|" + source,
      description: "Starting equipment · package " + option.key });
    for (const { raw } of option.items) {
      if (!raw) continue;
      const [name, book] = (raw.item || "").split("|");
      const item = name ? loader.getItem(name, book) || { name, source: book } :
        raw.special ? { name: clean(raw.special), value: raw.worthValue, source } : null;
      if (item) char.equipment.push(new Equipment({ item: raw.displayName ? { ...item, displayName: clean(raw.displayName) } : item,
        quantity: raw.quantity || 1, source: origin, equipped: true }));
      const coins = (raw.value || 0) + (raw.containsValue || 0);
      char.currency.gp += Math.floor(coins / 100);
      char.currency.cp += coins % 100;
    }
    for (const slot of option.slots) {
      const field = { ...slot, category, groupIndex, owner, source };
      const entry = concrete(loader, char, field, picks[slot.slot]);
      if (entry) {
        picks[slot.slot] = reference(entry.item);
        char.equipment.push(entry);
      }
      else pending.push(field);
    }
  }
  if (selected.size) invalid("Unknown equipment group");
  return { choices, pending };
}
