import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Script } from "node:vm";
import { gunzipSync } from "node:zlib";

import ejs from "ejs";

import loader from "./data/loader.js";
import SpellListResolver from "./models/SpellListResolver.js";
import { Tags } from "./utils/parser.js";
import { formatEntries } from "./utils/featureSelectability.js";

const directory = mkdtempSync(join(tmpdir(), "vault-test-"));
process.env.CHARACTER_DIR = directory;

try {
  const { Character, Equipment } = await import("./models/Character.js");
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
  const wizardHTML = gunzipSync(page).toString();
  checkScripts(wizardHTML);
  const version = wizardHTML.match(/catalog\.js\?v=([a-f0-9]+)/)?.[1];
  assert.ok(version);
  const headers = {};
  const catalog = await controller.getCreatorCatalog({ query: { v: version }, acceptsEncodings: () => "gzip" }, {
    type() { return this; }, vary() { return this; },
    set(name, value) { headers[name] = value; return this; },
    send: data => data,
  });
  assert.match(headers["Cache-Control"], /immutable/);
  const data = new Script(gunzipSync(catalog).toString() + "\nwizardData").runInNewContext();
  assert.equal(data.rawBackgrounds.length, loader.getBackgrounds().length);
  assert.equal(data.allFeats.length, loader.getFeats().length);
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
  const originalCombat = process.env.ENABLE_COMBAT_UI;
  delete process.env.ENABLE_COMBAT_UI;
  const sheet = await request("getCharacter");
  assert.equal(sheet.view, "character");
  assert.equal(sheet.locals.rules.spells, undefined);
  const profile = await render(sheet.view, sheet.locals);
  checkScripts(profile);
  assert.doesNotMatch(profile, /cdn.tailwindcss.com|Weapons & Attacks/);
  assert.match(profile, /id="trait-filter"/);
  assert.match(profile, /id="trained-only"/);
  assert.match(profile, /<dialog id="reference"/);
  const sections = [...profile.matchAll(/aria-controls="(tab-[a-z]+)"/g)].map(match => match[1]);
  assert.deepEqual(sections, ["tab-attributes", "tab-inventory", "tab-spellbook", "tab-features", "tab-custom", "tab-rules"]);
  for (const section of sections) assert.equal(profile.split('id="' + section + '"').length, 2);
  assert.doesNotMatch(profile, /id="encounter"|data-act="(?:initiative|round|turn|cast|rollTest|context)"|\/js\/(?:encounter|metamagic)\.js|toggleDeathSave\(this/);
  assert.match(profile, /Stat breakdown/);
  assert.match(profile, /Equipment and attunement/);
  process.env.ENABLE_COMBAT_UI = "true";
  const enabled = await request("getCharacter");
  if (originalCombat === undefined) delete process.env.ENABLE_COMBAT_UI;
  else process.env.ENABLE_COMBAT_UI = originalCombat;
  const withCombat = await render(enabled.view, enabled.locals);
  assert.match(withCombat, /Weapons & Attacks/);
  assert.match(withCombat, /id="encounter"/);
  assert.match(withCombat, /data-act="rollTest"/);
  assert.match(withCombat, /\/js\/encounter\.js/);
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

  const ruleAction = { type: "spend", name: "Second Wind" };
  assert.equal((await request("updateCharacter", { ruleAction })).code, 409);
  assert.equal((await request("updateCharacter", { ruleAction, revision: hero.revision }, "other")).code, 404);
  const simulation = await request("updateCharacter", { ruleAction, revision: hero.revision, simulate: true });
  assert.equal(simulation.body.resources["Second Wind"].currentUses, 0);
  assert.equal((await Character.load(id)).resources["Second Wind"].currentUses, 1);
  assert.equal((await request("updateCharacter", { ruleAction: { type: "unknown" }, revision: hero.revision })).code, 400);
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

  const revised = { ...base, race: "Orc", raceSource: "XPHB", background: "Guard", backgroundSource: "XPHB",
    className: "Wizard", level: 1, classSource: "XPHB", ruleset: "2024" };
  const inferred = await request("previewCharacter", { ...base, ruleset: "2024", race: "Human", level: 1 });
  assert.equal(inferred.code, 200);
  assert.ok(inferred.body.choices.some(c => c.id.startsWith("race|Human|XPHB|")));
  assert.ok(inferred.body.choices.some(c => c.id.startsWith("background|Soldier|XPHB|")));
  assert.equal((await request("previewCharacter", { ...base, ruleset: "2014", race: "Warforged", raceSource: "EFA" })).code, 400);
  const wizardPreview = await request("previewCharacter", revised);
  assert.deepEqual(wizardPreview.body.spellLimits, { cantrips: 3, spells: 6 });
  assert.deepEqual(wizardPreview.body.feats, ["Alert"]);
  assert.equal((await request("createCharacter", { ...revised, feats: [{ name: "Tough", source: "XPHB" }] })).code, 400);
  assert.equal((await request("createCharacter", { ...revised, subclass: "Evoker", subclassSource: "XPHB" })).code, 400);
  const goliath = {
    ...base, race: "Goliath", raceSource: "XPHB", level: 3, subclass: "Battle Master",
    background: "Acolyte", backgroundSource: "XPHB",
  };
  const preview = (await request("previewCharacter", goliath)).body;
  assert.equal(Character.summariesForPlayer("owner").length, 1);
  const choice = name => preview.choices.find(c => c.featureName === name);
  assert.deepEqual(preview.feats, ["Magic Initiate; Cleric"]);
  assert.equal(choice("Feat"), undefined);
  assert.equal(choice("Giant Ancestry").availableOptions.length, 6);
  assert.equal(choice("Fighting Style").availableOptions.length, 11);
  assert.equal(choice("Maneuvers").availableOptions.length, 16);
  assert.equal(choice("Maneuvers").count, 3);
  assert.equal(choice("Skills").count, 2);
  assert.equal(choice("Ability Score Improvement").availableOptions.length, 7);
  const cantrips = preview.choices.find(c => c.featureName.includes("Cantrip"));
  assert.equal(cantrips.count, 2);
  const sources = JSON.parse(readFileSync(new URL("./data/spells/sources.json", import.meta.url), "utf8"));
  for (const option of cantrips.availableOptions) {
    const membership = sources[option.source]?.[option.name];
    assert.ok([...(membership?.class || []), ...(membership?.classVariant || [])]
      .some(c => c.name === "Cleric" && c.source === "XPHB"), option.name);
  }
  for (const name of ["Toll the Dead","Word of Radiance"])
    assert.ok(cantrips.availableOptions.some(o => o.name === name && o.source === "XPHB"), name);
  const featureSelections = Object.fromEntries(preview.choices.map(c =>
    [c.id, c.availableOptions.slice(0, c.count).map(o => o.name)]));
  const skillsId = choice("Skills").id;
  for (const invalid of [{ bogus: ["one"] }, { [skillsId]: ["history"] },
    { [skillsId]: ["history", "history"] }, { [skillsId]: ["history", "fake"] }]) {
    assert.equal((await request("createCharacter", { ...goliath, featureSelections: invalid })).code, 400);
  }
  const complete = await request("createCharacter", { ...goliath, featureSelections });
  assert.equal(complete.code, 201);
  id = complete.body.id;
  const fighter = await Character.load(id);
  assert.deepEqual(fighter.featureSelections, featureSelections);
  assert.equal(fighter.pendingFeatureSelections.length, 0);
  assert.equal(fighter.spellbooks["Magic Initiate; Cleric"].cantripsKnown.length, 2);
  assert.equal(fighter.proficiencies.getSkillSources(featureSelections[skillsId][0])[0].sourceId, "Fighter|PHB");
  for (const selected of featureSelections[choice("Maneuvers").id]) {
    assert.ok(fighter.getFeature(selected));
  }

  const { CharacterBuilder } = await import("./models/CharacterBuilder.js");
  const builder = new CharacterBuilder(loader);
  const build = (name, level, extra = {}) => builder.build({
    race: "Human", classes: [{ name, level }], abilityScores: { dexterity: 14, constitution: 16 }, ...extra,
  });
  const elf = { race: "Elf", raceSource: "XPHB" };
  const lineage = build("Fighter", 5, elf).featureChoices.find(c => c.featureName === "Spell list");
  const drow = build("Fighter", 5, { ...elf, featureSelections: {
    [lineage.id]: ["Drow"], "race|Elf|XPHB||Spellcasting Ability": ["wis"],
  } });
  assert.equal(drow.spellbooks.Elf.spellcastingAbility, "wisdom");
  assert.deepEqual(drow.spellbooks.Elf.known.map(s => s.name), ["Faerie Fire", "Darkness"]);
  assert.deepEqual(drow.spellbooks.Elf.cantripsKnown.map(s => s.name), ["Dancing Lights"]);
  const expert = build("Expert Sidekick", 3, { classes: [{ name: "Expert Sidekick", source: "TCE", level: 3 }] });
  assert.equal(expert.featureChoices.find(c => c.featureName === "Skills").count, 5);
  assert.equal(expert.featureChoices.find(c => c.featureName === "Saving Throw").availableOptions.length, 3);
  const rogueSkills = build("Rogue", 1).featureChoices.find(c => c.featureName === "Skills");
  const rogueOptions = { [rogueSkills.id]: ["stealth", "perception", "investigation", "acrobatics"] };
  const expertise = build("Rogue", 1, { featureSelections: rogueOptions }).featureChoices.find(c => c.featureName === "Expertise");
  const rogue = build("Rogue", 1, { featureSelections: { ...rogueOptions, [expertise.id]: ["stealth", "perception"] } });
  assert.ok(rogue.proficiencies.skills.stealth.expertise);
  assert.equal(rogue.passivePerception, 14);
  assert.equal(build("Warlock", 2).featureChoices.find(c => c.featureName === "Eldritch Invocations").count, 2);
  assert.equal(build("Sorcerer", 3).featureChoices.find(c => c.featureName === "Metamagic").count, 2);
  const dragon = build("Fighter", 1, { race: "Dragonborn" }).featureChoices.find(c => c.featureName === "Draconic Ancestry");
  assert.equal(dragon.availableOptions.length, 10);
  const red = build("Fighter", 1, { race: "Dragonborn", featureSelections: { [dragon.id]: ["Red"] } });
  assert.ok(red.traitGrants.some(t => t.key === "resist" && t.value === "fire"));
  const dwarf = build("Fighter", 1, { race: "Dwarf", subrace: "Hill", feats: [{ name: "Alert" }],
    abilityScores: { dexterity: 14, constitution: 14 } });
  assert.equal(dwarf.maxHitPoints, 14);
  assert.equal(dwarf.calculateInitiative(), 7);
  assert.equal(dwarf.initiative.getAllSources()[0].sourceId, "Alert|PHB");
  assert.ok(dwarf.traitGrants.some(t => t.key === "resist" && t.value === "poison"));
  assert.ok(dwarf.traitGrants.some(t => t.key === "darkvision" && t.value === 60));

  id = (await request("createCharacter", {
    ...base, className: "Barbarian", race: "Dwarf", level: 1, feats: [{ name: "Alert" }],
    stats: { dexterity: 14, constitution: 14 },
  })).body.id;
  const barbarian = await Character.load(id);
  assert.equal(barbarian.calculateArmorClass(), 15);
  await request("updateCharacter", { armorClass: 15, initiative: 7 });
  await request("updateCharacter", { abilityTotals: true, abilityScores: { constitution: 18 } });
  const edited = await Character.load(id);
  assert.equal(edited.calculateArmorClass(), 16);
  assert.equal(edited.calculateInitiative(), 7);
  id = (await request("createCharacter", { ...base, className: "Druid", level: 2 })).body.id;
  assert.ok((await request("getCharacter")).locals.features.some(f => f.name === "Wild Shape"));

  const scout = build("Rogue", 1, { name: "Scout", abilityScores: { strength: 8, dexterity: 16 } });
  scout.playerID = "owner";
  scout.equipment = [["Shortsword", "PHB"], ["Shortsword", "XPHB"], ["Shortbow", "XPHB"], ["Longbow", "XPHB"]]
    .map(([name, source]) => new Equipment({ item: loader.getItem(name, source) }));
  await scout.save();
  id = scout.id;
  const inventory = (await request("getCharacter")).locals.weapons;
  const dexterity = scout.abilityScores.getModifier("dexterity");
  const proficient = "+" + (dexterity + scout.proficiencyBonus.calculate());
  assert.deepEqual(inventory.map(w => [w.source, w.atkBonusStr, w.damage]), [
    ["PHB", proficient, "1d6 piercing"], ["XPHB", proficient, "1d6 piercing"],
    ["XPHB", proficient, "1d6 piercing"], ["XPHB", "+" + dexterity, "1d8 piercing"],
  ]);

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
  assert.equal(Tags.stripTags("{@quickref difficult terrain||3}"), "difficult terrain");
  assert.equal(Tags.stripTags("{@quickref Cover||3||total cover}"), "total cover");
  assert.equal(Tags.stripTags("{@book school of magic|PHB|10|The Schools of Magic}"), "school of magic");
  assert.equal(Tags.stripTags("{@adventure Chapter 1|BGDIA|1}"), "Chapter 1");
  assert.equal(Tags.stripTags("{@card Ghost|Tarokka Deck|CoS}"), "Ghost");
  assert.equal(Tags.stripTags("{@deity Silvanus|Faerûnian|SCAG}"), "Silvanus");
  assert.equal(Tags.stripTags("{@subclass Alchemist|Artificer|EFA|EFA}"), "Alchemist");
  assert.equal(Tags.stripTags("{@classFeature Flash of Genius|Artificer|TCE|7|TCE}"), "Flash of Genius");
  assert.equal(Tags.stripTags("{@subclassFeature Cutting Words|Bard|PHB|Lore|PHB|3|PHB}"), "Cutting Words");
  assert.equal(Tags.stripTags("{@scaledamage 4d4|3-9|1d4}"), "1d4");
  assert.equal(Tags.stripTags("{@note Additional {@filter animal form choices|bestiary|Miscellaneous=Familiar} may be available.}"), "Additional animal form choices may be available.");
  assert.match(Tags.stripTags(formatEntries(loader.getSpell("Guardian of Nature", "XGE").entries)), /is difficult terrain for your enemies\./);

  console.log("Character persistence, access, summaries and subclass checks passed");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
