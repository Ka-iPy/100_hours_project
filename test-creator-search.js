import assert from "node:assert/strict";

import controller from "./controllers/characterController.js";
import loader from "./data/loader.js";
import {
  backgroundSummary, backgroundText, filterOptions, filterSection, normalize, searchTerms, settingRequirements,
} from "./public/js/creator_search.js";

assert.equal(searchTerms("  —  ").active, false);
assert.ok(searchTerms("fox's CAFE").matches(normalize("Café · Fox’s")));
assert.ok(!searchTerms("str +2").matches(normalize("STR +1")));

const names = ["", "Perception", "Stealth", "History"];
const select = value => ({
  value, options: names.map(name => ({ selected: value === name, hidden: false })),
});
const row = {
  heading: "rogue expertise", group: {}, selects: [select("Perception"), select("")],
  options: names.map(name => normalize("rogue expertise " + name)),
};
assert.deepEqual(filterOptions(row, searchTerms("STEALTH expertise")), [2]);
assert.deepEqual(row.selects[0].options.map(o => o.hidden), [false, false, false, true]);
assert.deepEqual(row.selects[1].options.map(o => o.hidden), [false, true, false, true]);
filterOptions(row, searchTerms("history stealth"));
assert.equal(row.group.hidden, true, "all words must match the same option");
filterOptions(row, searchTerms("ROGUE"));
assert.equal(row.group.hidden, false);
assert.ok(row.selects.every(s => s.options.every(o => !o.hidden)));
filterOptions(row, searchTerms("history"));
filterOptions(row, searchTerms(""));
assert.deepEqual(row.selects.map(s => s.value), ["Perception", ""]);
assert.ok(row.selects.every(s => s.options.every(o => !o.hidden)));

for (const open of [false, true]) {
  const section = { open, dataset: {} };
  filterSection(section, true, false);
  assert.equal(section.hidden, true);
  filterSection(section, true, true);
  assert.ok(section.open && !section.hidden);
  filterSection(section, false, true);
  assert.equal(section.open, open);
}

await loader.loadAll();
const feats = loader.getFeats();
const soldier = loader.getBackground("Soldier", "PHB");
const gate = loader.getBackground("Gate Warden", "SatO");
const house = loader.getBackground("House Cannith Heir", "EFA");
assert.equal(settingRequirements(soldier, [], feats).size, 0);
assert.deepEqual([...settingRequirements(gate, [], feats).keys()], ["Planescape"]);
assert.deepEqual([...settingRequirements(house, [], feats).get("Eberron")], ["Mark of Making"]);
const squire = loader.getFeat("Squire of Solamnia", "DSotDQ");
assert.deepEqual([...settingRequirements(soldier, [squire], feats).keys()], ["Dragonlance"]);
assert.equal(settingRequirements({ feats: [...house.feats, ...gate.feats] }, [], feats).size, 0);
assert.ok(searchTerms("athletics phb").matches(backgroundText(soldier, "5e", feats)));
assert.ok(searchTerms("mark of making Eberron").matches(backgroundText(house, "5.5e", feats)));
assert.equal(backgroundSummary(soldier, feats), "Athletics, Intimidation · Military Rank");
assert.match(backgroundSummary(house, feats), /Mark of Making/);
for (const background of loader.getBackgrounds()) {
  assert.ok(backgroundSummary(background, feats), background.name);
}

async function preview(body, expectedStatus = 200) {
  let result;
  let status = 200;
  await controller.previewCharacter({ body, session: { user: { id: "test" } } }, {
    status(code) { status = code; return this; },
    json(response) { result = response; },
  });
  assert.equal(status, expectedStatus);
  return result;
}
const fighter = {
  name: "Test", race: "Human", raceSource: "PHB", className: "Fighter", classSource: "PHB",
  level: 20, background: "Soldier", backgroundSource: "PHB", ruleset: "2014",
};
for (const race of loader.getRaces().filter(row => row.traitTags?.includes("NPC Race"))) {
  await preview({ ...fighter, race: race.name, raceSource: race.source }, 400);
}
await preview({ ...fighter, race: "Goblin", raceSource: "VGM" });
await preview({ ...fighter, race: "Aasimar", raceSource: "DMG" });
const highLevel = await preview(fighter);
assert.equal(highLevel.choices.filter(c => c.availableOptions.some(o => o.name === "Tough")).length, 7);
assert.ok(highLevel.locked.some(f => f.name === "Adept of the Black Robes" && f.reason));
assert.ok(highLevel.grantedFeatures.some(f => f.name === "Second Wind" && f.book === "PHB" && f.description));
const heir = {
  ...fighter, ruleset: "2024", race: "Dwarf", raceSource: "XPHB", classSource: "XPHB",
  level: 1, background: house.name, backgroundSource: house.source,
};
assert.deepEqual((await preview(heir)).heldFeats, [{ name: "Mark of Making", source: "EFA" }]);
const enabled = await preview({ ...heir, campaign: "Eberron" });
assert.deepEqual(enabled.heldFeats, []);
assert.ok(enabled.feats.includes("Mark of Making"));
console.log("Creator search, partial picks, gated backgrounds and feature previews passed.");
