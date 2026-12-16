import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import loader from "./data/loader.js";

const directory = mkdtempSync(join(tmpdir(), "progression-"));
process.env.CHARACTER_DIR = directory;

try {
  const { Character } = await import("./models/Character.js");
  const { default: controller } = await import("./controllers/characterController.js");
  const { getSpellContext } = await import("./controllers/apiController.js");
  await loader.loadAll();
  async function request(body, save = false, code = save ? 201 : 200) {
    const result = { code: 200 };
    const res = {
      status(status) { result.code = status; return this; },
      json(data) { result.body = JSON.parse(JSON.stringify(data)); },
    };
    await controller[save ? "createCharacter" : "previewCharacter"]({
      session: { user: { id: "demo", username: "Wizard" } }, body,
    }, res);
    assert.equal(result.code, code, result.body?.error);
    return result.body;
  }
  const base = {
    name: "Traveler", race: "Dwarf", className: "Fighter", background: "Soldier",
    level: 4, stats: { intelligence: 11, dexterity: 13, strength: 10, wisdom: 16 },
    additionalClasses: [{ name: "Wizard", source: "PHB", level: 1 }],
  };
  const preview = await request(base);
  assert.match(preview.warnings[0].reason, /Level 5 .*Wizard requires INT 13/);
  await request(base, true, 400);
  const increase = preview.choices.find(c => c.featureName === "Ability Score Improvement");
  const late = { ...base, featureSelections: { [increase.id]: ["INT +2"] } };
  const early = { ...late, levelOrder: ["Fighter", "Wizard", "Fighter", "Fighter", "Fighter"] };
  assert.deepEqual((await request(late)).warnings, []);
  assert.match((await request(early)).warnings[0].reason, /Level 2 .*INT 13/);
  await request(early, true, 400);
  const char = await Character.load((await request(late, true)).id);
  assert.deepEqual(char.levelOrder, ["Fighter", "Fighter", "Fighter", "Fighter", "Wizard"]);
  assert.equal(char.abilityScores.getTotal("intelligence"), 13);
  assert.equal(char.features.find(f => f.name === "Arcane Recovery").source.characterLevel, 5);
  assert.equal(char.proficiencies.savingThrows.intelligence, false);
  assert.equal(char.proficiencies.savingThrows.strength, true);
  assert.deepEqual(char.hitDice, { d10: 4, d6: 1 });

  for (const alt of [
    { level: 20 }, { levelOrder: ["Fighter"] }, { additionalClasses: {} },
    { levelOrder: ["Wizard", "Fighter", "Fighter", "Fighter", "Fighter"] },
    { levelOrder: Array(5).fill("Fighter") },
    ...[{ name: "Fighter" }, { source: "XPHB" }, { level: 0 }, { level: 2.5 }, { source: "BAD" },
      { name: "Expert Sidekick", source: "TCE" }, { subclass: "School of Evocation" }].map(invalid => ({
      additionalClasses: [{ ...base.additionalClasses[0], ...invalid }],
    })),
  ]) await request({ ...base, ...alt }, false, 400);

  for (const source of ["PHB", "XPHB"]) {
    const build = {
      ...base, className: "Wizard", classSource: source, level: 3,
      stats: { intelligence: 16, charisma: 15, strength: 13 },
      selectedSpells: [{ name: "Shield", source }],
      additionalClasses: [
        { name: "Paladin", source, level: 3, selectedSpells: [{ name: "Bless", source }] },
        { name: "Warlock", source, level: 3, selectedCantrips: [{ name: "Eldritch Blast", source }] },
      ],
    };
    const result = await request(build);
    assert.deepEqual(result.classSpells.map(b => b.name), ["Wizard", "Paladin", "Warlock"]);
    assert.ok(result.classSpells.every(b => b.ok));
    assert.equal(result.classSpells[0].spells, 10);
    assert.deepEqual(result.slots[0].levels.slice(0, 3), [4, 3, source === "XPHB" ? 2 : 0]);
    assert.deepEqual(result.slots[1].levels.slice(0, 3), [0, 2, 0]);
    const saved = await Character.load((await request(build, true)).id);
    assert.equal(saved.maxHitPoints, result.hp);
    assert.equal(saved.spellbooks.Paladin.sharedSlots, "Wizard");
    assert.ok(saved.spellbooks.Wizard.known.some(s => s.name === "Shield"));
    assert.ok(saved.spellbooks.Paladin.prepared.some(s => s.name === "Bless"));
    assert.ok(saved.spellbooks.Warlock.cantripsKnown.some(s => s.name === "Eldritch Blast"));
    assert.equal(saved.spellbooks.Warlock.slots.getAvailable(2), 2);
    // A higher shared slot never raises the level of spells a class can learn.
    const wrong = structuredClone(build);
    wrong.additionalClasses[0].selectedSpells = [{ name: "Aid", source }];
    assert.equal((await request(wrong)).classSpells[1].ok, false);
    await request(wrong, true, 400);
    const context = {};
    getSpellContext({ params: { className: "Wizard", level: "3" },
      query: { classSource: source, abilityMod: "3", totalLevel: "9" } }, {
      json(data) { Object.assign(context, data); },
    });
    assert.equal(context.dc, 15);
    assert.equal(context.maxSpellLevel, 2);
  }

  const skills = await request({ ...late, additionalClasses: [{ name: "Rogue", source: "PHB", level: 1 }] });
  assert.ok(skills.choices.some(c => c.source === "Rogue" && c.featureName === "Skills" && c.count === 1 && c.level === 5));
  console.log("Multiclass order, prerequisites, training, spell limits, shared slots and persistence passed.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
