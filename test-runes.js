import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { Character, Equipment } from "./models/Character.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { runeCatalog, runeOptions } from "./models/rules/Runes.js";
import { act, inspect } from "./models/rules/RulesEngine.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const runes = runeCatalog(loader);
assert.equal(runes.length, 13);
assert.ok(runes.every(r => r.spell.level === 1));
const build = (level, featureSelections, previous) => builder.build({
  race: "Human", raceSource: "PHB", backgrounds: [{ name: "Rune Carver", source: "BGG" }],
  classes: [{ name: "Wizard", level, source: "PHB" }], featureSelections, previous,
});
const choice = (hero, name) => hero.featureChoices.find(c => c.featureName === name && c.source.sourceName === "Rune Shaper");
for (const [level, budget] of [[1,1],[5,1],[8,1],[9,2],[13,2],[17,3],[20,3]]) {
  const hero = build(level);
  assert.equal(choice(hero, "Rune Magic").count, budget);
  assert.deepEqual(hero.spellbooks["Rune Shaper"].known.map(s => s.name), ["Comprehend Languages"]);
}
const candidate = build(9);
const selected = runes => ({
  [choice(candidate, "Spellcasting Ability").id]: ["wis"], [choice(candidate, "Rune Magic").id]: runes,
});
const hero = build(9, selected(["Dragon", "Fire"]));
const book = hero.spellbooks["Rune Shaper"];
assert.equal(book.spellcastingAbility, "wisdom");
assert.deepEqual(book.known.map(s => s.name), ["Comprehend Languages", "Chromatic Orb", "Burning Hands"]);
const cast = (char, payment) => act(char, { type: "cast", book: "Rune Shaper", name: "Chromatic Orb", payment }, loader);
const options = char => inspect(char, loader).spells.find(s => s.book === "Rune Shaper" && s.name === "Chromatic Orb");
const inscribe = (char, choices) => act(char, { type: "inscribe", choices }, loader);
hero.equipment = ["Backpack","Rope, Hempen (50 feet)"].map(name => new Equipment({ item: loader.getItem(name, "PHB") || { name } }));
hero.equipment.push(new Equipment({ item: loader.getItem("Ring of Protection", "DMG") }));
assert.equal(options(hero).payments.length, 0);
assert.throws(() => inscribe(hero, [{ rune: "Dragon", index: 2 }]), { status: 400 });
assert.throws(() => inscribe(hero, [{ rune: "Cloud", index: 0 }]), { status: 400 });
assert.throws(() => inscribe(hero, [{ rune: "Fire", index: 0 }, { rune: "Fire", index: 1 }]), { status: 400 });
inscribe(hero, [{ rune: "Dragon", index: 0 }, { rune: "Fire", index: 1 }]);
assert.throws(() => inscribe(hero, [{ rune: "Dragon", index: 0 }]), { status: 400 });
assert.ok(runeOptions(hero).runes.every(r => r.active));
assert.ok(options(hero).payments[0].noMaterial);
assert.throws(() => cast(hero, 1), /material/);
const slots = hero.spellbooks.Wizard.slots.getAvailable(1);
cast(hero, 0);
assert.equal(hero.spellbooks.Wizard.slots.getAvailable(1), slots);
assert.equal(hero.resources["Rune Shaper · Dragon Rune"].currentUses, 0);
assert.equal(hero.resources["Rune Shaper · Fire Rune"].currentUses, 1);
const saved = Character.fromJSON(JSON.parse(JSON.stringify(hero)));
assert.ok(options(saved).payments.every(p => p.book === "Wizard"));
assert.throws(() => cast(saved, 0), /material/);
act(saved, { type: "longRest" }, loader);
assert.equal(runeOptions(saved).allowed, true);
assert.ok(!runeOptions(saved).runes.some(r => r.active));
assert.equal(options(saved).payments.length, 0);
assert.equal(saved.resources["Rune Shaper · Dragon Rune"].currentUses, 1);
inscribe(saved, [{ rune: "Fire", index: 0 }]);
assert.equal(options(saved).payments.length, 0);
hero.creation = { status: "ready" };
assert.throws(() => build(9, selected(["Fire", "Cloud"]), hero), /one known rune/);
assert.throws(() => build(10, selected(["King", "Cloud"]), hero), /one known rune/);
assert.ok(build(10, selected(["Dragon", "Stone"]), hero).spellbooks["Rune Shaper"].known.some(s => s.name === "Sanctuary"));
console.log("Rune Carver, 13 rune mappings, limits, spell payments and inscriptions passed.");
