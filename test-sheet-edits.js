import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import loader from "./data/loader.js";
import { breakdown } from "./models/rules/ModifierEngine.js";
import { classHitPoints } from "./models/rules/HitPoints.js";

const directory = mkdtempSync(join(tmpdir(), "sheet-edits-"));
process.env.CHARACTER_DIR = directory;

try {
  await loader.loadAll();
  const { Character, Equipment } = await import("./models/Character.js");
  const { default: controller } = await import("./controllers/characterController.js");
  let id;
  async function request(action, body = {}, code = 200) {
    const result = { status: 200 };
    await controller[action]({
      session: { user: { id: "owner", username: "Test" } },
      params: { id, attribute: "creator" }, body,
    }, {
      status(status) { result.status = status; return this; },
      json(data) { result.body = JSON.parse(JSON.stringify(data)); },
    });
    assert.equal(result.status, code, result.body?.error || action);
    return result.body;
  }
  const base = {
    name: "Cass", className: "Wizard", level: 1, background: "Soldier",
    race: "Human", stats: { intelligence: 15, dexterity: 13, wisdom: 11, constitution: 11, charisma: 13 },
    selectedSpells: [{ name: "Shield", source: "PHB" }, { name: "Alarm", source: "PHB" }],
  };
  const create = async inputs => {
    id = (await request("createCharacter", { ...base, ...inputs }, 201)).id;
    return Character.load(id);
  };
  async function advance(level) {
    const { inputs, revision } = await request("getCharacterSources");
    const levelOrder = inputs.levelOrder.concat(Array(level - inputs.level).fill(inputs.className));
    const update = { ...inputs, advanceId: id, revision, level, levelOrder };
    const preview = await request("previewCharacter", update);
    const changed = await request("advanceCharacter", update);
    assert.equal(changed.maxHitPoints, preview.hp);
    return Character.load(id);
  }

  const hero = await create({});
  const original = hero.maxHitPoints;
  const casting = hero.features.findIndex(f => f.name === "Spellcasting");
  assert.ok(casting >= 0);
  await request("updateCharacter", { savingThrows: { unknown: true } }, 400);
  await request("updateCharacter", { features: [{ index: 99, name: "Missing" }] }, 400);
  await request("updateCharacter", {
    revision: hero.revision,
    armorClass: 16, initiative: 8, speed: 40, maxHitPoints: original + 3,
    passivePerception: 20, currentHitPoints: original - 1,
    savingThrows: { dexterity: true, wisdom: false }, skills: { perception: true, arcana: false },
    skillExpertise: { perception: true },
    spells: [{ name: "Shield" }, { name: "Test notes", level: 1 }], cantrips: [{ name: "Light" }],
    spellSlots: { 1: { max: 4, used: 1 } },
    features: [{ name: "My spells", index: casting, description: "Annotated" }, { name: "Travel notes" }],
  });
  const edited = await Character.load(id);
  assert.equal(edited.maxHitPoints, original + 3);
  assert.equal(edited.passivePerception, 20);
  assert.ok(!Object.hasOwn(edited.encounter.sheetEdits.skills, "arcana"));
  assert.equal(edited.getFeature("Spellcasting").displayName, "My spells");
  assert.equal(edited.getFeature("Spellcasting").description, "Annotated");
  const savedCreator = await request("getCharacterSources");
  const searchPreview = await request("previewCharacter", {
    ...savedCreator.inputs, advanceId: id, revision: savedCreator.revision,
  });
  assert.ok(searchPreview.grantedFeatures.some(f => f.name === "Travel notes" && f.source === "Character sheet"));
  assert.ok(searchPreview.grantedFeatures.some(f => f.name === "My spells" && f.description === "Annotated"));
  const up = await advance(2);
  assert.equal(up.currentHitPoints, up.maxHitPoints - 4);
  assert.equal(up.maxHitPoints, original + 3 + 4 + up.abilityScores.getModifier("constitution"));
  for (const [key, value] of Object.entries({ armorClass: 16, initiative: 8, speed: 40 })) {
    assert.equal(up[key].calculate(), value);
    assert.ok(up[key].getAllSources().some(s => s.sourceId === "sheet|" + key));
  }
  assert.equal(up.proficiencies.savingThrows.dexterity, true);
  assert.equal(up.proficiencies.savingThrows.wisdom, false);
  assert.equal(up.passivePerception, 20);
  assert.equal(up.proficiencies.skills.perception.expertise, true);
  assert.deepEqual(up.spellbooks.Wizard.slots.slots[1], { max: 5, used: 1 });
  assert.equal(up.spellbooks.Wizard.known.some(s => s.name === "Alarm"), false);
  assert.ok(up.spellbooks.Wizard.known.some(s => s.name === "Test notes" && s.manual));
  assert.ok(up.spellbooks.Wizard.cantripsKnown.some(s => s.name === "Light"));
  assert.equal(up.getFeature("Spellcasting").displayName, "My spells");
  assert.equal(up.getFeature("Travel notes").category, "CUSTOM");
  for (const key of ["maximum HP","passivePerception"]) {
    const row = breakdown(up).find(x => x.name === key);
    assert.equal(row.entries.reduce((n, r) => n + r.value, 0), row.total);
    assert.ok(row.entries.some(e => e.sources[0].sourceName === "Sheet adjustment"));
  }
  const same = await advance(2);
  assert.deepEqual(same.spellbooks.Wizard.slots.slots[1], { max: 5, used: 1 });
  assert.equal(same.maxHitPoints, up.maxHitPoints);
  assert.equal(same.currentHitPoints, up.currentHitPoints);
  assert.equal(same.passivePerception, 20);
  assert.equal(same.features.filter(f => f.name === "Travel notes").length, 1);
  await request("updateCharacter", { maxHitPoints: same.maxHitPoints,
    abilityTotals: true, abilityScores: { constitution: same.abilityScores.getTotal("constitution") + 2 } });
  assert.equal((await Character.load(id)).maxHitPoints, up.maxHitPoints + 2);

  const pact = await create({ className: "Warlock", level: 2, selectedSpells: [] });
  pact.spellbooks.Warlock.slots.use(1);
  await pact.save();
  const newPact = await advance(3);
  assert.deepEqual(newPact.spellbooks.Warlock.slots.slots[2], { max: 2, used: 1 });
  assert.deepEqual(newPact.spellbooks.Warlock.slots.slots[1], { max: 0, used: 0 });

  await create({ className: "Sorcerer", level: 2, selectedSpells: [] });
  await request("updateCharacter", { spellSlots: { 1: { max: 4, used: 2 } } });
  for (const level of [3, 3, 4]) {
    const result = await advance(level);
    assert.deepEqual(result.spellbooks.Sorcerer.slots.slots[1], { max: 5, used: 2 });
  }
  await create({ className: "Warlock", level: 2, selectedSpells: [] });
  await request("updateCharacter", { spellSlots: { 1: { max: 3, used: 2 } } });
  for (const level of [3, 3, 4, 5, 7, 9, 11]) {
    const result = await advance(level);
    const tier = Math.min(5, Math.ceil(level / 2));
    assert.deepEqual(result.spellbooks.Warlock.slots.slots[tier], { max: level < 11 ? 3 : 4, used: 2 });
    assert.deepEqual(result.spellbooks.Warlock.slots.slots[1], { max: 0, used: 0 });
    assert.deepEqual(result.encounter.sheetEdits.slots.Warlock, { [tier]: 1 });
  }

  // A legacy Paladin only becomes a caster at level 2. Its book takes
  // ownership of the Wizard's previously independent shared slot pool.
  const { CharacterBuilder } = await import("./models/CharacterBuilder.js");
  const { carryProgress } = await import("./models/rules/CreationRecord.js");
  const { editSlot } = await import("./models/rules/SheetEdits.js");
  const builder = new CharacterBuilder(loader);
  const multiclass = level => builder.build({
    classes: [{ name: "Paladin", source: "PHB", level }, { name: "Wizard", source: "PHB", level: 2 }],
    abilityScores: { intelligence: 16, strength: 13, charisma: 14 },
    levelOrder: ["Paladin", "Wizard", "Wizard", ...Array(level - 1).fill("Paladin")],
  });
  let caster = multiclass(1);
  editSlot(caster, "Wizard", 1, 4, 3);
  for (const level of [2, 2, 3]) {
    const previous = caster;
    caster = multiclass(level);
    carryProgress(caster, previous);
    assert.equal(caster.spellbooks.Wizard.sharedSlots, "Paladin");
    assert.deepEqual(caster.spellbooks.Paladin.slots.slots[1], { max: 5, used: 3 });
    assert.deepEqual(caster.encounter.sheetEdits.slots, { Paladin: { 1: 1 } });
    assert.equal(caster.spellbooks.Paladin.slots.sources[1].filter(s => s.sourceName === "Sheet adjustment").length, 1);
  }
  editSlot(caster, "Paladin", 1, 4, 3);
  assert.ok(!caster.spellbooks.Paladin.slots.sources[1].some(s => s.sourceName === "Sheet adjustment"));

  const mage = await create({ className: "Sorcerer", level: 2, selectedSpells: [] });
  const amulet = new Equipment({ item: loader.getItem("Amulet of Health", "DMG"), equipped: true });
  amulet.attuned = true;
  mage.equipment.push(amulet);
  mage.refreshEquipmentModifiers();
  mage.currentHitPoints = mage.maxHitPoints - 1;
  Object.assign(mage.spellbooks.Sorcerer.slots.slots[1], { max: 4, temporary: 1, used: 1 });
  await mage.save();
  const changed = await advance(3);
  assert.equal(changed.maxHitPoints, mage.maxHitPoints + 8);
  assert.equal(changed.currentHitPoints, changed.maxHitPoints - 1);
  const slots = changed.spellbooks.Sorcerer.slots;
  assert.deepEqual(slots.slots[1], { max: 5, used: 1, temporary: 1 });
  slots.longRest();
  assert.deepEqual(slots.slots[1], { max: 4, used: 0 });
  assert.equal(classHitPoints(6, 3, -5, false), 3);
  console.log("Manual edits, wounds, equipment, spent Pact Magic and temporary slots survive advancement.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
