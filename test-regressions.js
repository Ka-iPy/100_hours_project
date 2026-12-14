import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Script } from "node:vm";
import { gunzipSync } from "node:zlib";

import ejs from "ejs";

import loader from "./data/loader.js";
import SpellListResolver from "./models/SpellListResolver.js";

const directory = mkdtempSync(join(tmpdir(), "vault-test-"));
process.env.CHARACTER_DIR = directory;

try {
  const { Character } = await import("./models/Character.js");
  const { default: controller } = await import("./controllers/characterController.js");
  await loader.loadAll();
  const render = (view, locals) => ejs.renderFile(join("views", view + ".ejs"), locals);
  const checkScripts = (html) => {
    for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(match[1]);
  };
  const page = await new Promise((resolve, reject) => {
    const res = {
      type() { return this; }, vary() { return this; }, set() {},
      render(view, locals, callback) { render(view, locals).then(html => callback(null, html), reject); },
      send: resolve,
    };
    controller.getCharacterCreator({ acceptsEncodings: () => "gzip" }, res, reject).catch(reject);
  });
  checkScripts(gunzipSync(page).toString());
  let id;
  async function request(action, body = {}, owner = "owner") {
    const result = { code: 200 };
    const res = {
      status(code) { result.code = code; return this; },
      json(data) { result.body = JSON.parse(JSON.stringify(data)); },
      render(view, locals) { result.view = view; result.locals = locals; },
      redirect(location) { result.location = location; },
    };
    const user = owner && { id: owner, username: "Test" };
    await controller[action]({ session: { user }, params: { id, attribute: "features" }, body }, res);
    return result;
  }

  const base = {
    name: "Kai's Hero", race: "Elf", className: "Fighter", background: "Soldier",
    level: 5, stats: { constitution: 16, dexterity: 14, intelligence: 16 },
  };
  assert.equal((await request("createCharacter", { ...base, level: 21 })).code, 400);
  const created = await request("createCharacter", { ...base, subclass: "Champion", subclassSource: "PHB" });
  assert.equal(created.code, 201);
  id = created.body.id;
  const hero = await Character.load(id);
  const sheet = await request("getCharacter");
  assert.equal(sheet.view, "character");
  checkScripts(await render(sheet.view, sheet.locals));
  assert.equal(loader.filteredSpells.filter((spell) => !loader.getSpell(spell.name)).length, 0);
  assert.equal(hero.abilityScores.getTotal("dexterity"), 16);
  assert.equal(hero.maxHitPoints, 49);
  assert.equal(hero.hitDice.d10, 5);
  assert.ok(hero.proficiencies.savingThrows.strength && hero.proficiencies.savingThrows.constitution);
  assert.equal(hero.getAllFeatures().filter((f) => f.name === "Second Wind").length, 1);
  assert.ok(hero.features.some((f) => f.name === "Improved Critical"));
  assert.ok(hero.equipment.length);
  assert.equal(Character.summariesForPlayer("owner").length, 1);
  assert.equal(Character.summariesForPlayer("other").length, 0);
  for (const owner of [null, "other"]) {
    for (const action of ["getCharacter", "downloadMarkdown", "getCharacterSources", "updateCharacter", "deleteCharacter"]) {
      assert.equal((await request(action, {}, owner)).code, 404, action);
    }
  }

  const changed = await request("updateCharacter", {
    name: "Renamed", revision: hero.revision, abilityTotals: true, abilityScores: { dexterity: 16 },
    spells: [], cantrips: [],
  });
  assert.equal(changed.code, 200);
  assert.deepEqual(changed.body.spellbooks, {});
  assert.deepEqual(changed.body.features, created.body.features);
  assert.deepEqual(changed.body.abilityScores, created.body.abilityScores);
  assert.equal(Character.summariesForPlayer("owner")[0].name, "Renamed");
  assert.equal((await request("updateCharacter", { revision: hero.revision })).code, 409);
  assert.equal((await request("updateCharacter", { features: [{ name: "Notes" }] })).code, 200);
  assert.equal((await request("getCharacterSources")).code, 200);
  await request("deleteCharacter");
  assert.equal(Character.summariesForPlayer("owner").length, 0);

  const wizard = await request("createCharacter", {
    ...base, className: "Wizard", selectedSpells: [{ name: "Shield", source: "PHB" }],
  });
  id = wizard.body.id;
  assert.equal(wizard.body.spellbooks.Wizard.spellSaveDC, 14);
  assert.equal((await request("updateCharacter", { spellSlots: { 1: { used: 20 } } })).code, 400);
  await request("updateCharacter", { spellSlots: { 1: { used: "1" } }, deathSaveSuccess1: true });
  const saved = (await request("updateCharacter", { deathSaveSuccess1: false })).body;
  assert.equal(saved.deathSaveSuccess1, false);
  assert.equal(saved.spellbooks.Wizard.slots.slots[1].used, 1);
  assert.deepEqual(saved.spellbooks.Wizard.known, wizard.body.spellbooks.Wizard.known);
  assert.deepEqual(saved.features, wizard.body.features);

  const resolver = new SpellListResolver(loader);
  for (const sc of loader.getSubclasses()) {
    if (sc.subclassFeatures?.length) {
      assert.ok(loader.getSubclassFeaturesUpToLevel(sc.className, sc.classSource, sc.name, sc.source, 20).length, sc.name);
    }
    for (const level of [3, 6, 20]) {
      const context = resolver.getSpellSelectionContext(sc.className, sc.classSource, level, sc.name, sc.source);
      if (context?.maxSpellLevel && context.numSelectable) assert.ok(context.spells.length, sc.name);
    }
  }
  console.log("Character persistence, access, summaries and subclass checks passed");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
