import assert from "node:assert/strict";

import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { castingOptions } from "./models/rules/SpellEngine.js";
import { add, advance, begin, die, loader, participant, reload, run } from "./tests/encounter.js";

const builder = new CharacterBuilder(loader);
for (const source of ["PHB","XPHB"]) {
  const revised = source === "XPHB";
  const build = (options = {}, name = "Wizard", asiSelections) => builder.build({
    name: "Scholar", classes: [{ name, source, level: 8, asiSelections }],
    abilityScores: { intelligence: 15, charisma: 15 }, ruleset: revised ? "2024" : "2014",
    selectedSpells: [{ name: "Fireball", source }], ...options,
  });
  const slots = build().featureChoices.filter(c => c.featureName === "Ability Score Improvement or feat");
  assert.equal(slots.length, 2);
  const includes = (c, name) => c.availableOptions.some(o => o.name === name);
  assert.ok(includes(slots[0], "Elemental Adept"));
  assert.equal(includes(slots[0], "Magic Initiate; Cleric"), revised);
  assert.ok(slots[0].availableOptions.some(o => o.source === (revised ? "FRHoF" : "TCE")));
  assert.ok(!slots[0].availableOptions.some(o => o.source === (revised ? "TCE" : "XPHB")));
  const selections = Object.fromEntries(slots.map(c => [c.id, ["Elemental Adept"]]));
  const first = build({ featureSelections: selections });
  const damage = first.featureChoices.filter(c => c.featureName === "Elemental Adept damage");
  assert.equal(damage.length, 2);
  selections[damage[0].id] = ["fire"];
  const half = build({ featureSelections: selections });
  assert.ok(!includes(half.featureChoices.find(c => c.id === damage[1].id), "fire"));
  selections[damage[1].id] = ["fire"];
  assert.throws(() => build({ featureSelections: selections }), { status: 400 });
  selections[damage[1].id] = ["lightning"];
  const mage = reload(build({ featureSelections: selections }));
  assert.deepEqual(mage.traitGrants.filter(g => g.key === "elementalAdept").map(g => g.value), ["fire","lightning"]);
  assert.equal(mage.feats.length, 2);
  const caster = castingOptions(mage, loader).find(s => s.name === "Fireball");
  assert.deepEqual(caster.requirements.elements, ["fire"]);
  const enemy = add(mage, "Ogre", 40);
  participant(mage, enemy).effects.push({ key: "Protection from Energy", choice: "fire" });
  const immune = add(mage, "Fire Elemental", 45);
  begin(mage);
  for (const minimum of [true, false]) {
    run(mage, { type: "cast", name: "Fireball", book: "Wizard", payment: 0,
      point: { x: 40, y: 0 }, materialAvailable: true, useElementMinimum: minimum }, die(1));
    const cast = mage.encounter.lastCast;
    assert.equal(cast.damageRolls[0].elementalAdept.ones, minimum ? 8 : 0);
    assert.equal(cast.outcomes.find(o => o.target === enemy).damage.amount, minimum ? 16 : 8);
    assert.equal(cast.outcomes.find(o => o.target === immune).damage.amount, 0);
    advance(mage);
    advance(mage);
    advance(mage);
  }
  const actor = { level: 4, feats: ["Actor"] };
  for (const choices of [[actor, { ...actor, level: 8 }], [actor, actor], [{ ...actor, level: 1 }],
    [{ ...actor, increases: [{ ability: "strength" }] }], [{ level: 4, increases: [{ ability: "strength", amount: 3 }] }]])
    assert.throws(() => build({}, "Wizard", choices), { status: 400 });
  const gained = build({}, "Fighter", [{ level: 6, increases: [{ ability: "dex" }] }]);
  assert.equal(gained.abilityScores.getTotal("dexterity"), 12);
  assert.ok(!gained.pendingFeatureSelections.some(c => c.source.level === 6 &&
    c.featureName === "Ability Score Improvement or feat"));
  if (revised) {
    const boon = { level: 19, feats: ["Boon of Skill"] };
    const high = { classes: [{ name: "Fighter", source, level: 19, asiSelections: [boon] }],
      backgrounds: [{ name: "Soldier", source }] };
    const skilled = build(high);
    assert.equal(Object.values(skilled.proficiencies.skills).filter(s => s.proficient).length, 18);
    const pending = skilled.featureChoices.filter(c => c.source.sourceName === "Boon of Skill");
    assert.ok(!pending.some(c => c.featureName === "Replacement skills"));
    const expertise = pending.find(c => c.featureName === "Expertise");
    assert.equal(expertise.count, 1);
    assert.equal(expertise.availableOptions.length, 18);
    const trained = build({ ...high, featureSelections: { [expertise.id]: ["perception"] } });
    assert.ok(trained.proficiencies.skills.perception.expertise);
    const initiate = build({ featureSelections: { [slots[0].id]: ["Magic Initiate; Cleric"] } });
    const next = initiate.featureChoices.find(c => c.id === slots[1].id);
    assert.equal(includes(next, "Magic Initiate; Cleric"), false);
    assert.equal(includes(next, "Magic Initiate; Wizard"), true);
    const eberron = build({ campaign: "Eberron" });
    assert.ok(includes(eberron.featureChoices.find(c => c.id === slots[0].id), "Mark of Detection"));
    const marked = build({ campaign: "Eberron", featureSelections: { [slots[0].id]: ["Mark of Detection"] } });
    assert.equal(includes(marked.featureChoices.find(c => c.id === slots[1].id), "Mark of Healing"), false);
  }
}
console.log("Both editions passed repeatable feat limits, supplemental feats, ASI validation and elemental damage.");
