import assert from "node:assert/strict";

import { Character, Equipment } from "./models/Character.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { act, refresh } from "./models/rules/RulesEngine.js";
import { itemSpells, payItem } from "./models/rules/Inventory.js";
import { instanceItem, spendCharges } from "./models/rules/ItemMagic.js";
import loader from "./data/loader.js";
import { itemSpellCosts, planarCheck } from "./models/rules/ItemSpells.js";

await loader.loadAll();

function byName(name, source) {
  const item = source ? loader.getItem(name, source) : (loader.getItem(name, "DMG") || loader.getItem(name, "XDMG") || loader.items.find(i => i.name === name));
  assert.ok(item, `missing item ${name}|${source || "?"}`);
  return item;
}

function costMap(item) {
  const costs = itemSpellCosts(item);
  return { costs, bySpell: new Map(costs.map(c => [c.name.toLowerCase() + "|" + c.source.toLowerCase(), c])) };
}

// Structured charge wand (explicit)
{
  const item = byName("Wand of Fireballs", "DMG");
  const { costs, bySpell } = costMap(item);
  assert.equal(costs.length, 1);
  const c = bySpell.get("fireball|phb");
  assert.ok(c);
  assert.equal(c.mode, "charges");
  assert.equal(c.amount, 1);
  assert.equal(c.available, 7);
  assert.equal(c.recharge, "dawn");
}

// Structured variable charge staff (explicit multiple spells)
{
  const item = byName("Staff of Fire", "DMG");
  const { costs } = costMap(item);
  const byNameMode = Object.fromEntries(costs.map(c => [c.name.toLowerCase(), c]));
  assert.equal(byNameMode["burning hands"].mode, "charges");
  assert.equal(byNameMode["burning hands"].amount, 1);
  assert.equal(byNameMode["fireball"].amount, 3);
  assert.equal(byNameMode["wall of fire"].amount, 4);
  assert.ok(costs.every(c => c.available === 10 && c.recharge === "dawn"));
}

// Daily structured (explicit 1/day)
{
  const item = byName("Cape of the Mountebank", "DMG");
  const { costs } = costMap(item);
  assert.deepEqual(costs.map(c => ({ name: c.name.toLowerCase(), mode: c.mode, amount: c.amount })), [
    { name: "dimension door", mode: "daily", amount: 1 },
  ]);
}

// Daily-each structured (Driftglobe daylight 1/day, light at will)
{
  const item = byName("Driftglobe", "DMG");
  const { costs } = costMap(item);
  const light = costs.find(c => c.name.toLowerCase() === "light");
  const daylight = costs.find(c => c.name.toLowerCase() === "daylight");
  assert.equal(light.mode, "will");
  assert.equal(light.amount, 1);
  assert.equal(daylight.mode, "daily");
  assert.equal(daylight.amount, 1);
  assert.equal(daylight.each, true);
}

// Limited consumable-like structured (necklace beads) - finite count evidenced
{
  const item = byName("Necklace of Fireballs", "DMG");
  const { costs } = costMap(item);
  assert.equal(costs.length, 1);
  assert.equal(costs[0].name.toLowerCase(), "fireball");
  assert.equal(costs[0].mode, "limited");
  assert.equal(costs[0].amount, 9);
}

// Unstructured but explicit action+check (Amulet of the Planes DMG)
{
  const item = byName("Amulet of the Planes", "DMG");
  const { costs } = costMap(item);
  assert.equal(costs.length, 1);
  assert.equal(costs[0].name.toLowerCase(), "plane shift");
  assert.equal(costs[0].mode, "will");
  assert.match(costs[0].constraint || "", /DC 15 Intelligence check/);
}

// Unstructured but explicit consume/use (Bottled Breath)
{
  const item = byName("Bottled Breath", "PotA");
  const { costs } = costMap(item);
  assert.equal(costs.length, 1);
  assert.equal(costs[0].name.toLowerCase(), "gust of wind");
  assert.equal(costs[0].mode, "consume");
  assert.equal(costs[0].amount, 1);
}

// Unsupported/ambiguous unstructured: no explicit cast cost for spell names in text -> []
{
  const item = byName("Alchemical Compendium", "TCE");
  const { costs } = costMap(item);
  assert.deepEqual(costs, []);
}

// Unsupported/ambiguous: spell list with no per-cast cost, just "contains spells" / focus
{
  const item = byName("Astromancy Archive", "TCE");
  const { costs } = costMap(item);
  assert.deepEqual(costs, []);
}

// Until an individual copy has been rolled, no bead is guaranteed.
{
  const item = byName("Necklace of Prayer Beads", "DMG");
  const { costs } = costMap(item);
  assert.deepEqual(costs, []);
}

// Explicit single-use from text in structured charges? Ring of Three Wishes
{
  const item = byName("Ring of Three Wishes", "DMG");
  const { costs } = costMap(item);
  assert.equal(costs.length, 1);
  assert.equal(costs[0].name.toLowerCase(), "wish");
  assert.equal(costs[0].mode, "charges");
  assert.equal(costs[0].amount, 1);
}

// Item with attachedSpells absent
{
  const item = byName("Chime of Opening", "DMG");
  assert.deepEqual(itemSpellCosts(item), []);
}


const builder = new CharacterBuilder(loader);
const hero = builder.build({ race: "Human", raceSource: "PHB", classes: [{ name: "Wizard", level: 9, source: "PHB" }] });
const wear = (...items) => {
  hero.equipment = items.map(item => new Equipment({ item, equipped: true, attuned: true }));
  hero.encounter.effects = [];
  refresh(hero, loader);
  return hero.equipment[0];
};
const options = () => itemSpells(hero, loader);
const cast = (option, payment = 0) => act(hero, { type: "cast", name: option.name, book: option.book, payment }, loader);
const reload = () => Character.fromJSON(JSON.parse(JSON.stringify(hero)));
const wand = wear(byName("Wand of Fireballs", "DMG"));
assert.deepEqual(options()[0].payments.map(p => p.level), [3,4,5,6,7,8,9]);
cast(options()[0], 2);
assert.equal(wand.charges, 4);
assert.equal(hero.encounter.lastCast.level, 5);
assert.equal(hero.encounter.lastCast.damage, "10d6");
assert.throws(() => cast(options()[0], 4));
assert.equal(wand.charges, 4);
assert.equal(spendCharges(wand, 4, () => 1).destroyed, true);
assert.equal(wand.quantity, 0);
for (const source of ["DMG", "XDMG"]) {
  const ring = wear(byName("Ring of Three Wishes", source));
  assert.equal(ring.item.charges, 3);
  for (let i = 0; i < 3; i++) cast(options()[0]);
  assert.equal(ring.item.nonmagical, true);
  assert.equal(options().length, 0);
  assert.ok(!reload().equipment[0].item.attachedSpells);
  const robe = wear(byName("Robe of Stars", source));
  assert.equal(options()[0].name, "Magic Missile");
  cast(options()[0]);
  assert.equal(hero.encounter.lastCast.level, 5);
  assert.equal(robe.charges, 5);
  const beads = byName("Necklace of Prayer Beads", source);
  const copy = instanceItem(beads, sides => sides === 4 ? 1 : 7);
  assert.ok(!beads.magicContents);
  wear(copy);
  assert.deepEqual(reload().equipment[0].item.magicContents.beads, [7, 7, 7]);
  assert.equal(options()[0].payments.length, 3);
  assert.equal(options().length, source === "DMG" ? 2 : 1);
  cast(options()[0]);
  assert.equal(hero.encounter.lastCast.level, 2);
  assert.ok(options().every(o => o.payments.length === 2));
  act(hero, { type: "dawn" }, loader);
  assert.ok(options().every(o => o.payments.length === 3));
  const necklace = instanceItem(byName("Necklace of Fireballs", source), () => 6);
  wear(necklace);
  assert.equal(options()[0].payments.length, 9);
  cast(options()[0], 8);
  assert.equal(hero.encounter.lastCast.damage, source === "DMG" ? "16d6" : "12d6");
  assert.ok(!hero.equipment.length);
}
const first = wear(byName("Cubic Gate", "DMG"), byName("Cubic Gate", "DMG"));
cast(options()[0]);
assert.equal(first.charges, 2);
assert.equal(hero.equipment[1].charges, undefined);
wear(byName("Tablet of Reawakening", "HAT-LMI"));
cast(options()[0]);
assert.equal(hero.equipment.length, 0);
const chime = wear(byName("Chime of Opening", "XDMG"));
for (let i = 0; i < 10; i++) cast(options()[0]);
assert.equal(chime.quantity, 0);
assert.equal(hero.equipment.length, 0);
wear(byName("Crystal Ball of Mind Reading", "DMG"));
assert.deepEqual(options().map(o => o.name), ["Scrying"]);
cast(options()[0]);
cast(options().find(o => o.name === "Detect Thoughts"));
assert.equal(hero.encounter.effects.length, 2);
assert.equal(hero.encounter.effects.filter(e => e.concentration).length, 1);
act(hero, { type: "end", name: "external|Scrying" }, loader);
assert.equal(hero.encounter.effects.length, 0);
wear(byName("Amulet of the Planes", "XDMG"));
const context = hero.encounter;
assert.equal(planarCheck(hero, "arcana", sides => sides === 20 ? 1 : sides === 100 ? 83 : 5).destination, "Hades");
assert.equal(hero.encounter, context);
assert.ok(planarCheck(hero, "intelligence", () => 20).test.success);
wear(byName("Witchlight Watch", "WBtW"));
const watch = () => options().find(o => o.name === "Invisibility");
payItem(hero, watch().payments[0], () => 2);
assert.ok(watch());
payItem(hero, watch().payments[0], () => 3);
assert.ok(!watch());
act(hero, { type: "dawn" }, loader);
assert.ok(watch());
const unresolved = [];
for (const item of loader.items) for (const cost of itemSpellCosts(instanceItem(item, () => 1))) {
  if (!loader.getSpell(cost.name, cost.source.toUpperCase())) unresolved.push([item.name, cost.name]);
}
assert.deepEqual(unresolved, []);
console.log("Item casts, levels, depletion, linked spells, random contents and recharge timing passed.");
