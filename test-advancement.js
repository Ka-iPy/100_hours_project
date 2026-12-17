import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import loader from "./data/loader.js";

const directory = mkdtempSync(join(tmpdir(), "advance-"));
process.env.CHARACTER_DIR = directory;

try {
  const { Character } = await import("./models/Character.js");
  const { creatorInput } = await import("./models/rules/CreationRecord.js");
  const { default: controller } = await import("./controllers/characterController.js");
  await loader.loadAll();
  let id;
  async function request(action, body = {}, code = 200, owner = "owner") {
    const result = { code: 200 };
    const res = {
      status(status) { result.code = status; return this; },
      json(data) { result.body = JSON.parse(JSON.stringify(data)); },
    };
    await controller[action]({
      session: { user: { id: owner, username: "Wizard" } },
      params: { id, attribute: "creator" }, body,
    }, res);
    assert.equal(result.code, code, result.body?.error);
    return result.body;
  }

  const start = {
    name: "Test", className: "Fighter", level: 2, background: "Soldier",
    race: "Dwarf", stats: { intelligence: 16, strength: 15, constitution: 14 },
    additionalClasses: [{ name: "Wizard", source: "PHB", level: 2,
      selectedSpells: [{ name: "Shield", source: "PHB" }] }],
    levelOrder: ["Fighter", "Wizard", "Fighter", "Wizard"],
  };
  const beforePicks = await request("previewCharacter", start);
  const training = beforePicks.choices.find(c => c.featureName === "Skills" && c.count > 1);
  const single = training.availableOptions[0].name;
  start.saveDraft = true;
  start.featureSelections = { [training.id]: [single] };
  const partial = await request("previewCharacter", start);
  assert.equal(partial.completion.remaining, beforePicks.completion.remaining - 1);
  assert.equal(partial.completion.pending.find(c => c.id === training.id).count, training.count - 1);
  assert.deepEqual(partial.selections, start.featureSelections);
  const initial = await request("createCharacter", start, 201);
  assert.equal(initial.featureSelections[training.id], undefined);
  assert.equal(initial.proficiencies.skills[single]?.proficient || false, false);
  id = initial.id;
  assert.equal(initial.creation.status, "draft");
  assert.ok(initial.creation.pending.some(c => c.label === "Wizard subclass"));
  const saved = await Character.load(id);
  saved.currentHitPoints -= 4;
  saved.spellbooks.Wizard.slots.use(1);
  saved.resources["Action Surge"].currentUses = 0;
  saved.currency.gp = 63;
  saved.equipment.pop();
  saved.encounter.notes.push("Returning to the observatory");
  saved.experience = 4200;
  saved.customSections.push({ id: "note", value: "Do not remove" });
  await saved.save();

  const { inputs, revision } = await request("getCharacterSources");
  assert.equal(revision, 2);
  assert.deepEqual(inputs.featureSelections[training.id], [single]);
  assert.deepEqual(inputs.levelOrder, start.levelOrder);
  assert.equal(inputs.additionalClasses[0].selectedSpells[0].name, "Shield");
  assert.equal(inputs.stats.intelligence, 16);
  const update = { ...inputs, advanceId: id, revision, level: 3, subclass: "Champion",
    subclassSource: "PHB", levelOrder: [...inputs.levelOrder, "Fighter"] };
  await request("advanceCharacter", update, 404, "other");
  await request("getCharacterSources", {}, 404, "other");
  await request("advanceCharacter", { ...update, revision: 1 }, 409);
  await request("advanceCharacter", { ...update, level: 1, levelOrder: undefined }, 400);
  const preview = await request("previewCharacter", update);
  assert.equal((await Character.load(id)).revision, 2);
  assert.deepEqual(preview.selections[training.id], [single]);
  update.featureSelections[training.id].push(training.availableOptions[1].name);
  const changed = await request("advanceCharacter", update);
  assert.equal(changed.proficiencies.skills[single].proficient, true);
  assert.deepEqual(changed.featureSelections[training.id], update.featureSelections[training.id]);
  assert.equal(changed.id, id);
  assert.equal(changed.revision, 3);
  assert.equal(changed.maxHitPoints, preview.hp);
  assert.equal(changed.currentHitPoints, preview.hp - 4);
  assert.equal(changed.spellbooks.Wizard.slots.slots[1].used, 1);
  assert.equal(changed.resources["Action Surge"].currentUses, 0);
  assert.equal(changed.equipment.length, saved.equipment.length);
  assert.deepEqual(changed.currency, saved.currency);
  assert.deepEqual(changed.customSections, saved.customSections);
  assert.equal(changed.experience, saved.experience);
  assert.deepEqual(changed.encounter.notes, saved.encounter.notes);
  assert.equal(changed.advancements[0].from, 4);
  assert.equal(changed.advancements[0].to, 5);
  await request("advanceCharacter", update, 409);
  const reloaded = await Character.load(id);
  assert.equal(reloaded.revision, 3);
  assert.equal(reloaded.features.filter(f => f.name === "Improved Critical").length, 1);
  assert.equal(Character.summariesForPlayer("owner").length, 1);
  const legacy = reloaded.toJSON();
  delete legacy.creation;
  delete legacy.advancements;
  delete legacy.levelOrder;
  const converted = Character.fromJSON(legacy);
  const inferred = creatorInput(converted, loader);
  assert.ok(inferred.notes.length);
  assert.deepEqual(inferred.inputs.levelOrder, ["Fighter", "Fighter", "Fighter", "Wizard", "Wizard"]);
  assert.deepEqual(creatorInput(Character.fromJSON(converted.toJSON()), loader), inferred);
  console.log("Draft recovery, progression, ownership, revision and play state passed.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
