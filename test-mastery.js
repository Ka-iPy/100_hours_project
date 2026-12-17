import assert from "node:assert/strict";

import { add, advance, bad, begin, board, build, die, equip, loader, participant, reload, run, view } from "./tests/encounter.js";
import { actorData } from "./models/rules/Participants.js";
import { masteryOptions } from "./models/rules/Mastery.js";
import { handsUsed } from "./models/rules/Hands.js";

const pick = (name, level, choices) => {
  const h = build(name, level);
  const [g] = masteryOptions(h, loader);
  const options = g.options.filter(o => !choices.includes(o.name));
  const picks = choices.concat(options.slice(0, g.count - choices.length).map(o => o.name));
  return build(name, level, "XPHB", { featureSelections: { [g.id]: picks } });
};
for (const [name, counts] of [
  ["Rogue",[2,2,2,2]], ["Fighter",[3,4,5,6]], ["Barbarian",[2,3,4,4]], ["Ranger",[2,2,2,2]], ["Paladin",[2,2,2,2]],
]) {
  const levels = [1,4,10,16];
  for (const [i, level] of levels.entries()) {
    const h = build(name, level);
    const [group] = masteryOptions(h, loader);
    assert.equal(group.count, counts[i]);
    assert.equal(h.featureChoices.filter(c => c.id === group.id).length, 1);
    assert.ok(h.pendingFeatureSelections.some(c => c.id === group.id && c.count === group.count));
    assert.ok(!group.options.some(o => ["Staff","Wooden Staff","Psychic Blade"].includes(o.name)));
    if (name === "Barbarian") assert.ok(!group.options.some(o => o.name === "Longbow"));
    if (name === "Rogue") {
      assert.ok(group.options.some(o => o.name === "Rapier"));
      assert.ok(!group.options.some(o => o.name === "Lance"));
    }
  }
}
assert.deepEqual(masteryOptions(build("Fighter", 10, "PHB"), loader), []);
const byFeat = build("Wizard", 4, "XPHB", { feats: [{ name: "Weapon Master", source: "XPHB" }] });
const [featGroup] = masteryOptions(byFeat, loader);
assert.equal(featGroup.count, 1);
assert.ok(featGroup.options.some(o => o.name === "Dagger"));
assert.ok(!featGroup.options.some(o => o.name === "Longsword"));
const fighter = pick("Fighter", 2, ["Longsword","Rapier","Dagger"]);
const [g] = masteryOptions(fighter, loader);
assert.deepEqual(g.known, ["Longsword","Rapier","Dagger"]);
const replace = { type: "changeMastery", id: g.id, choices: ["Longsword","Rapier","Lance"] };
bad(fighter, () => run(fighter, replace));
run(fighter, { type: "longRest" });
bad(fighter, () => run(fighter, { ...replace, choices: ["Longsword","Lance","Club"] }));
run(fighter, replace);
assert.ok(!fighter.getFeature("Dagger"));
assert.ok(fighter.getFeature("Lance"));
bad(fighter, () => run(fighter, replace));
equip(fighter, "Lance");
assert.equal(handsUsed(fighter.equipment), 2);
assert.deepEqual(masteryOptions(reload(fighter), loader)[0].known, replace.choices);

for (const [weapon, name] of Object.entries({ Longsword:"Sap", Greataxe:"Cleave", Glaive:"Graze", Battleaxe:"Topple",
  Warhammer:"Push", Club:"Slow", Rapier:"Vex", Dagger:"Nick" })) {
  const h = pick("Fighter", 5, [weapon]);
  equip(h, ...(name === "Nick" ? ["Shortsword",weapon] : [weapon]));
  const target = add(h);
  const next = add(h, "Ogre", 5, 5);
  begin(h);
  const strike = (op = {}, roll) => board(h, "attack", { index: 0, target, ...op }, roll);
  const victim = () => actorData(h, participant(h, target));
  assert.equal(view(h).attacks.at(-1).mastery, name);
  const result = strike({}, name === "Graze" ? die(1) : die(12));
  if (name === "Nick") {
    strike({ mode: "light", index: 1 });
    assert.equal(participant(h, "self").budget.bonus, 1);
    bad(h, () => strike({ mode: "light", index: 1 }));
    continue;
  }
  assert.equal(result.mastery.name, name);
  if (name === "Graze") {
    assert.ok(!result.test.success);
    assert.equal(result.damage.amount, 3);
  }
  if (name === "Push") assert.equal(victim().position.x, 15);
  if (name === "Slow") assert.equal(victim().speed.walk, 30);
  if (name === "Topple") assert.equal(victim().has("prone"), !result.mastery.save.success);
  if (name === "Cleave") {
    bad(h, () => strike({ mode: "cleave" }));
    const result = strike({ mode: "cleave", target: next });
    assert.equal(result.rolls[0].bonus, 0);
    bad(h, () => strike({ mode: "cleave", target: next }));
  }
  if (name === "Vex") assert.equal(strike().test.mode, "Advantage");
  if (name === "Sap") {
    advance(h);
    const test = board(h, "creatureAction", { action: 0, target: "self" }).attacks[0].test;
    assert.equal(test.mode, "Disadvantage");
    assert.ok(!victim().active("Mastery · Sap"));
  }
}

const rogue = pick("Rogue", 11, ["Rapier","Dagger"]);
equip(rogue, "Rapier");
const target = add(rogue);
const ally = add(rogue, "Wolf", 15, 5, { role: "ally" });
board(rogue, "place", { actor: ally, position: { x: 5,y: 5 } });
begin(rogue);
const strike = strikes => board(rogue, "attack", { index: 0, target, strikes }, die(12));
bad(rogue, () => strike(["Poison"]));
bad(rogue, () => strike(["Daze"]));
bad(rogue, () => strike(["Trip","Trip"]));
const combo = strike(["Trip","Withdraw"]);
assert.equal(combo.rolls.find(r => r.name === "Sneak Attack").expression, "4d6");
assert.equal(rogue.resources["Sneak Attack"].currentUses, 0);
assert.ok(combo.strikes[0].condition.applied);
board(rogue, "move", { position: { x: -10,y: 0 }, withdraw: true });
assert.equal(participant(rogue, "self").budget.moved, 0);
assert.ok(!rogue.encounter.board.interrupt);
advance(rogue);
assert.equal(rogue.resources["Sneak Attack"].currentUses, 1);
console.log("All 8 mastery properties, class limits, rest changes and Cunning Strike costs passed.");
