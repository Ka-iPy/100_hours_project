import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { Character } from "./models/Character.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (extra = {}) => builder.build({
  race: "Human", raceSource: "PHB", classes: [{ name: "Fighter", source: "PHB", level: 1 }], ...extra,
});
const group = (character, origin, label = "Languages") => character.featureChoices.find(c =>
  c.featureName === label && c.source.sourceName.startsWith(origin));
const names = choice => choice.availableOptions.map(o => o.name);
const background = (name, source) => ({ backgrounds: [{ name, source }] });
const human = group(build(), "Human");
const catalog = new Set(loader.languages.flatMap(l => [l.name, ...(l.dialects || [])]).map(n => n.toLowerCase()));
catalog.delete("common");
assert.deepEqual(new Set(names(human)), catalog);
assert.equal(names(human).length, catalog.size);
assert.match(human.availableOptions.find(o => o.name === "draconic").hint, /DM approval/);
assert.equal(human.availableOptions.find(o => o.name === "elvish").source, "PHB");
assert.throws(() => build({ featureSelections: { [human.id]: ["invented language"] } }));
const acolyte = background("Acolyte", "PHB");
const training = group(build(acolyte), "Acolyte");
assert.equal(training.count, 2);
const selected = { [training.id]: ["aquan", "quori"], [human.id]: ["undercommon"] };
const hero = build({ ...acolyte, featureSelections: selected });
assert.deepEqual(hero.proficiencies.languages, ["common", "aquan", "quori", "undercommon"]);
assert.ok(!names(group(hero, "Human")).includes("aquan"));
const restored = Character.fromJSON(JSON.parse(JSON.stringify(hero)));
assert.deepEqual(restored.proficiencies.languages, hero.proficiencies.languages);
assert.deepEqual(restored.proficiencies.languageSources.map(s => s.sourceName), ["Human", "Acolyte", "Acolyte", "Human"]);
assert.throws(() => build({ ...acolyte, featureSelections: { [training.id]: ["quori", "quori"] } }));

const kalashtar = build({ race: "Kalashtar", raceSource: "ERLW", ...acolyte });
assert.deepEqual(kalashtar.proficiencies.languages, ["common", "quori"]);
assert.ok(!names(group(kalashtar, "Acolyte")).includes("quori"));
assert.equal(kalashtar.featureChoices.filter(c => /language/i.test(c.featureName)).length, 2);
assert.deepEqual(build({ race: "Grung", raceSource: "OGA" }).proficiencies.languages, ["grung"]);
const simic = group(build({ race: "Simic Hybrid", raceSource: "GGR" }), "Simic Hybrid");
assert.deepEqual(names(simic), ["elvish", "vedalken"]);
const haunted = build(background("Haunted One", "VRGR"));
assert.equal(names(group(haunted, "Haunted One")).length, 8);
assert.ok(names(group(haunted, "Haunted One", "Additional language")).includes("gith"));
const fey = build(background("Feylost", "WBtW"));
assert.equal(names(group(fey, "Feylost")).length, 4);
assert.ok(!group(fey, "Feylost", "Additional language"));
const crafter = background("Clan Crafter", "SCAG");
assert.ok(build(crafter).proficiencies.languages.includes("dwarvish"));
assert.ok(!group(build(crafter), "Clan Crafter"));
assert.ok(group(build({ ...crafter, race: "Dwarf" }), "Clan Crafter"));
const custom = background("Custom Background", "PHB");
const packages = group(build(custom), "Custom Background", "Training package");
for (const [i, option] of packages.availableOptions.entries()) {
  const trained = build({ ...custom, featureSelections: { [packages.id]: [option.name] } });
  assert.equal(group(trained, "Custom Background")?.count || 0, 2 - i);
  assert.equal(group(trained, "Custom Background", "Tools")?.count || 0, i);
}
const linguist = group(build({ feats: [{ name: "Linguist", source: "PHB" }] }), "Linguist");
assert.equal(linguist.count, 3);
assert.deepEqual(new Set(names(linguist)), catalog);
const high = build({ race: "Elf", subrace: "High", subraceSource: "PHB" });
assert.ok(names(group(high, "High")).includes("celestial"));
assert.ok(!names(group(high, "High")).includes("elvish"));
const merfolk = build({ race: "Merfolk", raceSource: "PSZ", subrace: "Ixalan; Blue", subraceSource: "PSX" });
assert.deepEqual(merfolk.proficiencies.languages, ["common", "merfolk"]);
assert.equal(merfolk.featureChoices.filter(c => c.featureName === "Languages").length, 1);

const revised = build({ raceSource: "XPHB", classes: [{ name: "Rogue", level: 1, source: "XPHB" }] });
const starting = group(revised, "Starting languages");
assert.equal(starting.count, 2);
assert.equal(names(starting).length, 9);
assert.ok(names(starting).includes("common sign language"));
assert.ok(!names(starting).includes("abyssal"));
assert.ok(names(group(revised, "Thieves' Cant")).includes("abyssal"));
assert.ok(!names(group(revised, "Thieves' Cant")).includes("thieves' cant"));
for (const [name, subclass, subclassSource, feature, count] of [
  ["Cleric", "Knowledge", "PHB", "Blessings of Knowledge", 2],
  ["Rogue", "Mastermind", "XGE", "Master of Intrigue", 2],
  ["Monk", "Ascendant Dragon", "FTD", "Draconic Disciple", 1],
  ["Ranger", "Drakewarden", "FTD", "Draconic Gift", 1],
  ["Fighter", "Samurai", "XGE", "Bonus Proficiency", 1],
]) {
  const char = build({ classes: [{ name, level: 3, source: "PHB", subclass, subclassSource }] });
  const pick = group(char, feature, name === "Fighter" ? "Skill or language" : "Languages");
  assert.equal(pick.count, count);
  assert.ok(names(pick).includes("zemnian"));
}
const ranger = variants => build({ classes: [{ name: "Ranger", source: "PHB", level: 14, variants }] });
const enemies = c => c.featureChoices.filter(g => g.featureName === "Favored Enemy language");
assert.equal(enemies(ranger([])).length, 3);
assert.equal(enemies(ranger(["Favored Foe"])).length, 0);
assert.equal(group(ranger(["Deft Explorer"]), "Deft Explorer").count, 2);
console.log("Language catalog, dialects, restricted lists, fixed grants, class choices and source tracking passed.");
