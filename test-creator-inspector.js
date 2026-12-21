import assert from "node:assert/strict";

import { getClassFeatures } from "./controllers/apiController.js";
import loader from "./data/loader.js";
import { featRequirements } from "./public/js/creator_features.js";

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
console.log("Creator inspector resolved features for", catalog.length, "class and subclass printings.");
