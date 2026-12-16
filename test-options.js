import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character } from "./models/Character.js";
import { act, inspect, refresh } from "./models/rules/RulesEngine.js";
import { lifeAction } from "./models/rules/Life.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const options = loader.getCharCreationOptions();
const build = (name, level = 5, extra = {}) => builder.build({
  race: "Dwarf", raceSource: "XPHB", classes: [{ name: "Fighter", source: "XPHB", level }],
  charCreationOptions: [name].flat().map(n => options.find(e => e.name === n)), ...extra,
});
const reload = c => Character.fromJSON(JSON.parse(JSON.stringify(c)));
const run = (c, type, options = {}) => act(c, { type, ...options }, loader);
const context = (c, fields) => run(c, "context", { fields });
const applyChoices = (name, selected) => {
  const c = build(name);
  const groups = c.featureChoices.filter(g => g.source.sourceName === name);
  return build(name, 5, { featureSelections: Object.fromEntries(groups.map((g, i) => [g.id, selected[i]])) });
};
for (const { name, source } of options) {
  const c = reload(build(name, 1, { preview: true }));
  refresh(c, loader);
  const feature = c.features.find(f => f.name === name && f.source.sourceId === name + "|" + source);
  assert.equal(feature?.source.category, "charCreationOption", name);
}
const echo = applyChoices("Echoing Soul", [["athletics", "stealth"], ["abyssal"]]);
assert.equal(echo.proficiencies.skills.athletics.proficient, true);
assert.equal(echo.proficiencies.skills.stealth.proficient, true);
assert.ok(echo.proficiencies.languages.includes("abyssal"));
assert.ok(reload(echo).resources["Intrusive Echoes"]);
const anvil = build("Anvilwrought");
context(anvil, { roll: "save", against: "poisoned", damage: "poison" });
assert.equal(inspect(anvil, loader).rollMode, "Advantage");
assert.equal(inspect(anvil, loader).damage, "Resistant");
context(anvil, { against: "blinded" });
assert.equal(inspect(anvil, loader).rollMode, "Normal");
const hero = build("Heroic Destiny");
run(hero, "damage", { amount: hero.maxHitPoints, rescue: "Hard to Kill" });
assert.equal(hero.currentHitPoints, 1);
assert.equal(hero.resources["Hard to Kill"].currentUses, 0);
run(hero, "damage", { amount: 1 });
lifeAction(hero, "death-save", 12);
assert.equal(hero.encounter.lastTest.mode, "Advantage");
const hollow = build("Hollow One");
hollow.currentHitPoints = 0;
lifeAction(hollow, "death-save", 16);
assert.equal(hollow.currentHitPoints, 1);
const unscarred = build("Unscarred");
run(unscarred, "damage", { amount: 10, reaction: "Unscarred Resilience" });
assert.equal(unscarred.resources["Unscarred Resilience"].currentUses, 0);
run(unscarred, "shortRest");
assert.equal(unscarred.resources["Unscarred Resilience"].currentUses, 1);
const doppel = build("Doppelganger");
assert.ok(!doppel.getFeature("Dwarven Toughness"));
assert.equal(doppel.traitGrants.find(g => g.key === "darkvision").value, 60);
context(doppel, { silenced: true, handsBound: true });
run(doppel, "cast", { name: "Detect Thoughts", book: "Doppelganger", payment: 0 });
assert.equal(doppel.encounter.lastCast.payment, "At will");
const oracle = build("Oracle", 5, { piety: 10 });
assert.ok(oracle.getFeature("Seer") && oracle.getFeature("Augur"));
assert.ok(!oracle.getFeature("Sibyl"));
assert.deepEqual(oracle.spellbooks.Oracle.known.map(s => s.name), ["Augury", "Divination"]);
assert.throws(() => build(["Iconoclast", "Pious"]), /incompatible/);
for (const [level, dispelLevel] of [[4,0],[5,3],[10,3],[11,4],[17,5]]) {
  const c = reload(build("Iconoclast", level));
  const options = inspect(c, loader).spells.filter(o => o.book === "Iconoclast");
  const dispel = options.find(e => e.name === "Dispel Magic");
  assert.equal(dispel?.payments[0].level ?? 0, dispelLevel);
  if (!dispel) continue;
  run(c, "cast", { name: dispel.name, book: dispel.book, payment: 0 });
  assert.equal(c.encounter.lastCast.level, dispelLevel);
  const saved = reload(c);
  refresh(saved, loader);
  assert.equal(saved.resources["Iconoclast Hero"].currentUses, 0);
  run(saved, "longRest");
  assert.equal(saved.resources["Iconoclast Hero"].currentUses, 1);
}
for (const [name, spell] of [["Gathered Whispers", "Message"], ["Living Shadow", "Mage Hand"], ["Mist Walker", "Misty Step"], ["Second Skin", "Alter Self"]]) {
  const c = applyChoices(name, [["wisdom"]]);
  assert.equal(c.spellbooks[name].spellcastingAbility, "wisdom");
  if (spell === "Message" || spell === "Mage Hand") context(c, { silenced: true, handsBound: true });
  run(c, "cast", { name: spell, book: name, payment: 0 });
  if (spell === "Alter Self") assert.equal(c.encounter.lastCast.choice, "Change Appearance");
  assert.equal(c.encounter.lastCast.name, spell);
}
const watcher = build("Watchers");
context(watcher, { skill: "investigation", conditions: ["blinded"] });
run(watcher, "start", { name: "Borrowed Eyes" });
assert.equal(inspect(watcher, loader).rollMode, "Advantage");
run(watcher, "shortRest");
assert.equal(inspect(watcher, loader).rollMode, "Normal");
context(watcher, { watchersVisible: true, skill: "deception" });
assert.equal(inspect(watcher, loader).rollMode, "Disadvantage");
console.log(options.length, "campaign options loaded and source-specific grants passed");
