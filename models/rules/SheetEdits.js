import { pactSlotLevel } from "../SpellListResolver.js";
import { SourceReference, TracedModifier, SOURCE_CATEGORIES } from "../TracedModifier.js";
import { selectionId } from "../../utils/featureSelectability.js";
import { invalid, SKILL_ABILITIES } from "./ConditionEngine.js";
import { constitutionDelta } from "./HitPoints.js";

const source = field => new SourceReference({
  category: SOURCE_CATEGORIES.SPECIAL, sourceId: "sheet|" + field, sourceName: "Sheet adjustment",
});
const stats = ["armorClass", "initiative", "speed"];
const changes = char => char.encounter.sheetEdits ??= { version: 1 };
const sum = (object, key, value) => {
  const total = (object[key] || 0) + value;
  if (total) object[key] = total;
  else delete object[key];
};

function adjustStat(char, key, amount) {
  const stat = char[key];
  const ref = source(key);
  stat.modifiers = stat.modifiers.filter(m => m.sources[0]?.sourceId !== ref.sourceId);
  if (amount) stat.add(new TracedModifier({ value: amount }).addSource(ref));
}

function setSave(char, name, value) {
  const prof = char.proficiencies;
  if (value) prof.addSavingThrowProficiency(name, source(name + " save"));
  else {
    prof.savingThrows[name] = false;
    delete prof.saveSources[name];
  }
}

function setSkill(char, name, flags) {
  const prof = char.proficiencies;
  const skill = prof.skills[name] ??= { proficient: false, expertise: false };
  Object.assign(skill, flags);
  if (flags.proficient === false) skill.expertise = false;
  if (skill.expertise) skill.proficient = true;
  const ref = source(name);
  const others = (prof.skillSources[name] || []).filter(s => s.sourceId !== ref.sourceId);
  prof.skillSources[name] = skill.proficient ? [...others, ref] : [];
}

// The editor posts all checkboxes and ability totals on every save. Only
// store actual overrides, so an untouched box never vetoes a later grant.
export function editAbilities(char, updates) {
  const scores = char.abilityScores;
  const dex = scores.getModifier("dexterity");
  const con = scores.getModifier("constitution");
  const perception = char.skillModifier("perception", "wisdom");
  for (const [ability, raw] of Object.entries(updates.abilityScores || {})) {
    if (!Object.hasOwn(scores.scores, ability)) invalid("Unknown ability");
    const value = Number(raw);
    if (updates.abilityTotals && value === scores.getTotal(ability)) continue;
    const base = value - (updates.abilityTotals ? scores.getTotal(ability) - scores.scores[ability] : 0);
    if (![value, base].every(n => Number.isInteger(n) && n >= 1 && n <= 30)) invalid("Invalid " + ability + " score");
    scores.setBase(ability, base);
  }
  for (const [name, value] of Object.entries(updates.savingThrows || {})) {
    if (!Object.hasOwn(char.proficiencies.savingThrows, name)) invalid("Unknown saving throw");
    if (char.proficiencies.savingThrows[name] === !!value) continue;
    (changes(char).saves ??= {})[name] = !!value;
    setSave(char, name, !!value);
  }
  for (const name of Object.keys(SKILL_ABILITIES)) {
    const flags = {};
    for (const [field, key] of [["skills","proficient"], ["skillExpertise","expertise"]]) {
      if (!Object.hasOwn(updates[field] || {}, name)) continue;
      const value = !!updates[field][name];
      if (!!char.proficiencies.skills[name]?.[key] !== value) flags[key] = value;
    }
    if (!Object.keys(flags).length) continue;
    if (flags.expertise) flags.proficient = true;
    if (flags.proficient === false) flags.expertise = false;
    const skills = changes(char).skills ??= {};
    skills[name] = { ...skills[name], ...flags };
    setSkill(char, name, flags);
  }
  const difference = scores.getModifier("dexterity") - dex;
  char.initiative.baseValue += difference;
  char.armorClass.baseValue += difference;
  char.maxHitPoints = Math.max(1, char.maxHitPoints + constitutionDelta(char, con));
  char.passivePerception += char.skillModifier("perception", "wisdom") - perception;
}

export function editTotals(char, updates, originalMax) {
  for (const key of [...stats, "maxHitPoints", "passivePerception"]) {
    if (updates[key] == null) continue;
    const value = Number(updates[key]);
    if (key === "maxHitPoints" && value === originalMax) continue;
    if (!Number.isSafeInteger(value) || (key !== "initiative" && value < Number(key === "maxHitPoints")))
      invalid("Invalid " + key);
    const current = stats.includes(key) ? char[key].calculate() : char[key];
    if (current === value) continue;
    const adjustments = changes(char).stats ??= {};
    sum(adjustments, key, value - current);
    if (stats.includes(key)) adjustStat(char, key, adjustments[key]);
    else char[key] = value;
  }
}

export function editSlot(char, name, level, max, used) {
  const book = char.spellbooks[name];
  const slot = book.slots.slots[level];
  if (![max, used].every(Number.isSafeInteger) || used < 0 || used > max || max < (slot.temporary || 0))
    invalid("Invalid spell slot counts");
  if (max !== slot.max && name !== "Custom") {
    const slots = changes(char).slots ??= {};
    sum(slots[name] ??= {}, level, max - slot.max);
    const ref = source(name + " slots");
    const refs = book.slots.sources[level].filter(s => s.sourceId !== ref.sourceId);
    if (slots[name][level]) refs.push(ref);
    book.slots.sources[level] = refs;
  }
  Object.assign(slot, { max, used });
}

const keyFor = f => JSON.stringify([f.source?.category, f.source?.sourceId, f.source?.level, f.name]);

// Display edits are separate from the original feature identity. Renaming
// Action Surge in the notes must not revoke its pool or grant a new feature.
export function editFeature(char, feature, fields) {
  if (!feature.source || feature.category === "CUSTOM") {
    if (!fields.hidden) Object.assign(feature, fields);
    return;
  }
  const key = keyFor(feature);
  const edits = changes(char).features ??= {};
  const patch = edits[key] ??= {};
  if (fields.name != null) patch.displayName = fields.name;
  if (fields.description != null) patch.description = fields.description;
  if (fields.hidden) patch.hidden = true;
  Object.assign(feature, patch);
  for (const c of char.classes) {
    for (const f of c.features) if (keyFor(f) === key) Object.assign(f, patch);
  }
}

export function editSpells(char, name, entries, isCantrip, loader) {
  const book = char.spellbooks[name];
  const list = isCantrip ? "cantripsKnown" : "known";
  const previous = isCantrip ? book[list] : [...book.known, ...book.prepared];
  const names = new Set(entries.map(e => e.name));
  const removed = previous.filter(s => !names.has(s.name));
  const added = entries.filter(e => !previous.some(s => s.name === e.name)).map(entry => {
    const raw = loader.getSpell(entry.name, entry.source);
    const level = raw?.level ?? (isCantrip ? 0 : Number(entry.level || 1));
    if (!Number.isInteger(level) || level < 0 || level > 9 || (level === 0) !== isCantrip) invalid("Invalid spell level");
    return { name: entry.name, source: raw?.source, school: raw?.school, level, manual: true };
  });
  if (!removed.length && !added.length) return;
  if (name !== "Custom") {
    const spells = changes(char).spells ??= {};
    const suppressed = spells[name] ??= [];
    for (const spell of removed) {
      if (!spell.manual && !suppressed.includes(spell.name)) suppressed.push(spell.name);
    }
    for (const spell of added) {
      const i = suppressed.indexOf(spell.name);
      if (i >= 0) suppressed.splice(i, 1);
    }
  }
  book[list] = book[list].filter(s => names.has(s.name));
  if (!isCantrip) book.prepared = book.prepared.filter(s => names.has(s.name));
  for (const spell of added) if (!book[list].some(s => s.name === spell.name)) book[list].push(spell);
}

export function restoreBooks(char, previous) {
  for (const [name, book] of Object.entries(char.spellbooks)) {
    const before = previous?.spellbooks[name];
    if (!before) continue;
    const suppressed = previous.encounter.sheetEdits?.spells?.[name] || [];
    for (const list of ["cantripsKnown", "known", "prepared"]) {
      if (suppressed.length) book[list] = book[list].filter(s => !suppressed.includes(s.name));
      if (list === "prepared") continue;
      for (const spell of before[list]) {
        if ((!spell.manual && !spell.transcribed) || book[list].some(s => s.name === spell.name)) continue;
        if (spell.transcribed?.list) {
          const source = char.getFeature(name)?.source;
          if (!source || !char.featureSelections[selectionId(source, "Spell list")]?.[0]?.startsWith(spell.transcribed.list + " ")) continue;
        }
        const copy = { ...spell };
        delete copy.mastered;
        delete copy.signature;
        book[list].push(copy);
        if (copy.transcribed && name !== "Wizard") book.prepare(copy);
      }
    }
  }
}

export function restoreSheetEdits(char) {
  const edits = char.encounter.sheetEdits;
  if (!edits) return;
  const before = char.skillModifier("perception", "wisdom");
  for (const [name, value] of Object.entries(edits.saves || {})) setSave(char, name, value);
  for (const [name, flags] of Object.entries(edits.skills || {})) setSkill(char, name, flags);
  char.passivePerception += char.skillModifier("perception", "wisdom") - before + (edits.stats?.passivePerception || 0);
  char.maxHitPoints = Math.max(1, char.maxHitPoints + (edits.stats?.maxHitPoints || 0));
  for (const key of stats) if (edits.stats?.[key]) adjustStat(char, key, edits.stats[key]);
  if (edits.features) {
    for (const f of [...char.features, ...char.classes.flatMap(c => c.features)]) {
      const patch = edits.features[keyFor(f)];
      if (patch) Object.assign(f, patch);
    }
  }
}

// Project the adjustments onto the newly built slots once. The slot tier
// used by Pact Magic and the owner of shared slots can both change. Keep
// the stored adjustment at its new address for the next advancement.
export function carrySlots(next, previous) {
  const fromPact = pactSlotLevel(previous.getClassLevel("Warlock"));
  const toPact = pactSlotLevel(next.getClassLevel("Warlock"));
  const tierFor = (name, level) => name === "Warlock" && Number(level) === fromPact && toPact ? toPact : level;
  const payer = name => next.spellbooks[name]?.sharedSlots || name;
  const adjustments = {};
  const prior = previous.encounter.sheetEdits?.slots;
  for (const [name, levels] of Object.entries(prior || {})) {
    const owner = payer(name);
    for (const [level, value] of Object.entries(levels)) sum(adjustments[owner] ??= {}, tierFor(name, level), value);
  }
  if (prior) {
    next.encounter.sheetEdits = { ...next.encounter.sheetEdits, slots: adjustments };
    for (const [name, levels] of Object.entries(adjustments)) {
      const target = next.spellbooks[name]?.slots;
      if (!target || name === "Custom") continue;
      for (const [tier, delta] of Object.entries(levels)) {
        const slot = target.slots[tier];
        slot.max = Math.max(0, slot.max + delta);
        target.sources[tier].push(source(name + " slots"));
      }
    }
  }
  const spent = new Map();
  for (const [name, book] of Object.entries(previous.spellbooks)) {
    if (name === "Custom" || book.sharedSlots) continue;
    const target = next.spellbooks[payer(name)];
    if (!target) continue;
    for (const [level, slot] of Object.entries(book.slots.slots)) {
      const destination = target.slots.slots[tierFor(name, level)];
      if (slot.temporary) {
        destination.temporary = (destination.temporary || 0) + slot.temporary;
        destination.max += slot.temporary;
      }
      spent.set(destination, (spent.get(destination) || 0) + slot.used);
    }
  }
  for (const [slot, used] of spent) slot.used = Math.min(slot.max, used);
}
