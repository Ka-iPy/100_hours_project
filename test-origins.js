import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character } from "./models/Character.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
function build(race, raceSource, settings = {}) {
  return builder.build({ race, raceSource, classes: [{ name: "Fighter", level: 3, source: "PHB" }], ...settings });
}
const group = (char, name, category) => char.featureChoices.find(c => c.featureName === name &&
  (!category || c.source.category === category));
function select(race, book, name, option, settings = {}) {
  const choice = group(build(race, book, settings), name);
  assert.ok(choice?.availableOptions.some(o => o.name === option), race + " missing " + name + " " + option);
  return build(race, book, { ...settings, featureSelections: { [choice.id]: [option] } });
}
const traits = (char, key) => char.traitGrants.filter(t => t.key === key).map(t => t.value);
const legacy = build("Human", "PHB");
assert.equal(legacy.subrace.sourceName, "Standard");
assert.equal(legacy.abilityScores.getTotal("strength"), 11);
assert.equal(build("Human", "PHB", { subrace: "Variant" }).abilityScores.getTotal("strength"), 10);
const overrides = build("Tiefling", "PHB", { subrace: "Dispater", subraceSource: "MTF" });
assert.equal(overrides.abilityScores.getTotal("strength"), 10);
assert.equal(overrides.abilityScores.getTotal("charisma"), 12);
assert.equal(overrides.abilityScores.getTotal("intelligence"), 10);
assert.deepEqual(Object.keys(overrides.spellbooks), ["Dispater"]);
assert.deepEqual(Object.keys(build("Tiefling", "PHB", { subrace: "Variant; Winged", subraceSource: "SCAG" }).spellbooks), []);
assert.deepEqual(Object.keys(build("Tiefling", "PHB", { subrace: "Variant; Infernal Legacy", subraceSource: "SCAG" }).spellbooks), ["Tiefling"]);
const marked = build("Half-Orc", "PHB", { subrace: "Variant; Mark of Finding", subraceSource: "ERLW" });
assert.ok(!marked.proficiencies.skills.intimidation?.proficient);
assert.deepEqual(traits(build("Vampire", "PSZ", { subrace: "Ixalan", subraceSource: "PSX" }), "climb"), []);
assert.deepEqual(traits(build("Verdan", "AI"), "size"), ["S"]);
assert.deepEqual(traits(build("Verdan", "AI", { classes: [{ name: "Fighter", source: "PHB", level: 5 }] }), "size"), ["M"]);
const vizier = build("Human", "PHB", { backgrounds: [{ name: "Vizier", source: "PSA" }] });
const toolGroups = vizier.featureChoices.filter(c => c.featureName.startsWith("Tools"));
assert.equal(toolGroups.length, 2);
assert.ok(toolGroups[0].availableOptions.some(o => o.name === "smith's tools"));
assert.ok(!toolGroups[0].availableOptions.some(o => o.name === "flute"));
assert.ok(toolGroups[1].availableOptions.some(o => o.name === "flute"));
const monk = group(build("Human", "PHB", { classes: [{ name: "Monk", level: 1, source: "PHB" }] }), "Tools");
assert.ok(["smith's tools", "flute"].every(name => monk.availableOptions.some(o => o.name === name)));
const wizard = { classes: [{ name: "Wizard", source: "PHB", level: 5 }], preview: true };
for (const [race, source, expected] of [
  ["Autognome", "AAG", 13], ["Lizardfolk", "MPMM", 13], ["Locathah", "LR", 12], ["Tortle", "TTP", 17],
  ["Warforged", "ERLW", 11], ["Loxodon", "GGR", 13], ["Thri-kreen", "AAG", 13], ["Goblin", "PSZ", 11],
]) {
  const hero = build(race, source, wizard);
  hero.refreshEquipmentModifiers();
  assert.equal(hero.calculateArmorClass(), expected, race);
}
assert.equal(build("Harengon", "MPMM", wizard).calculateInitiative(), 3);
const enhancement = group(build("Simic Hybrid", "GGR", wizard), "Animal Enhancement");
assert.equal(enhancement.availableOptions.length, 3);
const first = { [enhancement.id]: ["Nimble Climber"] };
const enhanced = build("Simic Hybrid", "GGR", { ...wizard, featureSelections: first });
assert.deepEqual(traits(enhanced, "climb"), ["Walking speed"]);
const second = group(enhanced, "Animal Enhancement (level 5)");
assert.equal(second.availableOptions.length, 5);
assert.ok(!second.availableOptions.some(o => o.name === "Nimble Climber"));
const hybrid = pick => build("Simic Hybrid", "GGR", { ...wizard, featureSelections: { ...first, [second.id]: [pick] } });
assert.equal(hybrid("Carapace").calculateArmorClass(), 11);
assert.deepEqual(traits(hybrid("Underwater Adaptation"), "swim"), ["Walking speed"]);
assert.equal(build("Tiefling", "PHB").abilityScores.getTotal("intelligence"), 11);
assert.deepEqual(traits(build("Elf", "PHB", { subrace: "Drow" }), "darkvision"), [120]);
const dark = select("Custom Lineage", "TCE", "Variable Trait", "Darkvision");
assert.deepEqual(traits(dark, "darkvision"), [60]);
assert.equal(group(dark, "Skills", "race"), undefined);
const skilled = select("Custom Lineage", "TCE", "Variable Trait", "Skill Proficiency");
assert.equal(group(skilled, "Skills", "race").count, 1);
assert.deepEqual(traits(skilled, "darkvision"), []);
const kobold = select("Kobold", "MPMM", "Kobold Legacy", "Defiance");
assert.equal(group(kobold, "Skills", "race"), undefined);
assert.equal(group(kobold, "Spellcasting Ability"), undefined);
assert.ok(traits(kobold, "advantage").includes("frightened"));
assert.equal(group(select("Kobold", "MPMM", "Kobold Legacy", "Craftiness"), "Skills", "race").availableOptions.length, 5);
const gem = select("Dragonborn (Gem)", "FTD", "Gem Ancestry", "Amethyst");
assert.deepEqual(traits(gem, "resist"), ["force"]);
for (const { name: race, source } of loader.races.filter(r => r.lineage === "VRGR")) {
  const previous = build(race, source, { preview: true });
  assert.ok(group(previous, "Languages", "race"), race);
  assert.equal(group(previous, "Ability Score Improvement", "race")?.availableOptions.length, 50, race);
  const revised = build(race, source, { classes: [{ name: "Fighter", level: 3, source: "XPHB" }], preview: true });
  assert.equal(group(revised, "Ability Score Improvement", "race"), undefined);
}
for (const name of ["Rewarded", "Ruined"]) {
  const settings = { backgrounds: [{ name, source: "BMT" }] };
  const before = build("Elf", "PHB", settings);
  assert.equal(before.feats.length, 0);
  const choice = group(before, "Feat", "background");
  assert.equal(choice.availableOptions.length, 3);
  const picked = select("Elf", "PHB", "Feat", "Skilled", settings);
  assert.deepEqual(picked.feats.map(f => f.name), ["Skilled"]);
  assert.equal(group(picked, "Proficiencies").count, 3);
}
const house = build("Elf", "PHB", { backgrounds: [{ name: "House Agent", source: "ERLW" }] });
const packageChoice = group(house, "Tool training");
assert.equal(house.proficiencies.tools.length, 0);
assert.equal(packageChoice.availableOptions.length, 12);
const job = select("Elf", "PHB", "Tool training", packageChoice.availableOptions[0].name,
  { backgrounds: [{ name: "House Agent", source: "ERLW" }] });
assert.equal(job.proficiencies.tools.length, 2);
const dupe = build("Elf", "PHB", { backgrounds: [{ name: "Sailor", source: "PHB" }] });
assert.equal(group(dupe, "Replacement skills").count, 1);
const shield = build("Dwarf", "PHB", { subrace: "Mountain" });
assert.ok(shield.proficiencies.armor.includes("light"));
assert.ok(Character.fromJSON(shield.toJSON()).proficiencies.weapons.includes("battleaxe"));
console.log("Lineages, alternate ancestry grants, training substitutions and background options passed.");

// The two PHB Humans are alternative patches. Neither inherits 2024 Human traits.
const humanVariant = { ruleset: "2014", subrace: "Variant", subraceSource: "PHB" };
const variant = build("Human", "PHB", humanVariant);
const variantPicks = Object.fromEntries([
  ["Ability Score Improvement", "STR +1, DEX +1"], ["Skills", "arcana"], ["Feat", "Alert (PHB)"],
].map(([label, value]) => [group(variant, label, "subrace").id, [value]]));
const chosenHuman = build("Human", "PHB", { ...humanVariant, featureSelections: variantPicks });
assert.equal(chosenHuman.abilityScores.getTotal("strength"), 11);
assert.equal(chosenHuman.abilityScores.getTotal("constitution"), 10);
assert.ok(chosenHuman.proficiencies.skills.arcana.proficient);
assert.equal(chosenHuman.feats[0].source.sourceId, "Alert|PHB");
assert.ok(!chosenHuman.getFeature("Resourceful"));
const revisedRules = { ruleset: "2024", classes: [{ name: "Fighter", source: "XPHB", level: 1 }] };
const imported = build("Human", "PHB", { ...humanVariant, ...revisedRules });
assert.equal(group(imported, "Ability Score Improvement", "subrace"), undefined);
assert.ok(group(imported, "Feat", "subrace").availableOptions.some(o => o.name === "Alert (XPHB)"));
assert.ok(!group(imported, "Feat", "subrace").availableOptions.some(o => o.name === "Boon of Speed (XPHB)"));
const revisedHuman = build("Human", "XPHB", revisedRules);
assert.ok(revisedHuman.getFeature("Resourceful"));
assert.equal(revisedHuman.subrace, null);
for (const source of ["EFA", "LFL", "ABH", "XPHB"]) {
  const race = loader.races.find(r => r.source === source);
  assert.throws(() => build(race.name, source, { ruleset: "2014" }), { status: 400 });
}
const touched = build("Human", "XPHB", { ...revisedRules, backgrounds: [{ name: "Genie Touched", source: "FRHoF" }] });
assert.ok(touched.feats.some(f => f.name === "Magic Initiate; Wizard"));
