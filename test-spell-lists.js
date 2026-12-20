import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character } from "./models/Character.js";
import { spellQuery } from "./models/rules/AdditionalSpells.js";
import { spellSelections } from "./models/rules/Progression.js";
import { classList, extendedList } from "./models/rules/SpellCatalog.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const resolver = builder.resolver;
const sources = JSON.parse(readFileSync(new URL("./data/spells/sources.json", import.meta.url)));
const publications = new Set();
let count = 0;
for (const [book, rows] of Object.entries(sources)) {
  for (const [name, row] of Object.entries(rows)) {
    publications.add(name + "|" + book);
    for (const field of ["class","classVariant"]) for (const member of row[field] || []) {
      const variant = field === "classVariant" && book === "PHB" && member.definedInSource === "TCE";
      const list = classList(loader, member.name, member.source, variant ? [extendedList(member.name)] : []);
      const spell = list.find(s => s.name === name);
      assert.ok(spell, [name, book, member.name, member.source].join(" · "));
      const core = ["XPHB","EFA"].includes(member.source) ? "XPHB" : "PHB";
      const printed = loader.getSpell(name, book);
      const replaced = core === "XPHB" && printed.reprintedAs?.includes(name + "|" + spell.source);
      assert.ok(spell.source === book || spell.source === core || replaced, name + " " + book + " to " + spell.source);
      count++;
    }
  }
}
assert.deepEqual(loader.spellCatalog.unresolved, []);
assert.equal(loader.spellCatalog.other.length + publications.size, loader.spells.length);
assert.ok(loader.spellCatalog.other.every(s => s.source === "EGW" || s.name === "Encode Thoughts"));

let levels = 0;
for (const data of [...loader.classes, ...loader.subclasses].filter(c => c.casterProgression)) {
  const groups = data.classTableGroups || data.subclassTableGroups;
  const group = groups.find(g => g.rowsSpellProgression || g.title?.startsWith("Spell Slots") || g.colLabels?.includes("Slot Level"));
  assert.ok(group, data.name);
  const table = group.rowsSpellProgression || group.rows;
  assert.equal(table.length, 20);
  for (const [index, row] of table.entries()) {
    let expected = row;
    if (data.name === "Warlock") {
      const level = Number(String(row[group.colLabels.indexOf("Slot Level")]).match(/\d+/)[0]);
      expected = Array(9).fill(0);
      expected[level - 1] = row[group.colLabels.indexOf("Spell Slots")];
    }
    const slots = resolver.getSpellSlots(data.casterProgression, index + 1);
    assert.deepEqual([...slots,...Array(9 - slots.length).fill(0)], [...expected,...Array(9 - expected.length).fill(0)],
      [data.name, data.source, index + 1].join(" · "));
    levels++;
  }
}

const has = (list, name) => list.some(s => s.name === name);
for (const source of ["PHB","XPHB"]) {
  const revised = source === "XPHB";
  const context = (name, lvl, sub, subBook = source) => resolver.getSpellSelectionContext(name, source, lvl, sub, subBook, 3);
  assert.equal(has(context("Warlock",1).spells, "Tasha's Hideous Laughter"), revised);
  assert.equal(has(spellQuery(loader,"level=1|class=Warlock", revised), "Tasha's Hideous Laughter"), revised);
  assert.equal(has(context("Wizard", 3).spells, "Gift of Alacrity"), false);
  assert.ok(has(context("Wizard", 3, "Chronurgy Magic","EGW").spells, "Gift of Alacrity"));
  assert.ok(has(context("Wizard", 3, "Graviturgy Magic","EGW").cantrips, "Sapping Sting"));
  assert.equal(has(context("Bard",3).spells, "Aid"), revised);
  const build = (name, level, selected, options = {}, previous, verify = true) => {
    const row = { name, source, level, selectedSpells: selected.map(name => ({ name, source })), selectedCantrips: [], ...options };
    const hero = builder.build({ name, classes: [row], previous });
    return { hero, result: spellSelections(hero, [row], resolver, verify, previous)[0] };
  };
  const knight = { subclass: "Eldritch Knight", subclassSource: "PHB" };
  const thief = { subclass: "Arcane Trickster", subclassSource: "PHB" };
  assert.throws(() => build("Fighter", 3, ["Disguise Self", "Silent Image"], knight), /Outside Abjuration/);
  assert.throws(() => build("Rogue", 7, ["Shield","Magic Missile"], thief), /Outside Enchantment/);
  assert.ok(build("Rogue", 8, ["Shield","Magic Missile"], thief).result.ok);
  assert.ok(build("Fighter", 3, ["Shield","Magic Missile","Disguise Self"], knight).result.ok);
  const trickster = build("Rogue", 3, [], thief);
  assert.equal(trickster.result.cantrips, 2);
  assert.equal(trickster.hero.spellbooks.Rogue.cantripsKnown.filter(s => s.name === "Mage Hand").length, 1);
  if (revised) {
    assert.ok(build("Fighter", 3, ["Disguise Self","Silent Image"], { ...knight, subclassSource: "XPHB" }).result.ok);
    const extra = ["Bless","Healing Word","Magic Missile","Cure Wounds"];
    assert.ok(build("Bard",10,extra).result.ok);
    assert.throws(() => build("Bard",10,["Bless","Shield","Magic Missile"]), /Magical Secrets/);
  } else {
    const bard = build("Bard", 10, []);
    assert.equal(bard.result.spells, 12);
    assert.ok(bard.hero.pendingFeatureSelections.some(c => c.featureName.startsWith("Magical Secrets") && c.count === 2));
    assert.throws(() => build("Bard", 3, ["Aid"]), /spell selections/);
    const variant = build("Bard", 3, ["Aid"], { variants: ["Additional Bard Spells"] });
    assert.equal(variant.hero.spellbooks.Bard.known[0].name, "Aid");
    assert.ok(variant.hero.classes[0].variantOptions.some(o => o.name === "Additional Bard Spells"));
  }
  const spells = ["Fireball","Lightning Bolt","Fly","Haste"];
  const limit = revised ? 3 : 2;
  assert.ok(build("Sorcerer",5,spells.slice(0,limit)).result.ok);
  const illegal = build("Sorcerer",5,spells,{},undefined,false);
  assert.ok(!illegal.result.ok && illegal.result.errors.some(e => e.includes("Level 3")));
  assert.throws(() => build("Sorcerer",5,spells), /Level 3/);
  const prior = build("Sorcerer",4,["Shield","Magic Missile"]).hero;
  prior.creation = { status: "ready", books: [{ selectedSpells: prior.spellbooks.Sorcerer.known, selectedCantrips: [] }] };
  assert.throws(() => build("Sorcerer",5,["Fly","Haste"],{},prior), /replacements/);
  assert.ok(build("Sorcerer",5,["Shield","Fly","Haste"],{},prior).result.ok);
  const wizard = build("Wizard",2,["Shield"]).hero;
  wizard.creation = { status: "ready", books: [{ selectedSpells: wizard.spellbooks.Wizard.known, selectedCantrips: [] }] };
  assert.throws(() => build("Wizard",3,["Invisibility"],{},wizard), /replacements/);
  const warlock = build("Warlock",3,[],{subclass:"The Fiend",subclassSource:source}).hero;
  assert.deepEqual(Character.fromJSON(JSON.parse(JSON.stringify(warlock))).expandedSpells, warlock.expandedSpells);
}
console.log(count + " source memberships and " + levels + " caster level rows passed with class learning limits.");

const { getSpellbook, lookupEntity } = await import("./controllers/apiController.js");
const lookup = query => {
  let result;
  lookupEntity({ query }, {
    status(code) { assert.equal(code, 404); return this; },
    json(row) { result = row; },
  });
  return result;
};
for (const [ruleset, source, dice] of [["2014", "PHB", "1d8"], ["2024", "XPHB", "2d8"]]) {
  for (const [type, name] of Object.entries({
    skill: "Arcana", condition: "Blinded", action: "Attack", sense: "Darkvision", race: "Human", background: "Soldier",
  })) {
    assert.equal(lookup({ type, name, ruleset }).source, source);
    assert.equal(lookup({ type, name, source: "PHB", ruleset }).source, "PHB");
  }
  const spell = lookup({ type: "spell", name: "Cure Wounds", ruleset });
  assert.equal(spell.source, source);
  assert.ok(spell.description.includes("scaledice " + dice));
  assert.equal(lookup({ type: "feat", name: "Alert", ruleset }).source, source);
  getSpellbook({ query: { name: "Cure Wounds", source } }, { json({ spells }) {
    const entry = spells.find(s => s.name === "Cure Wounds");
    assert.ok(entry.higherLevels.includes("scaledice " + dice));
  } });
  assert.equal(spellQuery(loader, { from: ["Cure Wounds"] }, ruleset === "2024")[0].source, source);
}
assert.ok(lookup({ type: "spell", name: "Cure Wounds", source: "Missing" }).error);
assert.equal(lookup({ type: "spell", name: "Shield", ruleset: "2024", source: "PHB" }).source, "PHB");
assert.ok(!spellQuery(loader, "level=1", false).some(s => ["EFA", "XPHB", "FRHoF"].includes(s.source)));
assert.ok(spellQuery(loader, "level=1|school=V", false).some(s => s.name === "Cure Wounds"));
assert.ok(!spellQuery(loader, "level=1|school=V", true).some(s => s.name === "Cure Wounds"));

for (const [ruleset, book] of [["2014", "PHB"], ["2024", "XPHB"]]) {
  getSpellbook({ query: { ruleset } }, { json({ spells }) {
    const seen = new Set(spells.map(s => s.name));
    assert.equal(seen.size, spells.length);
    for (const name of new Set(loader.classes.map(c => c.name))) {
      const offered = spells.filter(s => s.classes.includes(name.toLowerCase()));
      const refs = list => list.map(s => s.name + "|" + s.source).sort();
      assert.deepEqual(refs(offered), refs(classList(loader, name, book)), name + " " + ruleset);
    }
  } });
}
