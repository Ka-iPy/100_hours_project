import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import loader from "./data/loader.js";

const directory = mkdtempSync(join(tmpdir(), "action-history-"));
process.env.CHARACTER_DIR = directory;
try {
  const { default: controller } = await import("./controllers/characterController.js");
  const { CharacterBuilder } = await import("./models/CharacterBuilder.js");
  const { Character } = await import("./models/Character.js");
  const { act } = await import("./models/rules/RulesEngine.js");
  await loader.loadAll();
  const hero = new CharacterBuilder(loader).build({
    race: "Elf", raceSource: "PHB", playerID: "owner", classes: [{ name: "Fighter", level: 5, source: "PHB" }],
  });
  const run = action => act(hero, action, loader);
  const old = JSON.stringify(hero);
  const alias = hero.encounter;
  const untouched = hero.conditions;
  const fields = { conditions: ["prone"], light: "dim", trap: true, exhaustion: 9 };
  assert.throws(() => run({ type: "context", fields }), /whole number/);
  assert.equal(JSON.stringify(hero), old);
  assert.equal(alias, hero.encounter);
  assert.equal(untouched, hero.conditions);
  assert.throws(() => run({ type: "context", fields: { light: "dim", bad: "input" } }), /Invalid encounter/);
  assert.equal(JSON.stringify(hero), old);
  const id = hero.id;
  await hero.save();
  async function send(body, owner = "owner") {
    const result = { status: 200 };
    const res = { status(code) { result.status = code; return this; }, json(value) { result.body = JSON.parse(JSON.stringify(value)); } };
    await controller.updateCharacter({ params: { id }, session: { user: { id: owner } }, body }, res);
    return result;
  }
  const action = { type: "spend", name: "Second Wind" };
  const request = { revision: hero.revision, requestId: "reduce-second-wind", ruleAction: action };
  assert.equal((await send(request, "other")).status, 404);
  assert.equal((await send({ ...request, requestId: "bad" })).status, 400);
  assert.equal((await send({ ...request, simulate: true })).status, 200);
  assert.equal((await Character.load(id)).encounter.history, undefined);
  const results = await Promise.all([send(request), send(request)]);
  assert.deepEqual(results.map(r => r.status), [200, 200]);
  const [first, duplicate] = results.sort((a, b) => Number(a.body.repeated) - Number(b.body.repeated));
  assert.ok(!first.body.repeated && duplicate.body.repeated);
  assert.deepEqual(first.body.event, duplicate.body.event);
  assert.equal(duplicate.body.revision, 2);
  assert.ok(first.body.event.changes.some(c => c.key === "Second Wind" && c.to === 0));
  const saved = await Character.load(id);
  assert.equal(saved.resources["Second Wind"].currentUses, 0);
  assert.equal(saved.encounter.history.length, 1);
  const reordered = await send({ ...request, ruleAction: { name: "Second Wind", type: "spend" } });
  assert.ok(reordered.body.repeated);
  assert.equal((await send({ ...request, ruleAction: { type: "turn" } })).status, 409);
  assert.equal((await send({ ...request, requestId: "another-try" })).status, 409);
  const simultaneous = await Promise.all(["change-one", "change-two"].map(requestId =>
    send({ revision: 2, requestId, ruleAction: { type: "rollTest", target: 12 } })));
  assert.deepEqual(simultaneous.map(r => r.status).sort(), [200,409]);
  const latest = await Character.load(id);
  assert.equal(latest.revision, 3);
  const event = latest.encounter.history.at(-1);
  assert.ok(event.results.lastTest.dice.length);
  assert.equal(event.input.target, 12);
  assert.equal((await send(request)).body.revision, 3);
  assert.equal((await send(request, "stranger")).status, 404);
  for (let i = 1; i <= 56; i++) act(latest, { type: "context", fields: { distance: i } }, loader);
  assert.equal(latest.encounter.history.length, 50);
  assert.equal(latest.encounter.history[0].input.fields.distance, 7);
  console.log("Rollback, ownership, duplicate submissions, concurrent writes and bounded action history passed.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
