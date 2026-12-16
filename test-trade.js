import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character } from "./models/Character.js";
import { act } from "./models/rules/RulesEngine.js";
import { ruleIndex } from "./models/rules/CatalogEngine.js";
import { exchangeable, priced, purseValue } from "./models/rules/Trade.js";
import { toolCheck, toolProfile } from "./models/rules/ToolChecks.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (name, level, source = "XPHB", subclass, extra = {}) => builder.build({
  race: "Dwarf", raceSource: source, classes: [{ name, source, level, subclass, subclassSource: source }], ...extra,
});
const run = (char, type, args = {}) => act(char, { type, ...args }, loader);
const reload = char => Character.fromJSON(JSON.parse(JSON.stringify(char)));
const invalid = fn => assert.throws(fn, { status: 400 });
const hero = build("Bard", 5, "XPHB", "College of Lore", { abilityScores: { charisma: 16 } });
hero.equipment = [];
let purchases = 0, exchanges = 0, tasks = 0;
for (const { row, id, entity: item, parent } of ruleIndex(loader).values()) {
  if (row.collection !== "items" || item !== parent || !priced(item)) continue;
  hero.currency = { cp: 3, sp: 1, ep: 2, gp: 1, pp: Math.ceil(item.value * 2 / 1000) };
  const balance = purseValue(hero.currency);
  run(hero, "addItem", { id, buy: true, quantity: 2 });
  assert.equal(purseValue(hero.currency), balance - 2 * item.value, item.name);
  const separate = item.reqAttune || item.charges || item.attachedSpells || item.containerCapacity || item.name === "Portable Hole";
  assert.deepEqual(hero.equipment.map(e => e.quantity), separate ? [1, 1] : [2], item.name);
  assert.ok(hero.equipment.every(e => e.item.name === item.name));
  purchases++;
  if (exchangeable(item)) {
    run(hero, "sell", { index: 0, quantity: 1 });
    assert.equal(hero.equipment[0].quantity, 1);
    run(hero, "sell", { index: 0, quantity: 1 });
    assert.equal(hero.equipment.length, 0);
    assert.equal(purseValue(hero.currency), balance);
    exchanges++;
  } else {
    invalid(() => run(hero, "sell", { index: 0, quantity: 1 }));
  }
  const profile = toolProfile(item);
  if (profile) {
    const saved = reload(hero);
    for (const [task, data] of profile.tasks.entries()) {
      run(saved, "toolCheck", { index: 0, task });
      assert.equal(saved.encounter.lastTest.target, data.dc);
      assert.ok(data.label && data.dc > 0);
      tasks++;
    }
  }
  hero.equipment = [];
}
const flute = [...ruleIndex(loader).values()].find(r => r.entity.name === "Flute" && r.entity.source === "XPHB" && r.row.collection === "items");
hero.currency = { gp: 0 };
invalid(() => run(hero, "addItem", { id: flute.id, buy: true }));
assert.equal(hero.equipment.length, 0);
run(hero, "addItem", { id: flute.id });
hero.proficiencies.addToolProficiency("flute");
hero.proficiencies.addSkillProficiency("performance", "expertise");
const task = { index: 0, task: 1, skill: "performance" };
const result = toolCheck(hero, task, () => 6);
assert.equal(result.mode, "Advantage");
assert.equal(result.base, 9);
assert.equal(result.success, true);
assert.equal(hero.encounter.skill, "none");
invalid(() => run(hero, "toolCheck", { ...task, task: 99 }));
assert.ok(exchanges >= 318 && tasks >= 37);
console.log({ purchases, exchanges, tasks });
