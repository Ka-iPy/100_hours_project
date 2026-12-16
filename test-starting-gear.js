import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character } from "./models/Character.js";
import { gearDisplay, gearPlan } from "./models/rules/StartingGear.js";
import { creationRecord, carryProgress, creatorInput } from "./models/rules/CreationRecord.js";
import { checkComponents } from "./models/rules/Components.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const plans = [
  ...loader.classes.map(cls => gearPlan(loader, cls)),
  ...loader.backgrounds.map(bg => gearPlan(loader, null, [bg])),
];
let count = 0;
let slots = 0;
for (const plan of plans) for (const group of gearDisplay(loader, plan).choices) {
  for (const option of group.options) {
    count++;
    for (const slot of option.slots) {
      slots++;
      assert.ok(slot.items.length > 0, group.owner + " " + slot.name);
      assert.equal(slot.items.length, new Set(slot.items.map(i => i.name)).size);
      assert.ok(slot.items.every(i => i.source === (slot.revised ? "XPHB" : "PHB")));
    }
    for (const item of option.items) {
      assert.ok(item.name && !item.raw);
      if (item.data) assert.equal(loader.getItem(item.data.name, item.data.source).name, item.data.name);
    }
  }
}
const character = (name, source, equipmentChoices = [], extra = {}) => builder.build({
  race: "Human", raceSource: source, classes: [{ name, level: 1, source }], equipmentChoices, ...extra,
});
const take = (groupIndex, choiceKey, ...picks) => ({ groupIndex, choiceKey, picks });
const training = [take(1, "b", "Rapier|PHB", "Rapier|PHB")];
const fighter = character("Fighter", "PHB", training);
assert.equal(fighter.equipment.filter(e => e.item.name === "Rapier").length, 2);
assert.ok(fighter.equipment.every(e => e.source.sourceId === "Fighter|PHB"));
for (const invalid of [
  [take(1, "b", "Rapier|XPHB")], [take(1, "b", "Wand of Fireballs|DMG")], [take(1, "a", "Dagger|PHB")],
  [take(1, "b", "Rapier|PHB", "Rapier|PHB", "Rapier|PHB")], [take(1, "bogus")],
  [take(-1, "a")], [take(2, "a"), take(2, "b")], [take(11, "b")],
]) assert.throws(() => character("Fighter", "PHB", invalid), { status: 400 });
const monk = character("Monk", "XPHB", [take(0, "A", "Lute|XPHB")]);
assert.equal(monk.equipment.find(e => e.item.name === "Lute").item.type, "INS|XPHB");
const druid = character("Druid", "XPHB", [take(0, "A", "Sprig of Mistletoe|XPHB")]);
assert.ok(checkComponents(druid, loader.getSpell("Entangle", "XPHB"), { book: "Druid" }).ok);
const starting = { backgrounds: [{ name: "Soldier", source: "XPHB" }] };
const wealthy = character("Fighter", "XPHB", [take(0, "C"), take(1, "B")], starting);
assert.equal(wealthy.currency.gp, 205);
assert.equal(wealthy.equipment.length, 0);
const gold = character("Fighter", "PHB", [], { backgrounds: [{ name: "Soldier", source: "PHB" }], startingGold: true });
assert.equal(gold.gear.gold.rolls.length, 5);
assert.ok(gold.currency.gp >= 50 && gold.currency.gp <= 200);
assert.equal(gold.equipment.length, 0);
assert.throws(() => character("Fighter", "PHB", training, { startingGold: true }), { status: 400 });
const classes = [{ name: "Fighter", level: 1, source: "XPHB", selectedSpells: [], selectedCantrips: [] }];
const createRecord = hero => creationRecord(hero, { feats: [] }, classes, [{ cantrips: 0, spells: 0, ok: true }], loader);
const draft = character("Fighter", "XPHB", [], starting);
draft.creation = createRecord(draft);
assert.ok(draft.creation.pending.some(c => c.step === 6));
const previous = Character.fromJSON(JSON.parse(JSON.stringify(draft)));
const inputs = creatorInput(previous, loader);
assert.equal(inputs.pendingGear.length, 1);
assert.equal(inputs.pendingGear[0].items.length, 4);
const choices = inputs.inputs.equipmentChoices;
choices[1].picks[0] = "Dice Set|XPHB";
const next = character("Fighter", "XPHB", choices, { ...starting, previous });
carryProgress(next, previous);
next.creation = createRecord(next);
assert.equal(next.creation.pendingGear.length, 0);
assert.deepEqual(next.currency, previous.currency);
assert.equal(next.equipment.length, previous.equipment.length + 1);
assert.equal(next.equipment.at(-1).item.name, "Dice Set");
assert.equal(next.equipment.at(-1).source.sourceId, "Soldier|XPHB");
const again = character("Fighter", "XPHB", choices, { ...starting, previous: next });
carryProgress(again, next);
assert.equal(again.equipment.length, next.equipment.length);
assert.throws(() => character("Fighter", "XPHB", [take(1, "B")], { ...starting, previous: next }), { status: 400 });
console.log(count + " starting packages, " + slots + " item choices, coins and draft recovery passed.");
