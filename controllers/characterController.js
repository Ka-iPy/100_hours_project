import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

import { creationTables, setTableSelections, tableText } from "../models/rules/CreationTables.js";
import { editAbilities, editFeature, editSlot, editSpells, editTotals } from "../models/rules/SheetEdits.js";
import { act, inspect, refresh } from "../models/rules/RulesEngine.js";
import { actionRequest, replay } from "../models/rules/ActionHistory.js";
import { updateDeathSaves } from "../models/rules/Life.js";
import { instanceItem } from "../models/rules/ItemMagic.js";
import { canWield, checkHands, property } from "../models/rules/Hands.js";
import { trained } from "../models/rules/Mastery.js";
import { hasContents } from "../models/rules/Containers.js";
import { recordCampaign } from "../models/rules/Story.js";
import { revisedPublication } from "../models/rules/Publications.js";
import { heritageSpeed, raceAbility, trainingOptions } from "../models/rules/Origins.js";
import { loadSidekicks } from "../models/rules/SidekickCatalog.js";
import { classChoices, revisedClass, spellSelections, subclassUnlock } from "../models/rules/Progression.js";
import { breakdown, movementSpeeds } from "../models/rules/ModifierEngine.js";
import { SKILL_ABILITIES } from "../models/rules/ConditionEngine.js";
import { searchRules } from "../models/rules/CatalogEngine.js";
import { coverage } from "../models/rules/Coverage.js";
import { CharacterBuilder } from "../models/CharacterBuilder.js";
import { Character, Equipment, TracedFeature, Spellbook } from "../models/Character.js";
import loader from "../data/loader.js";
import { catalogLinks } from "../utils/catalog_links.js";
import { Parser } from "../utils/parser.js";
import { carryProgress, creationRecord, creatorInput, creatorSelections } from "../models/rules/CreationRecord.js";

async function ownedCharacter(req, id) {
  const owner = req.session?.user?.id;
  if (!owner) return null;
  const character = await Character.load(id);
  return character && (character.playerID || character.player) === owner ? character : null;
}

function playableRace(row) {
  return !!row && !row.traitTags?.includes("NPC Race");
}

// The wizard contains only shared catalog data. Never cache session-specific HTML here.
let wizardPage;
let wizardCatalog;
function getWizardCatalog() {
  if (wizardCatalog) return wizardCatalog;
  const withLinks = row => ({ ...row, references: catalogLinks(row) });
  const classLinks = row => catalogLinks(row).filter(group =>
    !["classfeature", "subclassfeature"].includes(group.type));
  const origin = row => ({ ...withLinks(row), revised: revisedPublication(row) });
  const data = JSON.stringify({
    rawRaces: loader.getRaces().filter(playableRace).map(row => ({
      ...origin(row), ability: raceAbility(row),
    })),
    rawSubraces: loader.getSubraces().map(row => ({ ...origin(row), speed: heritageSpeed(row) })),
    rawClasses: loader.getClasses().map(cls => ({ ...cls, subclassLevel: subclassUnlock(cls), references: classLinks(cls) })),
    rawSubclasses: loader.getSubclasses().map(row => ({ ...row, references: classLinks(row) })),
    rawBackgrounds: loader.getBackgrounds().map(row => ({ ...origin(row), ...trainingOptions(row) })),
    creationOptions: loader.getCharCreationOptions().map(withLinks),
    allFeats: loader.getFeats().map(withLinks),
  });
  // Parse the data as JSON instead of compiling thousands of object literals.
  const script = "const wizardData = JSON.parse(" + JSON.stringify(data) + ");";
  const version = createHash("sha256").update(script).digest("hex").slice(0, 20);
  wizardCatalog = { script, version, gzip: gzipSync(script) };
  return wizardCatalog;
}

function sendWizard(req, res) {
  res.type("html").vary("Accept-Encoding");
  if (req.acceptsEncodings("gzip")) {
    res.set("Content-Encoding", "gzip");
    return res.send(wizardPage.gzip);
  }
  return res.send(wizardPage.html);
}

export default {
  getCreatorCatalog: async (req, res) => {
    await loader.loadAll();
    const { version, gzip, script } = getWizardCatalog();
    res.type("js").vary("Accept-Encoding");
    if (req.query.v === version) res.set("Cache-Control", "private, max-age=31536000, immutable");
    if (!req.acceptsEncodings("gzip")) return res.send(script);
    return res.set("Content-Encoding", "gzip").send(gzip);
  },

  getCharacterCreator: async (req, res, next) => {
    if (wizardPage) return sendWizard(req, res);
    await loader.loadAll();
    const { version } = getWizardCatalog();

    const alignments = [
      "Lawful Good",
      "Neutral Good",
      "Chaotic Good",
      "Lawful Neutral",
      "True Neutral",
      "Chaotic Neutral",
      "Lawful Evil",
      "Neutral Evil",
      "Chaotic Evil",
    ];

    const abilities = [
      "strength",
      "dexterity",
      "constitution",
      "intelligence",
      "wisdom",
      "charisma",
    ];

    res.render("characterCreator", {
      catalogVersion: version,
      alignments,
      abilities,
    }, (err, html) => {
      if (err) return next(err);
      wizardPage = { html, gzip: gzipSync(html) };
      sendWizard(req, res);
    });
  },

  previewCharacter: (req, res) => buildCharacter(req, res, true),
  createCharacter: (req, res) => buildCharacter(req, res, false),
  advanceCharacter: (req, res) => buildCharacter(req, res, false, req.params.id),


  getCharacter: async (req, res) => {
    try {
      const { id } = req.params;
      const character = await ownedCharacter(req, id);
      if (!character) {
        return res
          .status(404)
          .render("error", { message: "Character not found" });
      }

      // Pre-compute data for the view so EJS stays simple
      await loader.loadAll();
      refresh(character, loader);
      const helpers = buildCharacterViewHelpers(character);
      const showCombat = process.env.ENABLE_COMBAT_UI === "true";
      const rules = inspect(character, loader, { combat: showCombat });
      res.render("character", { character, creationTables: creationTables(character, loader),
        rules, speeds: movementSpeeds(character, rules.rows), coverage, showCombat, ...helpers });
    } catch (err) {
      res.status(500).render("error", { message: err.message });
    }
  },

  updateCharacter: async (req, res) => {
    try {
      const { id } = req.params;
      const character = await ownedCharacter(req, id);
      if (!character) {
        return res.status(404).json({ error: "Character not found" });
      }

      const updates = req.body || {};
      await loader.loadAll();
      if (updates.ruleAction) {
        const request = actionRequest(updates.ruleAction, updates.revision, updates.requestId);
        const simulate = updates.simulate === true;
        const reply = (sheet, event, repeated = false) => res.json({
          revision: sheet.revision, rules: inspect(sheet, loader), resources: sheet.resources, event, repeated,
        });
        const earlier = !simulate && replay(character, request);
        if (earlier) return reply(character, earlier, true);
        if (updates.revision !== character.revision) return res.status(409).json({ error: "Reload this sheet before applying an action." });
        const event = act(character, updates.ruleAction, loader, { request, simulate });
        if (!simulate) {
          try {
            await character.save();
          } catch (err) {
            if (err.status !== 409 || !request.id) throw err;
            const latest = await ownedCharacter(req, id);
            const saved = latest && replay(latest, request);
            if (!saved) throw err;
            return reply(latest, saved, true);
          }
        }
        return reply(character, event);
      }
      if (updates.revision != null && Number(updates.revision) !== character.revision) {
        return res.status(409).json({ error: "Sheet changed. Reload before saving." });
      }
      if (updates.customSections != null && (!Array.isArray(updates.customSections) ||
          updates.customSections.some((s) => !s || !/^[a-zA-Z0-9_-]+$/.test(s.id) ||
            (s.type === "table" && (!Array.isArray(s.headers) || !Array.isArray(s.rows) || !s.rows.every(Array.isArray)))))) {
        return res.status(400).json({ error: "Invalid sections" });
      }

      for (const field of ["name", "alignment", "portrait", "moniker", "theme"]) {
        if (!Object.hasOwn(updates, field)) continue;
        if (typeof updates[field] !== "string") return res.status(400).json({ error: "Invalid " + field });
        character[field] = updates[field];
      }
      const originalMax = character.maxHitPoints;
      for (const field of ["experience", "currentHitPoints", "tempHitPoints"]) {
        if (!Object.hasOwn(updates, field)) continue;
        const number = Number(updates[field]);
        if (!Number.isSafeInteger(number) || number < 0) return res.status(400).json({ error: "Invalid " + field });
        character[field] = number;
      }
      for (const field of ["equipment", "features", "cantrips", "spells"]) {
        const rows = updates[field];
        if (rows !== undefined && (!Array.isArray(rows) || rows.some((row) =>
            typeof row?.name !== "string" || (row.index != null && !/^[0-9]+$/.test(row.index))))) {
          return res.status(400).json({ error: "Invalid " + field });
        }
      }
      if (typeof updates.inspiration !== "undefined") {
        character.inspiration = !!updates.inspiration;
      }

      if (updates.traits) {
        character.traits = {
          ...character.traits,
          ...updates.traits,
        };
      }

      if (updates.tableSelections !== undefined)
        setTableSelections(character, creationTables(character, loader), updates.tableSelections);

      if (updates.currency) {
        for (const coin of Object.keys(character.currency)) {
          if (Object.hasOwn(updates.currency, coin)) character.currency[coin] = Number(updates.currency[coin]) || 0;
        }
      }

      editAbilities(character, updates);
      if (updates.equipment) {
        const indices = new Set();
        for (const row of updates.equipment) {
          if (row.quantity != null && (!Number.isSafeInteger(Number(row.quantity)) || Number(row.quantity) < 1))
            return res.status(400).json({ error: "Invalid item quantity" });
          if (row.index == null) continue;
          const index = Number(row.index);
          const item = character.equipment[index];
          if (!item || indices.has(index)) return res.status(400).json({ error: "Invalid equipment reference" });
          indices.add(index);
          if (hasContents(item) && (row.name !== item.item.name || Number(row.quantity ?? 1) !== 1))
            return res.status(400).json({ error: "Empty this container before replacing it" });
        }
        if (character.equipment.some((item, i) => hasContents(item) && !indices.has(i)))
          return res.status(400).json({ error: "Empty this container before removing it" });
        character.equipment = updates.equipment.map((e) => {
          const existing = e.index == null ? null : character.equipment[e.index];
          if (existing) {
            if (typeof e.equipped === "boolean") existing.equipped = e.equipped;
            if (!existing.equipped || existing.item.name !== e.name) existing.wielded = false;
            if (existing.item.name !== e.name) {
              existing.item = instanceItem(loader.getItem(e.name) || { name: e.name });
              delete existing.runes;
              existing.attuned = false;
              existing.charges = undefined;
              existing.spellUses = undefined;
            }
            existing.quantity =
              parseInt(e.quantity, 10) || existing.quantity || 1;
            return existing;
          }
          return new Equipment({
            item: loader.getItem(e.name || "") || { name: e.name || "Unknown Item" },
            quantity: parseInt(e.quantity, 10) || 1,
          });
        });
      }

      checkHands(character.equipment);
      character.refreshEquipmentModifiers();
      editTotals(character, updates, originalMax);

      let book = Object.values(character.spellbooks)[0];
      const slots = Object.entries(updates.spellSlots || {});
      if (!book && (updates.cantrips?.length || updates.spells?.length || slots.some(([, v]) => Number(v.max)))) {
        book = character.spellbooks.Custom = new Spellbook();
      }
      if (book) {
        const name = Object.keys(character.spellbooks)[0];
        const payer = book.sharedSlots || name;
        for (const [level, change] of slots) {
          if (!/^[1-9]$/.test(level) || !change || typeof change !== "object")
            return res.status(400).json({ error: "Invalid slot level" });
          const slot = character.spellbooks[payer].slots.slots[level];
          editSlot(character, payer, level, Number(change.max ?? slot.max), Number(change.used ?? slot.used));
        }
        if (updates.cantrips) editSpells(character, name, updates.cantrips, true, loader);
        if (updates.spells) editSpells(character, name, updates.spells, false, loader);
      }

      updateDeathSaves(character, updates);

      if (
        updates.otherProficiencies &&
        Array.isArray(updates.otherProficiencies)
      ) {
        character.otherProficiencies = updates.otherProficiencies;
        character.customProficiencies = true;
      }

      if (updates.features && Array.isArray(updates.features)) {
        const retained = new Set();
        const custom = [];
        for (const f of updates.features) {
          if (f.index == null) {
            custom.push(new TracedFeature({ name: f.name, description: f.description, category: "CUSTOM" }));
            continue;
          }
          const existing = character.features[f.index];
          if (!existing || retained.has(existing) || !visibleFeature(existing))
            return res.status(400).json({ error: "Invalid feature reference" });
          retained.add(existing);
          const fields = {};
          if (f.name !== (existing.displayName ?? existing.name)) fields.name = f.name;
          if (typeof f.description === "string" && f.description !== stripHtmlTags(String(existing.description || "")))
            fields.description = f.description;
          if (Object.keys(fields).length) editFeature(character, existing, fields);
        }
        character.features = character.features.filter(feature => {
          if (retained.has(feature) || !visibleFeature(feature)) return true;
          if (!feature.source || feature.category === "CUSTOM") return false;
          editFeature(character, feature, { hidden: true });
          return true;
        });
        character.features.push(...custom);
      }

      if (updates.customSections) character.customSections = updates.customSections;
      if (typeof updates.stickers !== "undefined") {
        try {
          character.stickers = typeof updates.stickers === "string"
            ? JSON.parse(updates.stickers)
            : updates.stickers;
        } catch (e) {
          console.error("Error parsing stickers:", e);
        }
      }

      refresh(character, loader);
      await character.save();
      res.json(character);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  },

  getCharacterSources: async (req, res) => {
    try {
      await loader.loadAll();

      const { id, attribute } = req.params;
      const character = await ownedCharacter(req, id);
      if (!character) {
        return res.status(404).json({ error: "Character not found" });
      }

      refresh(character, loader);
      if (attribute === "creator") return res.json(creatorInput(character, loader));
      if (attribute === "catalog") return res.json(searchRules(loader, character, req.query));
      if (attribute === "rules") return res.json(inspect(character, loader));
      if (attribute === "resources") return res.json(character.resources);
      const sources = getAttributeSources(character, attribute);
      res.status(sources.error ? 400 : 200).json(sources);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  },

  deleteCharacter: async (req, res) => {
    try {
      const { id } = req.params;
      const character = await ownedCharacter(req, id);
      if (!character) {
        return res.status(404).json({ error: "Character not found" });
      }

      await character.delete();
      res.redirect("/hall");
    } catch (err) {
      console.error("Error deleting character:", err);
      res.status(500).json({ error: err.message });
    }
  },

  downloadMarkdown: async (req, res) => {
    try {
      await loader.loadAll();
      const { id } = req.params;
      const character = await ownedCharacter(req, id);
      if (!character) {
        return res.status(404).json({ error: "Character not found" });
      }

      const helpers = buildCharacterViewHelpers(character);

      const portraitBase64 = character.portrait;

      // Format ability scores table
      const abilityRows = helpers.abilityData.map(a =>
        `| **${a.name.charAt(0).toUpperCase() + a.name.slice(1)} (${a.abbr})** | ${a.score} | ${a.modStr} |`
      ).join("\n");

      // Format saving throws list
      const savingThrowsList = helpers.savingThrows.map(st =>
        `- [${st.proficient ? "x" : " "}] ${st.label}: ${st.modStr}`
      ).join("\n");

      // Format skills list
      const skillsList = helpers.skills.map(sk =>
        `- [${sk.proficient ? "x" : " "}] ${sk.label} (${sk.ability}): ${sk.modStr}`
      ).join("\n");

      // Format weapons table
      const weaponRows = helpers.weapons.map(w =>
        `| ${w.name} | ${w.atkBonusStr} | ${w.damage} |`
      ).join("\n");

      // Format equipment list
      const equipmentList = helpers.equipment.map(e =>
        `- ${e.name} (Qty: ${e.quantity})`
      ).join("\n");

      // Format currency
      const cur = character.currency || { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
      const currencyStr = `**CP:** ${cur.cp} | **SP:** ${cur.sp} | **EP:** ${cur.ep} | **GP:** ${cur.gp} | **PP:** ${cur.pp}`;

      // Format features list
      const featuresList = helpers.features.map(f =>
        `### ${f.name}\n${f.description || "*No description.*"}`
      ).join("\n\n");

      // Format spellbook
      let spellbookStr = "*This character does not have a spellbook.*";
      if (helpers.spellData) {
        const sd = helpers.spellData;
        const cantripsList = sd.cantrips.map(c => `- ${c.name}`).join("\n") || "*No cantrips known.*";

        let leveledSpellsStr = "";
        for (let lvl = 1; lvl <= 9; lvl++) {
          const spells = sd.spellsByLevel[lvl] || [];
          const slot = sd.slots[lvl] || { max: 0, used: 0 };
          if (spells.length > 0 || slot.max > 0) {
            const spellList = spells.map(s => `- ${s.name}`).join("\n") || "*No spells known.*";
            leveledSpellsStr += `#### Level ${lvl} Spells (Slots: ${slot.max - slot.used} / ${slot.max} available)\n${spellList}\n\n`;
          }
        }

        spellbookStr = `
### Spellcasting Stats
- **Spellcasting Class:** ${sd.className}
- **Spellcasting Ability:** ${sd.ability}
- **Spell Save DC:** ${sd.saveDC}
- **Spell Attack Bonus:** ${sd.attackBonusStr}

### Cantrips
${cantripsList}

${leveledSpellsStr}
        `.trim();
      }

      // Format custom sections & dynamic tables
      let customSectionsMarkdown = "";
      if (character.customSections && character.customSections.length > 0) {
        const sectionsFormatted = character.customSections.map((sec) => {
          if (sec.type === "table") {
            const headers = (sec.headers || []).join(" | ");
            const divider = (sec.headers || []).map(() => "---").join(" | ");
            const rows = (sec.rows || [])
              .map((r) => `| ${Array.isArray(r) ? r.join(" | ") : r} |`)
              .join("\n");
            return `### ${sec.title || "Custom Table"}\n| ${headers} |\n| ${divider} |\n${rows || "| — |"}`;
          } else if (sec.type === "note") {
            return `### 📌 ${sec.title || "Sticky Note"}\n> ${sec.content || "*Empty note.*"}`;
          } else if (sec.type === "highlight") {
            return `### 💡 ${sec.title || "Highlight Callout"}\n> **Important:** ${sec.content || "*Empty highlight.*"}`;
          } else {
            return `### ${sec.title || "Custom Section"}\n${sec.content || "*Empty section.*"}`;
          }
        }).join("\n\n");
        customSectionsMarkdown = `\n\n---\n\n## Custom Sections & Notes\n\n${sectionsFormatted}`;
      }

      const markdownContent = `
# ${character.name} ${character.moniker ? `— *"${character.moniker}"*` : ""}

## Core Information
- **Player:** ${character.player || "Unknown"}
- **Class & Level:** ${helpers.classStr}
- **Race:** ${helpers.raceDisplay}
- **Background:** ${helpers.bgStr}
- **Alignment:** ${character.alignment || "True Neutral"}
- **Experience:** ${character.experience || 0} XP

---

## Portrait
${portraitBase64 ? `![Character Portrait](${portraitBase64})` : "*No portrait available.*"}

---

## Ability Scores
| Ability | Score | Modifier |
| --- | --- | --- |
${abilityRows}

---

## Combat Attributes
- **Armor Class (AC):** ${character.armorClass.calculate()}
- **Initiative:** ${helpers.fmt(character.initiative.calculate())}
- **Speed:** ${movementSpeeds(character).map(({ mode, feet, sources }) =>
    mode + " " + feet + " ft" + (sources.length ? " (" + sources.join(", ") + ")" : "")).join(" · ")}
- **Hit Points:** ${character.currentHitPoints ?? character.maxHitPoints ?? 0} / ${character.maxHitPoints || 0} HP (Temp HP: ${character.tempHitPoints || 0})
- **Hit Dice:** ${helpers.hitDieStr || "—"}
- **Passive Perception:** ${character.passivePerception || 10}

### Death Saves
- **Successes:** ${[character.deathSaveSuccess1, character.deathSaveSuccess2, character.deathSaveSuccess3].filter(Boolean).length} / 3
- **Failures:** ${[character.deathSaveFail1, character.deathSaveFail2, character.deathSaveFail3].filter(Boolean).length} / 3

---

## Saving Throws
${savingThrowsList}

---

## Skills
${skillsList}

---

## Weapons & Attacks
| Weapon Name | Base Attack Bonus | Base Damage |
| --- | --- | --- |
${weaponRows || "| — | — | — |"}

---

## Equipment & Gear
${equipmentList || "*No equipment.*"}

### Currency
${currencyStr}

---

## Features & Traits
${featuresList || "*No features.*"}

### Other Proficiencies & Languages
${[...helpers.otherProfs, ...helpers.grants].join("\n") || "*None.*"}

---

## Personality & Biography
${creationTables(character, loader).flatMap(table => {
  const text = tableText(table, character.tableSelections);
  return text && !table.trait ? [`- **${table.name} (${table.origin} · ${table.source}):** ${text.replaceAll("\n", " / ")}`] : [];
}).join("\n")}
- **Personality Traits:** ${character.traits?.personalityTrait || "—"}
- **Ideals:** ${character.traits?.ideal || "—"}
- **Bonds:** ${character.traits?.bond || "—"}
- **Flaws:** ${character.traits?.flaw || "—"}

---

## Spellbook
${spellbookStr}
${customSectionsMarkdown}
      `.trim();

      res.setHeader("Content-Type", "text/markdown");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${character.name.replace(/[^a-z0-9]/gi, "_")}_Character_Sheet.md"`,
      );
      res.send(markdownContent);
    } catch (err) {
      console.error("Error generating Markdown:", err);
      res.status(500).json({ error: err.message });
    }
  },
};

async function buildCharacter(req, res, preview, advanceId) {
  try {
    await loader.loadAll();
    if (preview && req.body?.advanceId) advanceId = req.body.advanceId;
    let previous;
    if (advanceId) {
      previous = typeof advanceId === "string" && await ownedCharacter(req, advanceId);
      if (!previous) return res.status(404).json({ error: "Character not found" });
      if (previous.revision !== req.body?.revision)
        return res.status(409).json({ error: "This character changed. Reopen it from your sheet." });
    }

    const coreBook = req.body?.ruleset === "2024" || revisedClass(req.body?.classSource) ? "XPHB" : "PHB";
    const {
      name,
      race,
      raceSource = coreBook,
      subrace,
      subraceSource,
      className,
      classSource = coreBook,
      level = 1,
      subclass,
      subclassSource,
      background,
      backgroundSource = coreBook,
      alignment = "true neutral",
      experience = 0,
      stats = {},
      feats = [],
      charCreationOptions = [],
      selectedCantrips = [],
      selectedSpells = [],
      equipmentChoices = [],
    } = req.body || {};

    const sidekickClass = typeof className === "string" && loader.getClass(className, classSource)?.isSidekick;
    // Sheets saved before stat block selection retain their original PC inputs.
    const legacy = previous && !previous.sidekick && previous.classes[0]?.className === className;
    const creature = req.body?.sidekick;
    if (creature && (!sidekickClass || typeof creature.name !== "string" || typeof creature.source !== "string") ||
        sidekickClass && !legacy && !creature || previous?.sidekick && !creature)
      return res.status(400).json({ error: "Choose a sidekick class and an eligible creature." });
    const required = creature ? [name, className] : [name, race, className, background];
    const raceData = !creature && typeof race === "string" && loader.getRace(race, raceSource);
    if (!required.every((v) => typeof v === "string" && v.trim()) ||
        (classSource === "XPHB" && subclass && Number(level) < 3) ||
        (req.body.ruleset === "2024" && !revisedClass(classSource)) ||
        (subrace && typeof subrace !== "string") ||
        !Number.isInteger(Number(level)) || level < 1 || level > 20 ||
        !creature && (!playableRace(raceData) || raceData.source !== raceSource) ||
        loader.getClass(className, classSource)?.source !== classSource ||
        !creature && loader.getBackground(background, backgroundSource)?.source !== backgroundSource ||
        (subrace && !loader.getSubrace(subrace, subraceSource || raceSource, race, raceSource)) ||
        (subclass && !loader.subclasses.some((sc) => sc.name === subclass && sc.className === className &&
          sc.classSource === classSource && sc.source === (subclassSource || classSource))) ||
        ![feats, selectedCantrips, selectedSpells, equipmentChoices, charCreationOptions].every(Array.isArray) ||
        ![...selectedCantrips, ...selectedSpells, ...charCreationOptions].every((row) => typeof row?.name === "string") ||
        equipmentChoices.some((row) => !Number.isInteger(row?.groupIndex) || typeof row.choiceKey !== "string") ||
        !stats || Array.isArray(stats) || Object.values(stats).some((v) => !Number.isInteger(v) || v < 1 || v > 30)) {
      return res.status(400).json({ error: "Invalid character selections or level." });
    }
    const scores = ABILITIES.map((key) => stats[key]);
    const costs = [0, 1, 2, 3, 4, 5, 7, 9];
    if (!creature && ((req.body.abilityMode === "pointbuy" && (scores.some((n) => n == null || n < 8 || n > 15) ||
          scores.reduce((total, n) => total + costs[n - 8], 0) > 27)) ||
        (req.body.abilityMode === "array" && scores.sort((a, b) => b - a).join() !== "15,14,13,12,10,8"))) {
      return res.status(400).json({ error: "Invalid ability score allocation." });
    }
    if (charCreationOptions.length > loader.getCharCreationOptions().length ||
        new Set(charCreationOptions.map(c => c.name + "|" + c.source)).size !== charCreationOptions.length ||
        charCreationOptions.some(o => typeof o.source !== "string" ||
          !loader.getCharCreationOptions().some(c => c.name === o.name && c.source === o.source))) {
      return res.status(400).json({ error: "Choose distinct character options from the catalog." });
    }
    let selectedFeats;
    try {
      selectedFeats = feats.map(f => typeof f === "string" ? JSON.parse(f) : f);
    } catch {
      return res.status(400).json({ error: "Malformed feat selection." });
    }
    if ((revisedClass(classSource) || req.body.ruleset === "2014") && selectedFeats.length) {
      return res.status(400).json({ error: "Choose feats from your background, species or class slots." });
    }
    if (selectedFeats.some((f) => typeof f?.name !== "string" || !loader.getFeat(f.name, f.source) || f.source && loader.getFeat(f.name, f.source).source !== f.source)) {
      return res.status(400).json({ error: "Invalid feat." });
    }
    const classes = classChoices({
      name: className, source: classSource, level: Number(level), variants: req.body.variants,
      role: req.body.role, subclass, subclassSource, selectedCantrips, selectedSpells,
      preparedSpells: req.body.preparedSpells, masteredSpells: req.body.masteredSpells, signatureSpells: req.body.signatureSpells,
    }, req.body.additionalClasses ?? [], loader);
    if (creature) await loadSidekicks();
    const builder = new CharacterBuilder(loader);
    const character = builder.build({
      name,
      player: req.session.user.username,
      playerID: req.session.user.id,
      race,
      raceSource,
      subrace,
      subraceSource,
      sidekick: creature,
      backgrounds: creature ? [] : [{ name: background, source: backgroundSource }],
      classes, levelOrder: req.body.levelOrder, enforceMulticlass: true, previous,
      preview, saveDraft: req.body.saveDraft === true,
      ruleset: req.body.ruleset, campaign: req.body.campaign, renown: req.body.renown, piety: req.body.piety,
      wearArmor: req.body.wearArmor, wearShield: req.body.wearShield,
      featureSelections: req.body.featureSelections,
      tableSelections: req.body.tableSelections,
      feats: selectedFeats,
      charCreationOptions,
      abilityScores: stats,
      alignment,
      selectedCantrips,
      selectedSpells,
      equipmentChoices, startingGold: req.body.startingGold,
    });
    if (previous) {
      carryProgress(character, previous);
      refresh(character, loader);
    }
    const classSpells = spellSelections(character, classes, builder.resolver, !preview, previous);
    character.creation = creationRecord(character, {
      ...req.body, feats: selectedFeats,
    }, classes, classSpells, loader, previous);
    if (preview) {
      const { cantrips, spells } = classSpells[0];
      const spellLimits = { cantrips, spells };
      return res.json({
        creationTables: character.creationTables, tableSelections: character.tableSelections,
        spellLimits, classSpells, startingGold: character.gear?.gold,
        chosenItems: character.gear?.choices?.reduce((n, group) => n + (group.picks?.filter(Boolean).length || 0), 0) || 0,
        completion: { status: character.creation.status, pending: character.creation.pending, remaining: character.creation.remaining },
        classVariants: character.classes.map(c => ({ name: c.className, variants: c.variants, options: c.variantOptions })),
        slots: Object.entries(character.spellbooks).filter(([,book]) => !book.sharedSlots).map(([name, book]) =>
          ({ name, levels: Object.values(book.slots.slots).map(s => s.max) })),
        variantOptions: character.classes[0]?.variantOptions || [],
        variants: character.classes[0]?.variants || [],
        locked: character.lockedChoices,
        warnings: character.ruleWarnings,
        pools: Object.values(character.resources).map(r => ({ name: r.name, max: r.calculateMax(), rest: r.rechargeType })),
        breakdown: breakdown(character),
        review: character.features.filter(f => coverage(f)[0] === "unsupported").map(f => f.name),
        grantedFeatures: character.features.filter(f => f.active && !f.selectable).map(f => ({
          name: f.displayName || f.name, description: f.description, source: f.source?.sourceName || "Character sheet",
          book: f.source?.sourceId?.split("|").at(-1), level: f.source?.characterLevel || f.source?.level,
        })),
        choices: character.featureChoices.map(({ id, featureName, source, count, availableOptions, warning, replacements, limits }) =>
          ({ id, featureName, source: source.sourceName, book: source.sourceId?.split("|").at(-1),
            level: source.characterLevel || source.level, count, availableOptions, warning, replacements, limits })),
        selections: creatorSelections(character),
        scores: Object.fromEntries(ABILITIES.map(key => [key, character.abilityScores.getTotal(key)])),
        armor: character.equipment.find(e => ["LA", "MA", "HA"].includes(e.item.type?.split("|")[0]))?.item.name,
        shield: character.equipment.find(e => e.item.type?.split("|")[0] === "S")?.item.name,
        creatureGear: creature ? character.equipment.map(e => e.item.name + (e.quantity > 1 ? " × " + e.quantity : "")) : undefined,
        creatureGearRefs: creature ? character.equipment.map(({ item }) => ({ name: item.name, source: item.source })) : undefined,
        sidekick: creature ? { ...character.sidekick, estimated: Number(level) > (previous?.sidekick?.rolls.length || 0) } : undefined,
        hp: character.maxHitPoints, ac: character.calculateArmorClass(),
        initiative: character.calculateInitiative(), speed: character.calculateSpeed(), speeds: movementSpeeds(character),
        passive: character.passivePerception,
        feats: character.feats.map(f => f.name),
        heldFeats: character.feats.filter(f => f.active === false).map(f => ({
          name: f.name, source: f.source?.sourceId?.split("|").at(-1),
        })),
        languages: character.proficiencies.languages,
        traits: character.traitGrants.map(t => t.key + " " + t.value + " (" + t.source.sourceName + ")"),
      });
    }
    recordCampaign(character, previous);
    if (!previous) character.experience = Math.max(0, Number(experience) || 0);
    await character.save();
    res.status(previous ? 200 : 201).json(character);
  } catch (err) {
    if ([400, 409].includes(err.status)) return res.status(err.status).json({ error: err.message });
    if (err instanceof SyntaxError) return res.status(400).json({ error: "Invalid character input." });
    console.error("Error creating character:", err);
    res.status(500).json({ error: "Unable to create character." });
  }
}

function getAttributeSources(character, attribute) {
  const sources = [];

  switch (attribute) {
    case "abilityScores":
      Object.keys(character.abilityScores.scores).forEach((score) => {
        sources.push({
          ability: score,
          base: character.abilityScores.scores[score],
          breakdown: character.abilityScores.getModifierBreakdown(score),
        });
      });
      break;

    case "traits":
      sources.push(...character.traitGrants, ...character.toolExpertise);
      break;

    case "ac":
      sources.push({
        value: character.calculateArmorClass(),
        breakdown: character.getACBreakdown(),
      });
      break;

    case "initiative":
      sources.push({
        value: character.calculateInitiative(),
        breakdown: character.getInitiativeBreakdown(),
      });
      break;

    case "speed":
      sources.push({
        value: character.calculateSpeed(),
        breakdown: character.getSpeedBreakdown(),
      });
      break;

    case "proficiency":
      sources.push({
        value: character.calculateProficiencyBonus(),
        sources: character.proficiencyBonus.getAllSources(),
      });
      break;

    case "features":
      character.getAllFeatures().forEach((feature) => {
        sources.push({
          name: feature.name,
          source: feature.source?.toJSON() ?? null,
          description: feature.description,
          active: feature.isActive(),
        });
      });
      break;

    case "skills":
      Object.entries(character.proficiencies.skills).forEach(
        ([skill, data]) => {
          sources.push({
            skill,
            ...data,
            sources: character.proficiencies.getSkillSources(skill),
            benefits: character.skillBenefits(skill),
          });
        },
      );
      break;

    case "savingThrows":
      Object.entries(character.proficiencies.savingThrows).forEach(
        ([ability, proficient]) => {
          if (proficient) {
            sources.push({ ability, proficient, source: character.proficiencies.saveSources[ability] });
          }
        },
      );
      break;

    default:
      return { error: "Unknown attribute" };
  }

  return sources;
}

function stripHtmlTags(str) {
  if (!str) return "";
  let out = "",
    inTag = false;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === "<") inTag = true;
    else if (str[i] === ">") inTag = false;
    else if (!inTag) out += str[i];
  }
  return out;
}

function visibleFeature(feature) {
  if (feature.hidden) return false;
  return ["class", "subclass", "feat"].includes(feature.source?.category) ||
    !["INSTRUCTION", "SUGGESTED"].includes(feature.category);
}

const ABB = {
  strength: "STR",
  dexterity: "DEX",
  constitution: "CON",
  intelligence: "INT",
  wisdom: "WIS",
  charisma: "CHA",
};
const ABILITIES = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
];

function buildCharacterViewHelpers(c) {
  const abs = c.abilityScores;
  const prof = c.proficiencies;
  const profBonus = c.proficiencyBonus?.calculate
    ? c.proficiencyBonus.calculate()
    : c.proficiencyBonus?.baseValue || 2;

  function getScore(ability) {
    return abs.getTotal ? abs.getTotal(ability) : abs.scores?.[ability] || 10;
  }
  function getMod(ability) {
    return abs.getModifier
      ? abs.getModifier(ability)
      : Math.floor((getScore(ability) - 10) / 2);
  }
  function fmt(n) {
    return n >= 0 ? "+" + n : String(n);
  }

  // Ability scores
  const abilityData = ABILITIES.map((a) => ({
    name: a,
    abbr: ABB[a],
    score: getScore(a),
    mod: getMod(a),
    modStr: fmt(getMod(a)),
  }));

  // Saving throws
  const savingThrows = ABILITIES.map((a) => {
    const isProficient = !!prof.savingThrows?.[a];
    const base = getMod(a);
    const total = base + c.saveBonus(a);
    return {
      name: a,
      label: a.charAt(0).toUpperCase() + a.slice(1),
      proficient: isProficient,
      mod: total,
      modStr: fmt(total),
    };
  });

  // Skills
  const skills = Object.entries(SKILL_ABILITIES).map(([skill, ability]) => {
    const s = prof.skills?.[skill];
    const isProficient = !!s?.proficient;
    const total = c.skillModifier(skill, ability);
    const { jack, order } = c.skillBenefits(skill);
    return {
      name: skill, jack: !!jack, order: !!order,
      label: skill
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" "),
      abilityKey: ability,
      ability: ABB[ability],
      proficient: isProficient,
      expertise: !!s?.expertise,
      mod: total,
      modStr: fmt(total),
    };
  });

  // Combat
  const classStr = (c.classes || [])
    .map(
      (cl) =>
        cl.className +
        " " +
        cl.level +
        (cl.subclassName ? " (" + cl.subclassName + ")" : ""),
    )
    .join(" / ");
  const bgStr = (c.backgrounds || []).map((b) => b.sourceName).join(", ");
  const raceDisplay =
    (c.subrace?.sourceName ? c.subrace.sourceName + " " : "") +
    (c.race?.sourceName || "Unknown Race");
  const totalLevel = c.getTotalLevel
    ? c.getTotalLevel()
    : (c.classes || []).reduce((s, cl) => s + cl.level, 0);
  const hitDieStr = Object.entries(c.hitDice || {})
    .map(([d, n]) => n + d)
    .join(" + ");

  // Proficiency strings
  const otherProfs = [];
  if (prof.armor?.length) otherProfs.push("Armor: " + prof.armor.join(", "));
  if (prof.weapons?.length)
    otherProfs.push("Weapons: " + prof.weapons.join(", "));
  if (prof.tools?.length) otherProfs.push("Tools: " + prof.tools.join(", "));
  if (prof.languages?.length)
    otherProfs.push("Languages: " + prof.languages.join(", "));

  if (c.otherProficiencies.length || c.customProficiencies) otherProfs.splice(0, otherProfs.length, ...c.otherProficiencies);

  const grants = [];
  for (const { key, value, source } of c.traitGrants) grants.push(key + " " + value + " (" + source.sourceName + ")");
  for (const tool of c.toolExpertise) grants.push("Expertise in " + tool.name);

  // Preserve original indices for editing.
  const features = (c.features || [])
    .map((f, idx) => ({
      id: idx,
      name: f.displayName ?? f.name,
      description: f.description ? stripHtmlTags(String(f.description)) : "",
      selectable: f.selectable,
      category: f.category,
    })).filter(f => visibleFeature(c.features[f.id]));

  // Equipment
  const equipment = (c.equipment || []).map((e) => ({
    name: e.item?.name || e.name || "?",
    source: e.item?.source || "",
    quantity: e.quantity || 1,
    equipped: e.equipped,
    type: e.item?.type || "",
  }));

  // Spellbook & Cerberus Granted Spells
  const sbKeys = Object.keys(c.spellbooks || {});
  for (const name of sbKeys.slice(1)) {
    const book = c.spellbooks[name];
    grants.push(name + " — " + [...book.cantripsKnown, ...book.known].map(s => s.name).join(", "));
  }
  const mainSB = sbKeys.length > 0 ? c.spellbooks[sbKeys[0]] : null;
  
  const cantrips = mainSB?.cantripsKnown ? [...mainSB.cantripsKnown] : [];
  const allSpells = mainSB ? [...(mainSB.known || []), ...(mainSB.prepared || [])] : [];
  
  // Grants are resolved once at creation. Reapplying them here would restore removed spells.
  const spellMap = new Map();
  allSpells.forEach((s) => spellMap.set(s.name, s));
  const uniqueSpells = Array.from(spellMap.values());
  const spellsByLevel = {};
  uniqueSpells.forEach((s) => {
    const lvl = s.level || 1;
    if (!spellsByLevel[lvl]) spellsByLevel[lvl] = [];
    spellsByLevel[lvl].push(s);
  });
  const slots = (c.spellbooks[mainSB?.sharedSlots] || mainSB)?.slots?.slots || {
    1: { max: 0, used: 0 },
    2: { max: 0, used: 0 },
    3: { max: 0, used: 0 },
    4: { max: 0, used: 0 },
    5: { max: 0, used: 0 },
    6: { max: 0, used: 0 },
    7: { max: 0, used: 0 },
    8: { max: 0, used: 0 },
    9: { max: 0, used: 0 },
  };

  const spellData = {
    className: mainSB ? sbKeys[0] : "Innate & Granted",
    ability: mainSB?.spellcastingAbility
      ? ABB[mainSB.spellcastingAbility] || mainSB.spellcastingAbility
      : "INT",
    rawAbility: mainSB?.spellcastingAbility || "int",
    saveDC: mainSB?.spellSaveDC || (8 + profBonus + getMod("intelligence")),
    attackBonus: mainSB?.spellAttackBonus ?? (profBonus + getMod("intelligence")),
    attackBonusStr: fmt(mainSB?.spellAttackBonus ?? (profBonus + getMod("intelligence"))),
    cantrips,
    spellsByLevel,
    slots,
  };

  // Inventory and export show the weapon's basic attack, before situational
  // effects. Type and property references may include a source (F|XPHB).
  const strMod = getMod("strength");
  const dexMod = getMod("dexterity");
  const weapons = (c.equipment || [])
    .filter(({ item, quantity }) => quantity !== 0 && item?.name && (canWield(item) || item.weaponCategory))
    .map(({ item, attuned }) => {
      const ranged = item.type?.split("|")[0] === "R";
      const ability = property(item, "F") ? Math.max(strMod, dexMod) : ranged ? dexMod : strMod;
      const bonus = item.reqAttune && !attuned ? 0 : Number(item.bonusWeapon || 0);
      const hit = ability + (trained(c, item) ? profBonus : 0) + (Number.isFinite(bonus) ? bonus : 0);
      const type = Parser.dmgTypeToFull(item.dmgType)?.toLowerCase();
      return {
        name: item.name,
        source: item.source,
        atkBonusStr: fmt(hit),
        damage: [item.dmg1, type].filter(Boolean).join(" ") || "Special",
      };
    });

  const featsList = (c.feats || []).map((f) => ({
    name: f.sourceName || f.name,
    source: f.source || "PHB",
    description: f.description ? stripHtmlTags(String(f.description)) : "",
  }));

  return {
    abilityData,
    savingThrows,
    skills,
    classStr,
    bgStr,
    raceDisplay,
    totalLevel,
    hitDieStr,
    profBonusStr: fmt(profBonus),
    profBonus,
    otherProfs, grants,
    features,
    equipment,
    spellData,
    weapons,
    featsList,
    fmt,
  };
}
