import assert from "node:assert/strict";

import { add, advance, bad, begin, board, build, die, equip, participant, reload, run, view } from "./tests/encounter.js";
import { actorData, visible } from "./models/rules/Participants.js";
import { distance, inArea } from "./models/rules/Areas.js";
import { creatures } from "./models/rules/Creatures.js";
import { creatureActions } from "./models/rules/CreatureActions.js";

const origin = { x: 0, y: 0 };
const east = { x: 5, y: 0 };
assert.equal(distance(origin, { x: 15, y: 5, z: 10 }), 15);
for (const [type, point, yes] of [
  ["cone", { x: 10, y: 5 }, true], ["cone", { x: 5, y: 5 }, false],
  ["line", { x: 5, y: 5 }, false], ["line", { x: -5, y: 0 }, false],
  ["sphere", { x: 10, y: 10 }, false], ["sphere", { x: 0, y: 0, z: -5 }, true],
  ["cube", { x: 5, y: 5 }, true], ["cube", { x: 0, y: 0, z: 10 }, false],
  ["cylinder", { x: 5, y: 5, z: -5 }, false], ["cylinder", { x: 5, y: 5, z: 10 }, true],
]) assert.equal(inArea(point, origin, { type, size: 10 }, east), yes, type);

for (const source of ["PHB","XPHB"]) {
  const h = build("Fighter", 11, source);
  equip(h, "Longsword");
  const first = add(h);
  const second = add(h, "Skeleton", 15, 10, { light: "darkness" });
  const hero = participant(h, "self");
  const target = participant(h, first);
  assert.equal(view(h).monsters.length, 932);
  bad(h, () => board(h, "add", { name: "Bogus", role: "ally", source: "MM", position: east }));
  bad(h, () => board(h, "place", { actor: first, position: { x: 4, y: 5 } }));
  bad(h, () => board(h, "place", { actor: first, position: { x: 0, y: "5" } }));
  bad(h, () => board(h, "facts", { actor: first, cover: -1 }));
  assert.ok(visible(actorData(h, hero), actorData(h, target)));
  board(h, "facts", { actor: first, cover: 99 });
  assert.ok(!view(h).actors[1].visible);
  begin(h);
  assert.equal(view(h).actors[0].budget.action, 1);
  assert.equal(h.encounter.board.active, "self");
  for (const type of ["turn","round","initiative","shortRest","longRest","death-save"])
    bad(h, () => run(h, { type }));
  bad(h, () => board(h, "next"));
  bad(h, () => board(h, "attack", { index: 0, target: first }), /cover/);
  bad(h, () => board(h, "attack", { index: 0, target: second }), /range/);
  bad(h, () => board(h, "attack", { index: 0, target: first, actor: first }));
  board(h, "facts", { actor: first, cover: 2 });
  const normal = board(h, "attack", { index: 0, target: first });
  assert.equal(normal.test.cover, 2);
  assert.equal(normal.test.success, true);
  assert.equal(hero.budget.attacks, 2);
  const crit = board(h, "attack", { index: 0, target: first }, die(20));
  assert.equal(crit.test.critical, true);
  assert.equal(crit.rolls[0].criticalDice.length, 1);
  board(h, "attack", { index: 0, target: first });
  bad(h, () => board(h, "attack", { index: 0, target: first }));
  board(h, "surge");
  bad(h, () => board(h, "surge"));
  board(h, "dash");
  assert.equal(view(h).actors[0].movement.walk, 60);
  board(h, "move", { position: { x: -15, y: 0 } });
  assert.equal(h.encounter.board.interrupt.reactors[0], first);
  assert.deepEqual(hero.position, { ...origin, z: 0 });
  bad(h, () => board(h, "endTurn"));
  const saved = reload(h);
  board(saved, "opportunity", { actor: first, action: 0 });
  assert.equal(participant(saved, first).budget.reaction, 0);
  assert.equal(participant(saved, "self").position.x, -15);
  assert.ok(saved.currentHitPoints < saved.maxHitPoints);
  assert.equal(saved.encounter.damage, "fire");
  assert.equal(saved.encounter.roll, "check");
  board(saved, "endTurn");
  assert.equal(saved.encounter.board.phase, "between");
  bad(saved, () => board(saved, "stand"));
  board(saved, "next");
  assert.equal(participant(saved, first).budget.reaction, 1);
  assert.equal(saved.encounter.turn, 2);
  assert.equal(saved.encounter.round, 1);
  board(saved, "facts", { actor: first, terrain: "difficult" });
  bad(saved, () => board(saved, "move", { position: { x: -25, y: 0 } }));
  board(saved, "move", { position: { x: -10, y: 0 } });
  assert.equal(participant(saved, first).budget.moved, 30);
  advance(saved);
  advance(saved);
  assert.equal(saved.encounter.round, 2);
  board(saved, "close");
  assert.equal(view(saved), undefined);
  assert.ok(saved.encounter.history.some(e => e.input.op === "attack" && e.changes.some(c => c.key.endsWith(" HP"))));

  const wolf = build("Cleric", 9, source);
  const id = add(wolf, "Wolf");
  begin(wolf, [id,"self"]);
  const bite = board(wolf, "creatureAction", { target: "self", action: 0 }, sides => sides === 20 ? 20 : 1).attacks[0];
  assert.ok(bite.test.critical);
  assert.equal(actorData(wolf, participant(wolf,"self")).has("prone"), source === "XPHB");
  if (source === "XPHB") {
    advance(wolf);
    board(wolf, "stand");
    assert.equal(participant(wolf, "self").budget.moved, 15);
    assert.ok(!actorData(wolf, participant(wolf,"self")).has("prone"));
  }
  const bear = build("Barbarian", 12, source);
  const beast = add(bear, "Brown Bear");
  begin(bear, [beast, "self"]);
  const multi = board(bear, "creatureAction", { action: 0, target: "self" });
  assert.equal(multi.attacks.length, 2);
  assert.equal(multi.attacks[0].name, "Bite");
  assert.match(multi.attacks[1].name, /^Claw/);
  bad(bear, () => board(bear, "creatureAction", { action: 1, target: "self" }));
  assert.ok(creatures(source === "XPHB").flatMap(c => creatureActions(c)).every(a =>
    a.name !== "Multiattack" || a.enabled && a.sequence.length >= 2));
}

const hero = build("Fighter", 6);
add(hero, "Wolf", 20);
run(hero, { type: "damage", amount: hero.currentHitPoints });
board(hero, "begin", { initiative: { self: 50, c1: 4 } }, die(1));
assert.equal(hero.encounter.life.failures, 2);
advance(hero);
assert.equal(hero.encounter.life.failures, 2);
advance(hero, die(20));
assert.equal(hero.currentHitPoints, 1);
assert.equal(hero.encounter.life.failures, 0);
console.log("Position, visibility, initiative, action limits, reactions, critical hits and creature turns passed.");
