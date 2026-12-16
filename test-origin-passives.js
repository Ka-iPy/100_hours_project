import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character } from "./models/Character.js";
import { act } from "./models/rules/RulesEngine.js";
import { evaluate } from "./models/rules/ModifierEngine.js";
import { selectionId } from "./utils/featureSelectability.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);

function setup(race, raceSource, subrace, subraceSource, selections = {}, previous) {
  const options = {
    race, raceSource, subrace, subraceSource,
    classes: [{ name: "Fighter", level: 3, source: "PHB" }], preview: true, abilityScores: { strength: 16 }, featureSelections: selections, previous,
  };
  const char = builder.build(options);
  const source = subrace ? char.subrace : char.race;
  return { char, source, traits: key => char.traitGrants.filter(t => t.key === key) };
}

function chosen(race, raceSource, subrace, subraceSource, name, picks) {
  const probe = setup(race, raceSource, subrace, subraceSource);
  const choice = probe.char.featureChoices.find(c => c.featureName === name);
  assert.ok(choice, "missing choice " + name);
  assert.equal(choice.count, picks.length);
  return setup(race, raceSource, subrace, subraceSource,
    { [selectionId(probe.source, name)]: picks });
}

const dhampir = setup("Dhampir", "VRGR");
assert.equal(dhampir.char.featureChoices.find(c => c.featureName === "Skills").count, 2);
const skilled = chosen("Dhampir", "VRGR", null, null, "Skills", ["arcana", "history"]);
assert.ok(skilled.char.proficiencies.skills.arcana.proficient);
assert.ok(skilled.char.proficiencies.skills.history.proficient);

const reborn = chosen("Reborn", "VRGR", null, null, "Skills", ["athletics", "stealth"]);
assert.ok(reborn.char.proficiencies.skills.athletics.proficient);
assert.ok(reborn.char.proficiencies.skills.stealth.proficient);

const khoravar = chosen("Khoravar", "EFA", null, null, "Proficiencies", ["thieves' tools"]);
assert.ok(khoravar.char.proficiencies.tools.includes("thieves' tools"));

const vahadar = chosen("Elf (Kaladesh)", "PSK", "Vahadar", "PSK", "Languages", ["druidic"]);
assert.ok(vahadar.char.proficiencies.languages.includes("druidic"));

const ixalan = setup("Goblin", "PSZ", "Ixalan", "PSX");
assert.deepEqual(ixalan.traits("climb").map(t => t.value), [25]);
const heavy = ixalan.char.equipment.find(e => e.item.type === "HA");
assert.ok(heavy);
heavy.equipped = true;
assert.equal(evaluate(ixalan.char).rows.find(r => r.kind === "climb").active, false);

const aquatic = setup("Half-Elf", "PHB", "Variant; Aquatic Elf Descent", "SCAG");
const variant = aquatic.char.featureChoices.find(c => c.featureName === "Aquatic Elf Descent");
assert.deepEqual(variant.availableOptions.map(o => o.name), ["Skill Versatility", "Swim"]);
const swim = setup("Half-Elf", "PHB", "Variant; Aquatic Elf Descent", "SCAG",
  { [selectionId(aquatic.source, "Aquatic Elf Descent")]: ["Swim"] });
assert.deepEqual(swim.traits("swim").map(t => t.value), [30]);
assert.equal(swim.char.proficiencies.tools.length, 0);

const duergar = setup("Dwarf", "PHB", "Duergar", "MTF");
assert.equal(duergar.traits("resist").filter(t => t.value === "poison").length, 1);
assert.equal(duergar.traits("darkvision").length, 1);

const draconblood = setup("Dragonborn", "PHB", "Draconblood", "EGW");
assert.equal(draconblood.traits("resist").length, 0);

const dwarf = setup("Dwarf", "XPHB");
assert.equal(dwarf.traits("tremorsense").length, 0);

const deep = setup("Gnome", "PHB", "Deep", "MTF");
assert.equal(deep.traits("size").length, 1);
assert.deepEqual(deep.traits("size").map(t => t.value), ["S"]);

const finding = setup("Half-Orc", "PHB", "Variant; Mark of Finding", "ERLW");
assert.deepEqual(finding.traits("darkvision").map(t => t.value), [60]);

const kh = Character.fromJSON(JSON.parse(JSON.stringify(khoravar.char)));
const replace = name => act(kh, { type: "replaceTraining", name }, loader);
assert.throws(() => replace("perception"), /long rest/);
const passive = kh.passivePerception;
act(kh, { type: "longRest" }, loader);
replace("perception");
assert.ok(!kh.proficiencies.tools.includes("thieves' tools"));
assert.equal(kh.passivePerception, passive + kh.calculateProficiencyBonus());
assert.throws(() => replace("athletics"), /long rest/);

const half = (name, value) => chosen("Half-Elf", "PHB", "Variant; " + name + " Descent", "SCAG", name + " Descent", [value]).char;
const quick = half("Wood Elf", "Fleet of Foot");
assert.equal(quick.speed.calculate(), 35);
assert.ok(!quick.proficiencies.weapons.includes("longbow"));
assert.ok(!quick.featureChoices.some(c => c.source.category === "subrace" && c.featureName === "Skills"));
const trained = half("Moon Elf or Sun Elf", "Elf Weapon Training");
assert.ok(trained.proficiencies.weapons.includes("longbow"));
assert.ok(!trained.featureChoices.some(c => c.source.category === "subrace" && c.featureName === "Skills"));
const versatility = half("Drow", "Skill Versatility");
assert.ok(!Object.values(versatility.spellbooks).some(b => b.cantripsKnown.some(s => s.name === "Dancing Lights")));
assert.ok(Object.values(half("Drow", "Drow Magic").spellbooks).some(b => b.cantripsKnown.some(s => s.name === "Dancing Lights")));

const before = setup("Aarakocra", "EEPC").char;
const after = (picks, previous = before) => setup("Reborn", "VRGR", null, null, picks, previous).char;
const inherit = after({}).featureChoices.find(c => c.featureName.startsWith("Ancestral Legacy · fly"));
assert.ok(inherit);
const retained = after({ [inherit.id]: ["Keep"] });
assert.ok(retained.traitGrants.some(t => t.key === "fly" && t.value === 50));
assert.ok(!retained.featureChoices.some(c => c.source.category === "race" && c.featureName === "Skills"));
const repeat = after(retained.featureSelections, Character.fromJSON(JSON.parse(JSON.stringify(retained))));
assert.deepEqual(repeat.encounter.ancestralLegacy, retained.encounter.ancestralLegacy);
const declined = after({ [inherit.id]: ["Release"] });
assert.ok(!declined.traitGrants.some(t => t.key === "fly"));
assert.ok(declined.featureChoices.some(c => c.source.category === "race" && c.featureName === "Skills"));
const elves = setup("Elf", "PHB", "High", "PHB").char;
const perception = after({}, elves).featureChoices.find(c => c.featureName.endsWith("· perception"));
assert.ok(after({ [perception.id]: ["Keep"] }, elves).proficiencies.skills.perception.proficient);

console.log("Origin passives: ancestral inheritance, alternate grants and rest replacement passed.");
