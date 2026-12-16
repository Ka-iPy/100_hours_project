import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { act, refresh } from "./models/rules/RulesEngine.js";
import { checkComponents } from "./models/rules/Components.js";
import { Character, Equipment } from "./models/Character.js";
import { situation, damageTypes } from "./models/rules/ConditionEngine.js";
import { addPassives } from "./models/rules/classes/passives.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const make = options => builder.build({ name: "Test", race: "Human", raceSource: "PHB", preview: true, ...options });
const featChar = (name, source, className = "Fighter", level = 1) =>
  make({ feats: [{ name, source }], classes: [{ name: className, source, level }] });
const collect = (char, fields = {}) => {
  const { conditions = [], ...rest } = fields;
  char.conditions = conditions;
  Object.assign(char.encounter, rest);
  const s = situation(char);
  const rows = [];
  addPassives(char, s, (name, kind, value, active = true, reason = "") => {
    const f = s.feature(name);
    if (f) rows.push({ name, kind, value, active: !!active, reason: active ? "" : reason });
  });
  return rows;
};
const row = (rows, name, kind) => rows.filter(r => r.name === name && r.kind === kind);
const active = (rows, name, kind) => row(rows, name, kind).filter(r => r.active);

const observant = featChar("Observant", "PHB");
assert.deepEqual(active(collect(observant), "Observant", "passivePerception").map(r => r.value), [5]);
assert.deepEqual(active(collect(observant), "Observant", "passiveInvestigation").map(r => r.value), [5]);
assert.equal(collect(featChar("Observant", "XPHB")).length, 0);

const delver = featChar("Dungeon Delver", "PHB");
assert.equal(active(collect(delver, { roll: "check", skill: "perception", secretDoor: false }), "Dungeon Delver", "advantage").length, 0);
const doors = active(collect(delver, { roll: "check", skill: "perception", secretDoor: true }), "Dungeon Delver", "advantage");
assert.deepEqual(doors.map(r => r.value), ["secret doors"]);
const traps = collect(delver, { roll: "save", trap: true, damage: "fire" });
assert.deepEqual(active(traps, "Dungeon Delver", "advantage").map(r => r.value), ["trap saves"]);
assert.deepEqual(active(traps, "Dungeon Delver", "resist").map(r => r.value), ["fire"]);
assert.equal(active(collect(delver, { roll: "save", trap: false }), "Dungeon Delver", "resist").length, 0);

const dual = featChar("Dual Wielder", "PHB");
const weapon = name => new Equipment({ item: loader.getItem(name), equipped: true, wielded: true });
dual.equipment.push(weapon("Rapier"), weapon("Dagger"));
assert.deepEqual(active(collect(dual), "Dual Wielder", "armorClass").map(r => r.value), [1]);
dual.equipment.pop();
assert.equal(active(collect(dual), "Dual Wielder", "armorClass").length, 0);
assert.equal(collect(featChar("Dual Wielder", "XPHB")).length, 0);

const monk = make({ classes: [{ name: "Monk", source: "PHB", level: 10 }] });
const purity = collect(monk).filter(r => r.name === "Purity of Body" && r.active);
assert.deepEqual(purity.filter(r => r.kind === "immune").map(r => r.value), ["poison"]);
assert.deepEqual(purity.filter(r => r.kind === "conditionImmune").map(r => r.value).sort(), ["disease", "poisoned"]);

const rogue = make({ classes: [{ name: "Rogue", source: "PHB", level: 14 }] });
assert.deepEqual(active(collect(rogue), "Blindsense", "awareness").map(r => r.value), [10]);
assert.equal(active(collect(rogue, { conditions: ["deafened"] }), "Blindsense", "awareness").length, 0);
assert.deepEqual(row(collect(rogue, { conditions: ["deafened"] }), "Blindsense", "awareness").map(r => r.reason), ["Requires hearing"]);

assert.deepEqual(active(collect(featChar("Skulker", "XPHB")), "Skulker", "blindsight").map(r => r.value), [10]);
assert.equal(collect(featChar("Skulker", "PHB")).length, 0);

const durable = featChar("Durable", "XPHB");
assert.deepEqual(active(collect(durable, { roll: "save", check: "death" }), "Durable", "advantage").map(r => r.value), ["Death saves"]);
assert.equal(active(collect(durable, { roll: "check" }), "Durable", "advantage").length, 0);
assert.equal(collect(featChar("Durable", "PHB")).length, 0);

assert.deepEqual(active(collect(featChar("Boon of Truesight", "XPHB", "Paladin", 19)), "Boon of Truesight", "truesight").map(r => r.value), [60]);

const night = featChar("Boon of the Night Spirit", "XPHB", "Rogue", 19);
const dim = active(collect(night, { light: "dim" }), "Boon of the Night Spirit", "resist");
assert.equal(dim.length, damageTypes.length - 2);
assert.ok(!dim.some(r => ["psychic", "radiant"].includes(r.value)));
assert.equal(active(collect(night, { light: "bright" }), "Boon of the Night Spirit", "resist").length, 0);

const watchers = make({ classes: [{ name: "Paladin", source: "PHB", level: 7, subclass: "Oath of the Watchers", subclassSource: "TCE" }] });
assert.deepEqual(active(collect(watchers, { roll: "initiative" }), "Aura of the Sentinel", "initiative").map(r => r.value), [watchers.calculateProficiencyBonus()]);
assert.equal(active(collect(watchers, { roll: "initiative", conditions: ["incapacitated"] }), "Aura of the Sentinel", "initiative").length, 0);

const scout = make({ classes: [{ name: "Rogue", source: "PHB", level: 13, subclass: "Scout", subclassSource: "XGE" }] });
assert.deepEqual(active(collect(scout, { roll: "initiative" }), "Ambush Master", "advantage").map(r => r.value), ["initiative"]);
assert.equal(active(collect(scout, { roll: "check" }), "Ambush Master", "advantage").length, 0);

const chron = make({ abilityScores: { intelligence: 16 }, classes: [{ name: "Wizard", source: "PHB", level: 3, subclass: "Chronurgy Magic", subclassSource: "EGW" }] });
assert.deepEqual(active(collect(chron, { roll: "initiative" }), "Temporal Awareness", "initiative").map(r => r.value), [3]);
assert.equal(chron.calculateInitiative(), chron.abilityScores.getModifier("dexterity") + 3);
assert.equal(collect(make({ classes: [{ name: "Wizard", source: "PHB", level: 3, subclass: "War Magic", subclassSource: "XGE" }] })).length, 0);

const base = observant.passivePerception;
assert.equal(base, 15 + observant.skillModifier("perception", "wisdom"));
assert.equal(observant.passiveInvestigation, 15 + observant.skillModifier("investigation", "intelligence"));
observant.passivePerception += 2;
const restored = Character.fromJSON(JSON.parse(JSON.stringify(observant)));
refresh(restored, loader);
refresh(restored, loader);
assert.equal(restored.passivePerception, base + 2);
act(restored, { type: "context", fields: { fastTravel: true, trap: true, secretDoor: true } }, loader);
assert.equal(restored.passivePerception, base - 3);
monk.conditions = ["poisoned"];
assert.ok(!situation(monk).has("poisoned"));
dual.equipment = ["Rapier","Dagger","Shield"].map(name => new Equipment({ item: loader.getItem(name, "PHB") }));
refresh(dual, loader);
const ac = dual.armorClass.calculate();
const use = (type, index) => act(dual, { type, index }, loader);
use("wield", 0);
use("wield", 1);
assert.equal(dual.armorClass.calculate(), ac + 1);
assert.throws(() => use("equip", 2), /Free a hand/);
assert.ok(!checkComponents(dual, loader.getSpell("Shield", "PHB")).ok);
use("equip", 0);
assert.equal(dual.armorClass.calculate(), ac);
assert.equal(dual.equipment[0].wielded, false);
use("equip", 2);
assert.throws(() => use("wield", 0), /Free a hand/);
assert.ok(!dual.equipment[0].equipped);

console.log("Passive defenses, senses and initiative bonuses: 12 named features passed");
