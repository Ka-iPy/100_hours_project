import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character } from "./models/Character.js";
import { spellQuery, spellReference, spellRows } from "./models/rules/AdditionalSpells.js";
import { spellSelections } from "./models/rules/Progression.js";
import { act, inspect, refresh } from "./models/rules/RulesEngine.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (race, raceSource, level, extra = {}) => builder.build({
  race, raceSource, classes: [{ name: "Fighter", source: "PHB", level }],
  abilityScores: { intelligence: 8, wisdom: 14, charisma: 18 }, ...extra,
});
const reload = char => {
  const copy = Character.fromJSON(JSON.parse(JSON.stringify(char)));
  refresh(copy, loader);
  return copy;
};
const run = (char, type, args = {}) => act(char, { type, ...args }, loader);
const cast = (char, book, name, args) => run(char, "cast", { book, name, payment: 0, ...args });
const spells = (char, book) => inspect(char, loader).spells.filter(o => o.book === book);
for (const level of [1, 2, 3, 4, 5]) {
  const built = build("Aasimar", "DMG", level);
  const preview = build("Aasimar", "DMG", level, { preview: true });
  const saved = reload(built);
  for (const c of [preview, saved]) {
    assert.deepEqual(Object.keys(c.spellbooks), ["Aasimar"]);
    const book = c.spellbooks.Aasimar;
    assert.equal(book.spellcastingAbility, "charisma");
    assert.equal(book.cantripsKnown[0].name, "Light");
    assert.equal(book.known.length, Number(level >= 3) + Number(level >= 5));
    assert.equal(book.cantripsKnown[0].origin.sourceId, "Aasimar|DMG");
    assert.equal(book.spellSaveDC, 8 + c.calculateProficiencyBonus() + c.abilityScores.getModifier("charisma"));
  }
  if (level === 3) {
    cast(saved, "Aasimar", "Lesser Restoration");
    const again = reload(saved);
    assert.throws(() => cast(again, "Aasimar", "Lesser Restoration"), { status: 400 });
    run(again, "shortRest");
    assert.throws(() => cast(again, "Aasimar", "Lesser Restoration"), { status: 400 });
    run(again, "longRest");
    cast(again, "Aasimar", "Lesser Restoration");
  }
}
const devil = build("Tiefling", "PHB", 3);
cast(devil, "Tiefling", "Hellish Rebuke");
assert.equal(devil.encounter.lastCast.level, 2);
const firbolg = build("Firbolg", "VGM", 2);
cast(firbolg, "Firbolg", "Detect Magic");
run(firbolg, "shortRest");
cast(firbolg, "Firbolg", "Detect Magic");
const monk = build("Human", "PHB", 5, { classes: [{ name: "Monk", level: 5, source: "PHB", subclass: "Way of Shadow" }] });
cast(monk, "Monk", "Darkness");
assert.equal(monk.resources["Ki Points"].currentUses, 3);
assert.equal(monk.spellbooks.Monk.spellcastingAbility, "wisdom");
const key = (classes, name) => classes.find(g => g.featureName === name);
const astral = build("Astral Elf", "AAG", 1);
const list = key(astral.featureChoices, "Spell list");
assert.deepEqual(list.availableOptions.map(o => o.name), ["Dancing Lights", "Light", "Sacred Flame"]);
const choice = { [list.id]: ["Light"] };
const incomplete = build("Astral Elf", "AAG", 1, { featureSelections: choice });
assert.equal(spells(incomplete, "Astral Elf")[0].payments.length, 0);
const caster = build("Astral Elf", "AAG", 1, { featureSelections: {
  ...choice, [key(incomplete.featureChoices, "Spellcasting Ability").id]: ["wis"],
} });
assert.equal(spells(caster, "Astral Elf").length, 1);
assert.equal(caster.spellbooks["Astral Elf"].spellcastingAbility, "wisdom");
const classes = [
  { name: "Wizard", level: 3, source: "XPHB", selectedSpells: [], selectedCantrips: [] },
  { name: "Cleric", level: 3, source: "XPHB", subclass: "Life Domain", selectedSpells: [], selectedCantrips: [] },
];
const cleric = reload(build("Dwarf", "XPHB", 6, { classes }));
assert.ok(!cleric.spellbooks.Wizard.known.some(s => s.name === "Bless"));
assert.ok(cleric.spellbooks.Cleric.prepared.some(s => s.name === "Bless"));
assert.equal(cleric.spellbooks.Cleric.known.find(s => s.name === "Bless").origin.category, "subclass");
cast(cleric, "Cleric", "Bless", { materialAvailable: true });
assert.equal(cleric.spellbooks.Wizard.slots.slots[1].used, 1);
const bard = build("Dwarf", "PHB", 10, { classes: [{ name: "Bard", source: "PHB", level: 10 }] });
assert.equal(key(bard.featureChoices, "Magical Secrets Spell Selection · Level 10").count, 2);
const warlock = [{ name: "Warlock", source: "PHB", level: 1, subclass: "The Fiend", selectedCantrips: [], selectedSpells: [{ name: "Burning Hands", source: "PHB" }] }];
const expanded = build("Dwarf", "PHB", 1, { classes: warlock });
assert.ok(spellSelections(expanded, warlock, builder.resolver, true)[0].ok);
assert.equal(expanded.spellbooks.Warlock.known.length, 1);
const sources = [loader.classes, loader.subclasses, loader.races, loader.subraces, loader.backgrounds, loader.feats, loader.optionalFeatures];
let refs = 0, queries = 0;
const unresolved = new Set();
for (const data of sources.flat()) {
  for (const list of data.additionalSpells || []) {
    for (const row of spellRows(list, 20)) {
      if (row.ref) {
        if (!spellReference(loader, row.ref).spell) unresolved.add(row.ref);
        refs++;
      } else {
        const choices = spellQuery(loader, row.query, ["EFA","XPHB","FRHoF"].includes(data.source));
        assert.ok(choices.length, data.name + " " + JSON.stringify(row.query));
        queries++;
      }
    }
  }
}
assert.deepEqual([...unresolved], []);
console.log(refs, "spell references and", queries, "queries resolved with edition, level, source and cost checks");
