import assert from "node:assert/strict";

import loader from "../data/loader.js";
import { CharacterBuilder } from "../models/CharacterBuilder.js";
import { Character } from "../models/Character.js";
import { act, refresh, inspect } from "../models/rules/RulesEngine.js";
import { changeContext } from "../models/rules/ConditionEngine.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
let count = 0;
const start = performance.now();
for (const row of [...loader.classes, ...loader.subclasses]) {
  for (let level = 1; level <= 20; level++) {
    const source = row.classSource || row.source;
    const cls = { name: row.className || row.name, level, source, subclass: row.className && row.name, subclassSource: row.source };
    const hero = builder.build({ race: "Human", raceSource: source === "XPHB" ? source : "PHB", classes: [cls], preview: true });
    const initial = [hero.calculateArmorClass(), hero.calculateSpeed(), hero.calculateInitiative()];
    const saved = Character.fromJSON(JSON.parse(JSON.stringify(hero)));
    changeContext(saved, { conditions: ["restrained"], exhaustion: 1 });
    refresh(saved, loader);
    assert.equal(saved.calculateSpeed(), 0, JSON.stringify(cls));
    changeContext(saved, { conditions: [], exhaustion: 0 });
    saved.shortRest();
    saved.longRest();
    refresh(saved, loader);
    assert.deepEqual([saved.calculateArmorClass(),saved.calculateSpeed(),saved.calculateInitiative()], initial, JSON.stringify(cls));
    for (const stat of inspect(saved).stats) assert.ok(Number.isFinite(stat.total), JSON.stringify(cls));
    for (const pool of Object.values(saved.resources)) {
      assert.equal(pool.currentUses, pool.calculateMax());
      assert.ok(pool.sources.length);
    }
    count++;
  }
}
console.log(count, "class and subclass levels checked in", Math.round(performance.now() - start), "ms");

// Reproducible state transitions across both editions, including reloading between actions.
let seed = 2024;
function pick(options) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return options[seed % options.length];
}
for (let index = 0; index < 256; index++) {
  const cls = pick(loader.classes);
  const origin = pick(loader.races);
  const hero = builder.build({ classes: [{ name: cls.name, source: cls.source, level: 1 + index % 20 }],
    race: origin.name, raceSource: origin.source, preview: true });
  const fields = { light: pick(["bright","dim","darkness"]), underwater: !!(index % 2),
    conditions: [pick(["poisoned","prone","frightened","restrained","grappled"])], exhaustion: index % 6 };
  act(hero, { type: "context", fields }, loader);
  const baseline = hero.calculateArmorClass();
  act(hero, { type: "override", name: "Test", kind: "armorClass", value: 2, trigger: fields.light, remaining: 1 }, loader);
  const saved = Character.fromJSON(JSON.parse(JSON.stringify(hero)));
  refresh(saved, loader);
  assert.equal(saved.calculateArmorClass(), baseline + 2);
  act(saved, { type: "round" }, loader);
  assert.equal(saved.calculateArmorClass(), baseline);
}
console.log("256 seeded effect and persistence scenarios passed");
