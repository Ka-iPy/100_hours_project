import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { Character } from "./models/Character.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import SpellListResolver from "./models/SpellListResolver.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const context = new SpellListResolver(loader);
function build(name, level, extra = {}) {
  return builder.build({
    race: "Orc", raceSource: "XPHB",
    abilityScores: { dexterity: 18, wisdom: 16, constitution: 14, strength: 14 },
    classes: [{ name, level, source: "XPHB" }],
    ...extra,
  });
}
function pick(char, name, ...values) {
  const choice = char.featureChoices.find(c => c.featureName === name);
  assert.ok(choice, name);
  return { [choice.id]: values };
}
const reload = char => Character.fromJSON(JSON.parse(JSON.stringify(char)));

for (const bg of loader.backgrounds.filter(b => b.source === "XPHB")) {
  const hero = build("Fighter", 1, { backgrounds: [bg] });
  assert.equal(hero.feats.length, 1, bg.name);
  assert.equal(hero.featureChoices.find(c => c.featureName === "Ability Score Improvement").availableOptions.length, 7);
}
const human = { race: "Human", backgrounds: [{ name: "Guard", source: "XPHB" }] };
const fighter = build("Fighter", 4, human);
assert.equal(fighter.calculateInitiative(), 6);
assert.ok(!fighter.featureChoices.find(c => c.featureName === "Feat").availableOptions.some(o => o.name === "Alert"));
const picks = {
  ...pick(fighter, "Languages", "common sign language", "draconic"),
  ...pick(fighter, "Fighting Style", "Defense"),
  ...pick(fighter, "Ability Score Improvement or feat", "Tough"),
};
const armored = reload(build("Fighter", 4, { ...human, featureSelections: picks }));
assert.deepEqual(armored.proficiencies.languages, ["common", "common sign language", "draconic"]);
assert.equal(armored.calculateArmorClass(), 17);
assert.equal(armored.maxHitPoints, 44);
armored.abilityScores.setBase("dexterity", 20);
armored.armorClass.baseValue++;
armored.refreshEquipmentModifiers();
assert.equal(armored.calculateArmorClass(), 17);
armored.equipment.forEach(e => { e.equipped = false; });
armored.refreshEquipmentModifiers();
assert.equal(armored.calculateArmorClass(), 15);
assert.throws(() => build("Fighter", 4, { ...human, featureSelections:
  pick(fighter, "Ability Score Improvement or feat", "Boon of Speed") }), /Invalid selection/);
const old = build("Fighter", 1, { race: "Dwarf", raceSource: "PHB", backgrounds: [{ name: "Soldier" }] });
assert.equal(old.abilityScores.getTotal("constitution"), 14);
assert.ok(old.featureChoices.some(c => c.featureName === "Feat"));

const cleric = build("Cleric", 7);
assert.ok(!cleric.getFeature("Protector") && !cleric.getFeature("Thaumaturge"));
const cast = build("Cleric", 7, { featureSelections: {
  ...pick(cleric, "Divine Order", "Thaumaturge"),
  ...pick(cleric, "Blessed Strikes", "Divine Strike"),
} });
assert.equal(cast.skillModifier("arcana", "intelligence"), 3);
assert.ok(cast.featureChoices.some(c => c.featureName === "Thaumaturge Cantrip Selection"));
assert.ok(cast.getFeature("Divine Strike") && !cast.getFeature("Potent Spellcasting"));
assert.equal(cast.calculateArmorClass(), 17);
const heavy = build("Cleric", 7, { featureSelections: pick(cleric, "Divine Order", "Protector") });
assert.ok(heavy.proficiencies.armor.includes("heavy") && heavy.proficiencies.weapons.includes("martial"));
assert.equal(build("Bard", 9).skillModifier("athletics", "strength"), 4);
assert.equal(build("Monk", 10).calculateSpeed(), 50);
assert.equal(build("Barbarian", 5).calculateSpeed(), 40);
assert.ok(build("Rogue", 15).proficiencies.isProficient("charisma"));
assert.equal(build("Monk", 20).abilityScores.getTotal("dexterity"), 22);
const elf = build("Wizard", 2, { race: "Elf" });
assert.equal(build("Wizard", 2, { race: "Elf", featureSelections: pick(elf, "Spell list", "Wood Elf") }).calculateSpeed(), 35);
const tiefling = build("Wizard", 1, { race: "Tiefling" });
const fiend = build("Wizard", 1, { race: "Tiefling", featureSelections: pick(tiefling, "Spell list", "Chthonic") });
assert.ok(fiend.traitGrants.some(t => t.key === "resist" && t.value === "necrotic"));
const gnome = build("Fighter", 1, { race: "Gnome" });
assert.deepEqual(gnome.spellbooks, {});
const forest = build("Fighter", 1, { race: "Gnome", featureSelections: pick(gnome, "Gnomish Lineage", "Forest Gnome") });
assert.deepEqual(forest.spellbooks["Forest Gnome"].cantripsKnown.map(s => s.name), ["Minor Illusion"]);

const wizard = context.getSpellSelectionContext("Wizard", "XPHB", 1);
assert.equal(wizard.numSelectable, 6);
assert.equal(wizard.numPrepared, 4);
const spells = build("Wizard", 1, { selectedSpells: wizard.spells.slice(0, 6) }).spellbooks.Wizard;
assert.equal(spells.known.length, 6);
assert.equal(spells.prepared.length, 4);
const ranger = context.getSpellSelectionContext("Ranger", "XPHB", 1);
assert.equal(ranger.maxSpellLevel, 1);
assert.ok(ranger.alwaysPrepared.some(s => s.name === "Hunter's Mark"));
assert.ok(!ranger.spells.some(s => s.name === "Hunter's Mark"));
const warlock = build("Warlock", 1);
assert.deepEqual(warlock.spellbooks.Warlock.known, []);
const tome = build("Warlock", 1, { featureSelections: pick(warlock, "Eldritch Invocations", "Pact of the Tome") });
const rituals = tome.featureChoices.find(c => c.featureName.includes("Level 1 Spell"));
assert.equal(rituals.count, 2);
assert.ok(rituals.availableOptions.every(o => loader.getSpell(o.name, o.source).meta.ritual));
const senior = build("Warlock", 17);
const arcana = senior.featureChoices.filter(c => c.featureName.startsWith("Mystic Arcanum"));
assert.deepEqual(arcana.map(c => c.source.level), [11, 13, 15, 17]);
const arcanist = build("Warlock", 17, { featureSelections: Object.fromEntries(
  arcana.map(c => [c.id, [c.availableOptions[0].name]]),
) });
assert.deepEqual(arcanist.spellbooks.Warlock.known.filter(s => s.arcanum).map(s => s.level), [6, 7, 8, 9]);
const fifth = build("Warlock", 5);
const invocations = fifth.featureChoices.find(c => c.featureName === "Eldritch Invocations");
assert.deepEqual(invocations.availableOptions.find(o => o.name === "Thirsting Blade").requires, [["Pact of the Blade"]]);
const depends = ["Thirsting Blade", "Eldritch Mind", "Devil's Sight", "Mask of Many Faces", "Misty Visions"];
assert.throws(() => build("Warlock", 5, { featureSelections: { [invocations.id]: depends } }), /Invalid selection/);
depends[4] = "Pact of the Blade";
assert.ok(build("Warlock", 5, { featureSelections: { [invocations.id]: depends } }).getFeature("Thirsting Blade"));
const storm = { classes: [{ name: "Barbarian", source: "PHB", subclass: "Path of the Storm Herald", subclassSource: "XGE", level: 14 }] };
const sea = build("Barbarian", 14, { ...storm, featureSelections: pick(build("Barbarian", 14, storm), "Storm Aura", "Sea") });
assert.ok(sea.traitGrants.some(t => t.key === "resist" && t.value === "lightning"));
assert.ok(!sea.getFeature("Desert"));
const genie = { classes: [{ name: "Warlock", source: "PHB", subclass: "The Genie", subclassSource: "TCE", level: 6 }] };
const marid = build("Warlock", 6, { ...genie, featureSelections: pick(build("Warlock", 6, genie), "Genie Kind", "Marid") });
assert.ok(marid.traitGrants.some(t => t.key === "resist" && t.value === "cold"));
console.log("Revised origins, classes, feat slots, conditional modifiers and spell choices passed.");
