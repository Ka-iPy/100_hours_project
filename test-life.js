import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { act, inspect, refresh } from "./models/rules/RulesEngine.js";
import { Character } from "./models/Character.js";
import { harmAtZero, heal, lifeAction, lifeStatus, resetDeathSaves, setStableRecoveryHours, syncLife, tickLife } from "./models/rules/Life.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);

function make() {
  const char = builder.build({
    name: "Life Test",
    race: "Human",
    raceSource: "XPHB",
    background: "Guard",
    backgroundSource: "XPHB",
    classes: [{ name: "Fighter", level: 1, source: "XPHB" }],
    abilityScores: { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
  });
  char.maxHitPoints = 10;
  char.currentHitPoints = 10;
  char.tempHitPoints = 0;
  char.conditions = [];
  char.exhaustion = 0;
  resetDeathSaves(char);
  return char;
}

// Initial status
{
  const c = make();
  const s = syncLife(c);
  assert.equal(s.state, "conscious");
  assert.equal(s.dead, false);
  assert.equal(s.unconscious, false);
  assert.equal(s.successes, 0);
  assert.equal(s.failures, 0);
}

// Dropping to 0 starts unconscious with no saves
{
  const c = make();
  c.currentHitPoints = 0;
  const s = harmAtZero(c, { before: 5, damage: 5, max: c.maxHitPoints });
  assert.equal(s.state, "unconscious");
  assert.equal(s.unconscious, true);
  assert.equal(s.dead, false);
  assert.equal(s.successes, 0);
  assert.equal(s.failures, 0);
  assert.equal(c.deathSaveFail1, false);
  assert.ok(c.conditions.includes("unconscious"));
}

// Massive damage on drop kills instantly
{
  const c = make();
  c.currentHitPoints = 0;
  const s = harmAtZero(c, { before: 3, damage: 13, max: 10 });
  assert.equal(s.state, "dead");
  assert.equal(s.dead, true);
  assert.equal(s.failures, 3);
  assert.equal(c.deathSaveFail3, true);
}

// Damage while already at 0 gives 1 failure
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  const s = harmAtZero(c, { before: 0, damage: 2, max: 10 });
  assert.equal(s.state, "unconscious");
  assert.equal(s.failures, 1);
  assert.equal(c.deathSaveFail1, true);
  assert.equal(c.deathSaveFail2, false);
}

// Critical hit at 0 gives 2 failures
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  const s = harmAtZero(c, { before: 0, damage: 2, critical: true, max: 10 });
  assert.equal(s.failures, 2);
  assert.equal(c.deathSaveFail1, true);
  assert.equal(c.deathSaveFail2, true);
}

// Death at 3 failures
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  harmAtZero(c, { before: 0, damage: 1, max: 10 });
  harmAtZero(c, { before: 0, damage: 1, max: 10 });
  const s = harmAtZero(c, { before: 0, damage: 1, max: 10 });
  assert.equal(s.state, "dead");
  assert.equal(s.dead, true);
  assert.equal(s.failures, 3);
}

// Natural 1 counts as 2 failures
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  const s = lifeAction(c, "death-save", 1);
  assert.equal(s.failures, 2);
  assert.equal(s.dead, false);
}

// Natural 20 revives to 1 HP and resets saves
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  lifeAction(c, "death-save", 5); // fail 1
  const s = lifeAction(c, "death-save", 20);
  assert.equal(s.state, "conscious");
  assert.equal(s.hp, 1);
  assert.equal(s.successes, 0);
  assert.equal(s.failures, 0);
  assert.equal(c.deathSaveSuccess1, false);
  assert.equal(c.deathSaveFail1, false);
  assert.ok(!c.conditions.includes("unconscious"));
}

// 3 successes stabilize, clears counters
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  lifeAction(c, "death-save", 10);
  lifeAction(c, "death-save", 11);
  const s = lifeAction(c, "death-save", 19);
  assert.equal(s.state, "stable");
  assert.equal(s.stable, true);
  assert.equal(s.successes, 0);
  assert.equal(s.failures, 0);
  assert.equal(s.hp, 0);
  assert.equal(c.deathSaveSuccess1, false);
  assert.ok(c.conditions.includes("unconscious"));
}

// Stable creature does not make death saves
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  lifeAction(c, "stabilize");
  assert.throws(() => lifeAction(c, "death-save", 10), /Stable/);
}

// Damage to stable creature breaks stability and adds failure
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  lifeAction(c, "stabilize");
  const s = harmAtZero(c, { before: 0, damage: 1, max: 10 });
  assert.equal(s.state, "unconscious");
  assert.equal(s.stable, false);
  assert.equal(s.failures, 1);
}

// Healing from 0 resets death saves
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  lifeAction(c, "death-save", 5);
  assert.equal(c.deathSaveFail1, true);
  const s = heal(c, 3);
  assert.equal(s.state, "conscious");
  assert.equal(s.hp, 3);
  assert.equal(s.healed, 3);
  assert.equal(c.deathSaveFail1, false);
  assert.ok(!c.conditions.includes("unconscious"));
}

// Any healing removes unconsciousness by restoring hp > 0
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  const s = lifeAction(c, "heal", 1);
  assert.equal(s.hp, 1);
  assert.equal(s.state, "conscious");
}

// Dead cannot be healed
{
  const c = make();
  c.currentHitPoints = 0;
  markDeadForTest(c);
  assert.throws(() => heal(c, 5), /Dead/);
}

// Stable recovery after 4 hours (2400 rounds)
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  lifeAction(c, "stabilize");
  setStableRecoveryHours(c, 4);
  const mid = tickLife(c, 2399);
  assert.equal(mid.state, "stable");
  assert.equal(mid.hp, 0);
  const done = tickLife(c, 1);
  assert.equal(done.state, "conscious");
  assert.equal(done.hp, 1);
  assert.equal(done.recovered, true);
}

// Stable recovery with seeded d4 hours
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  lifeAction(c, "stabilize");
  setStableRecoveryHours(c, 1);
  const done = tickLife(c, 600); // 1 hour
  assert.equal(done.state, "conscious");
  assert.equal(done.hp, 1);
}

// Exhaustion 6 is deadly
{
  const c = make();
  c.exhaustion = 6;
  const s = syncLife(c);
  assert.equal(s.state, "dead");
  assert.equal(s.dead, true);
  assert.equal(c.currentHitPoints, 0);
}

// Serialization keeps death save fields and encounter.life
{
  const c = make();
  c.currentHitPoints = 0;
  syncLife(c);
  lifeAction(c, "death-save", 9);
  lifeAction(c, "death-save", 10);
  const json = c.toJSON();
  assert.equal(json.deathSaveFail1, true);
  assert.equal(json.deathSaveSuccess1, true);
  assert.equal(json.encounter.life.failures, 1);
  assert.equal(json.encounter.life.successes, 1);
  const re = Character.fromJSON(json);
  const s = syncLife(re);
  assert.equal(s.failures, 1);
  assert.equal(s.successes, 1);
  assert.equal(re.deathSaveFail1, true);
  assert.equal(re.deathSaveSuccess1, true);
}

// harmAtZero no-op when conscious and not dropped
{
  const c = make();
  const s = harmAtZero(c, { before: 10, damage: 3, max: 10 });
  assert.equal(s.state, "conscious");
}

function markDeadForTest(c) {
  c.currentHitPoints = 0;
  lifeAction(c, "death-save", 1);
  lifeAction(c, "death-save", 1); // 4 failures -> dead
}


const run = (char, type, options = {}) => act(char, { type, ...options }, loader);
const reload = char => Character.fromJSON(JSON.parse(JSON.stringify(char)));
for (const source of ["PHB", "XPHB"]) {
  const c = builder.build({
    race: "Dwarf", raceSource: source,
    classes: [{ name: "Fighter", source, level: 18, subclass: "Champion", subclassSource: source }],
  });
  c.tempHitPoints = 4;
  run(c, "damage", { amount: c.currentHitPoints + 3 });
  assert.equal(c.currentHitPoints, 1);
  run(c, "damage", { amount: 1 });
  assert.equal(inspect(c, loader).life.needsSave, true);
  lifeAction(c, "death-save", 18);
  assert.equal(c.currentHitPoints, source === "PHB" ? 0 : 1);
  assert.equal(c.encounter.lastTest.mode, source === "PHB" ? "Normal" : "Advantage");
  if (c.currentHitPoints > 0) run(c, "damage", { amount: 1 });
  run(c, "damage", { amount: 1, critical: true });
  const saved = reload(c);
  assert.equal(inspect(saved, loader).life.failures, 2);
  run(saved, "stabilize");
  assert.ok(saved.encounter.life.recoveryRounds >= 600 && saved.encounter.life.recoveryRounds <= 2400);
  setStableRecoveryHours(saved, 1);
  run(saved, "shortRest");
  assert.equal(saved.currentHitPoints, 1);
  run(saved, "damage", { amount: 1 + saved.maxHitPoints });
  for (const type of ["shortRest", "longRest", "death-save", "heal", "revive"]) {
    assert.throws(() => run(saved, type, { amount: 1 }), { status: 400 });
  }
  assert.equal(saved.currentHitPoints, 0);
  run(saved, "revive", { source: "Revivify", amount: 1 });
  assert.equal(saved.currentHitPoints, 1);
  assert.equal(saved.encounter.life.revivedBy, "Revivify");
  assert.equal(saved.deathSaveFail3, false);
}
{
  const c = make();
  c.currentHitPoints = 0;
  delete c.encounter.life;
  c.deathSaveFail1 = true;
  assert.equal(syncLife(c).failures, 1);
  run(c, "heal", { amount: 2 });
  run(c, "context", { fields: { conditions: ["unconscious"] } });
  run(c, "heal", { amount: 1 });
  assert.ok(c.conditions.includes("unconscious"));
  assert.equal(c.deathSaveFail1, false);
}
{
  const c = make();
  c.currentHitPoints = 0;
  c.exhaustion = 2;
  lifeAction(c, "death-save", 13);
  assert.equal(c.encounter.lastTest.total, 9);
  assert.equal(c.deathSaveFail1, true);
  c.encounter.life.saveTurn = c.encounter.turn;
  assert.throws(() => run(c, "death-save"), /Already rolled/);
  run(c, "turn");
  assert.equal(inspect(c, loader).life.canRoll, true);
}
{
  const c = builder.build({
    race: "Dwarf", raceSource: "PHB",
    classes: [{ name: "Barbarian", source: "PHB", level: 14, subclass: "Path of the Zealot", subclassSource: "XGE" }],
  });
  run(c, "start", { name: "Rage" });
  run(c, "damage", { amount: c.currentHitPoints });
  assert.equal(c.encounter.life.beyond, true);
  lifeAction(c, "death-save", 1);
  lifeAction(c, "death-save", 1);
  const healed = reload(c);
  run(healed, "heal", { amount: 1 });
  run(healed, "end", { name: "Rage" });
  assert.equal(healed.encounter.life.dead, false);
  run(c, "end", { name: "Rage" });
  refresh(c, loader);
  assert.equal(c.encounter.life.dead, true);
}
console.log("Life, death saves, recovery, saved conditions and revival passed");
