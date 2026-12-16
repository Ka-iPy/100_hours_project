import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { Character } from "./models/Character.js";
import { Equipment } from "./models/Character.js";
import { SourceReference } from "./models/TracedModifier.js";
import { containerActions, containerSummary } from "./models/rules/Containers.js";

await loader.loadAll();

function makeChar(str = 10) {
  const c = new Character();
  c.name = "Container Test";
  c.abilityScores.setBase("strength", str);
  c.recalculateDerivedStats();
  return c;
}

function addItem(char, name, source, quantity = 1, extra = {}) {
  const item = loader.getItem(name, source);
  assert.ok(item, `missing item ${name}|${source}`);
  const entry = new Equipment({
    item,
    quantity,
    source: SourceReference.item(item.name, item.source),
    ...extra,
  });
  char.equipment.push(entry);
  return char.equipment.length - 1;
}

function run(char, action) {
  return containerActions(char, action, loader);
}

function weightSummary(char) {
  return containerSummary(char).encumbrance;
}

{
  const char = makeChar(10); // 150 lb
  const bagIdx = addItem(char, "Bag of Holding", "DMG", 1);
  const chainIdx = addItem(char, "Chain Mail", "PHB", 1); // 55 lb
  const before = weightSummary(char).carriedWeight;
  const out = run(char, { type: "store", index: chainIdx, containerIndex: bagIdx });
  assert.equal(out.stored.quantity, 1);
  const after = weightSummary(char).carriedWeight;
  assert.equal(after, before - 55);
  const summary = containerSummary(char);
  assert.equal(summary.containers.length, 1);
  assert.equal(summary.containers[0].sections[0].contents[0].name, "Chain Mail");
  assert.equal(summary.containers[0].weightlessContents, true);
}

{
  const char = makeChar(10);
  const sackIdx = addItem(char, "Sack", "PHB", 1); // 30 lb cap, 0.5 lb self
  addItem(char, "Chain Mail", "PHB", 1); // 55 lb
  assert.throws(
    () => run(char, { type: "store", index: 1, containerIndex: sackIdx }),
    /weight limit|exceed/i,
  );
}

{
  const char = makeChar(10);
  const bagIdx = addItem(char, "Backpack", "PHB", 1);
  addItem(char, "Bedroll", "PHB", 1);
  run(char, { type: "store", index: 1, containerIndex: bagIdx });
  const summary = containerSummary(char);
  const cid = summary.containers[0].id;
  const out = run(char, { type: "retrieve", containerId: cid, section: 0, contentIndex: 0, quantity: 1 });
  assert.equal(out.retrieved.item.name, "Bedroll");
  assert.equal(containerSummary(char).containers[0].sections[0].contents.length, 0);
  assert.ok(char.equipment.some(e => e.item.name === "Bedroll" && e.quantity === 1));
}

{
  const char = makeChar(10);
  const bag1 = addItem(char, "Bag of Holding", "DMG", 1);
  const bag2 = addItem(char, "Sack", "PHB", 1);
  run(char, { type: "store", index: bag2, containerIndex: bag1 });
  const summary = containerSummary(char);
  const innerId = summary.containers[0].sections[0].contents[0].id;
  assert.ok(innerId);
  assert.throws(
    () => run(char, { type: "store", index: bag1, containerId: innerId }),
    /cycle|itself/i,
  );
}

{
  const char = makeChar(10);
  char.currency = { cp: 0, sp: 0, ep: 0, gp: 100, pp: 0 };
  const pouchIdx = addItem(char, "Pouch", "PHB", 1); // 6 lb cap
  run(char, { type: "storeCoins", containerIndex: pouchIdx, coins: { gp: 100 } }); // 2 lb
  assert.equal(char.currency.gp, 0);
  const summary = containerSummary(char);
  assert.equal(summary.containers[0].coins.gp, 100);
  assert.equal(summary.encumbrance.carriedWeight, 3); // pouch 1 + coins 2
  run(char, { type: "retrieveCoins", containerIndex: pouchIdx, coins: { gp: 50 } });
  assert.equal(char.currency.gp, 50);
  assert.equal(containerSummary(char).containers[0].coins.gp, 50);
}

{
  const char = makeChar(10); // 150 lb cap
  const bagIdx = addItem(char, "Bag of Holding", "DMG", 1); // 15 lb
  // Fill beyond carrier by using weightless bag
  for (let i = 0; i < 4; i++) addItem(char, "Chain Mail", "PHB", 1); // 55 each
  // move 3 into bag: carrier should drop
  run(char, { type: "store", index: 1, containerIndex: bagIdx });
  run(char, { type: "store", index: 1, containerIndex: bagIdx });
  run(char, { type: "store", index: 1, containerIndex: bagIdx });
  const enc = weightSummary(char);
  assert.equal(enc.carriedWeight, 15 + 55); // bag + 1 remaining chain mail
  assert.equal(enc.overCapacity, false);
  // Pull one more chain mail onto the carrier directly (already heavy) then retrieving from bag should overflow.
  // Current carried: 70. Retrieve one stored (55) => 125 ok, retrieve second would be 180.
  const cid = containerSummary(char).containers[0].id;
  run(char, { type: "retrieve", containerId: cid, section: 0, contentIndex: 0, quantity: 1 });
  assert.equal(weightSummary(char).carriedWeight, 125);
  assert.throws(
    () => run(char, { type: "retrieve", containerId: cid, section: 0, contentIndex: 0, quantity: 1 }),
    /carry capacity exceeded|capacity/i,
  );
}

{
  const char = makeChar(10);
  const idx = addItem(char, "Backpack", "PHB", 1);
  // add unknown weight item
  char.equipment.push(new Equipment({ item: { name: "Mystery Rock", source: "TEST" }, quantity: 1, source: SourceReference.item("Mystery Rock", "TEST") }));
  assert.throws(
    () => run(char, { type: "store", index: char.equipment.length - 1, containerIndex: idx }),
    /unknown weight|cannot verify/i,
  );
}

{
  const char = makeChar(10);
  const bagIdx = addItem(char, "Bag of Holding", "DMG", 1);
  addItem(char, "Potion of Healing", "DMG", 2, { charges: 1 });
  run(char, { type: "store", index: 1, containerIndex: bagIdx, quantity: 1 });
  const cid = containerSummary(char).containers[0].id;
  const stored = containerSummary(char).containers[0].sections[0].contents[0];
  assert.equal(stored.quantity, 1);
  assert.equal(stored.name, "Potion of Healing");
  // original stack preserved with quantity 1
  const potion = char.equipment.find(e => e.item.name === "Potion of Healing");
  assert.ok(potion);
  assert.equal(potion.quantity, 1);
  // retrieve preserves charges by moving the stored entry
  run(char, { type: "retrieve", containerId: cid, section: 0, contentIndex: 0, quantity: 1 });
  const potions = char.equipment.filter(e => e.item.name === "Potion of Healing");
  assert.ok(potions.some(e => e.quantity === 1));
}

{
  const char = makeChar(10);
  const bagIdx = addItem(char, "Bag of Holding", "DMG", 1);
  addItem(char, "Arrow", "PHB", 20);
  run(char, { type: "store", index: 1, containerIndex: bagIdx, quantity: 7 });
  assert.equal(char.equipment.find(e => e.item.name === "Arrow").quantity, 13);
  const cid = containerSummary(char).containers[0].id;
  assert.equal(containerSummary(char).containers[0].sections[0].contents[0].quantity, 7);
  // summary is serializable
  const snap = JSON.parse(JSON.stringify(containerSummary(char)));
  assert.equal(snap.containers[0].sections[0].contents[0].quantity, 7);
}

{
  const char = makeChar(10);
  char.currency = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
  const bagIdx = addItem(char, "Heward's Handy Haversack", "DMG", 1);
  // 120 lb total is fine across 3 sections; but section 1 is limited to 20 lb.
  addItem(char, "Chain Mail", "PHB", 1); // 55
  assert.throws(
    () => run(char, { type: "store", index: 1, containerIndex: bagIdx, section: 0 }),
    /weight limit|exceed/i,
  );
}

{
  const char = makeChar(10);
  const bagIdx = addItem(char, "Portable Hole", "DMG", 1);
  addItem(char, "Chain Mail", "PHB", 1);
  // Portable hole has no structured limits in source data; we treat as weightless extradimensional.
  run(char, { type: "store", index: 1, containerIndex: bagIdx });
  const summary = containerSummary(char);
  assert.equal(summary.containers[0].name, "Portable Hole");
  assert.equal(summary.containers[0].weightlessContents, true);
}

{
  let char = makeChar(16);
  addItem(char, "Backpack", "PHB");
  addItem(char, "Sack", "PHB");
  addItem(char, "Bedroll", "PHB");
  run(char, { type: "store", index: 2, containerIndex: 1 });
  run(char, { type: "store", index: 1, containerIndex: 0 });
  const before = JSON.stringify(char);
  assert.throws(() => run(char, { type: "retrieve", containerIndex: 0, contentIndex: 0, quantity: 2 }));
  assert.equal(JSON.stringify(char), before);
  char = Character.fromJSON(JSON.parse(before));
  assert.ok(containerSummary(char).containers[0].sections[0].contents[0].nested);
  run(char, { type: "retrieve", containerIndex: 0, contentIndex: 0 });
  run(char, { type: "retrieve", containerIndex: 1, contentIndex: 0 });
  assert.equal(char.equipment[2].item.name, "Bedroll");
  assert.equal(char.equipment[2].source.sourceName, "Bedroll");
}
{
  const char = makeChar(16);
  addItem(char, "Chest", "XPHB");
  addItem(char, "Bedroll", "PHB", 2);
  const store = volume => run(char, { type: "store", index: 1, containerIndex: 0, volume });
  assert.throws(() => store(), /volume/);
  assert.throws(() => store(7), /Volume/);
  store(4);
  assert.equal(containerSummary(char).containers[0].sections[0].volume, 8);
}
{
  const char = makeChar(12);
  addItem(char, "Bag of Holding", "DMG");
  addItem(char, "Portable Hole", "DMG");
  const before = JSON.stringify(char);
  assert.throws(() => run(char, { type: "store", index: 1, containerIndex: 0 }), /extradimensional/);
  assert.equal(JSON.stringify(char), before);
}
console.log("Compartment limits, coin weight, nested storage and persistence passed.");
