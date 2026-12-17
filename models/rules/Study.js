import SpellListResolver from "../SpellListResolver.js";
import { SourceReference } from "../TracedModifier.js";
import { selectionId } from "../../utils/featureSelectability.js";

import { spellQuery } from "./AdditionalSpells.js";
import { invalid, situation } from "./ConditionEngine.js";
import { consumeRollBenefits, withContext } from "./EncounterRolls.js";
import { closePreparation, updateRecord } from "./Preparation.js";
import { elapse } from "./Rest.js";
import { d20Test } from "./RollEngine.js";
import { classList } from "./SpellCatalog.js";
import { purchase, purseValue } from "./Trade.js";
import { setWizardSpells, spellPick, wizardInputs, wizardPlan, written } from "./WizardSpells.js";

const schools = { A: "Abjuration", C: "Conjuration", D: "Divination", E: "Enchantment",
  I: "Illusion", N: "Necromancy", T: "Transmutation", V: "Evocation" };

function studyBooks(char, loader) {
  const books = [];
  const wizard = char.classes.find(c => c.className === "Wizard");
  if (wizard && char.spellbooks.Wizard) {
    const resolver = new SpellListResolver(loader);
    const context = resolver.getSpellSelectionContext("Wizard", wizard.classSource, wizard.level,
      wizard.subclassName, wizard.subclassSource, 0, undefined, wizard.variants);
    books.push({ name: "Wizard", origin: wizard.source, limit: context.maxSpellLevel, spells: [
      ...context.spells, ...char.expandedSpells.filter(s => !s.book || s.book === "Wizard"),
    ] });
  }
  for (const name of ["Book of Ancient Secrets", "Ritual Caster", "Quicksmithing"]) {
    const feature = char.getFeature(name);
    const origin = feature?.active && feature.source;
    const book = char.spellbooks[name];
    if (!origin || !book || name === "Ritual Caster" && origin.sourceId.endsWith("|XPHB")) continue;
    const list = char.featureSelections[selectionId(origin, "Spell list")]?.[0]?.split(" ")[0];
    const spells = name === "Ritual Caster" ? (list ? classList(loader, list, "PHB").filter(s => s.meta?.ritual) : [])
      : spellQuery(loader, "components & miscellaneous=ritual", false);
    const level = name === "Book of Ancient Secrets" ? char.getClassLevel("Warlock") : char.getTotalLevel();
    books.push({ name, origin, list, limit: Math.ceil(level / 2), spells });
  }
  return books;
}

function terms(char, book, spell) {
  const wizard = book === "Wizard";
  const savant = wizard && char.getFeature(schools[spell.school] + " Savant");
  const discounted = savant && !savant.source.sourceId.endsWith("|XPHB");
  const quill = wizard && char.getFeature("Wizardly Quill");
  return { ...spellPick(spell), level: spell.level, school: spell.school,
    gp: spell.level * (discounted ? 25 : 50), minutes: spell.level * (quill ? 2 : discounted ? 60 : 120),
    benefits: [discounted && savant.name, quill?.name].filter(Boolean) };
}

export function studyOptions(char, loader) {
  if (!loader || !Object.keys(char.spellbooks).length) return;
  const books = [];
  for (const entry of studyBooks(char, loader)) {
    const names = new Set(char.spellbooks[entry.name].known.map(s => s.name));
    const choices = [];
    for (const spell of entry.spells) {
      if (!spell.level || spell.level > entry.limit || names.has(spell.name)) continue;
      names.add(spell.name);
      choices.push(terms(char, entry.name, spell));
    }
    if (choices.length) books.push({ name: entry.name, list: entry.list, origin: entry.origin,
      choices: choices.sort((a,b) => a.level - b.level || a.name.localeCompare(b.name)) });
  }
  const mastery = [];
  if (!char.revised && char.getFeature("Spell Mastery") && char.spellbooks.Wizard) {
    const writtenSpells = char.spellbooks.Wizard.known.filter(written);
    for (const prior of writtenSpells.filter(s => s.mastered)) {
      const options = writtenSpells.filter(s => s.level === prior.level && !s.mastered);
      if (options.length) mastery.push({ level: prior.level, name: prior.name, options: options.map(spellPick) });
    }
  }
  if (!books.length && !mastery.length) return;
  const scrolls = char.equipment.flatMap(({ item, quantity }, index) =>
    item.spellScrollLevel && quantity ? [{ name: item.name, level: item.spellScrollLevel, index }] : []);
  return { books, mastery, scrolls, cp: purseValue(char.currency) };
}

function finishStudy(char, result) {
  closePreparation(char);
  elapse(char, result.minutes * 10);
  char.encounter.studyMinutes = (char.encounter.studyMinutes || 0) + result.minutes;
  char.encounter.lastStudy = result;
}

export function study(char, action, loader, roll) {
  const state = situation(char);
  if (state.incapable || state.form || state.clock?.rest) invalid("Study while awake, in normal form and outside a rest.");
  const options = studyOptions(char, loader);
  if (!options) invalid("No eligible spells for study");
  if (action.type === "studyMastery") {
    const picks = action.spells;
    if (!Array.isArray(picks) || !picks.length || picks.length > 2) invalid("Choose one or two new mastered spells");
    const wizard = char.spellbooks.Wizard;
    const row = { name: "Wizard", source: "PHB", level: char.getClassLevel("Wizard"), ...wizardInputs(wizard) };
    const exchanges = [];
    for (const name of picks) {
      const group = options.mastery.find(g => g.options.some(s => s.name === name));
      if (!group || exchanges.some(e => e.from === group.name)) invalid("Replace each mastered spell at its own level");
      const replacement = group.options.find(s => s.name === name);
      row.masteredSpells = row.masteredSpells.map(s => s.name === group.name ? replacement : s);
      exchanges.push({ from: group.name, to: name });
    }
    setWizardSpells(char, wizardPlan(char, row, new SpellListResolver(loader), true));
    updateRecord(char, "Wizard");
    return finishStudy(char, { name: "Spell Mastery", exchanges, minutes: 480 });
  }

  const entry = options.books.find(b => b.name === action.book);
  const spell = entry?.choices.find(s => s.name === action.name && s.source === action.source);
  if (!spell) invalid("Choose a new spell from this book's eligible list");
  const result = { ...spell, book: entry.name, success: true };
  const scroll = options.scrolls.find(s => s.index === action.index);
  if (action.index != null && (!scroll || scroll.level !== spell.level || entry.name !== "Wizard"))
    invalid("Choose an available spell scroll of the correct level");
  if (!scroll && action.access !== true) invalid("Confirm access to the written spell or instruction");
  purchase(char, { value: spell.gp * 100 }, 1);
  if (scroll) {
    result.scroll = scroll.name;
    const item = char.equipment[scroll.index];
    if (--item.quantity === 0) char.equipment.splice(scroll.index, 1);
    result.check = withContext(char, { roll: "check", skill: "arcana", check: "intelligence",
      toolProficient: false, toolAbility: null, testBonus: 0, against: "none" },
      () => d20Test(char, 10 + spell.level, roll));
    result.success = result.check.success;
    char.encounter.lastTest = result.check;
    consumeRollBenefits(char, result.check);
  }
  if (result.success) {
    const book = char.spellbooks[entry.name];
    const origin = new SourceReference({ ...entry.origin, sourceName: entry.name + " · " + (scroll?.name || "Study") });
    const added = { ...spellPick(spell), level: spell.level, school: spell.school, origin,
      transcribed: { list: entry.list, gp: spell.gp, minutes: spell.minutes, scroll: scroll?.name } };
    if (entry.name !== "Wizard") {
      added.ability = book.spellcastingAbility;
      added.grant = entry.name === "Quicksmithing"
        ? { slots: false, uses: 1, pool: entry.name + " · " + spell.name, recharge: "longRest" }
        : { slots: false, ritual: true, atWill: true };
      book.prepare(added);
    }
    book.known.push(added);
  }
  finishStudy(char, result);
}
