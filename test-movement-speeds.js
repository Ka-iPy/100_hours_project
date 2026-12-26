import assert from "node:assert/strict";
import ejs from "ejs";

import controller from "./controllers/characterController.js";
import loader from "./data/loader.js";
import { Character } from "./models/Character.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { movementSpeeds } from "./models/rules/ModifierEngine.js";

await loader.loadAll();
const session = { user: { id: "test" } };
const builder = new CharacterBuilder(loader);
for (const [race, raceSource, walk, mode, feet, linked] of [
  ["Aarakocra", "EEPC", 25, "fly", 50, false],
  ["Aarakocra", "MPMM", 30, "fly", 30, true],
  ["Lizardfolk", "VGM", 30, "swim", 30, false],
  ["Giff", "AAG", 30, "swim", 30, true],
]) {
  const expected = [
    { mode: "walk", feet: walk, sources: [race] },
    { mode, feet, sources: [race] },
  ];
  const body = { name: "Walker", race, raceSource, className: "Wizard", background: "Soldier" };
  let preview;
  await controller.previewCharacter({ body, session }, {
    status(code) { assert.fail("Preview failed with " + code); },
    json(data) { preview = data; },
  });
  assert.equal(preview.speed, walk);
  assert.deepEqual(preview.speeds, expected);

  const built = builder.build({ ...body, preview: true, classes: [{ name: "Wizard", source: "PHB", level: 1 }] });
  const char = Character.fromJSON(JSON.parse(JSON.stringify(built)));
  assert.deepEqual(movementSpeeds(char), expected);
  char.playerID = session.user.id;
  const load = Character.load;
  try {
    Character.load = async () => char;
    let html;
    await controller.getCharacter({ session, params: { id: char.id } }, {
      status(code) { assert.fail("Sheet failed with " + code); },
      render(view, locals) { html = ejs.renderFile("views/" + view + ".ejs", locals); },
    });
    const sheet = await html;
    assert.match(sheet, new RegExp((mode === "fly" ? "Fly" : "Swim") + " " + feet + " ft"));
    assert.ok(sheet.includes('class="speed-source">' + race + '</small>'));
  } finally {
    Character.load = load;
  }
  char.speed.baseValue += 5;
  assert.equal(movementSpeeds(char)[1].feet, linked ? feet + 5 : feet);
}
console.log("Fixed and walking-linked speeds passed preview, persistence and sheet rendering.");
