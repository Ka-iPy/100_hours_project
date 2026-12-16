import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { Character } from "./models/Character.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { describeRule, ruleIndex } from "./models/rules/CatalogEngine.js";
import { act } from "./models/rules/RulesEngine.js";
import { materialize } from "./utils/item_variants.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const char = builder.build({ race: "Dwarf", classes: [{ name: "Fighter", source: "PHB", level: 1 }] });
const index = [...ruleIndex(loader).values()].filter(r => r.row.collection === "magicVariants" && r.parent === r.entity);
assert.equal(index.length, loader.magicVariants.length);
let count = 0;
for (const record of index) {
  const detail = describeRule(record, char, loader);
  assert.ok(detail.inventory.bases.length, record.title);
  for (const { base, name } of loader.variantIndex.variants.get(record.entity)) {
    const item = materialize(record.entity, base);
    assert.equal(item.name, name);
    assert.equal(item.source, record.entity.source);
    assert.equal(item.baseItem, base.name + "|" + base.source);
    assert.equal(item.variant, record.entity.name);
    assert.ok(item.value == null || Number.isFinite(item.value));
    assert.ok(item.weight == null || Number.isFinite(item.weight));
    assert.ok(!JSON.stringify(item.entries || []).includes("{="), item.name);
    count++;
  }
}
const shield = index.find(r => r.row.name === "+1 Shield" && r.row.source === "XDMG");
const before = char.equipment.length;
const add = base => act(char, { type: "addItem", id: shield.id, base }, loader);
assert.throws(() => add("Shield|PHB"), { status: 400 });
assert.throws(() => add("Backpack|XPHB"), { status: 400 });
assert.throws(() => add(), { status: 400 });
assert.equal(char.equipment.length, before);
add("Shield|XPHB");
const item = Character.fromJSON(char.toJSON()).equipment.at(-1).item;
assert.equal(item.name, "+1 Shield");
assert.equal(item.source, "XDMG");
assert.equal(item.bonusAc, "+1");
assert.equal(item.value, undefined);
assert.equal(loader.getItem("+1 Shield", "XDMG").bonusAc, "+1");
assert.equal(loader.getItem("Shield", "XPHB").bonusAc, undefined);
console.log(index.length, "magic templates and", count, "compatible combinations passed.");
