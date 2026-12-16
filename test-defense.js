import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character, Equipment } from "./models/Character.js";
import { act, inspect } from "./models/rules/RulesEngine.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (name, level, source = "XPHB", subclass, extra = {}) => builder.build({
  race: "Dwarf", raceSource: source, classes: [{ name, source, level, subclass, subclassSource: source }], ...extra,
});
const run = (char, type, args = {}) => act(char, { type, ...args }, loader);
const reload = char => Character.fromJSON(JSON.parse(JSON.stringify(char)));
const invalid = fn => assert.throws(fn, { status: 400 });
const context = (hero, fields) => run(hero, "context", { fields });
const damage = (hero, amount, args) => run(hero, "damage", { amount, ...args });
for (const source of ["PHB", "XPHB"]) {
  const revised = source === "XPHB";
  const wizard = build("Wizard", 14, source, revised ? "Abjurer" : "School of Abjuration", {
    abilityScores: { intelligence: 18 }, selectedSpells: [{ name: "Shield", source }],
  });
  const cast = () => run(wizard, "cast", { name: "Shield", book: "Wizard", payment: 0 });
  cast();
  assert.equal(wizard.encounter.ward, 32);
  context(wizard, { spellSource: true, roll: "save" });
  assert.equal(inspect(wizard, loader).rollMode, "Advantage");
  damage(wizard, 10);
  assert.equal(wizard.encounter.ward, revised ? 27 : 22);
  assert.equal(wizard.currentHitPoints, wizard.maxHitPoints);
  run(wizard, "round");
  cast();
  assert.equal(wizard.encounter.ward, revised ? 29 : 24);
  const saved = reload(wizard);
  run(saved, "project", { amount: 6 });
  invalid(() => run(saved, "project", { amount: 6 }));
  if (revised) run(saved, "wardSlot", { level: 2 });
  else invalid(() => run(saved, "wardSlot", { level: 2 }));
  run(saved, "shortRest");
  assert.equal(saved.encounter.ward, revised ? 27 : 18);
  damage(saved, 60);
  assert.equal(saved.currentHitPoints, saved.maxHitPoints - (revised ? 3 : 21));
  run(saved, "longRest");
  assert.equal(saved.encounter.ward, undefined);

  const rogue = build("Rogue", 15, source);
  assert.ok(rogue.proficiencies.savingThrows.wisdom);
  assert.equal(!!rogue.proficiencies.savingThrows.charisma, revised);
  damage(rogue, 9, { reaction: "Uncanny Dodge" });
  assert.equal(rogue.currentHitPoints, rogue.maxHitPoints - 4);
  invalid(() => damage(reload(rogue), 2, { reaction: "Uncanny Dodge" }));
  run(rogue, "turn");
  context(rogue, { sourceVisible: false });
  invalid(() => damage(rogue, 2, { reaction: "Uncanny Dodge" }));

  const rage = build("Barbarian", 11, source);
  run(rage, "start", { name: "Rage" });
  rage.currentHitPoints = 1;
  damage(rage, 2, { rescue: "Relentless Rage", save: 10 });
  assert.equal(rage.currentHitPoints, revised ? 22 : 1);
  assert.equal(rage.encounter.rageDC, 15);
  damage(rage, 25, { rescue: "Relentless Rage", save: 14 });
  assert.equal(rage.currentHitPoints, 0);
  if (revised) {
    invalid(() => run(rage, "shortRest"));
    assert.equal(rage.encounter.rageDC, 20);
    run(rage, "heal", { amount: 1 });
  }
  run(rage, "shortRest");
  assert.equal(rage.encounter.rageDC, undefined);

  const champion = build("Fighter", 18, source, "Champion", { abilityScores: { constitution: 14 } });
  champion.currentHitPoints = 1;
  run(champion, "round");
  assert.equal(champion.currentHitPoints, 6 + champion.abilityScores.getModifier("constitution"));
  champion.currentHitPoints = 0;
  run(champion, "turn");
  assert.equal(champion.currentHitPoints, 0);

  const monk = build("Monk", 13, source, revised ? "Warrior of the Open Hand" : "Way of the Open Hand");
  damage(monk, 66, { reaction: "Slow Fall" });
  assert.equal(monk.currentHitPoints, monk.maxHitPoints - 1);
  monk.currentHitPoints = 1;
  run(monk, "recover", { name: "Wholeness of Body" });
  assert.equal(monk.currentHitPoints, revised ? 1 + monk.encounter.lastRoll.total : 40);
  if (revised) {
    run(monk, "turn");
    damage(monk, 1, { reaction: "Deflect Attacks" });
    assert.equal(monk.encounter.lastRoll.title, "Deflect Attacks");
    context(monk, { conditions: ["charmed","poisoned"] });
    run(monk, "recover", { name: "Self-Restoration", condition: "charmed" });
    invalid(() => run(monk, "recover", { name: "Self-Restoration", condition: "poisoned" }));
  }

  const paladin = build("Paladin", 15, source, "Oath of the Ancients");
  paladin.currentHitPoints = 1;
  damage(paladin, 1, { rescue: "Undying Sentinel" });
  assert.equal(paladin.currentHitPoints, revised ? 46 : 1);
  assert.equal(paladin.resources["Undying Sentinel"].currentUses, 0);
  context(paladin, { conditions: ["poisoned","frightened"] });
  run(paladin, "recover", { name: "Lay on Hands", condition: "poisoned" });
  if (revised) run(paladin, "recover", { name: "Lay on Hands", condition: "frightened" });
  run(paladin, "recover", { name: "Lay on Hands", amount: 8 });
  assert.equal(paladin.resources["Lay on Hands"].currentUses, revised ? 57 : 62);
  assert.equal(paladin.currentHitPoints, revised ? 54 : 9);
}
const ranger = build("Ranger", 17, "XPHB", "Gloom Stalker");
assert.ok(ranger.proficiencies.savingThrows.wisdom);
run(ranger, "start", { name: "Hunter's Mark" });
context(ranger, { roll: "attack", markedTarget: true, exhaustion: 2 });
assert.equal(inspect(ranger, loader).rollMode, "Advantage");
damage(ranger, 4);
assert.equal(ranger.encounter.concentrationDC, undefined);
run(ranger, "recover", { name: "Tireless" });
assert.ok(ranger.tempHitPoints > 0);
run(ranger, "shortRest");
assert.equal(ranger.exhaustion, 1);
const mercy = build("Monk", 6, "XPHB", "Warrior of Mercy");
assert.ok(mercy.proficiencies.tools.includes("herbalism kit"));
assert.ok(mercy.proficiencies.skills.insight.proficient);
const fey = build("Ranger", 6, "XPHB", "Fey Wanderer", { abilityScores: { wisdom: 16 } });
context(fey, { roll: "check", skill: "persuasion" });
assert.equal(inspect(fey, loader).bonus, "+3");
const psychic = build("Sorcerer", 6, "XPHB", "Aberrant Sorcery");
context(psychic, { damage: "psychic", roll: "save", against: "charmed" });
assert.equal(inspect(psychic, loader).damage, "Resistant");
assert.equal(inspect(psychic, loader).rollMode, "Advantage");
for (const [name, subclass] of [["Rogue","Thief"], ["Bard","College of Dance"]]) {
  const evader = build(name, 14, "XPHB", subclass);
  damage(evader, 11, { dexSave: "passed" });
  assert.equal(evader.currentHitPoints, evader.maxHitPoints);
  damage(evader, 11, { dexSave: "failed" });
  assert.equal(evader.currentHitPoints, evader.maxHitPoints - 5);
  context(evader, { conditions: ["incapacitated"] });
  damage(evader, 11, { dexSave: "failed" });
  assert.equal(evader.currentHitPoints, evader.maxHitPoints - 16);
}
const warlock = build("Warlock", 6, "XPHB", "Celestial Patron", { abilityScores: { charisma: 16 } });
warlock.currentHitPoints = 1;
invalid(() => run(warlock, "recover", { name: "Healing Light", amount: 4 }));
run(warlock, "recover", { name: "Healing Light", amount: 3 });
assert.equal(warlock.currentHitPoints, 1 + warlock.encounter.lastRoll.total);
assert.equal(warlock.resources["Healing Light"].currentUses, 4);
const zealot = build("Barbarian", 6, "XPHB", "Path of the Zealot");
zealot.currentHitPoints = 1;
run(zealot, "recover", { name: "Warrior of the Gods", amount: 2 });
assert.equal(zealot.encounter.lastRoll.expression, "2d12");
assert.equal(zealot.resources["Warrior of the Gods"].currentUses, 3);
for (const source of ["PHB","XPHB"]) {
  const revised = source === "XPHB";
  const cleric = build("Cleric", 9, source, null, { selectedSpells: ["Guidance","Resistance","Protection from Energy","Enhance Ability"].map(name => ({ name, source })) });
  cleric.equipment.push(new Equipment({ item: loader.getItem("Amulet", source), equipped: true }));
  const self = (name, choice) => run(cleric, "cast", { name, choice, self: true, book: "Cleric", payment: 0 });
  self("Guidance", "medicine");
  context(cleric, { skill: "survival", roll: "check" });
  run(cleric, "rollTest");
  assert.equal(cleric.encounter.lastTest.adjustments.length, revised ? 0 : 1);
  assert.equal(cleric.encounter.effects.length, revised ? 1 : 0);
  context(cleric, { skill: "medicine" });
  run(cleric, "rollTest");
  assert.equal(cleric.encounter.lastTest.adjustments.length, revised ? 1 : 0);
  if (revised) invalid(() => self("Resistance", "force"));
  self("Resistance", "fire");
  if (revised) {
    damage(cleric, 8);
    assert.ok(cleric.encounter.lastRoll.total >= 1 && cleric.encounter.lastRoll.total <= 4);
    run(cleric, "concentration", { success: true });
    const hp = cleric.currentHitPoints;
    damage(cleric, 8);
    assert.equal(cleric.currentHitPoints, hp - 8);
    run(cleric, "concentration", { success: true });
    run(cleric, "turn");
    damage(cleric, 8);
    assert.ok(cleric.currentHitPoints > hp - 16);
    run(cleric, "concentration", { success: true });
  } else {
    context(cleric, { roll: "save" });
    run(cleric, "rollTest");
    assert.equal(cleric.encounter.effects.length, 0);
  }
  self("Protection from Energy", "cold");
  context(cleric, { damage: "cold" });
  assert.equal(inspect(reload(cleric), loader).damage, "Resistant");
  invalid(() => self("Enhance Ability", "invalid"));
  self("Enhance Ability", "strength");
  context(cleric, { roll: "check", skill: "athletics" });
  assert.equal(inspect(cleric, loader).rollMode, "Advantage");
  assert.equal(inspect(cleric, loader).damage, "Normal");
}

const legacy = build("Ranger", 10, "PHB", "Beast Master");
assert.ok(legacy.getFeature("Natural Explorer") && legacy.getFeature("Ranger's Companion"));
assert.ok(!legacy.getFeature("Favored Foe") && !legacy.getFeature("Roving"));
const variants = ["Deft Explorer","Favored Foe","Primal Companion","Nature's Veil","Primal Awareness"];
const explorer = reload(build("Ranger", 10, "PHB", null, { classes: [
  { name: "Ranger", source: "PHB", level: 10, subclass: "Beast Master", subclassSource: "PHB", variants },
] }));
for (const name of variants) assert.ok(explorer.getFeature(name), name);
for (const name of ["Ranger's Companion", "Natural Explorer", "Favored Enemy", "Primeval Awareness", "Hide in Plain Sight"])
  assert.ok(!explorer.getFeature(name), name);
assert.equal(explorer.calculateSpeed(), legacy.calculateSpeed() + 5);
assert.equal(explorer.resources.Tireless.currentUses, 4);
assert.ok(explorer.getFeature("Roving").source.sourceId.endsWith("|TCE"));
assert.equal(explorer.classes[0].variants.length, variants.length);
const blessed = build("Cleric", 9, "PHB", null, { classes: [
  { name: "Cleric", source: "PHB", level: 9, subclass: "Life Domain", subclassSource: "PHB", variants: ["Blessed Strikes"] },
] });
assert.ok(blessed.getFeature("Blessed Strikes"));
assert.ok(!blessed.getFeature("Divine Strike"));

let optionalCount = 0;
for (const record of [...loader.classFeatures, ...loader.subclassFeatures]) {
  if (!record.isClassFeatureVariant || record.name === "Deft Explorer Improvement") continue;
  const sub = loader.subclasses.find(s => s.shortName === record.subclassShortName &&
    s.classSource === record.classSource && s.source === record.subclassSource && s.className === record.className);
  const make = variants => builder.build({
    race: "Dwarf", raceSource: "PHB",
    classes: [{ name: record.className, source: record.classSource, level: record.level, variants,
      subclass: sub?.name, subclassSource: sub?.source }],
  });
  const off = make([]);
  const on = reload(make([record.name]));
  assert.ok(!off.getFeature(record.name), record.name);
  assert.ok(on.getFeature(record.name)?.source.sourceId.endsWith("|" + record.source), record.name);
  optionalCount++;
}
assert.ok(optionalCount >= 47);
console.log("Defense, recovery and", optionalCount, "optional feature records passed");
