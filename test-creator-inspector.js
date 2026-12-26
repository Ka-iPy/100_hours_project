import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import { getClassFeatures } from "./controllers/apiController.js";
import controller from "./controllers/characterController.js";
import loader from "./data/loader.js";
import { abilityLabels, ancestryGrants, featRequirements } from "./public/js/creator_features.js";
import * as creatorSearch from "./public/js/creator_search.js";
import { formatEntries } from "./utils/featureSelectability.js";
import { Parser, Tags } from "./utils/parser.js";

await loader.loadAll();

function inspect({ name, source, className, classSource }, variant) {
  return getClassFeatures({ query: { name, source, className, classSource, variant } }, {
    json: result => result,
    status: status => ({ json: () => status }),
  });
}

const catalog = [...loader.getClasses(), ...loader.getSubclasses()];
for (const entry of catalog) {
  const features = inspect(entry);
  const label = [entry.className, entry.classSource, entry.name, entry.source].join(" ");
  assert.ok(Array.isArray(features) && features.length, label);
  for (const feature of features) {
    assert.ok(feature.name && feature.source && feature.description.trim(), label);
    assert.ok(feature.level >= 1 && feature.level <= 20, label);
    assert.ok(!feature.description.includes("{@"), label);
  }
}

const zealot = { name: "Path of the Zealot", source: "XGE", className: "Barbarian", classSource: "PHB" };
const features = inspect(zealot);
assert.deepEqual(features.filter(f => f.level === 3).map(f => f.name),
  ["Path of the Zealot", "Divine Fury", "Warrior of the Gods"]);
assert.ok(features.some(f => f.name === "Fanatical Focus" && f.level === 6));
assert.doesNotMatch(features[0].description, /Divine Fury/);
assert.equal(inspect({ ...zealot, className: "Wizard" }), 404);
const squire = loader.getFeats().find(feat => feat.name === "Squire of Solamnia");
assert.match(featRequirements(squire.prerequisite), /Fighter level 1.*Paladin level 1.*Knight of Solamnia background/);
const ranger = { name: "Ranger", source: "PHB" };
assert.ok(inspect(ranger).some(f => f.name === "Favored Enemy"));
assert.ok(inspect(ranger, "Favored Foe").some(f => f.name === "Favored Foe"));
assert.ok(inspect({ name: "Wizard", source: "PHB" }).some(f =>
  f.description.includes("Spell save DC = 8 + proficiency bonus + INT modifier") &&
  f.description.includes("Spell attack modifier = proficiency bonus + INT modifier")));
assert.match(formatEntries({ rows: [["A", "B"]], footnotes: ["* Exception"] }), /A \| B\n\* Exception/);
console.log("Creator inspector resolved features for", catalog.length, "class and subclass printings.");

// Exercise the actual inspector against the serialized wizard catalog, including
// derived lineage grants. Class feature requests are covered separately above.
const wizard = await controller.getCreatorCatalog({ query: {}, acceptsEncodings: () => false }, {
  type() { return this; }, vary() {}, send(script) { return runInNewContext(script + "\nwizardData"); },
});
const template = readFileSync("views/characterCreator.ejs", "utf8");
const panel = { append() {} };
const context = {
  window: { Tags }, Parser, Tags, creatorSearch, abilityLabels, ancestryGrants, featRequirements, formatEntries,
  document: { getElementById: () => panel, createElement: () => ({}) },
  detailsButton: {}, revisedMode: () => false, updateStepHints() {}, showReferences() {}, showClassFeatures() {},
};
runInNewContext(template.slice(template.indexOf("const heritageName ="), template.indexOf("const heritageKey =")) +
  template.slice(template.indexOf("function cleanTags("), template.indexOf("// Feat Cards Renderer")), context);
function render(row, type) {
  context.selectedRaceObj = type === "Subrace" && wizard.rawRaces.find(r => r.name === row.raceName && r.source === row.raceSource);
  context.inspectEntity(row, type, { level: 1 });
  return panel.innerHTML.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
}
const sources = new Set();
for (const [type, rows] of Object.entries({
  Race: wizard.rawRaces, Subrace: wizard.rawSubraces, Background: wizard.rawBackgrounds,
  Feat: wizard.allFeats, Option: wizard.creationOptions, Class: wizard.rawClasses, Subclass: wizard.rawSubclasses,
})) {
  for (const row of rows) {
    sources.add(row.source);
    const text = render(row, type);
    assert.doesNotMatch(text, /\[object Object\]|\{@|\bundefined\b|MAX \+|No description available/, `${row.name} ${row.source}`);
    if (row.ability) assert.match(text, /Ability Score Increases/);
  }
}
const race = source => wizard.rawRaces.find(r => r.name === "Aarakocra" && r.source === source);
assert.match(render(race("MPMM"), "Race"), /Fly: 30 ft \(matches walking speed\).*\+2 and \+1 to different scores or \+1 to 3 different scores/);
assert.match(render(race("EEPC"), "Race"), /Fly: 50 ft.*DEX \+2 WIS \+1/);
const heritage = name => render(wizard.rawSubraces.find(r => r.name === name), "Subrace");
assert.match(heritage("Hill"), /CON \+2 WIS \+1/);
assert.match(heritage("Dispater"), /DEX \+1 CHA \+2/);
assert.doesNotMatch(heritage("Dispater"), /INT \+1/);
assert.match(heritage("Variant; Winged"), /\+2 to DEX or CHA/);
assert.match(render(wizard.rawSubraces.find(r => r.name === "Ixalan" && r.raceName === "Goblin"), "Subrace"), /Walk: 25 ft Climb: 25 ft/);
assert.doesNotMatch(render(wizard.rawSubraces.find(r => r.name === "Ixalan" && r.raceName === "Vampire"), "Subrace"), /Climb: 25 ft/);
assert.match(render(wizard.rawBackgrounds.find(r => r.name === "Custom Background"), "Background"), /Any 2 tools/);
assert.match(render(wizard.rawBackgrounds.find(r => r.name === "Carouser"), "Background"), /Any 1 gaming set/);
assert.match(render(loader.getBackground("Cloistered Scholar", "SCAG"), "Background"), /History, Choose 1 from Arcana, Nature, Religion/);
assert.match(render(loader.getBackground("Acolyte", "XPHB"), "Background"), /INT, WIS, CHA/);
assert.match(render(wizard.allFeats.find(f => f.name === "Boon of Combat Prowess"), "Feat"), /Maximum score: 30/);
assert.match(render(wizard.allFeats.find(f => f.name === "Drow High Magic"), "Feat"), /drow elf/i);
context.revisedMode = () => true;
assert.doesNotMatch(heritage("Hill"), /Ability Score Increases/);
assert.doesNotMatch(render(race("MPMM"), "Race"), /Ability Score Increases/);
console.log("Creator inspector rendered selections from", sources.size, "sources.");
