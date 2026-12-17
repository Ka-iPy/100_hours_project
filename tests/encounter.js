import assert from "node:assert/strict";

import loader from "../data/loader.js";
import { Character, Equipment } from "../models/Character.js";
import { CharacterBuilder } from "../models/CharacterBuilder.js";
import { act, inspect } from "../models/rules/RulesEngine.js";
import { participant } from "../models/rules/Participants.js";

await loader.loadAll();
export { loader, participant };
const builder = new CharacterBuilder(loader);
export const build = (name, level, source = "XPHB", extra = {}, subclass) => builder.build({
  name: "Hero", race: "Orc", raceSource: "XPHB", classes: [{ name, source, level, subclass, subclassSource: source }],
  wearArmor: false, wearShield: false, abilityScores: { dexterity: 18, intelligence: 18, wisdom: 18, constitution: 14, strength: 16 },
  ...extra,
});
export const reload = h => Character.fromJSON(JSON.parse(JSON.stringify(h)));
export const die = n => sides => Math.min(n, sides);
export const run = (h, action, roll = die(15)) => act(h, action, loader, { roll });
export function board(h, op, fields = {}, roll) {
  run(h, { type: "board", op, ...fields }, roll);
  return h.encounter.lastAction.result;
}
export const view = h => inspect(h, loader).board;
export const bad = (h, fn, reason) => {
  const before = JSON.stringify(h);
  assert.throws(fn, reason || { status: 400 });
  assert.ok(JSON.stringify(h) === before, "rejection must be atomic");
};
export function add(h, name = "Ogre", x = 5, y = 0, extra = {}) {
  if (!h.encounter.board) board(h, "open");
  return board(h, "add", { name, position: { x, y }, source: h.revised ? "XMM" : "MM", role: "enemy", ...extra }).id;
}
export function begin(h, order = h.encounter.board.actors.map(a => a.id)) {
  board(h, "begin", { initiative: Object.fromEntries(order.map((id, i) => [id, 30 - i])) });
}
export function advance(h, roll) {
  board(h, "endTurn", {}, roll);
  return board(h, "next", {}, roll);
}
export function equip(h, ...names) {
  h.equipment = names.map(name => {
    const item = loader.getItem(name, h.revised ? "XPHB" : "PHB");
    assert.ok(item, name);
    const entry = new Equipment({ item, equipped: true, quantity: 1 });
    entry.wielded = true;
    return entry;
  });
}
