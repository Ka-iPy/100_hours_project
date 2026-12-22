import assert from "node:assert/strict";

import loader from "./data/loader.js";

await loader.loadAll();

assert.equal(loader._derefStats.failed, 0);
for (const [page, collection] of Object.entries(loader._PAGE_TO_COLLECTION)) {
  for (const row of loader[collection]) {
    const hash = loader._PAGE_TO_HASH_BUILDER[page](row);
    assert.equal(loader.getFromCache(page, row.source, hash), row, page + " " + hash);
  }
}

for (const [rows, tag] of [[loader.classes, "classFeature"], [loader.subclasses, "subclassFeature"]]) {
  for (const row of rows) {
    const links = loader.getEntityLinks(row)?.[tag] || [];
    const ids = new Set(row[tag + "s"].map(entry => entry[tag] || entry));
    assert.equal(links.length, ids.size, row.name);
    for (const id of ids) {
      const [name, parent, book, ...rest] = id.split("|");
      const [shortName, subclassBook, level, source] = tag === "subclassFeature"
        ? rest : [null, null, ...rest];
      const featureBook = source || (shortName ? subclassBook : book) || "PHB";
      assert.ok(links.some(f => f.name.toLowerCase() === name.toLowerCase() &&
        f.className === parent && f.classSource === (book || "PHB") &&
        f.source === featureBook && f.level === Number(level) &&
        (!shortName || f.subclassShortName === shortName && f.subclassSource === (subclassBook || "PHB"))), id);
    }
  }
}

for (const row of loader.subraces) {
  const { name, source, raceName, raceSource } = row;
  assert.deepEqual(loader.getSubraceParent(name, raceName, raceSource), { raceName, raceSource });
  assert.equal(loader.getSubrace(name, source, raceName, raceSource), row);
}
assert.equal(loader.getFeatOrigin("Alert").type, "background");
assert.equal(loader.getFeatOrigin("any"), undefined);
assert.equal(loader.getFeatOrigin("anyFromCategory"), undefined);
assert.equal(loader.getSubclassFeatureParent("Improved Critical", "Fighter", "Champion").level, 3);
assert.ok(loader.search("spells", "Fireball").some(s => s.name === "Fireball"));

for (const base of loader.feats.filter(f => f._versions)) {
  for (const variant of base._versions) {
    const feat = loader.getFeat(variant.name, variant.source);
    assert.equal(feat.name, variant.name);
    assert.notDeepEqual(feat.entries, base.entries);
    assert.ok(!feat._mod && !feat._versions);
  }
}
const fire = loader.getFeat("Strike of the Giants; Fire", "BGG");
assert.deepEqual(fire.entries.map(e => e.name).filter(Boolean), ["Fire Strike"]);
assert.match(loader.getFeat("Magic Initiate; Cleric", "XPHB").entries[1].entries[0], /class=Cleric/);

for (const item of [...loader.items, ...loader.magicVariants]) {
  assert.doesNotMatch(JSON.stringify(item.entries || []), /\{#itemEntry|\{\{/, item.name);
}
for (const book of ["DMG", "XDMG"]) {
  assert.match(loader.getItem("Potion of Fire Resistance", book).entries[0], /fire damage/);
  assert.match(loader.getItem("Leather Armor of Fire Resistance", book).entries[0], /fire damage/);
}
assert.match(loader.getItem("Acid Absorbing Tattoo", "TCE").entries[0], /green/);
assert.equal(loader.getReference("itemProperty", "2H", "XPHB").name, "Two-Handed");
assert.ok(loader.getReference("itemType", "AIR", "DMG").entries.length);
assert.equal(loader.getReference("variantrule", "Ability Check", "XPHB").source, "XPHB");
const legacy = loader.getLinkedEntities("subrace", "Variant; Infernal Legacy", "SCAG");
for (const spell of ["Thaumaturgy", "Hellish Rebuke", "Darkness"]) {
  assert.ok(legacy.spell.includes(loader.getSpell(spell, "PHB")), spell);
}
assert.ok(loader.spellSourceLookup.PHB.Fireball);
const death = loader.getSubclassFeaturesUpToLevel("cleric", "xphb", "Death", "dmg", 20);
assert.ok(death.some(f => f.name === "Improved Reaper"));
assert.ok(death.every(f => f.classSource === "XPHB" && f.level >= 3));
assert.ok(loader.getLinkedEntities("background", "Acolyte").skill);
console.log("Catalog cache, feature links, origins, feat versions and item templates passed.");
