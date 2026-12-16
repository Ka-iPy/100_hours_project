import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character, Equipment } from "./models/Character.js";
import { act } from "./models/rules/RulesEngine.js";
import { spendHitDice, hitDieState } from "./models/rules/HitDice.js";
import { restInfo } from "./models/rules/Rest.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (source, extra = {}) => builder.build({ race: "Human", raceSource: source, preview: true,
  classes: [{ name: "Fighter", source, level: 4 }, { name: "Wizard", source, level: 3 }], ...extra });
const run = (char, type, options = {}) => act(char, { type, ...options }, loader);
const reload = char => Character.fromJSON(JSON.parse(JSON.stringify(char)));
for (const source of ["PHB", "XPHB"]) {
  const hero = build(source, { abilityScores: { constitution: 7 } });
  hero.currentHitPoints = 1;
  assert.equal(spendHitDice(hero, { d10: 1 }, {}, () => 1).healed, hero.revised ? 1 : 0);
  assert.equal(hitDieState(hero).d10.available, 3);
  const before = JSON.stringify(hero);
  assert.throws(() => run(hero, "shortRest", { dice: { d6: 2, d10: 4 } }), { status: 400 });
  assert.throws(() => run(hero, "hitDie", { name: "d6", amount: 0 }), { status: 400 });
  assert.equal(JSON.stringify(hero), before);
  run(hero, "shortRest", { dice: { d6: 3, d10: 3 } });
  assert.deepEqual(hero.usedHitDice, { d10: 4, d6: 3 });
  assert.equal(hero.encounter.lastRoll.dice.length, 6);
  assert.throws(() => run(hero, "longRest", { order: ["d6", "d6"] }), { status: 400 });
  assert.deepEqual(hero.usedHitDice, { d10: 4, d6: 3 });
  run(hero, "longRest", { order: ["d6"] });
  assert.deepEqual(reload(hero).usedHitDice, { d10: hero.revised ? 0 : 4, d6: 0 });

  const durable = build(source, { feats: [{ name: "Durable", source }], abilityScores: { constitution: 16 } });
  durable.currentHitPoints = 1;
  const mod = durable.abilityScores.getModifier("constitution");
  if (durable.revised) {
    run(durable, "speedyRecovery", { name: "d6", amount: 2 });
    assert.equal(durable.currentHitPoints, 3);
  } else assert.throws(() => run(durable, "speedyRecovery", { name: "d6" }), { status: 400 });
  durable.equipment.push(new Equipment({ item: loader.getItem("Periapt of Wound Closure", durable.revised ? "XDMG" : "DMG"),
    equipped: true, attuned: true }));
  const roll = spendHitDice(durable, { d6: 1 }, {}, () => 1);
  assert.equal(roll.gained, durable.revised ? 2 * (mod + 1) : 4 * mod);
  const timed = build(source);
  const pool = () => timed.resources["Second Wind"].currentUses;
  const max = pool();
  run(timed, "spend", { name: "Second Wind" });
  run(timed, "beginRest", { name: "shortRest", hour: 23 });
  run(timed, "advanceTime", { minutes: 55 });
  run(timed, "damage", { amount: 1 });
  assert.equal(restInfo(timed).active, undefined);
  assert.equal(pool(), max - 1);
  run(timed, "beginRest", { name: "longRest" });
  run(timed, "advanceTime", { minutes: 65 });
  assert.equal(restInfo(timed).time, "01:00");
  assert.equal(restInfo(timed).day, 2);
  if (timed.revised) {
    run(timed, "initiative");
    assert.equal(pool(), max);
    assert.equal(restInfo(timed).active.paused, true);
    assert.equal(restInfo(timed).active.required, 540);
    run(timed, "resumeRest");
    run(timed, "advanceTime", { minutes: 475 });
  } else {
    run(timed, "interruptRest", { reason: "exertion" });
    assert.equal(restInfo(timed).active, undefined);
    assert.equal(pool(), max - 1);
    run(timed, "longRest");
  }
  assert.equal(restInfo(timed).wait, 960);
  assert.throws(() => run(timed, "longRest"), /Wait/);
  run(timed, "advanceTime", { minutes: 960 });
  run(timed, "longRest");
  const elf = build(source, { race: "Elf" });
  assert.equal(restInfo(elf).long, 4);
  run(elf, "beginRest", { name: "longRest", hour: 2 });
  elf.equipment.push(new Equipment({ item: loader.getItem("Cubic Gate", "XDMG"), charges: 0 }));
  run(elf, "advanceTime", { minutes: 239 });
  assert.equal(elf.equipment.at(-1).charges, 0);
  run(elf, "advanceTime", { minutes: 1 });
  assert.ok(elf.equipment.at(-1).charges > 0);
  assert.equal(restInfo(elf).wait, elf.revised ? 960 : 1200);
}
console.log("Both Hit Dice rules, rest interruptions, Trance, elapsed time and dawn passed.");
