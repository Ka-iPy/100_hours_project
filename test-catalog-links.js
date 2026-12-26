import assert from "node:assert/strict";

import { lookupEntity } from "./controllers/apiController.js";
import loader from "./data/loader.js";
import { catalogLinks } from "./utils/catalog_links.js";

await loader.loadAll();

function lookup(query) {
  let result;
  lookupEntity({ query }, {
    status(code) { assert.fail(code + " " + JSON.stringify(query)); },
    json(row) { result = row; },
  });
  return result;
}

// Exercise the same compact references that the inspector and sheet send.
const checked = new Set();
for (const collection of Object.values(loader._PAGE_TO_COLLECTION)) {
  for (const row of loader[collection]) {
    for (const { type, refs } of catalogLinks(row)) {
      for (const { name, source, hash, level } of refs) {
        const query = { type, name, source, hash };
        const key = JSON.stringify(query);
        if (checked.has(key)) continue;
        checked.add(key);
        const entity = lookup(query);
        assert.equal(entity.source, source, key);
        assert.equal(entity.name, name, key);
        if (level) assert.equal(entity.level, level, key);
      }
    }
  }
}

const sword = lookup({ type: "item", name: "Greatsword", source: "XPHB" });
const mastery = sword.links.find(group => group.type === "itemmastery").refs[0];
assert.equal(mastery.name, "Graze");
assert.match(lookup({ type: "itemmastery", ...mastery }).description, /misses/);
const potion = lookup({ type: "item", name: "Potion of Fire Resistance", ruleset: "2024" });
assert.equal(potion.source, "XDMG");
assert.match(potion.description, /fire damage/);
const alert = lookup({ type: "feat", name: "Alert", source: "XPHB" });
assert.ok(alert.links.find(group => group.type === "background").refs.some(ref => ref.name === "Criminal"));
const legacy = lookup({ type: "feat", name: "Alert", source: "PHB" });
assert.deepEqual(legacy.links.find(group => group.type === "background").refs.map(ref => ref.name), ["Ruined"]);
console.log(checked.size, "distinct catalog references opened with their original printings.");

const weapon = (name, source = "PHB") => lookup({ type: "item", name, source }).description;
assert.match(weapon("Chain Mail", "XPHB"), /Heavy Armor · AC 16 · Strength 13 · Disadvantage on Stealth/);
assert.match(weapon("Leather Armor", "XPHB"), /AC 11 \+ Dex modifier/);
assert.match(weapon("Half Plate Armor", "XPHB"), /AC 15 \+ Dex modifier \(max 2\)/);
assert.match(weapon("Shield", "XPHB"), /\+2 AC/);
assert.match(weapon("Chain Mail"), /interlocking metal rings/);
assert.match(weapon("Lute"), /pear-shaped body.*\n\nInstrument rules \(PHB\)\n.*proficiency bonus/);
assert.match(weapon("Lute", "XPHB"), /pear-shaped body.*\n\nInstrument rules \(XPHB\)\nAbility:/);
assert.doesNotMatch(weapon("Lute"), /Utilize:/);
assert.match(weapon("Wand", "XPHB"), /Arcane Focus/);
assert.match(weapon("Arrows (20)"), /Ammunition/);
assert.match(weapon("Signet Ring"), /wax/);
const shortsword = weapon("Shortsword");
assert.match(shortsword, /Martial melee weapon · 1d6 piercing damage/);
assert.match(shortsword, /Finesse\n.*Strength or Dexterity/);
assert.match(shortsword, /Light\n.*fighting with two weapons/);
assert.doesNotMatch(shortsword, /Mastery/);
assert.match(weapon("Shortsword", "XPHB"), /Mastery · Vex/);
assert.match(weapon("Longbow"), /Range 150\/600 ft/);
assert.match(weapon("Longsword"), /1d10 with two hands/);
assert.match(weapon("Net"), /Special\nA Large or smaller creature/);
for (const item of loader.items.filter(row => ["M", "R"].includes(row.type?.split("|")[0]))) {
  const text = weapon(item.name, item.source);
  assert.ok(text.includes("weapon"), item.name);
  if (item.dmg1) assert.ok(text.includes(item.dmg1), item.name);
}
