import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Equipment } from "./models/Character.js";
import { act, inspect } from "./models/rules/RulesEngine.js";
import { checkComponents, consumeComponents } from "./models/rules/Components.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (name, level, source = "XPHB", extra = {}) => builder.build({
  race: "Human", raceSource: "PHB", classes: [{ name, source, level }], wearArmor: false, wearShield: false, ...extra,
});
const spell = (name, source) => loader.getSpell(name, source) || loader.getSpell(name, source === "XPHB" ? "PHB" : "XPHB");
const give = (char, name, source, quantity = 1) => char.equipment.push(new Equipment({ item: loader.getItem(name, source), quantity, equipped: true }));

// Real catalog: V/S/M free material, focus or pouch satisfies.
const wiz = build("Wizard", 5, "XPHB", { selectedSpells: [{ name: "Fireball", source: "XPHB" }] });
const fire = spell("Fireball", "XPHB");
wiz.equipment = [];
let d = checkComponents(wiz, fire);
assert.equal(d.ok, false);
assert.match(d.reasons.join(" "), /focus|pouch|material/i);
give(wiz, "Component Pouch", "PHB");
d = checkComponents(wiz, fire);
assert.equal(d.ok, true);
assert.equal(d.material.source, "pouch");
assert.deepEqual(d.consumes, []);

// Arcane focus (real SCF item) also satisfies free material.
const sor = build("Sorcerer", 5, "XPHB");
sor.equipment = [];
give(sor, "Crystal", "PHB");
const firePHB = spell("Fireball", "PHB");
d = checkComponents(sor, firePHB, { focusType: "arcane" });
assert.equal(d.ok, true);
assert.equal(d.material.source, "focus");

// Costly non-consumed material: inventory diamond with enough value works.
const chr = build("Sorcerer", 5, "PHB");
const chrom = spell("Chromatic Orb", "XPHB");
give(chr, "Diamond", "DMG");
d = checkComponents(chr, chrom);
assert.equal(d.ok, true);
assert.equal(d.material.matched.name, "Diamond");
assert.equal(d.components.material.gpCost, 50);
assert.deepEqual(d.consumes, []); // not consumed

// Costly consumed material: selected by inventory and consumed only after success.
const clr = build("Cleric", 5, "XPHB");
const rev = spell("Revivify", "XPHB");
give(clr, "Diamond", "DMG", 1);
d = checkComponents(clr, rev);
assert.equal(d.ok, true);
assert.equal(d.consumes.length, 1);
const before = clr.equipment.find(e => e.item.name === "Diamond").quantity;
const consumed = consumeComponents(clr, d);
assert.deepEqual(consumed.consumed[0].name, "Diamond");
assert.equal(clr.equipment.find(e => e.item.name === "Diamond"), undefined); // quantity removed
assert.equal(before, 1);

// Failed check must not consume.
const clr2 = build("Cleric", 5, "XPHB");
give(clr2, "Diamond", "DMG", 1);
const bad = checkComponents(clr2, rev, { canSpeak: false });
assert.equal(bad.ok, false);
assert.throws(() => consumeComponents(clr2, bad), /failed spell check/);
assert.equal(clr2.equipment.find(e => e.item.name === "Diamond").quantity, 1);

// Verbal/somatic/incapacitation/casting conditions.
const silenced = checkComponents(wiz, spell("Healing Word", "XPHB"), { canSpeak: false });
assert.equal(silenced.ok, false);
assert.match(silenced.reasons.join(" "), /Verbal/);
const bound = checkComponents(wiz, fire, { freeHand: false });
assert.equal(bound.ok, false);
assert.match(bound.reasons.join(" "), /Somatic/);
wiz.conditions.push("incapacitated");
const incap2 = checkComponents(wiz, fire, {});
assert.equal(incap2.ok, false);
wiz.conditions = [];

// Raging / polymorphed block casting.
const rage = build("Barbarian", 3, "XPHB");
act(rage, { type: "start", name: "Rage" }, loader);
d = checkComponents(rage, spell("Shield", "XPHB"), {});
assert.equal(d.ok, false);
assert.match(d.reasons.join(" "), /raging/i);
const poly = build("Druid", 5, "XPHB");
poly.encounter.effects.push({ key: "Polymorph", name: "Polymorph", remaining: 10 });
d = checkComponents(poly, fire, {});
assert.equal(d.ok, false);
assert.match(d.reasons.join(" "), /polymorphed/i);

// Ritual allowed only when spell has ritual tag.
const ident = spell("Identify", "PHB");
assert.equal(checkComponents(wiz, ident, { ritual: true }).ok, false);
d = checkComponents(wiz, ident, { ritual: true, materialAvailable: true });
assert.equal(d.ok, true);
assert.equal(d.ritual.allowed, true);
const wish = spell("Wish", "XPHB");
d = checkComponents(wiz, wish, { ritual: true });
assert.equal(d.ok, false);
assert.match(d.reasons.join(" "), /ritual/i);

// Scrying: costly focus material fact can be represented by explicit player input.
const scry = spell("Scrying", "XPHB");
d = checkComponents(wiz, scry, { materialAvailable: true });
assert.equal(d.ok, true);
assert.equal(d.material.source, "provided at the table");
assert.deepEqual(d.consumes, []);

// Real inventory match for explicit named costly item (Plane Shift forked rod).
const ps = spell("Plane Shift", "XPHB");
const wiz2 = build("Wizard", 13, "XPHB");
give(wiz2, "Rod", "PHB"); // real item, cheap; should not satisfy 250gp cost
d = checkComponents(wiz2, ps);
assert.equal(d.ok, false);
give(wiz2, "Diamond", "DMG", 1); // price alone is insufficient
d = checkComponents(wiz2, ps);
assert.equal(d.ok, false);
// Explicit selection path for precise table/player fact.
const idx = wiz2.equipment.findIndex(e => e.item.name === "Rod");
d = checkComponents(wiz2, ps, { materialItemIndex: idx, materialAvailable: false, requireNameMatch: true, materialName: "forked metal rod" });
assert.equal(d.ok, false); // wrong cheap item explicitly selected


const run = (c, type, opts) => act(c, { type, ...opts }, loader);
const caster = (name, source, subclass, spells, level = 9) => build(name, level, source, {
  classes: [{ name, level, source, subclass, subclassSource: source }],
  selectedSpells: spells.map(name => ({ name, source })),
});
for (const source of ["PHB", "XPHB"]) {
  const diviner = caster("Wizard", source, source === "PHB" ? "School of Divination" : "Diviner", ["See Invisibility"]);
  for (const level of [1, 2]) run(diviner, "useSlot", { name: "Wizard", level });
  const payment = inspect(diviner, loader).spells.find(o => o.name === "See Invisibility").payments.findIndex(p => p.level === 4);
  const cast = restoreSlot => run(diviner, "cast", { name: "See Invisibility", book: "Wizard", payment, restoreSlot });
  const slots = diviner.spellbooks.Wizard.slots.slots;
  assert.throws(() => cast(3), /lower-level/);
  assert.equal(slots[4].used, 0);
  cast(1);
  assert.equal(slots[1].used, 0);
  assert.equal(slots[2].used, 1);
  run(diviner, "end", { name: "external|See Invisibility" });
  cast(0);
  assert.equal(slots[2].used, 1);
  const guard = caster("Wizard", source, source === "PHB" ? "School of Abjuration" : "Abjurer", ["Shield"]);
  const shield = createWard => run(guard, "cast", { book: "Wizard", name: "Shield", payment: 0, createWard });
  shield(false);
  assert.equal(guard.encounter.ward, undefined);
  run(guard, "round");
  shield(true);
  assert.ok(guard.encounter.ward > 0);

  const cleric = caster("Cleric", source, "Life Domain", ["Revivify", "Healing Word"]);
  const paid = cleric.spellbooks.Cleric.slots.slots[3];
  const revive = args => run(cleric, "cast", { name: "Revivify", book: "Cleric", payment: 0, ...args });
  assert.throws(() => revive({}), /material/);
  give(cleric, "Diamond", "DMG", 2);
  assert.throws(() => revive({ materialItemIndex: 0 }), /material/);
  run(cleric, "context", { fields: { silenced: true } });
  assert.throws(() => revive({}), /Verbal/);
  assert.equal(paid.used, 0);
  assert.equal(cleric.equipment.at(-1).quantity, 2);
  run(cleric, "context", { fields: { silenced: false } });
  revive({});
  assert.equal(paid.used, 1);
  assert.equal(cleric.equipment.at(-1).quantity, 1);
  assert.equal(cleric.encounter.lastCast.components.consumed[0].name, "Diamond");
  revive({ materialAvailable: true });
  assert.equal(cleric.equipment.at(-1).quantity, 1);
}
for (const entry of loader.spells) {
  const decision = checkComponents(wiz, entry);
  assert.equal(typeof decision.ok, "boolean", entry.name);
  if (entry.components?.m?.cost > 0) assert.equal(decision.ok, false, entry.name);
}
console.log("Components, spell costs, Expert Divination and Arcane Ward passed");
for (const [name, roll] of [["Guidance", "check"], ["Resistance", "save"]]) {
  const c = caster("Cleric", "PHB", "Life Domain", [name]);
  give(c, "Amulet", "PHB");
  run(c, "cast", { name, payment: 0, self: true, book: "Cleric" });
  run(c, "context", { fields: { roll } });
  run(c, "rollTest", { target: 14, deferBonus: true });
  const before = c.encounter.lastTest.total;
  assert.equal(c.encounter.lastTest.pending.name, name);
  assert.equal(c.encounter.effects.length, 1);
  run(c, "claimBonus");
  assert.ok(c.encounter.lastTest.total > before && c.encounter.lastTest.total <= before + 4);
  assert.equal(c.encounter.lastTest.success, c.encounter.lastTest.total >= 14);
  assert.equal(c.encounter.effects.length, 0);
  assert.throws(() => run(c, "claimBonus"), /expired/);
}
console.log("Deferred legacy Guidance and Resistance passed");
