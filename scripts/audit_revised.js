// Exercise dependent choices in the same order as the creator, without writing files.
import assert from "node:assert/strict";

import loader from "../data/loader.js";
import { CharacterBuilder } from "../models/CharacterBuilder.js";
import { Character } from "../models/Character.js";
import { revisedPublication } from "../models/rules/Publications.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const revised = row => row.source === "XPHB";
const species = loader.races.filter(revised);
const origins = loader.backgrounds.filter(revised);
let attempts = 0;

function selectOptions(choice) {
  // Pending groups report the number still needed, excluding retained picks.
  const picks = [...(choice.selected || [])];
  const total = picks.length + choice.count;
  for (const option of choice.availableOptions) {
    if (picks.includes(option.name) && !option.repeatable) continue;
    if (option.requires && !option.requires.some(group => group.every(name => picks.includes(name)))) continue;
    picks.push(option.name);
    if (picks.length === total) break;
  }
  return picks;
}

function totals(hero) {
  return [hero.maxHitPoints, hero.calculateArmorClass(), hero.calculateSpeed(),
    hero.calculateInitiative(), hero.passivePerception, hero.abilityScores.toJSON()];
}

for (const cls of loader.classes.filter(revised)) {
  const subclasses = loader.subclasses.filter(s =>
    revised(s) && s.classSource === cls.source && s.className === cls.name);
  for (const subclass of [null, ...subclasses]) {
    for (const level of [1, 3, 5, 11, 19, 20]) {
      if (subclass && level < 3) continue;
      const input = {
        race: species[attempts % species.length].name, raceSource: "XPHB",
        backgrounds: [origins[attempts % origins.length]],
        classes: [{ name: cls.name, source: cls.source, level, subclass: subclass?.name }],
        selectedCantrips: cls.name === "Warlock" ? [{ name: "Eldritch Blast", source: "XPHB" }] : [],
        featureSelections: {},
      };
      const context = [cls.name, subclass?.name, level, input.race, input.backgrounds[0].name].join(" ");
      let preview = builder.build({ ...input, preview: true });
      for (let pass = 0; pass < 20 && preview.hasPendingSelections(); pass++) {
        const selected = { ...preview.featureSelections };
        for (const choice of preview.getPendingSelections()) selected[choice.id] = selectOptions(choice);
        input.featureSelections = selected;
        preview = builder.build({ ...input, preview: true });
      }
      assert.deepEqual(preview.getPendingSelections().map(c => c.id), [], context);
      const saved = Character.fromJSON(JSON.parse(JSON.stringify(builder.build(input))));
      assert.deepEqual(saved.featureSelections, preview.featureSelections, context);
      assert.deepEqual(totals(saved), totals(preview), context);
      attempts++;
    }
  }
}
console.log(attempts, "revised class and subclass builds matched preview after serialization");

// Check every supported origin separately, including legacy imports. These
// are draft checks so even origins with unresolved training can round-trip.
let originsChecked = 0;
for (const ruleset of ["2014", "2024"]) {
  const source = ruleset === "2014" ? "PHB" : "XPHB";
  const allowed = row => ruleset === "2024" || !revisedPublication(row);
  function checkOrigin(input) {
    const options = { ruleset, classes: [{ name: "Fighter", level: 1, source }], ...input };
    const preview = builder.build({ ...options, preview: true });
    const saved = Character.fromJSON(JSON.parse(JSON.stringify(builder.build(options))));
    const context = [ruleset, input.race, input.subrace, input.backgrounds?.[0].name].join(" ");
    assert.equal(saved.race.sourceId, input.race + "|" + input.raceSource, context);
    if (input.subrace) assert.equal(saved.subrace?.sourceId, input.subrace + "|" + input.subraceSource, context);
    assert.deepEqual(totals(saved), totals(preview), context);
    assert.deepEqual(saved.feats.map(f => f.name), preview.feats.map(f => f.name), context);
    if (input.backgrounds && ruleset === "2024" && !saved.encounter.blockedOrigins?.length) {
      assert.ok(saved.feats.length || preview.featureChoices.some(c => c.featureName === "Feat"), context);
    }
    originsChecked++;
  }
  for (const race of loader.races.filter(allowed)) {
    if (!race.traitTags?.includes("NPC Race")) checkOrigin({ race: race.name, raceSource: race.source });
  }
  for (const child of loader.subraces.filter(allowed)) {
    checkOrigin({ race: child.raceName, raceSource: child.raceSource,
      subrace: child.name || "Standard", subraceSource: child.source });
  }
  for (const background of loader.backgrounds.filter(allowed)) {
    checkOrigin({ race: "Human", raceSource: source, backgrounds: [{ name: background.name, source: background.source }] });
  }
}
console.log(originsChecked, "species, heritage and background drafts matched preview across both editions");
