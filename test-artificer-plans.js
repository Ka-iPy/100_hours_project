import assert from "node:assert/strict";

import { build, loader, reload } from "./tests/encounter.js";
import { artificerLimits, planCatalog, planItem } from "./models/rules/ArtificerPlans.js";

const get = (hero, name) => hero.featureChoices.find(c => c.featureName === name);
let tested = 0;
for (const revised of [false, true]) {
  const list = planCatalog(loader, revised);
  const source = revised ? "EFA" : "TCE";
  const data = loader.getClass("Artificer", source);
  assert.equal(list.filter(p => p.listed).length, revised ? 53 : 51);
  assert.equal(new Set(list.map(p => p.name)).size, list.length);
  for (const plan of list) {
    const items = plan.item ? [planItem(plan)] : plan.variants.map(o => planItem(plan, o.id));
    assert.ok(items.length);
    for (const item of items) {
      assert.equal(item.source, plan.source, plan.name);
      assert.ok(!["P","SC"].includes(item.type?.split("|")[0]), plan.name);
      if (revised && !plan.listed) assert.ok(!item.curse);
      assert.ok(plan.listed || item.rarity === "common" || revised && item.wondrous &&
        (item.rarity === "uncommon" && plan.min === 10 || item.rarity === "rare" && plan.min === 14));
      tested++;
    }
  }
  for (let level = 1; level <= 20; level++) {
    const hero = build("Artificer", level, source);
    const row = get(hero, revised ? "Magic Item Plans" : "Infusions Known");
    if (level === 1) { assert.ok(!row); continue; }
    const step = [6, 10, 14, 18].filter(n => n <= level).length;
    assert.equal(row.count, 4 + step * (revised ? 1 : 2));
    assert.equal(artificerLimits(data, level).maximum, 2 + step);
    if (revised) assert.deepEqual(row.availableOptions.map(o => o.name), list.filter(p => p.min <= level).map(o => o.name));
  }
}

{
  const base = build("Artificer", 6, "EFA");
  const group = get(base, "Magic Item Plans");
  const level6 = group.limits.find(l => l.level === 6);
  assert.equal(level6.count, 2);
  const train = names => build("Artificer", 6, "EFA", { featureSelections: { [group.id]: names } });
  const prior = ["Bag of Holding","Alchemy Jug","Returning Weapon"];
  assert.deepEqual(reload(train([...prior, ...level6.names.slice(0, 2)])).featureSelections[group.id].slice(0, 3), prior);
  assert.throws(() => train([...prior.slice(0, 2), ...level6.names.slice(0, 3)]), /at most 2/);
  assert.throws(() => train([...prior, "Ring of Protection", "Flame Tongue"]), { status: 400 });
}
{
  const base = build("Artificer", 2, "TCE");
  const group = get(base, "Infusions Known");
  const selections = { [group.id]: ["Enhanced Defense","Enhanced Weapon","Replicate Magic Item","Replicate Magic Item"] };
  const train = () => build("Artificer", 2, "TCE", { featureSelections: selections });
  const first = train();
  assert.ok(!first.ruleWarnings.some(w => /Infusion target/.test(w.reason)));
  const one = get(first, "Replicable item");
  const two = get(first, "Replicable item (2)");
  selections[one.id] = ["Bag of Holding"];
  assert.ok(!get(train(), "Replicable item (2)").availableOptions.some(o => o.name === "Bag of Holding"));
  selections[two.id] = ["Goggles of Night"];
  const hero = reload(train());
  assert.deepEqual(hero.features.filter(f => f.name === "Replicate Magic Item").map(f => f.selectedOption.plan),
    ["Bag of Holding", "Goggles of Night"]);
  selections[two.id] = ["Bag of Holding"];
  assert.throws(train, { status: 400 });
}
for (const level of [3,6,7,10,15,20]) {
  const knight = build("Fighter", level, "PHB", {
    classes: [{ name: "Fighter", level, source: "PHB", subclass: "Rune Knight", subclassSource: "TCE" }],
  });
  assert.equal(get(knight, "Runes").availableOptions.length, level < 7 ? 4 : 6);
}
{
  const group = get(build("Warlock", 5), "Eldritch Invocations");
  const picks = ["Ascendant Step","Gaze of Two Minds","Gift of the Depths","Master of Myriad Forms","One with Shadows"];
  assert.throws(() => build("Warlock", 5, "XPHB", { featureSelections: { [group.id]: picks } }), /at most 3/);
  assert.ok(build("Warlock", 7, "XPHB", { featureSelections: { [group.id]: [...picks, "Devil's Sight"] } }));
}
console.log(tested, "Artificer plan outcomes, 40 class levels, infusion choices and level-gated options passed.");
