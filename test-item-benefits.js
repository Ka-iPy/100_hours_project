import assert from "node:assert/strict";

import { Equipment } from "./models/Character.js";
import { attacksAvailable } from "./models/rules/Combat.js";
import { imbue } from "./models/rules/Infusions.js";
import { itemOptions, itemReactions } from "./models/rules/ItemBenefits.js";
import { evaluate } from "./models/rules/ModifierEngine.js";
import { actorData } from "./models/rules/Participants.js";
import { materialize } from "./utils/item_variants.js";
import { add, advance, bad, begin, board, build, die, loader, participant, reload, run } from "./tests/encounter.js";

const art = () => build("Artificer", 14, "EFA");
const equipped = item => new Equipment({ item, equipped: true, attuned: !!item.reqAttune });
const infusion = (base, name) => {
  const rule = loader.getOptionalFeatures("AI").find(o => o.name === name);
  return equipped(imbue(equipped(loader.getItem(base, "PHB")), { infusion: rule }, 14));
};
const prepare = hero => {
  hero.encounter.effects.push({ name: "Fly", key: "Fly", concentration: true, remaining: 10 });
  hero.encounter.concentrationDC = 10;
};
const sharp = "Mind Sharpener";
const push = "Repulsion Shield";
for (const revised of [true, false]) {
  const hero = art();
  hero.equipment = [revised ? equipped(loader.getItem(sharp, "EFA")) : infusion("Leather Armor", sharp)];
  assert.deepEqual(itemReactions(hero), [sharp]);
  prepare(hero);
  const test = { type: "concentration", roll: true, sharpen: true };
  run(hero, test, die(20));
  assert.equal(hero.equipment[0].charges, undefined);
  assert.equal(hero.encounter.lastTest.success, true);
  hero.encounter.concentrationDC = 25;
  run(hero, test, die(1));
  assert.equal(hero.equipment[0].charges, 3);
  assert.equal(hero.encounter.lastTest.overriddenBy, sharp);
  assert.ok(hero.encounter.effects.some(e => e.concentration));
  hero.encounter.concentrationDC = 25;
  bad(hero, () => run(hero, test, die(1)));
  run(hero, { ...test, sharpen: false }, die(1));
  assert.ok(!hero.encounter.effects.some(e => e.concentration));
  assert.equal(hero.equipment[0].charges, 3);
  const fighter = art();
  const shield = revised ? equipped(loader.getItem(push, "EFA")) : infusion("Shield", push);
  fighter.equipment = [shield];
  const bear = add(fighter, "Brown Bear");
  begin(fighter, [bear,"self"]);
  const attack = { action: 0, target: "self", reaction: push, repel: 10 };
  bad(fighter, () => board(fighter, "creatureAction", { ...attack, repel: 7 }, die(20)));
  const outcome = board(fighter, "creatureAction", attack, die(20));
  assert.equal(participant(fighter, bear).position.x, 15);
  assert.equal(shield.charges, 3);
  assert.equal(participant(fighter, "self").budget.reaction, 0);
  assert.equal(outcome.attacks[1].prevented, "Pushed out of reach");
}
{
  const hero = art();
  const name = "Armor of Magical Strength";
  hero.equipment = [infusion("Leather Armor", name)];
  Object.assign(hero.encounter, { roll: "check", check: "strength", skill: "none" });
  run(hero, { type: "rollTest", target: 15, magicalStrength: true }, die(10));
  assert.equal(hero.encounter.lastTest.itemBonus.value, 4);
  assert.equal(hero.encounter.lastTest.total, 17);
  const wolf = add(hero, "Wolf");
  begin(hero, [wolf, "self"]);
  const bite = board(hero, "creatureAction", { target: "self", reaction: name, action: 0 }, die(20)).attacks[0];
  assert.match(bite.item.name, /Armor of Magical Strength/);
  assert.ok(!actorData(hero, participant(hero, "self")).has("prone"));
  assert.equal(hero.equipment[0].charges, 4);
}
{
  const hero = art();
  hero.equipment = [infusion("Plate Armor", "Arcane Propulsion Armor")];
  assert.ok(attacksAvailable(hero, loader).some(a => a.dice === "1d8" && a.type === "force" && a.thrown));
  const robe = equipped(loader.getItem("Helm of Awareness", "EFA"));
  hero.equipment.push(robe);
  hero.encounter.roll = "initiative";
  assert.equal(evaluate(hero).rollMode, "Advantage");
}
{
  const hero = art();
  const weapon = infusion("Longsword", "Radiant Weapon");
  weapon.wielded = true;
  hero.equipment = [weapon];
  const wolf = add(hero, "Wolf");
  begin(hero, [wolf, "self"]);
  let n = 0;
  const bite = board(hero, "creatureAction", { target: "self", action: 0, reaction: "Radiant Weapon" },
    sides => sides === 20 && !n++ ? 20 : 1).attacks[0];
  assert.equal(bite.item.save.success, false);
  assert.ok(actorData(hero, participant(hero, wolf)).has("blinded"));
  assert.equal(reload(hero).equipment[0].charges, 3);
}
const use = (hero, op, extra = {}) => run(hero, { type: "activateItem", index: 0, op, ...extra });
for (const revised of [false, true]) {
  const hero = build("Wizard", 8);
  const ring = "Spell-Refueling Ring";
  const base = new Equipment({ item: { name: "Ring", source: "PHB" } });
  const rule = loader.getOptionalFeatures("AI").find(o => o.name === ring);
  const entry = equipped(revised ? loader.getItem(ring, "EFA") : imbue(base, { infusion: rule }, 14));
  hero.equipment = [entry];
  const pool = hero.spellbooks.Wizard.slots.slots;
  pool[3].used = 2;
  pool[4].used = 1;
  entry.attuned = false;
  const refuel = level => use(hero, "refuel", { level, book: "Wizard" });
  bad(hero, () => refuel(3));
  entry.attuned = true;
  add(hero);
  begin(hero);
  assert.deepEqual(itemOptions(hero)[0].slots, [{ name: "Wizard", level: 3, used: 2 }]);
  bad(hero, () => refuel(4));
  bad(hero, () => refuel(2));
  bad(hero, () => use(hero, "refuel", { level: 3, book: "Warlock" }));
  refuel(3);
  assert.equal(pool[3].used, 1);
  const { budget } = participant(hero, "self");
  assert.equal(budget.bonus, Number(!revised));
  assert.equal(budget.action, Number(revised));
  board(hero, "close");
  bad(hero, () => refuel(3));
  const stored = reload(hero);
  run(stored, { type: "attune", index: 0 });
  stored.equipment[0].item.weight = 0.01;
  stored.equipment.push(equipped(loader.getItem("Backpack", "XPHB")));
  run(stored, { type: "store", index: 0, containerIndex: 1, volume: 0.01 });
  run(stored, { type: "dawn" });
  const copy = reload(stored).equipment[0].storage[0].items[0];
  assert.deepEqual(copy.spellUses, {});
  run(hero, { type: "dawn" });
  refuel(3);
  assert.equal(pool[3].used, 0);
}
for (const revised of [false, true]) {
  let hero = art();
  const template = loader.magicVariants.find(v => v.name === "Dazzling Weapon");
  const item = revised ? equipped(materialize(template, loader.getItem("Dagger", "XPHB"))) :
    infusion("Dagger", "Radiant Weapon");
  item.wielded = true;
  hero.equipment = [item];
  const ids = [30,35,60,65].map(x => add(hero, "Wolf", x));
  for (const actor of hero.encounter.board.actors) actor.light = "darkness";
  begin(hero);
  use(hero, "light");
  hero = reload(hero);
  const lights = () => ids.map(id => actorData(hero, participant(hero, id)).light);
  assert.deepEqual(lights(), ["bright","dim","dim","darkness"]);
  assert.equal(hero.equipment[0].charges, undefined);
  bad(hero, () => use(hero, "light"));
  board(hero, "move", { position: { x: 10, y: 0 } });
  assert.deepEqual(lights(), ["bright","bright","dim","dim"]);
  hero.equipment[0].wielded = false;
  assert.deepEqual(lights(), ids.map(() => "darkness"));
}
{
  let hero = art();
  hero.equipment = [equipped(loader.getItem("Boots of the Winding Path", "EFA"))];
  const enemy = add(hero, "Ogre", 40);
  begin(hero);
  board(hero, "move", { position: { x: 20, y: 0 } });
  hero = reload(hero);
  const back = x => use(hero, "return", { point: { x, y: 0 } });
  assert.deepEqual(itemOptions(hero)[0].points.map(p => p.x), [5,10,15]);
  bad(hero, () => back(0));
  bad(hero, () => back(25));
  participant(hero, enemy).position.x = 10;
  bad(hero, () => back(10));
  hero.conditions.push("blinded");
  bad(hero, () => back(5));
  hero.conditions.pop();
  back(5);
  const actor = participant(hero, "self");
  assert.equal(actor.budget.moved, 20);
  assert.equal(actor.position.x, 5);
  bad(hero, () => back(15));
  advance(hero);
  advance(hero);
  bad(hero, () => back(15));
}
console.log("Infused and revised item reactions, attack eligibility, concentration choices and equipment bonuses passed.");
