import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import loader from "./data/loader.js";

const directory = mkdtempSync(join(tmpdir(), "vault-tables-"));
process.env.CHARACTER_DIR = directory;

try {
  const { default: controller } = await import("./controllers/characterController.js");
  const { Character } = await import("./models/Character.js");
  const { CharacterBuilder } = await import("./models/CharacterBuilder.js");
  const { creationTables, setTableSelections } = await import("./models/rules/CreationTables.js");
  const { creatorInput } = await import("./models/rules/CreationRecord.js");
  await loader.loadAll();
  let id;
  async function request(action, body = {}, status = 200) {
    let code = 200, result;
    const res = {
      status(n) { code = n; return this; },
      json(value) { result = JSON.parse(JSON.stringify(value)); },
      render(view, locals) { result = locals; },
      setHeader() {}, send(text) { result = text; },
    };
    const session = { user: { id: "owner", username: "Test" } };
    await controller[action]({ session, params: { id }, body }, res);
    assert.equal(code, status, result?.error);
    return result;
  }
  const base = {
    name: "Rook", race: "Elf", className: "Fighter", level: 1,
    background: "Criminal", backgroundSource: "PHB", stats: { dexterity: 16 },
  };
  const preview = await request("previewCharacter", base);
  const specialty = preview.creationTables.find(t => t.name === "Specialty");
  const personality = preview.creationTables.find(t => t.trait === "personalityTrait");
  assert.equal(specialty.expression, "d8");
  assert.equal(specialty.outcomes[1].text, "Burglar");
  const tableSelections = { [specialty.id]: [2], [personality.id]: [1, 3] };
  const changed = await request("previewCharacter", { ...base, background: "Soldier", tableSelections });
  assert.deepEqual(changed.tableSelections, {});
  const created = await request("createCharacter", { ...base, tableSelections }, 201);
  id = created.id;
  assert.equal(created.traits.personalityTrait, [0, 2].map(i => personality.outcomes[i].text).join("\n"));
  assert.deepEqual((await request("getCharacter")).creationTables, preview.creationTables);
  assert.match(await request("downloadMarkdown"), /Burglar/);
  for (const invalid of [{ bogus: [1] }, { [specialty.id]: [9] }, { [specialty.id]: ["2"] },
    { [specialty.id]: [1, 2] }, { [personality.id]: [1, 1] }, null]) {
    await request("updateCharacter", { tableSelections: invalid }, 400);
  }
  assert.deepEqual((await Character.load(id)).tableSelections, tableSelections);
  const picks = { [specialty.id]: [8], [personality.id]: [2] };
  const edited = await request("updateCharacter", { tableSelections: picks, traits: { personalityTrait: "My own words" } });
  const saved = await Character.load(id);
  assert.deepEqual(creatorInput(saved, loader).inputs.tableSelections, picks);
  const advanced = await request("advanceCharacter", { ...base, revision: edited.revision, level: 2 });
  assert.deepEqual(advanced.tableSelections, picks);
  assert.equal(advanced.traits.personalityTrait, "My own words");
  assert.deepEqual((await request("updateCharacter", { tableSelections: {} })).tableSelections, {});
  delete advanced.tableSelections;
  assert.deepEqual(Character.fromJSON(advanced).tableSelections, {});

  const background = (name, source) => creationTables({ backgrounds: [{ sourceId: name + "|" + source }] }, loader);
  assert.deepEqual(background("Criminal", "XPHB"), []);
  assert.deepEqual(background("Criminal", "missing"), []);
  assert.equal(background("Entertainer", "PHB").find(t => t.name === "Routines").limit, 3);
  assert.equal(background("Azorius Functionary", "GGR").find(t => t.name === "Azorius Contacts").limit, 2);
  for (const { name, source } of loader.backgrounds) {
    for (const table of background(name, source)) {
      assert.ok(table.outcomes.length >= table.limit);
      assert.ok(table.outcomes.every(o => o.text && !o.text.includes("{@")));
    }
  }
  const builder = new CharacterBuilder(loader);
  const hero = builder.build({
    race: "Elf", classes: [{ name: "Druid", level: 3, subclass: "Circle of Stars", subclassSource: "TCE" }],
    charCreationOptions: [{ name: "Echoing Soul", source: "VRGR" }],
  });
  assert.deepEqual(hero.cerberusReport.creationTables.map(t => t.name), ["Soul Echoes", "Star Map"]);
  assert.deepEqual(creationTables(Character.fromJSON(hero.toJSON()), loader), hero.creationTables);
  const wild = builder.build({
    race: "Elf", classes: [{ name: "Sorcerer", level: 1, subclass: "Wild Magic", subclassSource: "PHB" }],
    preview: true,
  });
  assert.deepEqual(wild.creationTables, []);
  const range = { id: "range", limit: 2, outcomes: [{ low: 1, high: 3 }, { low: 4, high: 6 }] };
  assert.throws(() => setTableSelections(hero, [range], { range: [1, 3] }), /Invalid roll/);
  console.log("Story table detection, source checks, roll validation, editing and advancement passed.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
