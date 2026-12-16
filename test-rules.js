import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character, Equipment } from "./models/Character.js";
import { prerequisites } from "./models/rules/PrerequisiteEngine.js";
import { act, inspect, refresh } from "./models/rules/RulesEngine.js";
import { catalog } from "./models/rules/Coverage.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (name, level, source = "XPHB", extra = {}) => builder.build({
  race: "Orc", raceSource: "XPHB", classes: [{ name, level, source }], wearArmor: false, wearShield: false, ...extra,
});
const reload = hero => Character.fromJSON(JSON.parse(JSON.stringify(hero)));
const run = (hero, type, args = {}) => act(hero, { type, ...args }, loader);
const change = (hero, fields) => run(hero, "context", { fields });
const uses = (hero, key) => hero.resources[key].currentUses;
const bad = execute => assert.throws(execute, { status: 400 });
const fighter = build("Fighter", 5);
assert.equal(uses(fighter, "Second Wind"), 3);
run(fighter, "spend", { name: "Second Wind", amount: 3 });
bad(() => run(fighter, "spend", { name: "Second Wind" }));
bad(() => run(fighter, "restore", { name: "__proto__" }));
bad(() => change(fighter, { effects: [] }));
bad(() => change(fighter, { exhaustion: 7 }));
bad(() => run(fighter, "override", { kind: "speed", trigger: "always", name: "Bad", value: 1.2 }));
const saved = reload(fighter);
run(saved, "shortRest");
assert.equal(uses(saved, "Second Wind"), 1);
assert.ok(saved.resources["Second Wind"].sources[0].sourceId.includes("Fighter"));
const base = saved.calculateSpeed();
change(saved, { exhaustion: 2, conditions: ["poisoned"], advantage: true });
assert.equal(saved.calculateSpeed(), base - 10);
assert.equal(inspect(saved).bonus, "-4");
assert.equal(inspect(saved).rollMode, "Normal");
run(saved, "override", { name: "Sprint", kind: "speed", value: 5, trigger: "darkness", remaining: 1 });
assert.equal(saved.calculateSpeed(), base - 10);
change(saved, { light: "darkness" });
assert.equal(saved.calculateSpeed(), base - 5);
refresh(saved, loader);
assert.equal(saved.calculateSpeed(), base - 5);
run(saved, "round");
assert.equal(saved.calculateSpeed(), base - 10);
saved.useHitDice("d10", 5);
assert.equal(saved.useHitDice("d10", -1), false);
run(saved, "longRest");
assert.equal(saved.usedHitDice.d10, 0);
assert.equal(uses(saved,"Second Wind"), 3);
const legacy = build("Fighter", 5, "PHB");
legacy.useHitDice("d10", 5);
legacy.longRest();
assert.equal(legacy.usedHitDice.d10, 3);
change(legacy, { exhaustion: 2 });
assert.equal(legacy.calculateSpeed(), 15);
const old = JSON.parse(JSON.stringify(legacy));
delete old.encounter;
delete old.resources;
const migrated = Character.fromJSON(old);
refresh(migrated, loader);
assert.equal(uses(migrated, "Second Wind"), 1);
assert.equal(migrated.encounter.round, 1);

const wizard = build("Wizard", 7, "XPHB", { selectedSpells: ["Haste","Mage Armor","Longstrider"].map(name => ({ name, source: "XPHB" })) });
run(wizard, "start", { name: "Haste" });
assert.equal(wizard.calculateSpeed(), 60);
assert.equal(wizard.calculateArmorClass(), 12);
change(wizard, { conditions: ["incapacitated"] });
assert.equal(wizard.calculateSpeed(), 30);
assert.equal(wizard.calculateArmorClass(), 10);
run(wizard, "arcaneRecovery", { levels: [3] });
assert.equal(wizard.spellbooks.Wizard.slots.slots[3].used, 0);
bad(() => run(wizard, "arcaneRecovery", { levels: [3] }));
const cleric = build("Cleric", 4, "XPHB", {
  equipmentChoices: [{ groupIndex: 0, choiceKey: "A", picks: ["Amulet|XPHB"] }], selectedSpells: ["Bless","Shield of Faith"].map(name => ({ name, source: "XPHB" })) });
for (const name of ["Bless", "Shield of Faith"]) run(cleric, "start", { name });
assert.deepEqual(cleric.encounter.effects.map(e => e.key), ["Shield of Faith"]);
assert.equal(cleric.calculateArmorClass(), 12);
const sorcerer = build("Sorcerer", 6);
run(sorcerer, "createSlot", { level: 3 });
assert.equal(uses(sorcerer, "Sorcery Points"), 1);
run(sorcerer, "sorcerousRest");
assert.equal(uses(sorcerer, "Sorcery Points"), 4);
bad(() => run(sorcerer, "sorcerousRest"));
run(sorcerer, "longRest");
assert.equal(sorcerer.spellbooks.Sorcerer.slots.slots[3].max, 3);
const multi = reload(build("Wizard", 3, "XPHB", { classes: ["Wizard","Paladin","Warlock"].map(name => ({ name, source: "XPHB", level: 3 })) }));
assert.equal(multi.spellbooks.Paladin.sharedSlots, "Wizard");
assert.equal(multi.spellbooks.Wizard.slots.getAvailable(3), 2);
run(multi, "useSlot", { name: "Wizard", level: 3 });
for (let i = 0; i < 2; i++) run(multi, "useSlot", { name: "Warlock", level: 2 });
run(multi, "pactRecovery");
assert.equal(multi.spellbooks.Warlock.slots.getAvailable(2), 1);
run(multi, "shortRest");
assert.equal(multi.spellbooks.Warlock.slots.getAvailable(2), 2);
assert.equal(multi.spellbooks.Wizard.slots.getAvailable(3), 1);
const rogue = build("Rogue", 7);
change(rogue, { roll: "attack", adjacentAlly: true, eligibleAttack: true });
const sneak = () => inspect(rogue).rows.find(r => r.value === "4d6");
assert.ok(sneak().active);
run(rogue, "spend", { name: "Sneak Attack" });
assert.ok(!sneak().active);
run(rogue, "turn");
assert.ok(sneak().active);
change(rogue, { conditions: ["poisoned"] });
assert.ok(!sneak().active);
const giant = build("Barbarian", 5, "XPHB", { race: "Goliath" });
run(giant, "start", { name: "Large Form" });
assert.equal(giant.calculateSpeed(), 55);
run(giant, "start", { name: "Rage" });
change(giant, { damage: "bludgeoning" });
assert.equal(inspect(giant).damage, "Resistant");
change(giant, { conditions: ["stunned"] });
assert.equal(inspect(giant).damage, "Normal");
const item = loader.getItem("Cloak of Protection", "XDMG");
assert.ok(item);
for (let i = 0; i < 2; i++) {
  fighter.equipment.push(new Equipment({ item, equipped: true }));
  const attune = () => run(fighter, "attune", { index: fighter.equipment.length - 1 });
  if (i === 0) attune();
  else {
    bad(attune);
    fighter.equipment.at(-1).attuned = true; // Duplicate on a legacy save
  }
}
assert.equal(fighter.calculateArmorClass(), 11);
assert.equal(inspect(fighter).rows.filter(r => r.reason.includes("Same effect")).length, 2);
const wearer = build("Fighter", 3);
const amulet = loader.getItem("Amulet of Health", "XDMG");
const hp = wearer.maxHitPoints;
const index = wearer.equipment.length;
wearer.equipment.push(new Equipment({ item: amulet, equipped: true }));
run(wearer, "attune", { index });
assert.equal(wearer.abilityScores.getTotal("constitution"), 19);
assert.equal(wearer.maxHitPoints, hp + 12);
const restored = reload(wearer);
run(restored, "attune", { index });
assert.equal(restored.maxHitPoints, hp);
restored.equipment.push(new Equipment({ item: { name: "Test charm", charges: 3, recharge: "dawn", rechargeAmount: 1 } }));
run(restored, "useCharge", { index: index + 1 });
run(restored, "longRest");
assert.equal(restored.equipment.at(-1).charges, 2);
run(restored, "dawn");
assert.equal(restored.equipment.at(-1).charges, 3);
restored.equipment.push(new Equipment({ item: { name: "Test book", reqAttune: true, reqAttuneTags: [{ class: "wizard" }] } }));
bad(() => run(restored, "attune", { index: index + 2 }));
assert.ok(prerequisites(fighter, [{ ability: [{ cha: 17 }] }, { and: [{ level: 4 }, { not: { race: [{ name: "elf" }] } }] }]).ok);
assert.ok(!prerequisites(fighter, { level: { class: { name: "Paladin" }, level: 2 } }).ok);
assert.ok(prerequisites(fighter, { other: "DM review" }).manual);
assert.ok(!prerequisites(fighter, { other: "review", level: 10 }).manual);
assert.ok(build("Artificer", 2, "TCE").featureChoices.some(c => c.featureName === "Infusions Known" && c.count === 4));
const inv = build("Warlock", 2).featureChoices.find(c => c.featureName === "Eldritch Invocations");
const featureSelections = { [inv.id]: ["Agonizing Blast","Devil's Sight","Eldritch Mind"] };
bad(() => build("Warlock", 2, "XPHB", { featureSelections }));
assert.ok(build("Warlock", 2, "XPHB", { featureSelections, selectedCantrips: [{ name: "Eldritch Blast", source: "XPHB" }] }).getFeature("Agonizing Blast"));
const rows = [...catalog(loader)];
for (const key of ["classFeatures","subclassFeatures","optionalFeatures","feats","spells","items"]) {
  assert.equal(rows.filter(row => row.collection === key && !row.path.includes("/")).length, loader[key].length);
}


run(cleric, "damage", { amount: 3 });
assert.equal(cleric.encounter.concentrationDC, 10);
run(cleric, "concentration", { success: false });
assert.equal(cleric.calculateArmorClass(), 10);
const injured = cleric.currentHitPoints;
run(cleric, "hitDie", { name: "d8", amount: 2 });
assert.equal(cleric.currentHitPoints, injured + 2);
bad(() => run(cleric, "hitDie", { name: "d8", amount: 9 }));
const dwarf = build("Fighter", 3, "XPHB", { race: "Dwarf" });
assert.equal(dwarf.maxHitPoints, build("Fighter", 3).maxHitPoints + 3);
change(dwarf, { damage: "poison" });
dwarf.tempHitPoints = 1;
run(dwarf, "damage", { amount: 7 });
assert.equal(dwarf.currentHitPoints, dwarf.maxHitPoints - 2);
const oldInput = { race: "Human", raceSource: "PHB", ruleset: "2014" };
const original = build("Fighter", 4, "PHB", oldInput);
const asi = original.featureChoices.find(c => c.featureName === "Ability Score Improvement or feat");
const tough = build("Fighter", 4, "PHB", { ...oldInput, featureSelections: { [asi.id]: ["Tough"] } });
assert.equal(tough.maxHitPoints, original.maxHitPoints + 8);
bad(() => build("Fighter", 4, "PHB", { ruleset: "2014" }));
const oldWarlock = build("Warlock", 5, "PHB", oldInput);
const boon = oldWarlock.featureChoices.find(c => c.featureName === "Pact Boon");
const legacyInv = oldWarlock.featureChoices.find(c => c.featureName === "Eldritch Invocations");
const legacyPicks = { [boon.id]: ["Pact of the Blade"], [legacyInv.id]: ["Thirsting Blade", "Devil's Sight", "Armor of Shadows"] };
assert.ok(build("Warlock", 5, "PHB", { ...oldInput, featureSelections: legacyPicks }).getFeature("Thirsting Blade"));
legacyPicks[boon.id] = ["Pact of the Chain"];
bad(() => build("Warlock", 5, "PHB", { ...oldInput, featureSelections: legacyPicks }));

bad(() => run(sorcerer, "createSlot", { level: 4 }));
for (const [source,subclass,ac] of [["PHB","Draconic Bloodline",13],["XPHB","Draconic Sorcery",14]]) {
  const draconic = build("Sorcerer", 4, source, {
    classes: [{ name: "Sorcerer", level: 4, source, subclass, subclassSource: source }],
    abilityScores: { charisma: 18 },
  });
  assert.equal(draconic.calculateArmorClass(), ac);
  assert.equal(draconic.maxHitPoints, 22);
}
const barbarian = build("Barbarian", 2);
run(barbarian, "start", { name: "Rage" });
run(barbarian, "round");
run(barbarian, "extendRage");
bad(() => run(barbarian, "extendRage"));
run(barbarian, "round");
assert.ok(barbarian.encounter.effects.length);
run(barbarian, "round");
assert.equal(barbarian.encounter.effects.length, 0);
const wounded = build("Fighter", 4);
wounded.currentHitPoints = 1;
run(wounded, "secondWind", { amount: 6 });
assert.equal(wounded.currentHitPoints, 11);
assert.equal(uses(wounded, "Second Wind"), 2);
console.log("Rules, resources, prerequisites, coverage and persistence passed");
