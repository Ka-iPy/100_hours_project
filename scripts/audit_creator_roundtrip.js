// One deterministic path through each subclass at unlock and at level 20.
// This checks consistency. It cannot tell whether a choice was omitted entirely.
// --render also checks EJS and Markdown. --transitions probes legacy recovery,
// new equipment grants and spells that a previous level could already know.
// --sidekicks creates each eligible creature and role at level 1 and advances to 20.
// --multiclass checks each ordered class pair at two and ten levels per class.
// --recovery repeats the missing-record diagnostic across all ordinary classes.
import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import ejs from "ejs";

const directory = mkdtempSync(join(tmpdir(), "creator-audit-"));
// Character captures the directory at import time, including indirect imports.
process.env.CHARACTER_DIR = directory;
try {
  await audit();
} finally {
  rmSync(directory, { recursive: true, force: true });
}

async function audit() {
  const { default: controller } = await import("../controllers/characterController.js");
  const { default: loader } = await import("../data/loader.js");
  const { Character } = await import("../models/Character.js");
  const { CharacterBuilder } = await import("../models/CharacterBuilder.js");
  const { default: SpellListResolver } = await import("../models/SpellListResolver.js");
  const { subclassUnlock } = await import("../models/rules/Progression.js");
  const { sidekickOptions } = await import("../models/rules/SidekickCatalog.js");
  const { gearDisplay, gearPlan } = await import("../models/rules/StartingGear.js");
  const { creatorInput } = await import("../models/rules/CreationRecord.js");
  await loader.loadAll();
  const resolver = new SpellListResolver(loader);
  let passed = 0, failed = 0, overlaps = 0, blocked = 0;

  async function request(method, body, id, allowBadInput = false) {
    let code = 200, result;
    await controller[method]({ session: { user: { id: "audit", username: "Audit" } }, params: { id }, body }, {
      status(value) { code = value; return this; },
      json(value) { result = value; },
      render(view, locals) { result = { view, locals }; },
      setHeader() {},
      send(text) { result = text; },
    });
    if (allowBadInput && code === 400 && result?.error) return result;
    equal(code, method === "createCharacter" ? 201 : 200, result?.error);
    return result;
  }

  function buildInputs(cls, sub, level) {
    const revised = cls.edition === "one";
    const source = revised ? "XPHB" : "PHB";
    const bg = loader.getBackground("Soldier", source);
    const gear = gearDisplay(loader, gearPlan(loader, cls, [bg]));
    return {
      name: "Audit", ruleset: revised ? "2024" : "2014", level,
      className: cls.name, classSource: cls.source, subclass: sub?.name, subclassSource: sub?.source,
      race: revised ? "Dwarf" : "Human", raceSource: source, background: bg.name, backgroundSource: source,
      stats: { strength: 13, dexterity: 13, constitution: 12, intelligence: 14, wisdom: 12, charisma: 10 },
      featureSelections: {}, selectedSpells: [], selectedCantrips: [],
      equipmentChoices: gear.choices.map(({ groupIndex, options: [option] }) => ({
        groupIndex, choiceKey: option.key,
        picks: option.slots.map(({ items: [item] }) => item.name + "|" + item.source),
      })),
    };
  }

  async function run(cls, sub, level, preparingTransition = false, prefer = []) {
    const body = buildInputs(cls, sub, level);
    const preview = await complete(body, prefer);
    const created = await request("createCharacter", body);
    const saved = await Character.load(created.id);
    equal(saved.creation.status, "ready");
    if (preparingTransition) {
      const { inputs, revision } = resume(saved);
      return { ...inputs, advanceId: saved.id, revision };
    }
    await verify(saved, preview);
    return preview;
  }

  async function complete(body, prefer = []) {
    let preview;
    let retriedExpertise = false;
    for (let pass = 0; pass < 15; pass++) {
      preview = await request("previewCharacter", body);
      const before = JSON.stringify(body);
      body.featureSelections = { ...preview.selections };
      for (const group of preview.choices) {
        if (body.featureSelections[group.id]?.length === group.count) continue;
        const picks = [];
        // Leave a legal Scholar choice when the second class is Wizard.
        const options = body.additionalClasses?.some(c => c.name === "Wizard") && group.featureName === "Skills" ?
          [...group.availableOptions].sort((a, b) => Number(b.name === "history") - Number(a.name === "history")) :
          group.availableOptions;
        for (const option of options) {
          if (option.hint || option.requires && !option.requires.some(set => set.every(n => picks.includes(n)))) continue;
          if (exceedsLimit(group.limits, picks, option.name)) continue;
          picks.push(option.name);
          if (picks.length === group.count) break;
        }
        if (picks.length === group.count) body.featureSelections[group.id] = picks;
      }
      for (const [index, book] of preview.classSpells.entries()) {
        const row = index ? body.additionalClasses[index - 1] : body;
        const context = resolver.getSpellSelectionContext(book.name, index ? row.source : body.classSource,
          row.level, row.subclass, row.subclassSource, book.mod, row.role, row.variants);
        if (context) chooseSpells(row, book, context, prefer);
      }
      if (before !== JSON.stringify(body)) continue;
      // Keep the shortage visible and try one legal alternative so we can
      // also exercise persistence for the affected multiclass combination.
      if (!body.additionalClasses?.length || retriedExpertise) break;
      const short = preview.choices.find(c => c.featureName === "Expertise" && c.availableOptions.length < c.count);
      const slot = short && preview.choices.find(c => c.level < short.level && c.featureName.endsWith("or feat") &&
        c.availableOptions.some(o => o.name === "Skilled"));
      if (!slot) break;
      console.log("Expertise shortage", body.className, body.additionalClasses[0].name,
        { at: short.level, offered: short.availableOptions.length, required: short.count, retrySkilledAt: slot.level });
      body.featureSelections[slot.id] = ["Skilled"];
      retriedExpertise = true;
    }
    deepStrictEqual(preview.completion.pending, []);
    deepStrictEqual(preview.warnings, []);
    ok(preview.classSpells.every(book => book.ok));
    return preview;
  }

  function resume(saved) {
    const result = creatorInput(saved, loader);
    // Match the creator form. A sidekick's stat block is not also a PC
    // species, even though the stored race reference describes the block.
    if (result.inputs.sidekick) {
      Object.assign(result.inputs, { race: "", background: "", raceSource: undefined, backgroundSource: undefined });
    }
    return result;
  }

  async function verify(saved, preview) {
    const { inputs, revision } = resume(saved);
    if (process.argv.includes("--render")) {
      const { view, locals } = await request("getCharacter", {}, saved.id);
      equal(view, "character");
      const filename = fileURLToPath(new URL("../views/character.ejs", import.meta.url));
      const html = await ejs.renderFile(filename, locals, { cache: true });
      ok(html.includes(saved.name) && html.includes(inputs.className));
      const markdown = await request("downloadMarkdown", {}, saved.id);
      ok(markdown.includes(saved.name) && markdown.includes(inputs.className));
    }
    const restored = await request("previewCharacter", { ...inputs, advanceId: saved.id, revision });
    for (const key of ["completion", "scores", "hp", "ac", "speed", "initiative", "passive", "feats",
      "languages", "selections", "traits", "slots", "tableSelections", "warnings"]) {
      // A new sidekick level rolls hit points only when committed.
      const expected = key === "hp" && saved.sidekick ? saved.maxHitPoints : preview[key];
      deepStrictEqual(restored[key], expected, "Reopening changed " + key);
    }
    ok(restored.classSpells.every(book => book.ok));
    await request("advanceCharacter", { ...inputs, revision }, saved.id);
    const updated = await Character.load(saved.id);
    equal(updated.revision, revision + 1);
    equal(updated.creation.status, "ready");
    for (const key of ["equipment", "currency", "featureSelections", "proficiencies", "creation", "tableSelections",
      "levelOrder", "spellbooks"]) {
      deepStrictEqual(updated[key], saved[key], "Same-level update changed " + key);
    }
    if (saved.sidekick) deepStrictEqual(updated.sidekick, saved.sidekick);
  }

  async function multiclass(first, second, level) {
    const subclass = cls => level >= subclassUnlock(cls) ?
      loader.subclasses.find(s => s.className === cls.name && s.classSource === cls.source) : null;
    const body = buildInputs(first, subclass(first), level);
    const sub = subclass(second);
    for (const key of Object.keys(body.stats)) body.stats[key] = 14;
    body.additionalClasses = [{ name: second.name, source: second.source, level, subclass: sub?.name,
      subclassSource: sub?.source, selectedSpells: [], selectedCantrips: [] }];
    body.levelOrder = Array.from({ length: level }, () => [first.name, second.name]).flat();
    const preview = await complete(body);
    const created = await request("createCharacter", body);
    const saved = await Character.load(created.id);
    equal(saved.creation.status, "ready");
    deepStrictEqual(saved.levelOrder, body.levelOrder);
    await verify(saved, preview);
  }

  const rawRejections = new Map();
  const rejectedCreatures = new Set();
  async function sidekick(cls, creature, role) {
    const body = { name: "Audit", ruleset: "2014", className: cls.name, classSource: cls.source,
      sidekick: { name: creature.name, source: creature.source }, role, level: 1,
      featureSelections: {}, selectedCantrips: [], selectedSpells: [] };
    await complete(body);
    const created = await request("createCharacter", body);
    const first = await Character.load(created.id);
    equal(first.creation.status, "ready");
    equal(first.sidekick.rolls.length, 1);
    // Replay exactly what the creator endpoint returns before applying the
    // form's normalization. Record a rejected replay separately from UI flow.
    const raw = creatorInput(first, loader);
    const replay = { ...raw.inputs, level: 20, advanceId: first.id, revision: raw.revision };
    delete replay.levelOrder;
    const response = await request("previewCharacter", replay, first.id, true);
    if (response.error) {
      const issue = creature.source + " · " + response.error;
      rawRejections.set(issue, (rawRejections.get(issue) || 0) + 1);
      rejectedCreatures.add(creature.name + "|" + creature.source);
    }
    const { inputs, revision } = resume(first);
    const next = { ...inputs, level: 20, advanceId: first.id, revision };
    delete next.levelOrder;
    const preview = await complete(next);
    await request("advanceCharacter", next, first.id);
    const last = await Character.load(first.id);
    equal(last.creation.status, "ready");
    equal(last.revision, revision + 1);
    equal(last.sidekick.rolls.length, 20);
    equal(last.sidekick.rolls[0], first.sidekick.rolls[0]);
    deepStrictEqual(last.sidekick.randomSpell, first.sidekick.randomSpell);
    await verify(last, preview);
  }

  async function transition(cls, sub, level, preview) {
    if (level < 2) return;
    const prior = resolver.getSpellSelectionContext(cls.name, cls.source, level - 1);
    if (!prior) return;
    const names = new Set([...prior.spells, ...prior.cantrips].map(s => s.name));
    const prefer = preview.classSpells[0].granted.filter(s => names.has(s.name)).map(s => s.name);
    if (!prefer.length) return;
    const body = await run(cls, null, level - 1, true, prefer);
    body.level = level;
    delete body.levelOrder;
    body.subclass = sub.name;
    body.subclassSource = sub.source;
    const keep = await request("previewCharacter", body);
    const removed = [];
    for (const field of ["selectedCantrips", "selectedSpells"]) {
      removed.push(...body[field].filter(s => prefer.includes(s.name)).map(s => s.name));
      body[field] = body[field].filter(s => !prefer.includes(s.name));
    }
    if (!removed.length) return;
    overlaps++;
    const drop = await request("previewCharacter", body);
    if (!keep.classSpells[0].ok && !drop.classSpells[0].ok) {
      blocked++;
      console.log("Check grant overlap", cls.name, cls.source, sub.name, sub.source, level,
        removed.join(", "), drop.classSpells[0].errors);
    }
  }

  async function recovery(mode) {
    const counts = { tested: 0, ready: 0, draft: 0, blocked: 0, sheetsLosingSpells: 0, lostPicks: 0,
      lowerScores: 0, lowerHP: 0 };
    for (const cls of loader.classes.filter(c => !c.isSidekick)) {
      const sub = loader.subclasses.find(s => s.className === cls.name && s.classSource === cls.source);
      for (const level of [1, 5, 20]) {
        const body = buildInputs(cls, level >= (subclassUnlock(cls) || 1) ? sub : null, level);
        await complete(body);
        const created = await request("createCharacter", body);
        const fresh = await Character.load(created.id);
        equal(fresh.creation.status, "ready");
        // These files were created by this process in its temporary directory.
        // Simulate only the missing field, keeping all traced sheet data intact.
        delete fresh.creation;
        await fresh.save();
        const before = await Character.load(created.id);
        const { inputs, revision } = resume(before);
        if (mode === "original ruleset") inputs.ruleset = body.ruleset;
        if (mode === "preview selections") {
          const preview = await request("previewCharacter", { ...inputs, advanceId: before.id, revision });
          inputs.featureSelections = preview.selections;
        }
        counts.tested++;
        const result = await request("advanceCharacter", { ...inputs, revision }, before.id, true);
        const after = await Character.load(before.id);
        if (result.error) {
          counts.blocked++;
          equal(after.revision, revision);
          continue;
        }
        equal(after.revision, revision + 1);
        if (after.creation.status === "ready") counts.ready++;
        if (after.creation.status === "draft") counts.draft++;
        const known = new Set(Object.values(after.spellbooks).flatMap(b =>
          [...b.known, ...b.prepared, ...b.cantripsKnown].map(s => s.name)));
        const lost = body.selectedSpells.filter(s => !known.has(s.name));
        if (lost.length) counts.sheetsLosingSpells++;
        counts.lostPicks += lost.length;
        if (Object.keys(body.stats).some(k => after.abilityScores.getTotal(k) < before.abilityScores.getTotal(k)))
          counts.lowerScores++;
        if (after.maxHitPoints < before.maxHitPoints) counts.lowerHP++;
      }
    }
    console.log("Missing creator record", mode, counts);
  }

  if (process.argv.includes("--recovery")) {
    for (const mode of ["unchanged", "preview selections", "original ruleset"]) await recovery(mode);
  }

  if (process.argv.includes("--transitions")) {
    // Simulate an older file with traced spells but no creator input record.
    const old = new CharacterBuilder(loader).build({
      playerID: "audit", name: "Legacy", race: "Human", backgrounds: [{ name: "Soldier" }],
      classes: [{ name: "Sorcerer", source: "PHB", level: 1 }],
      feats: [{ name: "Tough", source: "PHB" }], selectedSpells: [{ name: "Shield", source: "PHB" }],
      selectedCantrips: [{ name: "Light", source: "PHB" }],
    });
    await old.save();
    const { inputs, revision } = creatorInput(await Character.load(old.id), loader);
    await request("advanceCharacter", { ...inputs, revision }, old.id);
    const legacy = await Character.load(old.id);
    const summary = hero => ({
      spells: hero.spellbooks.Sorcerer.known.map(s => s.name),
      feats: hero.feats.map(f => f.name), hp: hero.maxHitPoints,
    });
    console.log("Legacy rebuild", { before: summary(old), after: summary(legacy) });

    const rogue = await run(loader.getClass("Rogue", "XPHB"), null, 2, true);
    const next = { ...rogue, level: 3, subclass: "Assassin", subclassSource: "XPHB" };
    delete next.levelOrder;
    await request("advanceCharacter", next, rogue.advanceId);
    const assassin = await Character.load(rogue.advanceId);
    const missing = ["Disguise Kit", "Poisoner's Kit"].filter(name =>
      !assassin.equipment.some(e => e.item.name === name));
    console.log("Assassin advancement", { status: assassin.creation.status, missing });

    // Compare before filling any new choices. An auto-picker can silently
    // choose the old option again and conceal a changed selection ID.
    for (const [name, title] of [["Bard", "College of Valor"], ["Druid", "Circle of the Land"]]) {
      const cls = loader.getClass(name, "PHB");
      const sub = loader.getSubclass(name, title, "PHB", "PHB");
      const previous = await run(cls, sub, 10, true);
      const advance = { ...previous, level: 11 };
      delete advance.levelOrder;
      const preview = await request("previewCharacter", advance);
      const lost = Object.keys(previous.featureSelections).filter(id => !preview.selections[id]);
      console.log("Choices on advancement", name, {
        lost, reopened: preview.completion.pending.filter(g => g.step === 5).map(g => g.id),
      });
    }

    // Change the source and roll together while keeping the generated
    // biography untouched. Handwritten text should be preserved separately.
    const draft = { name: "Story", race: "Human", raceSource: "PHB", className: "Fighter", classSource: "PHB",
      background: "Criminal", backgroundSource: "PHB", level: 1, ruleset: "2014", saveDraft: true };
    const personality = async body => (await request("previewCharacter", body)).creationTables
      .find(t => t.trait === "personalityTrait");
    const criminal = await personality(draft);
    const original = await request("createCharacter", {
      ...draft, tableSelections: { [criminal.id]: [criminal.outcomes[0].low] },
    });
    const restored = resume(await Character.load(original.id));
    const change = { ...restored.inputs, revision: restored.revision, background: "Soldier" };
    const soldier = await personality({ ...change, advanceId: original.id });
    change.tableSelections = { [soldier.id]: [soldier.outcomes[1].low] };
    await request("advanceCharacter", change, original.id);
    const changed = await Character.load(original.id);
    deepStrictEqual(changed.tableSelections, change.tableSelections);
    console.log("Background change", {
      updatedPersonality: changed.traits.personalityTrait === soldier.outcomes[1].text,
      keptOldPersonality: changed.traits.personalityTrait === criminal.outcomes[0].text,
    });
  }

  for (const sub of loader.subclasses) {
    const cls = loader.getClass(sub.className, sub.classSource);
    for (const level of new Set([subclassUnlock(cls) || 1, 20])) {
      try {
        const preview = await run(cls, sub, level);
        if (process.argv.includes("--transitions") && level === subclassUnlock(cls))
          await transition(cls, sub, level, preview);
        passed++;
      } catch (error) {
        failed++;
        console.error(cls.name, cls.source, sub.name, sub.source, level, error.message.slice(0, 300));
      }
    }
  }
  console.log({ passed, failed });
  if (process.argv.includes("--transitions")) console.log({ overlaps, blocked });
  if (process.argv.includes("--multiclass")) {
    const classes = loader.classes.filter(c => c.primaryAbility || c.multiclassing?.requirements);
    for (const level of [2, 10]) {
      let completed = 0, errors = 0;
      for (const first of classes) for (const second of classes) {
        if (first === second || first.edition !== second.edition) continue;
        try {
          await multiclass(first, second, level);
          completed++;
        } catch (error) {
          errors++;
          console.error(first.name, first.source, second.name, second.source, level, error.message.slice(0, 300));
        }
      }
      console.log({ level, multiclass: completed, errors });
      if (errors || !completed) process.exitCode = 1;
    }
  }
  if (process.argv.includes("--sidekicks")) {
    let completed = 0, errors = 0;
    for (const creature of await sidekickOptions()) for (const cls of loader.classes.filter(c => c.isSidekick)) {
      if (!creature.canSpeak && cls.name !== "Warrior Sidekick") continue;
      const roles = cls.name === "Spellcaster Sidekick" ? ["Mage", "Healer", "Prodigy"] : [undefined];
      for (const role of roles) {
        try {
          await sidekick(cls, creature, role);
          completed++;
        } catch (error) {
          errors++;
          console.error(creature.name, creature.source, cls.name, role || "", error.message.slice(0, 300));
        }
      }
    }
    console.log({ sidekicks: completed, errors });
    console.log("Raw sidekick replay", { rejectedCreatures: rejectedCreatures.size,
      bySourceAndReason: Object.fromEntries(rawRejections) });
    if (errors || !completed) process.exitCode = 1;
  }
  if (failed || !passed) process.exitCode = 1;
}

function exceedsLimit(limits, names, next) {
  return limits?.some(limit => limit.names?.includes(next) &&
    names.filter(n => limit.names.includes(n)).length >= limit.count);
}

function chooseSpells(body, book, context, prefer) {
  const ref = ({ name, source }) => ({ name, source });
  const legal = spell => !book.granted.some(g => g.name === spell.name);
  const priority = s => Number(prefer.includes(s.name));
  body.selectedCantrips = context.cantrips.filter(legal)
    .sort((a, b) => priority(b) - priority(a) || Number(b.name === "Eldritch Blast") - Number(a.name === "Eldritch Blast"))
    .slice(0, book.cantrips).map(ref);
  // Prefer low tiers for learned spell limits. Reserve a 1st and 2nd level
  // action spell for Mastery and two 3rd level spells for Signatures.
  const available = context.spells.filter(legal).sort((a, b) => priority(b) - priority(a) || a.level - b.level);
  const picks = [];
  if (book.wizard?.mastery) {
    body.masteredSpells = [1, 2].map(level => available.find(s => s.level === level &&
      s.time?.some(t => t.unit === "action" && t.number === 1))).map(ref);
    body.signatureSpells = available.filter(s => s.level === 3).slice(0, book.wizard.signature).map(ref);
    picks.push(...body.masteredSpells, ...body.signatureSpells);
  }
  for (const spell of available) {
    if (picks.length >= book.spells) break;
    const names = picks.map(p => p.name);
    if (!names.includes(spell.name) && !exceedsLimit(book.limits, names, spell.name)) picks.push(ref(spell));
  }
  body.selectedSpells = picks;
}
