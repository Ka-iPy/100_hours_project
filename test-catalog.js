import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character } from "./models/Character.js";
import { act, inspect, refresh } from "./models/rules/RulesEngine.js";
import { catalog } from "./models/rules/Coverage.js";
import { describeRule, ruleIndex, searchRules } from "./models/rules/CatalogEngine.js";
import { featureCost } from "./models/rules/FeatureActions.js";
import { d20Test } from "./models/rules/RollEngine.js";
import { spellProfile } from "./models/rules/SpellEngine.js";
import { prerequisites } from "./models/rules/PrerequisiteEngine.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (name, level, source = "XPHB", subclass, extra = {}) => builder.build({
  race: "Dwarf", raceSource: source, classes: [{ name, source, level, subclass, subclassSource: source }], ...extra,
});
const run = (char, type, args = {}) => act(char, { type, ...args }, loader);
const reload = char => Character.fromJSON(JSON.parse(JSON.stringify(char)));
const invalid = fn => assert.throws(fn, { status: 400 });
const hero = build("Fighter", 6);
const index = ruleIndex(loader);
assert.equal(index.size, [...catalog(loader)].length);
let costs = 0;
let dice = 0;
for (const entry of index.values()) {
  const detail = describeRule(entry, hero, loader);
  assert.ok(detail.title && detail.id && detail.text, entry.title);
  assert.equal(typeof detail.test.ok, "boolean");
  if (entry.entity.consumes) {
    const cost = featureCost(entry.entity.consumes);
    assert.ok(cost && cost.min >= 1 && cost.max >= cost.min, entry.title);
    costs++;
  }
  if (detail.rolls.length) dice++;
}
for (const spell of loader.spells) {
  const p = spellProfile(spell, spell.level, 5);
  assert.ok(Number.isInteger(p.remaining) && p.remaining >= 0, spell.name);
  if (spell.duration.some(d => d.type === "timed")) assert.ok(p.remaining > 0, spell.name);
}
assert.equal(searchRules(loader, hero).total, index.size);
assert.equal(searchRules(loader, hero, { q: "Potion of Healing XDMG" }).results[0].title, "Potion of Healing · XDMG · items");
invalid(() => searchRules(loader, hero, { id: "missing" }));
const { id } = searchRules(loader, hero, { collection: "spells", q: "Fireball XPHB" }).results.find(r => r.title.startsWith("Fireball ·"));
const fireball = searchRules(loader, hero, { id });
assert.ok(fireball.rolls.includes("8d6"));
invalid(() => run(hero, "rollRule", { id, expression: "70d99" }));
run(hero, "rollRule", { id, expression: "8d6" });
assert.equal(hero.encounter.lastRoll.dice.length, 8);
run(hero, "pinRule", { id, note: "Custom ruling", maximum: 3, recharge: "shortRest" });
const key = "catalog|" + id;
run(hero, "spend", { name: key });
run(hero, "override", { ruleId: id, name: "Test grant", trigger: "always", kind: "speed", value: 5 });
const pinned = reload(hero);
refresh(pinned, loader);
assert.equal(pinned.resources[key].currentUses, 2);
assert.equal(searchRules(loader, pinned, { id }).saved.note, "Custom ruling");
assert.ok(pinned.speed.getAllSources().some(src => src.sourceId === key));
run(pinned, "shortRest");
assert.equal(pinned.resources[key].currentUses, 3);
run(pinned, "forgetRule", { id });
assert.equal(pinned.resources[key], undefined);
assert.ok(!pinned.speed.getAllSources().some(src => src.sourceId === key));

assert.ok(loader.resolvedCopies >= 295);
assert.ok(loader.getRace("Centaur","MOT").entries.length);
const inherited = loader.getSubclassFeaturesUpToLevel("Cleric","XPHB","Death Domain","DMG",20);
assert.ok(inherited.every(f => f.level >= 3 && f.entries?.length));
assert.ok(inherited.some(f => f.name === "Improved Reaper" && f.level === 17));
assert.equal(loader.getSubclassFeaturesUpToLevel("Cleric","XPHB","Death Domain","DMG",2).length, 0);

for (const source of ["PHB","XPHB"]) {
  const druid = build("Druid", 2, source);
  const original = [druid.calculateArmorClass(), druid.calculateSpeed()];
  invalid(() => run(druid, "learnForm", { name: "Giant Eagle" }));
  invalid(() => run(druid, "start", { name: "Wild Shape", form: "Wolf" }));
  run(druid, "learnForm", { name: "Wolf" });
  run(druid, "start", { name: "Wild Shape", form: "Wolf" });
  const saved = reload(druid);
  refresh(saved, loader);
  const form = saved.encounter.effects.find(e => e.form);
  assert.equal(form.form.name, "Wolf");
  assert.equal(saved.calculateSpeed(), 40);
  assert.equal(saved.calculateArmorClass(), form.form.ac);
  if (source === "PHB") {
    run(saved, "damage", { amount: form.beastHP + 1 });
    assert.equal(saved.currentHitPoints, saved.maxHitPoints - 1);
    assert.equal(saved.encounter.effects.length, 0);
  } else {
    assert.equal(saved.tempHitPoints, 2);
    run(saved, "end", { name: "Wild Shape" });
  }
  assert.deepEqual([saved.calculateArmorClass(), saved.calculateSpeed()], original);
}
const moon = build("Druid", 3, "XPHB", "Circle of the Moon");
run(moon, "learnForm", { name: "Brown Bear" });
run(moon, "start", { name: "Wild Shape", form: "Brown Bear" });
assert.equal(moon.tempHitPoints, 9);
assert.ok(moon.calculateArmorClass() >= 13);
const land = build("Druid", 5, "XPHB", "Circle of the Land");
const terrain = land.featureChoices.find(f => f.featureName === "Subclass spell list");
assert.ok(!land.spellbooks.Druid.known.some(s => s.name === "Fireball"));
const desert = build("Druid", 5, "XPHB", "Circle of the Land", { featureSelections: { [terrain.id]: ["Arid Land"] } });
assert.ok(desert.spellbooks.Druid.known.some(s => s.name === "Fireball"));
assert.ok(!desert.spellbooks.Druid.known.some(s => s.name === "Sleet Storm"));

const wizard = build("Wizard", 7, "XPHB", null, {
  selectedSpells: ["Fireball","Shield","Fly","Haste"].map(name => ({ name, source: "XPHB" })),
});
function cast(name, level) {
  const spell = inspect(wizard, loader).spells.find(s => s.name === name);
  run(wizard, "cast", { name, book: "Wizard", payment: spell.payments.findIndex(p => p.level === level), self: true });
}
invalid(() => cast("Fireball", 1));
cast("Fireball", 4);
assert.equal(wizard.encounter.lastCast.damage, "9d6");
assert.equal(wizard.spellbooks.Wizard.slots.slots[4].used, 1);
cast("Shield", 1);
assert.equal(wizard.calculateArmorClass(), 15);
run(wizard, "round");
assert.equal(wizard.calculateArmorClass(), 10);
cast("Fly", 3);
cast("Haste", 3);
assert.deepEqual(wizard.encounter.effects.map(e => e.key), ["Haste"]);
assert.equal(wizard.encounter.effects[0].remaining, 10);

const monk = build("Monk", 6);
const flurry = inspect(monk).actions.find(f => f.name === "Flurry of Blows");
invalid(() => run(monk, "useFeature", { index: flurry.index, amount: 0 }));
run(monk, "useFeature", { index: flurry.index });
assert.equal(monk.resources["Focus Points"].currentUses, 5);
const cleric = build("Cleric", 5, "XPHB", "Life Domain");
const preserve = inspect(cleric).actions.find(a => a.name === "Preserve Life");
run(cleric, "useFeature", { index: preserve.index });
assert.equal(cleric.resources["Channel Divinity"].currentUses, 1);

const rank = loader.optionalFeatures.find(f => f.name === "Celebrated in House").prerequisite;
assert.ok(prerequisites(hero, rank).manual);
run(hero, "story", { campaign: "Eberron", renown: 25 });
assert.ok(prerequisites(hero, rank).ok);
assert.ok(!prerequisites(hero, { campaign: ["Dragonlance"] }).ok);
assert.ok(prerequisites(hero, { creatureType: "humanoid", size: "M", alignment: ["N"] }).ok);
const oldMonk = reload(monk);
for (const feature of oldMonk.features) feature.effects = [];
refresh(oldMonk, loader);
assert.ok(inspect(oldMonk).actions.some(a => a.name === "Flurry of Blows"));
const rogue = build("Rogue", 8);
rogue.proficiencies.addSkillProficiency("stealth","expertise");
run(rogue, "context", { fields: { roll: "check", skill: "stealth" } });
assert.equal(d20Test(rogue, 15, () => 3).total, 16);
run(rogue, "context", { fields: { roll: "save", check: "strength", conditions: ["stunned"] } });
assert.equal(d20Test(rogue, 1, () => 20).success, false);
for (const source of ["PHB","XPHB"]) {
  const caster = build("Wizard", 8, source, null, { selectedSpells: [{ name: "Polymorph", source }] });
  const options = inspect(caster, loader).spells.find(o => o.name === "Polymorph");
  const args = { name: "Polymorph", form: "Wolf", book: "Wizard", payment: 0, self: true };
  assert.ok(options.forms.includes("Wolf"));
  invalid(() => run(caster, "cast", { ...args, form: "Invented" }));
  assert.equal(caster.spellbooks.Wizard.slots.slots[4].used, 0);
  run(caster, "cast", args);
  const active = reload(caster);
  assert.equal(active.calculateSpeed(), 40);
  assert.ok(active.encounter.effects[0].form.intelligence);
  run(active, "damage", { amount: 1 });
  run(active, "concentration", { success: false });
  assert.equal(active.encounter.effects.length, 0);
  assert.equal(active.tempHitPoints, 0);
  assert.equal(active.currentHitPoints, active.maxHitPoints);
}
const fey = build("Warlock", 5, "XPHB", "Archfey Patron", { abilityScores: { charisma: 16 } });
assert.equal(fey.resources["Steps of the Fey"].currentUses, 3);
const misty = inspect(fey, loader).spells.find(s => s.name === "Misty Step");
assert.ok(misty.payments[0].pool);
run(fey, "cast", { book: misty.book, name: misty.name, payment: 0 });
assert.equal(fey.resources["Steps of the Fey"].currentUses, 2);
assert.equal(fey.spellbooks.Warlock.slots.slots[3].used, 0);

const gear = build("Fighter", 4);
function addGear(name, source) {
  const record = [...index.values()].find(r => r.row.collection === "items" && r.entity === r.parent &&
    r.entity.name === name && r.entity.source === source);
  assert.ok(record, name);
  run(gear, "addItem", { id: record.id });
  return gear.equipment.length - 1;
}
const pack = addGear("Burglar's Pack", "XPHB");
const count = gear.equipment[pack].item.packContents.length;
run(gear, "unpack", { index: pack });
assert.equal(gear.equipment.length, pack + count);
assert.ok(reload(gear).equipment.at(-1).source.sourceId.includes("Burglar's Pack"));
assert.ok(inspect(gear, loader).inventory.weight > 0);
const cube = addGear("Cube of Force", "XDMG");
run(gear, "equip", { index: cube });
if (gear.equipment[cube].item.reqAttune) run(gear, "attune", { index: cube });
const magic = inspect(gear, loader).spells.find(s => s.payments[0]?.index === cube);
const charges = gear.equipment[cube].item.charges;
run(gear, "cast", { name: magic.name, book: magic.book, payment: 0 });
assert.equal(reload(gear).equipment[cube].charges, charges - magic.payments[0].charges);
run(gear, "equip", { index: cube });
invalid(() => run(gear, "cast", { name: magic.name, book: magic.book, payment: 0 }));
const soldier = [...index.values()].find(r => r.row.collection === "backgrounds" && r.entity.name === "Soldier" && r.entity.source === "PHB");
run(gear, "rollRule", { id: soldier.id, table: 0 });
assert.ok(reload(gear).encounter.lastRoll.outcome);

for (const source of ["DMG", "XDMG"]) {
  const i = addGear("Potion of Fire Resistance", source);
  gear.equipment[i].quantity = 2;
  gear.equipment[i].equipped = true;
  assert.equal(inspect(gear, loader).damage, "Normal");
  run(gear, "drink", { index: i });
  assert.equal(gear.equipment[i].quantity, 1);
  assert.equal(inspect(reload(gear), loader).damage, "Resistant");
  run(gear, "shortRest");
  assert.equal(inspect(gear, loader).damage, "Normal");
  const original = gear.abilityScores.getTotal("strength");
  const giant = addGear("Potion of Hill Giant Strength", source);
  run(gear, "drink", { index: giant });
  assert.equal(gear.abilityScores.getTotal("strength"), 21);
  run(gear, "shortRest");
  assert.equal(gear.abilityScores.getTotal("strength"), original);
  gear.currentHitPoints = 1;
  run(gear, "drink", { index: addGear("Potion of Healing", source) });
  assert.equal(gear.currentHitPoints, 1 + gear.encounter.lastRoll.total);
}
const beast = build("Druid", 18, "XPHB", null, { selectedSpells: [
  { name: "Goodberry", source: "XPHB" }, { name: "Revivify", source: "XPHB" },
] });
run(beast, "learnForm", { name: "Wolf" });
run(beast, "start", { name: "Wild Shape", form: "Wolf" });
run(beast, "cast", { book: "Druid", name: "Goodberry", payment: 0 });
assert.ok(inspect(beast, loader).spells.some(o => o.name === "Revivify"));
invalid(() => run(beast, "cast", { book: "Druid", name: "Revivify", payment: 0 }));
const arch = build("Druid", 20);
const slots = arch.spellbooks.Druid.slots.slots;
const original = slots[4].max;
run(arch, "exchange", { name: "Nature Magician", amount: 2 });
assert.equal(slots[4].max, original + 1);
invalid(() => run(arch, "exchange", { name: "Nature Magician", amount: 1 }));
run(arch, "exchange", { name: "Wild Resurgence", amount: 1 });
run(arch, "spend", { name: "Wild Shape" });
run(arch, "exchange", { name: "Wild Shape", level: 1 });
run(arch, "spend", { name: "Wild Shape" });
const spent = reload(arch);
invalid(() => run(spent, "exchange", { name: "Wild Shape", level: 1 }));
run(spent, "turn");
run(spent, "exchange", { name: "Wild Shape", level: 1 });
run(spent, "longRest");
assert.equal(spent.spellbooks.Druid.slots.slots[4].max, original);
const bard = build("Bard", 5, "XPHB", "College of Dance", { abilityScores: { dexterity: 14, charisma: 18 } });
assert.equal(bard.calculateArmorClass(), 13);
run(bard, "equip", { index: bard.equipment.findIndex(e => e.item.name === "Leather Armor") });
assert.equal(bard.calculateArmorClass(), 16);
run(bard, "spend", { name: "Bardic Inspiration" });
run(bard, "exchange", { name: "Bardic Inspiration", level: 1 });
assert.equal(bard.spellbooks.Bard.slots.slots[1].used, 1);
assert.equal(bard.resources["Bardic Inspiration"].currentUses, 4);
const life = build("Cleric", 17, "XPHB", "Life Domain", { abilityScores: { wisdom: 18 } });
life.currentHitPoints = 1;
run(life, "cast", { name: "Cure Wounds", book: "Cleric", payment: 0 });
assert.equal(life.encounter.lastCast.healing, 23);
assert.equal(life.currentHitPoints, 4);

console.log(index.size, "catalog records inspected,", dice, "with dice,", costs, "with resource costs,", loader.spells.length, "spell profiles");

for (const level of [1,4,5,10,11,16,17,20]) {
  for (const spell of loader.spells.filter(s => s.scalingLevelDice)) {
    const profile = spellProfile(spell, 0, level);
    const expected = [spell.scalingLevelDice].flat().map(row =>
      Object.entries(row.scaling).filter(([tier]) => Number(tier) <= level).at(-1)?.[1]).filter(Boolean);
    assert.equal(profile.cantripRolls.length, expected.length, spell.name);
    for (const [i, expression] of expected.entries()) {
      assert.equal(profile.cantripRolls[i].expression, expression.split(" ")[0].startsWith("{") ? undefined : expression.split(" ")[0], spell.name);
      assert.equal(profile.cantripRolls[i].modifier, expression.includes("spellcasting_mod"), spell.name);
    }
  }
  assert.equal(spellProfile(loader.getSpell("Eldritch Blast", "XPHB"), 0, level).cantripRolls.length,
    1 + [5,11,17].filter(n => level >= n).length);
}
const evoker = build("Wizard", 11, "XPHB", "Evoker", {
  abilityScores: { intelligence: 18 }, selectedSpells: [{ name: "Fireball", source: "XPHB" }],
});
run(evoker, "cast", { book: "Wizard", name: "Fireball", payment: 0 });
const blast = evoker.encounter.lastCast.damageRolls[0];
assert.equal(blast.total, blast.dice.reduce((total,n) => total + n, 4));
const diviner = build("Wizard", 8, "XPHB", "Diviner", {
  selectedSpells: [{ name: "See Invisibility", source: "XPHB" }],
});
run(diviner, "useSlot", { name: "Wizard", level: 1 });
run(diviner, "cast", { name: "See Invisibility", book: "Wizard", payment: 0 });
assert.equal(diviner.encounter.lastCast.restoredSlot, 1);
assert.equal(diviner.spellbooks.Wizard.slots.slots[1].used, 0);
const choice = build("Cleric", 7).featureChoices.find(c => c.featureName === "Blessed Strikes");
const potent = build("Cleric", 7, "XPHB", null, { featureSelections: { [choice.id]: ["Potent Spellcasting"] },
  abilityScores: { wisdom: 16 }, selectedSpells: [{ name: "Sacred Flame", source: "XPHB" }] });
run(potent, "cast", { name: "Sacred Flame", book: "Cleric", payment: 0 });
assert.equal(potent.encounter.lastCast.damageRolls[0].bonuses[0].value, 3);
