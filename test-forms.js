import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character, Equipment } from "./models/Character.js";
import { creatures } from "./models/rules/Creatures.js";
import { formOptions, knownForms } from "./models/rules/Forms.js";
import { act, inspect, refresh } from "./models/rules/RulesEngine.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (level, source = "XPHB", moon = false, featureSelections = {}) => builder.build({
  race: "Dwarf", raceSource: source, classes: [{ name: "Druid", level, source,
    subclass: moon ? "Circle of the Moon" : null, subclassSource: source }],
  abilityScores: { wisdom: 18 }, featureSelections,
});
const run = (char, type, params) => act(char, { type, ...params }, loader);
const change = (char, form, gear) => run(char, "start", { name: "Wild Shape", form, gear });
function reload(c) {
  const copy = Character.fromJSON(JSON.parse(JSON.stringify(c)));
  refresh(copy, loader);
  return copy;
}
for (const revised of [true, false]) {
  const list = creatures(revised);
  assert.equal(list.length, revised ? 85 : 90);
  assert.ok(!list.some(m => /Swarm/.test(m.name)));
  for (const m of list) {
    assert.ok(Number.isFinite(m.rating));
    for (const a of m.actions.filter(a => a.hit != null)) {
      assert.ok(a.damage.length || a.conditions.includes("restrained"), m.name + " " + a.name);
      for (const { expression, fixed } of a.damage) if (!fixed) assert.match(expression, /^\d+d\d+([+-]\d+)?$/);
    }
  }
  const wolf = list.find(m => m.name === "Wolf");
  const bite = wolf.actions.find(a => a.name === "Bite");
  assert.equal(bite.hit, 4);
  assert.equal(bite.save?.dc, revised ? undefined : 11);
  assert.equal(bite.maxSize, revised ? "M" : undefined);
  assert.deepEqual(bite.conditions, ["prone"]);
}
for (const [level, maximum, cr] of [[2,4,0.25],[3,4,0.25],[4,6,0.5],[7,6,0.5],[8,8,1]]) {
  const c = build(level);
  const roster = formOptions(c);
  const choice = c.featureChoices.find(g => g.featureName === knownForms);
  assert.equal(choice.count, maximum);
  assert.equal(roster.maximum, maximum);
  assert.equal(roster.limit, cr);
  assert.equal(roster.options.some(o => o.name === "Pteranodon"), level >= 8);
  const names = choice.availableOptions.slice(0, maximum).map(o => o.name);
  const selected = reload(build(level, "XPHB", false, { [choice.id]: names }));
  assert.deepEqual(formOptions(selected).known, names);
  const next = choice.availableOptions[maximum].name;
  assert.throws(() => run(selected, "learnForm", { name: next, replace: names[0] }), /long rest/);
  run(selected, "longRest");
  run(selected, "learnForm", { name: next, replace: names[0] });
  assert.ok(selected.featureSelections[choice.id].includes(next));
  assert.throws(() => run(selected, "learnForm", { name: names[0], replace: next }), /long rest/);
}
{
  const d = build(3, "XPHB", true);
  const ring = new Equipment({ item: loader.getItem("Ring of Protection", "DMG"), attuned: true, equipped: true });
  d.equipment.push(ring);
  run(d, "learnForm", { name: "Wolf" });
  assert.throws(() => change(d, "Wolf", [{ index: 500, mode: "wear" }]), /equipment/);
  assert.equal(d.resources["Wild Shape"].currentUses, 2);
  change(d, "Wolf", [{ index: d.equipment.length - 1, mode: "wear" }, { index: 0, mode: "drop" }]);
  const saved = reload(d);
  assert.equal(saved.encounter.effects.find(e => e.form).remaining, 900);
  assert.equal(saved.calculateArmorClass(), 18);
  assert.equal(saved.tempHitPoints, 9);
  run(saved, "context", { fields: { roll: "attack", adjacentAlly: true } });
  assert.equal(inspect(saved, loader).rollMode, "Advantage");
  run(saved, "context", { fields: { damage: "poison" } });
  assert.equal(inspect(saved, loader).resist, false);
  run(saved, "end", { name: "Wild Shape" });
  assert.equal(inspect(saved, loader).resist, true);
  assert.equal(saved.encounter.ground.length, 1);
  run(saved, "pickUp", { index: 0 });
  assert.equal(saved.encounter.ground.length, 0);
  assert.equal(saved.equipment.at(-1).equipped, false);
  assert.throws(() => run(saved, "pickUp", { index: 0 }), { status: 400 });
}
{
  const c = build(10, "PHB", true);
  assert.equal(formOptions(c).maximum, null);
  assert.throws(() => change(c, "Red Dragon"), { status: 400 });
  change(c, "Air Elemental");
  assert.equal(c.resources["Wild Shape"].currentUses, 0);
  assert.equal(c.encounter.effects[0].form.type, "elemental");
  run(c, "end", { name: "Wild Shape" });
  assert.equal(c.encounter.effects.length, 0);
}
console.log("Both bestiaries, known forms, equipment, Pack Tactics and elemental forms passed");
