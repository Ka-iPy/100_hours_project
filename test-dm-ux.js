import assert from "node:assert/strict";

import { changeHP, copyForTurn, nextTurn, previewHP } from "./public/js/dm/combat.js";
import { addEffect, currentMap, newActor, newScreen, newSession, scene, session } from "./public/js/dm/domain.js";
import { editNote } from "./public/js/dm/journal.js";
import { Library } from "./public/js/dm/library.js";
import { openCells, tokenMark, unplaced } from "./public/js/dm/map_tokens.js";
import { fitRect, focusCell, frame } from "./public/js/dm/map_view.js";
import { mapActions, mapSignature, newMap, paintFog } from "./public/js/dm/maps.js";
import { mapEdit, ScreenStore } from "./public/js/dm/store.js";
import { roll } from "./public/js/dm/tools.js";

const state = newScreen();
for (const [width, height] of [[320, 270], [800, 500], [1400, 750]]) {
  const map = newMap("Gate", 24, 16);
  const canvas = { width: 1200, height: 800 };
  const fit = fitRect(width, height, canvas.width, canvas.height);
  for (const token of [{ x: 0, y: 0 }, { x: 13, y: 7 }, { x: 23, y: 15 }]) {
    const view = { zoom: 1, x: 0, y: 0 };
    focusCell(view, fit, map, token);
    const rect = frame(view, width, height, canvas);
    const cell = rect.width / map.cols;
    assert.ok(cell >= 51.99);
    assert.ok(rect.x + token.x * cell >= -.01 && rect.x + (token.x + 1) * cell <= width + .01);
    assert.ok(rect.y + token.y * cell >= -.01 && rect.y + (token.y + 1) * cell <= height + .01);
  }
}
{
  const s = newScreen();
  const map = newMap("Town", 30, 25);
  s.maps.push(map, newMap("Cave", 18, 12));
  map.tokens.push({ id: "pc", x: 2, y: 1, hidden: true });
  map.shapes.push({ kind: "circle", start: { x: 0, y: 1 }, end: { x: 2, y: 1 } });
  const before = structuredClone(s);
  for (const layer of ["grid", "tokens", "fog", "shapes"]) {
    const next = mapEdit(map.id, layer).copy(s);
    next.display.card = { image: "temporary" };
    next.log.push({ text: "Edit" });
    const edited = next.maps[0];
    assert.equal(next.sessions, s.sessions);
    assert.equal(next.maps[1], s.maps[1]);
    if (layer === "grid") edited.grid = false;
    if (layer === "tokens") edited.tokens[0].x++;
    else assert.equal(edited.tokens, map.tokens);
    if (layer === "fog") edited.fog.pop();
    else assert.equal(edited.fog, map.fog);
    if (layer === "shapes") edited.shapes[0].start.x++;
    else assert.equal(edited.shapes, map.shapes);
    assert.deepEqual(s, before);
  }
}
{
  const s = newScreen();
  const a = newActor(), b = newActor(), c = newActor();
  const foe = newActor({}, "monster");
  c.absent = true;
  s.party.push(a, b, c);
  s.combat = { enemies: [foe, { held: true }, { removed: true }, { kind: "lair" }] };
  const map = newMap("Narrow bridge", 5, 3);
  map.tokens = [{ actorId: a.id, x: 2, y: 2 }, { x: 0, y: 0, hidden: true }];
  assert.deepEqual(unplaced(s, map, "party"), [b]);
  assert.deepEqual(unplaced(s, map, "foes"), [foe]);
  assert.deepEqual(openCells(map, 2, "bottom"), [{ x: 1, y: 2 }, { x: 3, y: 2 }]);
  assert.deepEqual(openCells(map, 1, "left"), [{ x: 0, y: 1 }]);
  assert.deepEqual(openCells(map, 1, "right"), [{ x: 4, y: 1 }]);
  for (const edge of ["top", "bottom", "left", "right"]) {
    const cells = openCells(map, 16, edge);
    assert.equal(cells.length, 13);
    assert.equal(new Set([...cells, ...map.tokens].map(p => p.y * map.cols + p.x)).size, 15);
    assert.ok(cells.every(p => p.x >= 0 && p.y >= 0 && p.x < map.cols && p.y < map.rows));
  }
  assert.equal(tokenMark("Goblin 10"), "G10");
  assert.equal(tokenMark("Goblin 1"), "G1");
  assert.equal(tokenMark("Goblin 10", 16), "10");
  assert.equal(tokenMark("Red Dragon"), "RD");
  assert.equal(tokenMark(""), "•");
}
{
  const s = newScreen();
  const a = newActor({ name: "Kit", resources: [{ name: "Bonus", left: 0, max: 1, reset: "turn" }] });
  const b = newActor({ name: "Unaffected" });
  const enemy = newActor({ name: "Drake" }, "monster");
  s.party.push(a, b);
  s.combat = { active: enemy.id, order: [a.id, b.id, enemy.id], round: 3, enemies: [enemy] };
  a.reaction = false;
  a.recharge.push({ name: "Breath", threshold: 5, ready: false });
  addEffect(s, enemy, { name: "Ends now", timing: "end" });
  addEffect(s, enemy, { name: "Counts down", anchorId: a.id, turns: 2, timing: "start" });
  addEffect(s, enemy, { name: "Timed", timing: "minutes" }).until = s.clock + 6;
  const before = structuredClone(s);
  const library = new Library();
  library.refresh(s);
  const store = new ScreenStore("/turn", () => {}, () => {});
  store.state = s;
  try {
    store.change("Next turn", next => nextTurn(next, () => 6), { copy: copyForTurn });
    const next = store.state;
    library.updateParty(next.party);
    assert.equal(next.combat.round, 4);
    assert.equal(next.combat.active, a.id);
    assert.equal(next.clock, s.clock + 6);
    assert.equal(next.sessions, s.sessions);
    assert.equal(next.party[1], b);
    assert.equal(next.party[0].resources[0].left, 1);
    assert.equal(next.party[0].recharge[0].ready, true);
    assert.equal(library.get(a.id).reaction, true);
    assert.equal(library.search("Kit", "actor")[0].id, a.id);
    assert.deepEqual(next.combat.enemies[0].effects.map(e => [e.name, e.remaining]), [["Counts down", 1]]);
    assert.equal(next.log.some(e => e.roll?.total === 6), true);
    store.step(true);
    assert.deepEqual(store.state, before);
    store.step(false);
    assert.equal(store.state, next);
  } finally {
    clearTimeout(store.timer);
    clearTimeout(store.draftTimer);
  }
}
{
  const s = newScreen();
  const hall = newMap("Hall", 8, 10), gate = newMap("Gate", 12, 24);
  s.maps.push(hall, gate);
  s.combat = { mapId: gate.id };
  const app = { s, ui: {}, change: (_, edit) => edit(s), stage() {} };
  mapActions["map-use"](app, hall.id);
  assert.equal(currentMap(s), hall);
  s.mode = "Combat";
  assert.equal(currentMap(s), gate);
  s.combat.mapId = "";
  assert.equal(currentMap(s), hall);
  mapActions["map-use"](app, gate.id);
  assert.equal(currentMap(s), gate);
  s.mode = "Explore";
  assert.equal(currentMap(s), hall);
}
{
  const s = newScreen();
  const a = newActor({ name: "Secret monster", hp: 17 });
  s.party.push(a);
  const room = newMap("Room", 10, 10);
  const token = { actorId: a.id, x: 0, y: 0, hidden: false };
  const frame = () => mapSignature(s, room, true);
  const covered = frame();
  room.tokens.push(token);
  assert.equal(frame(), covered);
  token.x++;
  assert.equal(frame(), covered);
  assert.match(mapSignature(s, room, false), /Secret monster/);
  room.fog = [];
  const unnamed = frame();
  assert.doesNotMatch(unnamed, /Secret monster|17 HP/);
  token.x++;
  assert.notEqual(frame(), unnamed);
  const moved = frame();
  a.hp--;
  a.effects.push({ name: "Private condition", secret: true });
  s.display.conditions = true;
  assert.equal(frame(), moved);
  s.display.names = true;
  assert.match(frame(), /Secret monster/);
  assert.doesNotMatch(frame(), /Private condition/);
  token.hidden = true;
  const hidden = frame();
  token.y++;
  assert.equal(frame(), hidden);
  token.hidden = false;
  a.absent = true;
  assert.equal(frame(), hidden);
  a.absent = false;
  a.hidden = true;
  assert.equal(frame(), hidden);
}
for (const [action, amount, type, hp, temp] of [
  ["damage", 13, "fire", 10, 0], ["damage", 3, "cold", 12, 1], ["heal", 20, "", 18, 4],
  ["temporary", 2, "", 12, 4], ["temporary", 9, "", 12, 9], ["replace", 0, "", 12, 0], ["set", 5, "", 5, 4],
]) {
  const fight = newScreen();
  const pc = newActor({ hp: 12, maxHP: 18, temp: 4, resist: ["fire"], concentration: "Bless" });
  fight.party.push(pc);
  const before = structuredClone(fight);
  const result = previewHP(fight, pc, action, amount, type);
  assert.deepEqual(fight, before);
  assert.deepEqual([result.hp, result.temp], [hp, temp]);
  changeHP(fight, pc, action, amount, type);
  assert.deepEqual([pc.hp, pc.temp], [hp, temp]);
}
state.sessions.push(newSession("Next week"));
state.maps.push(newMap("Lake Tower", 9, 6));
state.houseRules.push({ id: "local", name: "Cover", text: "House ruling" });
const library = new Library();
library.refresh(state);
assert.equal(library.search("lake")[0].kind, "map");
assert.equal(library.search("Cover")[0].id, "local");
assert.equal(library.rich("<test>"), "&lt;test&gt;");

const printed = new Library({
  cards: [
    { id: "cover", name: "Cover", kind: "rule", edition: "2014", text: "Protection" },
    { id: "revised", name: "Cover", kind: "rule", edition: "2024" },
    { id: "prefix", name: "Cover Tracks", kind: "rule" },
    { id: "part", name: "Recovery", kind: "rule" },
    { id: "body", name: "A shield", kind: "item", text: "Provides cover" },
    { id: "alias", name: "Typical Difficulty Classes", kind: "rule" },
  ],
  monsters: [{ id: "monster", name: "Dragon", type: "dragon", environment: ["mountains"], size: "Large", cr: "10" }],
});
printed.refresh(state);
const ids = (...args) => printed.search(...args).map(row => row.id);
assert.deepEqual(ids("cover"), ["local", "cover", "prefix", "part", "body"]);
assert.deepEqual(ids("cover", "", "", {}, 4), ["local", "cover", "revised", "prefix"]);
assert.deepEqual(ids("cover", "rule", "2024"), ["local", "revised", "prefix", "part"]);
assert.deepEqual(ids("typical dcs")[0], "alias");
assert.deepEqual(ids("shield cover", "item"), ["body"]);
assert.deepEqual(ids("", "monster", "", { cr: "10", environment: "mountains" }), ["monster"]);
assert.deepEqual(ids("", "monster", "", { cr: "9" }), []);
printed.refresh({ ...state, edition: "2024" });
assert.equal(printed.rules.get("cover").id, "revised");

// Use the real store listeners, with no host, real campaign or browser storage.
const memory = new Map();
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), {
  querySelector: () => ({ elements: { mode: { value: "normal" } } }),
});
Object.defineProperty(globalThis, "sessionStorage", { value: {
  getItem: key => memory.get(key),
  setItem: (key, value) => memory.set(key, value),
  removeItem: key => memory.delete(key),
} });
let host = { state, revision: 1, operation: "host" };
globalThis.fetch = async (url, { body } = {}) => {
  if (body) host = { ...JSON.parse(body), revision: host.revision + 1 };
  return Response.json(host);
};
const store = new ScreenStore("/screen", () => {}, () => {});
const recovered = new ScreenStore("/screen", () => {}, () => {});
try {
  await store.open();
  const app = { store, library, ui: { public: true }, get s() { return store.state; },
    change: (...args) => store.change(...args), toast() {} };
  const before = app.s;
  const path = "scene:" + scene(app.s).id + ":notes";
  editNote(app, path, "Sunken");
  assert.equal(library.search("sunken")[0].kind, "scene");
  editNote(app, path, "Citadel");
  assert.equal(library.search("sunken").length, 0);
  assert.equal(library.search("citadel")[0].id, scene(app.s).id);
  assert.equal(scene(before).notes, "");
  assert.equal(app.s.sessions[1], before.sessions[1]);
  assert.equal(store.undo.length, 1);
  assert.equal(memory.size, 0);
  store.step(true);
  assert.equal(scene(app.s).notes, "");
  store.step(false);
  editNote(app, "session:" + session(app.s).id + ":recap", "Opened the gate");
  assert.equal(library.search("opened gate")[0].kind, "session");
  editNote(app, "campaign::journal", "Keep this private");
  const beforeRoll = app.s;
  roll(app, "1d20+2");
  assert.equal(beforeRoll.log.length, 0);
  assert.equal(beforeRoll.display.rolls.length, 0);
  assert.equal(app.s.display.rolls.length, 1);
  assert.equal(app.s.sessions, beforeRoll.sessions);
  window.dispatchEvent(new Event("pagehide"));
  assert.deepEqual(JSON.parse(memory.get(store.draftKey)).state, app.s);
  await recovered.open();
  assert.deepEqual(recovered.state, app.s);
  assert.equal(await recovered.flush(), true);
  assert.equal(memory.size, 0);
  assert.deepEqual(host.state, app.s);
} finally {
  for (const s of [store, recovered]) {
    clearInterval(s.poll);
    clearTimeout(s.timer);
    clearTimeout(s.draftTimer);
  }
}

const map = state.maps[0];
assert.equal(paintFog(map, { x: 0, y: 1 }, true), false);
paintFog(map, { x: 0, y: 1 }, false);
paintFog(map, { x: 8, y: 1 }, false, 1, { x: 0, y: 1 });
assert.equal(map.fog.length, 45);
assert.ok(map.fog.every(cell => Math.floor(cell / 9) !== 1));
paintFog(map, { x: 8, y: 1 }, true);
paintFog(map, { x: 0, y: 1 }, true, 1, { x: 8, y: 1 });
assert.equal(new Set(map.fog).size, 54);
console.log("DM library search, grouped edits, drafts, HP previews, rolls, map selection, private tokens and fog passed.");
