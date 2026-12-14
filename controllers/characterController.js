import { gzipSync } from "node:zlib";

import { CharacterBuilder } from "../models/CharacterBuilder.js";
import { Character, Equipment, TracedFeature, Spellbook } from "../models/Character.js";
import loader from "../data/loader.js";
import SpellListResolver from "../models/SpellListResolver.js";

async function ownedCharacter(req, id) {
  const owner = req.session?.user?.id;
  if (!owner) return null;
  const character = await Character.load(id);
  return character && (character.playerID || character.player) === owner ? character : null;
}

// The wizard contains only shared catalog data. Never cache session-specific HTML here.
let wizardPage;
function sendWizard(req, res) {
  res.type("html").vary("Accept-Encoding");
  if (req.acceptsEncodings("gzip")) {
    res.set("Content-Encoding", "gzip");
    return res.send(wizardPage.gzip);
  }
  return res.send(wizardPage.html);
}

export default {
  getCharacterCreator: async (req, res, next) => {
    if (wizardPage) return sendWizard(req, res);
    await loader.loadAll();
    const safeStringify = (obj) => JSON.stringify(obj).replace(/<\/script>/gi, "<\\/script>");

    const races = loader
      .getRaces()
      .filter((r) => !r.lineage && !r.traitTags?.includes("NPC Race"))
      .map((race) => safeStringify(race));

    const subraces = loader.getSubraces().map((sr) => safeStringify(sr));

    const classes = loader.getClasses().map((cls) => safeStringify(cls));

    const subclasses = loader.getSubclasses().map((sc) => safeStringify(sc));

    const backgrounds = loader.getBackgrounds().map((bg) => safeStringify(bg));

    const feats = loader.getFeats().map((feat) => safeStringify(feat));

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
      races,
      subraces,
      classes,
      subclasses,
      backgrounds,
      feats,
      alignments,
      abilities,
    }, (err, html) => {
      if (err) return next(err);
      wizardPage = { html, gzip: gzipSync(html) };
      sendWizard(req, res);
    });
  },

  createCharacter: async (req, res) => {
    try {
      await loader.loadAll();

      const {
        name,
        race,
        raceSource = "PHB",
        subrace,
        subraceSource,
        className,
        classSource = "PHB",
        level = 1,
        subclass,
        subclassSource,
        background,
        backgroundSource = "PHB",
        alignment = "true neutral",
        experience = 0,
        stats = {},
        feats = [],
        charCreationOptions = [],
        selectedCantrips = [],
        selectedSpells = [],
        equipmentChoices = [],
      } = req.body || {};

      if (![name, race, className, background].every((v) => typeof v === "string" && v.trim()) ||
          (subrace && typeof subrace !== "string") ||
          !Number.isInteger(Number(level)) || level < 1 || level > 20 ||
          loader.getRace(race, raceSource)?.source !== raceSource ||
          loader.getClass(className, classSource)?.source !== classSource ||
          loader.getBackground(background, backgroundSource)?.source !== backgroundSource ||
          (subrace && !loader.getSubrace(subrace, subraceSource || raceSource, race, raceSource)) ||
          (subclass && !loader.subclasses.some((sc) => sc.name === subclass && sc.className === className &&
            sc.classSource === classSource && sc.source === (subclassSource || classSource))) ||
          ![feats, selectedCantrips, selectedSpells, equipmentChoices, charCreationOptions].every(Array.isArray) ||
          ![...selectedCantrips, ...selectedSpells, ...charCreationOptions].every((row) => typeof row?.name === "string") ||
          equipmentChoices.some((row) => !Number.isInteger(row?.groupIndex)) ||
          !stats || Array.isArray(stats) || Object.values(stats).some((v) => !Number.isInteger(v) || v < 1 || v > 30)) {
        return res.status(400).json({ error: "Invalid character selections or level." });
      }
      const scores = ABILITIES.map((key) => stats[key]);
      const costs = [0, 1, 2, 3, 4, 5, 7, 9];
      if ((req.body.abilityMode === "pointbuy" && (scores.some((n) => n == null || n < 8 || n > 15) ||
            scores.reduce((total, n) => total + costs[n - 8], 0) > 27)) ||
          (req.body.abilityMode === "array" && scores.sort((a, b) => b - a).join() !== "15,14,13,12,10,8")) {
        return res.status(400).json({ error: "Invalid ability score allocation." });
      }
      const selectedFeats = feats.map((f) => typeof f === "string" ? JSON.parse(f) : f);
      if (selectedFeats.some((f) => typeof f?.name !== "string" || !loader.getFeat(f.name, f.source))) {
        return res.status(400).json({ error: "Invalid feat." });
      }
      const builder = new CharacterBuilder(loader);
      const character = builder.build({
        name,
        player: req.session.user.username,
        playerID: req.session.user.id,
        race,
        raceSource,
        subrace,
        subraceSource,
        backgrounds: [{ name: background, source: backgroundSource }],
        classes: [
          {
            name: className,
            source: classSource,
            level: Number(level),
            role: req.body.role,
            subclass,
            subclassSource,
          },
        ],
        feats: selectedFeats,
        charCreationOptions,
        abilityScores: stats,
        alignment,
        selectedCantrips,
        selectedSpells,
        equipmentChoices,
      });
      if (selectedSpells.length || selectedCantrips.length) {
        const ability = character.spellbooks[className]?.spellcastingAbility;
        const context = new SpellListResolver(loader).getSpellSelectionContext(
          className, classSource, Number(level), subclass, subclassSource,
          character.abilityScores.getModifier(ability), req.body.role,
        );
        const valid = (picks, options, max) => picks.length <= max &&
          new Set(picks.map((p) => p.name)).size === picks.length &&
          picks.every((p) => options.some((s) => s.name === p.name && (!p.source || s.source === p.source)));
        if (!context || !valid(selectedSpells, context.spells, context.numSelectable) ||
            !valid(selectedCantrips, context.cantrips, context.numCantrips)) {
          return res.status(400).json({ error: "Review spell selections for this class and level." });
        }
      }
      character.experience = Math.max(0, Number(experience) || 0);
      await character.save();
      res.status(201).json(character);
    } catch (err) {
      if (err instanceof SyntaxError) return res.status(400).json({ error: "Invalid character input." });
      console.error("Error creating character:", err);
      res.status(500).json({ error: "Unable to create character." });
    }
  },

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
      const helpers = buildCharacterViewHelpers(character);
      res.render("character", { character, ...helpers });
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
      for (const field of ["experience", "maxHitPoints", "currentHitPoints", "tempHitPoints", "passivePerception"]) {
        if (!Object.hasOwn(updates, field)) continue;
        const number = Number(updates[field]);
        if (!Number.isSafeInteger(number)) return res.status(400).json({ error: "Invalid " + field });
        character[field] = number;
      }
      for (const field of ["equipment", "features", "cantrips", "spells"]) {
        const rows = updates[field];
        if (rows !== undefined && (!Array.isArray(rows) || rows.some((row) =>
            typeof row?.name !== "string" || (row.index != null && !/^[0-9]+$/.test(row.index))))) {
          return res.status(400).json({ error: "Invalid " + field });
        }
      }
      const initialDex = character.abilityScores.getModifier("dexterity");
      const initialPerception = character.proficiencies.getSkillModifier("perception",
        character.abilityScores.getModifier("wisdom"), character.calculateProficiencyBonus());
      if (typeof updates.armorClass !== "undefined") {
        const val = parseInt(updates.armorClass, 10);
        if (!isNaN(val)) character.armorClass.baseValue = val;
      }
      if (typeof updates.initiative !== "undefined") {
        const val = parseInt(updates.initiative, 10);
        if (!isNaN(val)) character.initiative.baseValue = val;
      }
      if (typeof updates.speed !== "undefined") {
        const val = parseInt(updates.speed, 10);
        if (!isNaN(val)) character.speed.baseValue = val;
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

      if (updates.currency) {
        for (const coin of Object.keys(character.currency)) {
          if (Object.hasOwn(updates.currency, coin)) character.currency[coin] = Number(updates.currency[coin]) || 0;
        }
      }

      if (updates.abilityScores) {
        Object.keys(updates.abilityScores).forEach((ability) => {
          const value = parseInt(updates.abilityScores[ability], 10);
          if (!isNaN(value) && value >= 1 && value <= 30) {
            const scores = character.abilityScores;
            const adjustment = updates.abilityTotals ? scores.getTotal(ability) - scores.scores[ability] : 0;
            scores.setBase(ability, value - adjustment);
          }
        });
      }

      if (updates.savingThrows) {
        Object.keys(updates.savingThrows).forEach((ability) => {
          character.proficiencies.savingThrows[ability] =
            !!updates.savingThrows[ability];
        });
      }

      if (updates.skills) {
        Object.keys(updates.skills).forEach((skill) => {
          if (!Object.hasOwn(SKILL_ABILITIES, skill)) return;
          if (!character.proficiencies.skills[skill]) {
            character.proficiencies.skills[skill] = {
              proficient: false,
              expertise: false,
            };
          }
          character.proficiencies.skills[skill].proficient =
            !!updates.skills[skill];
        });
      }

      if (updates.skillExpertise) {
        Object.keys(updates.skillExpertise).forEach((skill) => {
          if (!Object.hasOwn(SKILL_ABILITIES, skill)) return;
          if (!character.proficiencies.skills[skill]) {
            character.proficiencies.skills[skill] = {
              proficient: false,
              expertise: false,
            };
          }
          character.proficiencies.skills[skill].expertise =
            !!updates.skillExpertise[skill];
        });
      }

      const dexDelta = character.abilityScores.getModifier("dexterity") - initialDex;
      if (updates.initiative == null) character.initiative.baseValue += dexDelta;
      if (updates.armorClass == null) character.armorClass.baseValue += dexDelta;
      if (updates.passivePerception == null) {
        character.passivePerception += character.proficiencies.getSkillModifier("perception",
          character.abilityScores.getModifier("wisdom"), character.calculateProficiencyBonus()) - initialPerception;
      }
      if (updates.equipment) {
        character.equipment = updates.equipment.map((e) => {
          const existing = e.index == null ? null : character.equipment[e.index];
          if (existing) {
            if (existing.item.name !== e.name) existing.item = loader.getItem(e.name) || { name: e.name };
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

      let book = Object.values(character.spellbooks)[0];
      const slots = Object.entries(updates.spellSlots || {});
      if (!book && (updates.cantrips?.length || updates.spells?.length || slots.some(([, v]) => Number(v.max)))) {
        book = character.spellbooks.Custom = new Spellbook();
      }
      if (book) {
        for (const [level, change] of slots) {
          if (!/^[1-9]$/.test(level)) return res.status(400).json({ error: "Invalid slot level" });
          const slot = book.slots.slots[level];
          const max = Number(change.max ?? slot.max);
          const used = Number(change.used ?? slot.used);
          if (![max, used].every(Number.isSafeInteger) || used < 0 || used > max) {
            return res.status(400).json({ error: "Invalid spell slot counts" });
          }
          Object.assign(slot, { max, used });
        }
        const resolve = (entry, previous, level) => {
          const prior = previous.find((spell) => spell.name === entry.name);
          if (prior) return prior;
          const raw = loader.getSpell(entry.name, entry.source);
          return { name: entry.name, level: raw?.level ?? level, source: raw?.source, school: raw?.school };
        };
        if (updates.cantrips) book.cantripsKnown = updates.cantrips.map((entry) => resolve(entry, book.cantripsKnown, 0));
        if (updates.spells) {
          const names = new Set(updates.spells.map((entry) => entry.name));
          const previous = [...book.known, ...book.prepared];
          book.known = book.known.filter((spell) => names.has(spell.name));
          book.prepared = book.prepared.filter((spell) => names.has(spell.name));
          for (const entry of updates.spells) {
            if (!previous.some((spell) => spell.name === entry.name)) book.known.push(resolve(entry, [], Number(entry.level) || 1));
          }
        }
        if (book.spellcastingAbility) {
          const bonus = character.calculateProficiencyBonus() + character.abilityScores.getModifier(book.spellcastingAbility);
          book.spellSaveDC = 8 + bonus;
          book.spellAttackBonus = bonus;
        }
      }

      if (typeof updates.deathSaveSuccess1 !== "undefined")
        character.deathSaveSuccess1 = updates.deathSaveSuccess1;
      if (typeof updates.deathSaveSuccess2 !== "undefined")
        character.deathSaveSuccess2 = updates.deathSaveSuccess2;
      if (typeof updates.deathSaveSuccess3 !== "undefined")
        character.deathSaveSuccess3 = updates.deathSaveSuccess3;
      if (typeof updates.deathSaveFail1 !== "undefined")
        character.deathSaveFail1 = updates.deathSaveFail1;
      if (typeof updates.deathSaveFail2 !== "undefined")
        character.deathSaveFail2 = updates.deathSaveFail2;
      if (typeof updates.deathSaveFail3 !== "undefined")
        character.deathSaveFail3 = updates.deathSaveFail3;

      if (
        updates.otherProficiencies &&
        Array.isArray(updates.otherProficiencies)
      ) {
        character.otherProficiencies = updates.otherProficiencies;
        character.customProficiencies = true;
      }

      if (updates.features && Array.isArray(updates.features)) {
        const originalFeatures = character.features;
        const originals = new Map(character.features.map((feature, i) => [
          JSON.stringify([feature.name, feature.source?.sourceId, feature.source?.level]), i,
        ]));
        const retained = character.features.filter((feature) => !["REAL_FEATURE", "CUSTOM"].includes(feature.category));
        const edited = updates.features.map((f) => {
          const existing = f.index == null ? null : character.features[f.index];
          if (!existing) return new TracedFeature({ name: f.name, description: f.description, category: "CUSTOM" });
          existing.name = f.name;
          if (f.description !== stripHtmlTags(String(existing.description || ""))) existing.description = f.description;
          return existing;
        });
        character.features = [...retained, ...edited];
        for (const cl of character.classes) {
          cl.features = cl.features.map((feature) => {
            const key = JSON.stringify([feature.name, feature.source?.sourceId, feature.source?.level]);
            const index = originals.get(key);
            if (index === undefined) return feature;
            return character.features.find((item) => item === originalFeatures[index]);
          }).filter(Boolean);
        }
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

      const sources = getAttributeSources(character, attribute);
      res.status(sources.error ? 400 : 200).json(sources);
    } catch (err) {
      res.status(500).json({ error: err.message });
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
- **Armor Class (AC):** ${character.armorClass?.baseValue || 10}
- **Initiative:** ${helpers.fmt(character.initiative?.baseValue || 0)}
- **Speed:** ${character.speed?.baseValue || 30} ft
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
| Weapon Name | Attack Bonus | Damage / Type |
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
${helpers.otherProfs.join("\n") || "*None.*"}

---

## Personality & Biography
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

const SKILL_ABILITIES = {
  acrobatics: "dexterity",
  "animal handling": "wisdom",
  arcana: "intelligence",
  athletics: "strength",
  deception: "charisma",
  history: "intelligence",
  insight: "wisdom",
  intimidation: "charisma",
  investigation: "intelligence",
  medicine: "wisdom",
  nature: "intelligence",
  perception: "wisdom",
  performance: "charisma",
  persuasion: "charisma",
  religion: "intelligence",
  "sleight of hand": "dexterity",
  stealth: "dexterity",
  survival: "wisdom",
};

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
    const total = isProficient ? base + profBonus : base;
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
    const abilityMod = getMod(ability);
    const s = prof.skills?.[skill];
    const isProficient = !!s?.proficient;
    let total = abilityMod;
    if (isProficient) total += profBonus;
    if (s?.expertise) total += profBonus;
    return {
      name: skill,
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

  // Features - include REAL_FEATURE and CUSTOM category
  const features = (c.features || [])
    .map((f, idx) => ({
      id: idx,
      name: f.name,
      description: f.description ? stripHtmlTags(String(f.description)) : "",
      selectable: f.selectable,
      category: f.category,
    })).filter((f) => ["REAL_FEATURE", "CUSTOM"].includes(f.category));

  // Equipment
  const equipment = (c.equipment || []).map((e) => ({
    name: e.item?.name || e.name || "?",
    quantity: e.quantity || 1,
    type: e.item?.type || "",
    weaponCategory: e.item?.weaponCategory || "",
    dmg1: e.item?.dmg1 || "",
    dmgType: e.item?.dmgType || "",
    properties: e.item?.property || [],
  }));

  // Spellbook & Cerberus Granted Spells
  const sbKeys = Object.keys(c.spellbooks || {});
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
  const slots = mainSB?.slots?.slots || {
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

  // Weapon attacks
  const strMod = getMod("strength");
  const dexMod = getMod("dexterity");
  const weapons = equipment
    .filter((e) => e.type === "M" || e.type === "R" || e.weaponCategory)
    .slice(0, 3)
    .map((w) => {
      const finesse = w.properties?.includes?.("F");
      const atkMod =
        w.type === "R" ? dexMod : finesse ? Math.max(strMod, dexMod) : strMod;
      return {
        name: w.name,
        atkBonusStr: fmt(atkMod + profBonus),
        damage: (w.dmg1 || "") + " " + (w.dmgType || ""),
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
    otherProfs,
    features,
    equipment,
    spellData,
    weapons,
    featsList,
    fmt,
  };
}
