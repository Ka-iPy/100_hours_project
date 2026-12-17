import assert from "node:assert/strict";
import { existsSync } from "node:fs";

import loader from "./data/loader.js";
import { Character, Equipment } from "./models/Character.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { ruleIndex } from "./models/rules/CatalogEngine.js";
import { coverage } from "./models/rules/Coverage.js";
import { evaluate } from "./models/rules/ModifierEngine.js";
import { pins } from "./models/rules/ReviewedRules.js";
import { clauseDecision, definitions, ruleEvidence } from "./models/rules/RuleEvidence.js";

await loader.loadAll();
const index = ruleIndex(loader);
const builder = new CharacterBuilder(loader);
const reload = hero => Character.fromJSON(JSON.parse(JSON.stringify(hero)));
assert.equal(new Set(pins.map(p => p[0])).size, pins.length);
const reviewed = new Set();
let complete = 0;
for (const [id, digest, key] of pins) {
  const record = index.get(id);
  assert.ok(record, "Review missing rule " + id);
  const { row, entity } = record;
  const proof = row.evidence;
  assert.equal(proof.key, key);
  assert.equal(proof.digest, digest, "Review revised text for " + record.title);
  assert.ok(existsSync(proof.handler), proof.handler);
  assert.ok(existsSync(proof.test), proof.test);
  assert.equal(row.status === "automated", !!proof.complete);
  assert.equal(ruleEvidence(id, { ...entity, entries: ["Changed"] }).status, "changed");
  assert.equal(ruleEvidence("unknown", entity), undefined);
  assert.equal(proof.status, proof.complete ? "verified" : "partial");
  if (proof.complete) complete++;
  if (key === "slots") {
    assert.equal(clauseDecision(row, "casterProgression", "structured"), "partial");
    assert.equal(clauseDecision(row, "entries/0", "text"), "review");
  }
  reviewed.add(key);
}
assert.deepEqual(reviewed, new Set(Object.keys(definitions)));
assert.equal(complete, [...index.values()].filter(r => r.row.status === "automated").length);
assert.notEqual(coverage({ name: "Tough", source: "PHB", entries: ["No HP bonus"] }, "feats")[0], "automated");

for (const source of ["PHB","XPHB"]) {
  const build = (level, options) => builder.build({
    classes: [{ name: "Barbarian", source, level }], abilityScores: { strength: 18, constitution: 14 },
    wearArmor: false, ...options,
  });
  for (const level of [1, 4, 5, 20]) {
    const base = build(level);
    const hero = reload(build(level, { feats: [{ name: "Tough", source }] }));
    assert.equal(hero.maxHitPoints, base.maxHitPoints + 2 * level);
    assert.ok(hero.traitGrants.some(t => t.key === "hp" && t.value === 2 * level && t.source.sourceId === "Tough|" + source));
    const speed = hero.speed.baseValue;
    assert.equal(hero.calculateSpeed(), speed + (level >= 5 ? 10 : 0));
    hero.equipment = [new Equipment({ item: loader.getItem("Plate Armor", source), equipped: true })];
    assert.ok(hero.equipment[0].item.ac);
    hero.refreshEquipmentModifiers();
    assert.equal(hero.calculateSpeed(), speed);
    hero.equipment[0].equipped = false;
    hero.refreshEquipmentModifiers();
    assert.equal(hero.calculateSpeed(), speed + (level >= 5 ? 10 : 0));
  }
  const feat = { feats: [{ name: "Skilled", source }] };
  const trained = build(1, feat).featureChoices.find(c => c.source.sourceName === "Skilled");
  assert.equal(trained.count, 3);
  const choices = ["acrobatics", "arcana", "thieves' tools"];
  const hero = reload(build(1, { ...feat, featureSelections: { [trained.id]: choices } }));
  assert.ok(hero.proficiencies.tools.includes("thieves' tools"));
  for (const skill of choices.slice(0, 2)) assert.equal(hero.proficiencies.skills[skill].proficient, true);
}
for (const { row, parent } of index.values()) {
  const key = row.evidence?.key;
  if (!["brave","dwarvenToughness"].includes(key)) continue;
  const options = row.collection === "subraces"
    ? { race: parent.raceName, raceSource: parent.raceSource, subrace: parent.name, subraceSource: parent.source }
    : { race: parent.name, raceSource: parent.source };
  for (const level of [1, 8, 20]) {
    const source = ["XPHB","LFL"].includes(row.source) ? "XPHB" : "PHB";
    const hero = reload(builder.build({ ...options, classes: [{ name: "Fighter", source, level }] }));
    if (key === "brave") {
      const bonus = (roll, against) => {
        Object.assign(hero.encounter, { roll, against });
        return evaluate(hero).rows.some(r => r.active && r.source.sourceId === hero.race.sourceId && r.value === "fear" && r.kind === "advantage");
      };
      assert.ok(bonus("save", "frightened"), row.parent);
      assert.equal(bonus("check", "frightened"), false);
      assert.equal(bonus("save", "poisoned"), false);
    } else {
      const perLevel = hero.abilityScores.getModifier("constitution") + 6;
      assert.equal(hero.maxHitPoints, 4 + level * (perLevel + 1));
    }
  }
}
console.log(pins.length + " reviewed records match their digest, handlers and tests. " + complete + " complete grants.");
