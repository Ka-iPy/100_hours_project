import SpellListResolver from "../SpellListResolver.js";
import { SourceReference } from "../TracedModifier.js";

import { invalid } from "./ConditionEngine.js";
import { alwaysPrepared, matchesSpell, setWizardSpells, spellPick, wizardInputs, wizardPlan, written } from "./WizardSpells.js";

const restLists = new Set(["Druid","Cleric","Paladin","Artificer","Wizard"]);
const keyFor = (book, kind) => book + "|" + kind;
const ordinary = s => !s.grant && !s.arcanum && !s.manual && !s.transcribed;

export function allowPreparation(char, event) {
  const rest = char.encounter.restChoices ??= {};
  const allowed = rest.preparation = {};
  for (const [name, book] of Object.entries(char.spellbooks)) {
    const canChange = restLists.has(name) || name === "Ranger" && char.revised;
    if (!canChange || !char.getClassLevel(name)) continue;
    const wizard = name === "Wizard";
    if (event === "longRest") {
      allowed[keyFor(name, "spells")] = char.revised && ["Paladin","Ranger"].includes(name) ? 1 : (wizard ? book.prepared : book.known).filter(s => wizard ? !alwaysPrepared(s) : ordinary(s)).length;
      if (char.revised && (wizard || name === "Artificer") || wizard && char.getFeature("Cantrip Formulas"))
        allowed[keyFor(name, "cantrips")] = 1;
      if (wizard && char.revised && char.getFeature("Spell Mastery")) allowed[keyFor(name, "mastery")] = 1;
    } else if (wizard && char.getFeature("Memorize Spell") && book.prepared.length) {
      allowed[keyFor(name, "spells")] = 1;
    }
  }
}

function optionsFor(char, loader, name, kind, limit) {
  if (!limit) return;
  const cls = char.classes.find(c => c.className === name);
  const book = char.spellbooks[name];
  if (!book || !cls || !["spells","cantrips","mastery"].includes(kind)) return;
  const resolver = new SpellListResolver(loader);
  const wizard = name === "Wizard";
  const cantrip = kind === "cantrips";
  const mastery = kind === "mastery";
  const entries = cantrip ? book.cantripsKnown : book.known;
  const fixed = new Set(entries.filter(s => !ordinary(s)).map(s => s.name));
  let available, picks;
  if (wizard && !cantrip) {
    const candidates = book.known.filter(written);
    if (mastery) {
      picks = candidates.filter(s => s.mastered);
      available = candidates.filter(s => [1,2].includes(s.level) && (!char.revised ||
        loader.getSpell(s.name, s.source)?.time?.some(t => t.number === 1 && t.unit === "action")));
    } else {
      picks = book.prepared.filter(s => !alwaysPrepared(s));
      available = candidates.filter(s => !alwaysPrepared(s));
    }
  } else {
    const context = resolver.getSpellSelectionContext(name, cls.classSource, cls.level, cls.subclassName,
      cls.subclassSource, char.abilityScores.getModifier(book.spellcastingAbility), char.creation?.role, cls.variants);
    if (!context) return;
    picks = entries.filter(ordinary);
    const list = cantrip ? context.cantrips : context.spells;
    const extras = (char.expandedSpells || []).filter(s => (!s.book || s.book === name) &&
      !s.level === cantrip && s.level <= context.maxSpellLevel);
    available = [...list, ...extras].filter(s => !fixed.has(s.name));
  }
  const add = [...new Map(available.filter(s => !picks.some(p => p.name === s.name)).map(s => [s.name, s])).values()];
  if (!picks.length || !add.length) return;
  const summary = s => ({ ...spellPick(s), level: s.level });
  return { name, kind, limit: Math.min(picks.length, limit), picks: picks.map(summary), available: add.map(summary) };
}

export function preparationOptions(char, loader) {
  if (!loader) return [];
  return Object.entries(char.encounter.restChoices?.preparation || {}).flatMap(([key, limit]) =>
    optionsFor(char, loader, ...key.split("|"), limit) || []);
}

export function updateRecord(char, name) {
  const i = char.classes.findIndex(c => c.className === name);
  const record = char.creation?.books?.[i];
  if (!record) return;
  const book = char.spellbooks[name];
  record.selectedCantrips = book.cantripsKnown.filter(ordinary).map(spellPick);
  if (name === "Wizard") Object.assign(record, wizardInputs(book));
  else record.selectedSpells = book.known.filter(ordinary).map(spellPick);
}

export function changePreparation(char, loader, action) {
  const { book: name, kind, remove, add } = action;
  if (typeof name !== "string" || typeof kind !== "string") invalid("Select a spellbook.");
  const allowed = char.encounter.restChoices?.preparation;
  const key = keyFor(name, kind);
  const option = optionsFor(char, loader, name, kind, allowed?.[key]);
  if (!option) invalid("No replacements available for this book after this rest.");
  const prior = option.picks.find(p => p.name === remove);
  const choice = option.available.find(p => p.name === add);
  if (!prior || !choice) invalid("Choose a current spell and an eligible replacement.");
  const spell = loader.getSpell(choice.name, choice.source);
  const book = char.spellbooks[name];
  if (name === "Wizard" && kind !== "cantrips") {
    const row = { name, source: char.revised ? "XPHB" : "PHB", level: char.getClassLevel("Wizard"), ...wizardInputs(book) };
    if (kind === "mastery") {
      if (choice.level !== prior.level) invalid("Choose another spell of the same level.");
      row.masteredSpells = row.masteredSpells.map(s => s.name === prior.name ? spellPick(spell) : s);
      // A new always-prepared spell releases an ordinary preparation.
      row.preparedSpells = row.preparedSpells.map(s => s.name === choice.name ? spellPick(prior) : s);
    } else row.preparedSpells = row.preparedSpells.map(s => s.name === prior.name ? spellPick(spell) : s);
    setWizardSpells(char, wizardPlan(char, row, new SpellListResolver(loader), true));
  } else {
    const entries = kind === "cantrips" ? book.cantripsKnown : book.known;
    const index = entries.findIndex(s => matchesSpell(s, prior));
    const cls = char.classes.find(c => c.className === name);
    const origin = entries[index].origin || SourceReference.classFeature(name, cls.classSource, "Spellcasting", 1);
    entries[index] = { ...spellPick(spell), level: spell.level, school: spell.school, origin };
    if (kind === "spells") book.prepared = book.prepared.map(p => p.name === prior.name ? entries[index] : p);
  }
  allowed[key]--;
  updateRecord(char, name);
  char.encounter.lastFeature = { name: "Changed " + name + " " + kind, from: prior.name, to: choice.name };
}

export function closePreparation(char) {
  if (char.encounter.restChoices) {
    delete char.encounter.restChoices.preparation;
    delete char.encounter.restChoices.artifice;
  }
}
