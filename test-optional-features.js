import assert from "node:assert/strict";

import { featureActions } from "./models/rules/FeatureActions.js";
import { bad, build, reload, run } from "./tests/encounter.js";

const choice = (hero, name, origin) => {
  const row = hero.featureChoices.find(c => c.featureName === name && (!origin || c.source.sourceName === origin));
  assert.ok(row, name + " for " + (origin || "any source"));
  return row;
};
const offers = (hero, name, origin) => choice(hero, name, origin).availableOptions.map(o => o.name);
const featSlot = "Ability Score Improvement or feat";
const testBuild = (name, level = 4, source = "PHB", subclass, extra = {}) => {
  const selections = {};
  const create = () => build(name, level, source, { ruleset: source === "PHB" ? "2014" : "2024",
    race: "Human", raceSource: source, featureSelections: selections, ...extra }, subclass);
  const pick = (label, names, origin) => {
    selections[choice(create(), label, origin).id] = [names].flat();
    return create();
  };
  return { create, pick, selections };
};
function spend(hero, name, props = {}) {
  const action = featureActions(hero).find(a => a.name === name);
  assert.ok(action, name);
  run(hero, { type: "useFeature", index: action.index, ...props });
}

for (const source of ["PHB", "XPHB"]) {
  const { pick } = testBuild("Fighter", source === "PHB" ? 10 : 7, source, "Champion");
  const hero = pick("Fighting Style", "Defense");
  assert.ok(!offers(hero, "Additional Fighting Style").includes("Defense"));
  assert.ok(pick("Additional Fighting Style", "Archery").getFeature("Archery"));
  assert.throws(() => pick("Additional Fighting Style", "Defense"), { status: 400 });
}
{
  const { pick } = testBuild("Fighter");
  pick("Fighting Style", "Defense");
  const hero = pick(featSlot, "Fighting Initiate");
  assert.ok(!offers(hero, "Fighting Style", "Fighting Initiate").includes("Defense"));
  const trained = pick("Fighting Style", "Superior Technique", "Fighting Initiate");
  assert.equal(choice(trained, "Maneuvers").count, 1);
  const finished = reload(pick("Maneuvers", "Ambush"));
  assert.equal(finished.getFeature("Superior Technique").selectedOption.source, "TCE");
  const dice = "Superiority Dice (Superior Technique)";
  assert.equal(finished.resources[dice].detail, "d6");
  spend(finished, "Ambush");
  assert.equal(finished.resources[dice].currentUses, 0);
  bad(finished, () => spend(finished, "Ambush"));
  run(finished, { type: "shortRest" });
  assert.equal(finished.resources[dice].currentUses, 1);
}
{
  const { pick } = testBuild("Fighter", 4, "PHB", "Battle Master");
  const base = pick("Maneuvers", ["Disarming Attack","Pushing Attack","Trip Attack"]);
  assert.equal(choice(base, "Maneuvers").availableOptions.length, 16);
  const feat = pick(featSlot, "Martial Adept");
  assert.equal(choice(feat, "Maneuvers", "Martial Adept").count, 2);
  assert.ok(!offers(feat, "Maneuvers", "Martial Adept").includes("Trip Attack"));
  const hero = reload(pick("Maneuvers", ["Ambush", "Brace"], "Martial Adept"));
  const d6 = "Superiority Dice (Martial Adept)";
  spend(hero, "Trip Attack", { pool: d6 });
  assert.equal(hero.resources[d6].currentUses, 0);
  spend(hero, "Brace");
  assert.equal(hero.resources["Superiority Dice"].currentUses, 3);
  bad(hero, () => spend(hero, "Trip Attack", { pool: "Second Wind" }));
  const extended = build("Fighter", 3, "PHB", {
    classes: [{ name: "Fighter", level: 3, source: "PHB", subclass: "Battle Master", subclassSource: "PHB", variants: ["Maneuver Options"] }],
  });
  assert.equal(offers(extended, "Maneuvers").length, 23);
}
{
  const { pick } = testBuild("Wizard");
  const feat = pick(featSlot, "Eldritch Adept");
  assert.ok(!offers(feat, "Eldritch Invocations").includes("Agonizing Blast"));
  pick("Spellcasting Ability", "int");
  const hero = pick("Eldritch Invocations", "Armor of Shadows");
  assert.equal(hero.spellbooks["Armor of Shadows"].spellcastingAbility, "intelligence");
  assert.ok(hero.spellbooks["Armor of Shadows"].known[0].grant.atWill);
  const trained = pick("Eldritch Invocations", "Beguiling Influence");
  assert.equal(trained.proficiencies.skills.deception.proficient, true);
  assert.equal(trained.proficiencies.skills.persuasion.proficient, true);
  assert.throws(() => pick("Eldritch Invocations", "Agonizing Blast"), { status: 400 });
}
const points = "Sorcery Points (Metamagic Adept)";
{
  const { pick } = testBuild("Wizard");
  assert.equal(choice(pick(featSlot, "Metamagic Adept"), "Metamagic").count, 2);
  const hero = reload(pick("Metamagic", ["Quickened Spell","Subtle Spell"]));
  assert.equal(hero.resources[points].currentUses, 2);
  assert.equal(hero.resources["Sorcery Points"], undefined);
  bad(hero, () => run(hero, { type: "createSlot", level: 1 }));
  spend(hero, "Quickened Spell");
  assert.equal(hero.resources[points].currentUses, 0);
  run(hero, { type: "shortRest" });
  assert.equal(hero.resources[points].currentUses, 0);
  run(hero, { type: "longRest" });
  assert.equal(hero.resources[points].currentUses, 2);
}
{
  const { pick } = testBuild("Sorcerer");
  pick("Metamagic", ["Quickened Spell","Heightened Spell"]);
  const feat = pick(featSlot, "Metamagic Adept");
  assert.equal(offers(feat, "Metamagic", "Metamagic Adept").length, 8);
  const hero = reload(pick("Metamagic", ["Subtle Spell","Seeking Spell"], "Metamagic Adept"));
  spend(hero, "Heightened Spell");
  assert.equal(hero.resources["Sorcery Points"].currentUses, 3);
  assert.equal(hero.resources[points].currentUses, 0);
  spend(hero, "Subtle Spell");
  assert.equal(hero.resources["Sorcery Points"].currentUses, 2);
  const expanded = build("Sorcerer", 3, "PHB", {
    classes: [{ name: "Sorcerer", source: "PHB", level: 3, variants: ["Metamagic Options"] }],
  });
  assert.equal(offers(expanded, "Metamagic").length, 10);
}
for (let level = 3; level <= 20; level++) {
  const hero = build("Monk", level, "PHB", {}, "Way of the Four Elements");
  const group = choice(hero, "Elemental Disciplines");
  assert.equal(group.count, level < 6 ? 1 : level < 11 ? 3 : level < 17 ? 4 : 5);
  assert.equal(!!hero.getFeature("Elemental Attunement"), level < 6);
  assert.equal(group.availableOptions.length, level < 6 ? 7 : level < 11 ? 10 : level < 17 ? 13 : 17);
  for (const item of group.availableOptions) {
    const min = Number(item.name.match(/\((\d+)(?:th|st) Level Required/)?.[1] || 3);
    assert.ok(level >= min, item.name);
  }
}
console.log("Optional feats, Champion, additional maneuvers, metamagic payments and all discipline unlocks passed.");
