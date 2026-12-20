import { classSelections } from "./rules/LearnedSpells.js";
import { classList } from "./rules/SpellCatalog.js";
import { spellQuery, spellReference, spellRows } from "./rules/AdditionalSpells.js";

const FULL_CASTER_SLOTS = [
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

const HALF_CASTER_SLOTS = [
  [0, 0, 0, 0, 0],
  [2, 0, 0, 0, 0],
  [3, 0, 0, 0, 0],
  [3, 0, 0, 0, 0],
  [4, 2, 0, 0, 0],
  [4, 2, 0, 0, 0],
  [4, 3, 0, 0, 0],
  [4, 3, 0, 0, 0],
  [4, 3, 2, 0, 0],
  [4, 3, 2, 0, 0],
  [4, 3, 3, 0, 0],
  [4, 3, 3, 0, 0],
  [4, 3, 3, 1, 0],
  [4, 3, 3, 1, 0],
  [4, 3, 3, 2, 0],
  [4, 3, 3, 2, 0],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2],
];

const THIRD_CASTER_SLOTS = [
  [0, 0, 0, 0],
  [0, 0, 0, 0],
  [2, 0, 0, 0],
  [3, 0, 0, 0],
  [3, 0, 0, 0],
  [3, 0, 0, 0],
  [4, 2, 0, 0],
  [4, 2, 0, 0],
  [4, 2, 0, 0],
  [4, 3, 0, 0],
  [4, 3, 0, 0],
  [4, 3, 0, 0],
  [4, 3, 2, 0],
  [4, 3, 2, 0],
  [4, 3, 2, 0],
  [4, 3, 3, 0],
  [4, 3, 3, 0],
  [4, 3, 3, 0],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
];

const ARTIFICER_SLOTS = [
  [2, 0, 0, 0, 0],
  [2, 0, 0, 0, 0],
  [3, 0, 0, 0, 0],
  [3, 0, 0, 0, 0],
  [4, 2, 0, 0, 0],
  [4, 2, 0, 0, 0],
  [4, 3, 0, 0, 0],
  [4, 3, 0, 0, 0],
  [4, 3, 2, 0, 0],
  [4, 3, 2, 0, 0],
  [4, 3, 3, 0, 0],
  [4, 3, 3, 0, 0],
  [4, 3, 3, 1, 0],
  [4, 3, 3, 1, 0],
  [4, 3, 3, 2, 0],
  [4, 3, 3, 2, 0],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2],
];

const PACT_CASTER_SLOTS = [
  [1, 0, 0, 0, 0, 0, 0, 0, 0],
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 2, 0, 0, 0, 0, 0, 0, 0],
  [0, 2, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 2, 0, 0, 0, 0, 0, 0],
  [0, 0, 2, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 2, 0, 0, 0, 0, 0],
  [0, 0, 0, 2, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 2, 0, 0, 0, 0],
  [0, 0, 0, 0, 2, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 3, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 0, 0, 0, 0],
  [0, 0, 0, 0, 4, 0, 0, 0, 0],
];

const SCHOOL_CODE_MAP = {
  abjuration: "A",
  conjuration: "C",
  divination: "D",
  enchantment: "E",
  evocation: "V",
  illusion: "I",
  necromancy: "N",
  transmutation: "T",
};

export function pactSlotLevel(level) {
  return (PACT_CASTER_SLOTS[level - 1]?.findIndex(n => n > 0) ?? -1) + 1;
}

class SpellListResolver {
  constructor(loader) {
    this.loader = loader;
  }

  getFilteredSpells() {
    return this.loader.filteredSpells || [];
  }

  getSpellSlots(casterProgression, characterLevel) {
    const lvl = Math.min(Math.max(characterLevel, 1), 20);
    const idx = lvl - 1;

    switch (casterProgression) {
      case "full":
        return FULL_CASTER_SLOTS[idx] || [];
      case "1/2":
        return HALF_CASTER_SLOTS[idx] || [];
      case "1/3":
        return THIRD_CASTER_SLOTS[idx] || [];
      case "artificer":
        return ARTIFICER_SLOTS[idx] || [];
      case "pact":
        return PACT_CASTER_SLOTS[idx] || [];
      default:
        return [];
    }
  }

  getMaxSpellLevel(casterProgression, characterLevel) {
    const slots = this.getSpellSlots(casterProgression, characterLevel);
    let maxLevel = 0;
    for (let i = slots.length - 1; i >= 0; i--) {
      if (slots[i] > 0) {
        maxLevel = i + 1;
        break;
      }
    }
    return maxLevel;
  }

  getNumCantrips(classData, subclassData, characterLevel) {
    const progression =
      subclassData?.cantripProgression || classData.cantripProgression;
    if (!progression) return 0;
    const idx = Math.min(Math.max(characterLevel, 1), progression.length) - 1;
    return progression[idx] || 0;
  }

  getNumSpells(classData, subclassData, characterLevel, abilityMod = 0) {
    // 1. XPHB 2024: preparedSpellsProgression (fixed array)
    const prepProg =
      subclassData?.preparedSpellsProgression ||
      classData.preparedSpellsProgression;
    if (prepProg) {
      const idx = Math.min(Math.max(characterLevel, 1), prepProg.length) - 1;
      return prepProg[idx] || 0;
    }

    // 2. PHB known casters: spellsKnownProgression (Bard, Sorcerer, Warlock, Ranger)
    const knownProg =
      subclassData?.spellsKnownProgression || classData.spellsKnownProgression;
    if (knownProg) {
      const idx = Math.min(Math.max(characterLevel, 1), knownProg.length) - 1;
      return knownProg[idx] || 0;
    }

    // 3. PHB prepared casters: formula (Wizard, Cleric, Druid, Paladin)
    const formula = classData.preparedSpells;
    if (formula) {
      return this._evaluatePreparedFormula(formula, characterLevel, abilityMod);
    }

    return 0;
  }

  // Both Wizard editions have a spellbook separate from their prepared list.
  getSpellbookSize(classData, characterLevel) {
    return classData.name === "Wizard" ? 4 + 2 * Math.max(characterLevel, 1) : null;
  }

  /**
   * Determine the spell acquisition type for the class.
   * Returns: "known" | "prepared_formula" | "prepared_list" | "spellbook"
   */
  getAcquisitionType(classData, subclassData) {
    if (classData.name === "Wizard") return "spellbook";
    if (
      subclassData?.preparedSpellsProgression ||
      classData.preparedSpellsProgression
    ) {
      return "prepared_list";
    }

    // PHB known casters (Bard, Sorcerer, Warlock, Ranger)
    if (
      subclassData?.spellsKnownProgression ||
      classData.spellsKnownProgression
    ) {
      return "known";
    }

    // PHB prepared formula casters
    if (classData.preparedSpells) {
      // Cleric, Druid, Paladin: prepare from all class spells
      return "prepared_formula";
    }

    return "known";
  }

  /**
   * Get the number of spells the user should SELECT at character creation.
   * This differs from getNumSpells for Wizards.
   */
  getNumSelectable(classData, subclassData, characterLevel, abilityMod = 0) {
    const acqType = this.getAcquisitionType(classData, subclassData);

    if (acqType === "spellbook") {
      return this.getSpellbookSize(classData, characterLevel);
    }

    // For all other types, numSelectable = numSpells
    return this.getNumSpells(
      classData,
      subclassData,
      characterLevel,
      abilityMod,
    );
  }

  _evaluatePreparedFormula(formula, level, abilityMod) {
    // The catalog contains full level and half level formulas. In each
    // case the class ability modifier is added after rounding down.
    const base = formula.includes("/ 2") ? Math.floor(level / 2) : level;
    return Math.max(1, base + abilityMod);
  }

  getCasterProgression(classData, subclassData) {
    return (
      subclassData?.casterProgression || classData.casterProgression || null
    );
  }

  getSpellcastingAbility(classData, subclassData) {
    return (
      subclassData?.spellcastingAbility || classData.spellcastingAbility || null
    );
  }

  getAvailableCantrips(className, classSource, variants) {
    return classList(this.loader, className, classSource, variants)
      .filter(s => s.level === 0).map(s => this._formatSpell(s))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  getAvailableSpells(className, classSource, maxSpellLevel, variants) {
    return classList(this.loader, className, classSource, variants)
      .filter(s => s.level > 0 && s.level <= maxSpellLevel).map(s => this._formatSpell(s))
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  }

  getSubclassGrantedSpells(data, level, slotLevel = 9) {
    const prepared = [];
    const expanded = [];
    // Choices are resolved on the actual character. A generic class lookup
    // must not combine the spells of mutually exclusive lands, patrons, etc.
    const lists = data?.additionalSpells || [];
    if (lists.length !== 1) return { prepared, expanded };
    const revised = ["XPHB", "EFA"].includes(data.classSource || data.source);
    for (const row of spellRows(lists[0], level, slotLevel)) {
      const raw = row.ref && spellReference(this.loader, row.ref, revised).spell;
      if (row.kind === "prepared" && raw) {
        prepared.push({ ...this._formatSpell(raw), alwaysPrepared: true, grantedAtLevel: Number(row.gate) || 1 });
      } else if (row.kind === "expanded") {
        const matches = row.ref ? [raw] : spellQuery(this.loader, row.query, revised);
        for (const spell of matches) if (spell && spell.level <= slotLevel) expanded.push(this._formatSpell(spell));
      }
    }
    return { prepared, expanded };
  }

  getFeatGrantedSpells(featData, level = 20) {
    const result = { known: [], prepared: [], innate: [] };
    for (const list of featData?.additionalSpells || []) {
      for (const row of spellRows(list, level, 9)) {
        const target = result[row.kind];
        if (!target) continue;
        if (row.ref) {
          const spell = spellReference(this.loader, row.ref, !!featData.category).spell;
          if (spell) target.push(this._formatSpell(spell));
        } else {
          const pool = spellQuery(this.loader, row.query, !!featData.category);
          target.push({ type: "choice", filter: row.query, count: row.count,
            options: pool.map(s => this._formatSpell(s)) });
        }
      }
    }
    return result;
  }

  _formatSpell(rawSpell, fspell = null) {
    let level = rawSpell.level;
    if (level === undefined && fspell) {
      level = fspell.level === "cantrip" ? 0 : parseInt(fspell.level);
    }
    level = level ?? 0;

    let school = rawSpell.school;
    if (school === undefined && fspell) {
      school = SCHOOL_CODE_MAP[fspell.school] || null;
    }

    return {
      name: rawSpell.name,
      source: rawSpell.source,
      level,
      school,
      time: rawSpell.time || null,
      range: rawSpell.range || null,
      components: rawSpell.components || null,
      duration: rawSpell.duration || null,
      concentration: rawSpell.duration?.some((d) => d.concentration) || false,
      ritual: fspell?.ritual || rawSpell.meta?.ritual || false,
    };
  }

  sidekickRole(role) {
    if (role === "Healer") return { ability: "wis", lists: ["Cleric", "Druid"] };
    if (role === "Prodigy") return { ability: "cha", lists: ["Bard", "Warlock"] };
    return { ability: "int", lists: ["Wizard"] };
  }

  getSpellSelectionContext(
    className,
    classSource,
    characterLevel,
    subclassName = null,
    subclassSource = null,
    abilityMod = 0,
    role = "Mage",
    variants = [],
  ) {
    const classData = this.loader.getClass(className, classSource);
    if (!classData) return null;

    const subclassData = subclassName
      ? this.loader.getSubclass(className, subclassName, subclassSource || classSource, classSource)
      : null;

    const casterProg = this.getCasterProgression(classData, subclassData);
    if (!casterProg) return null;

    const sidekick = className === "Spellcaster Sidekick" ? this.sidekickRole(role) : null;
    const spellAbility = sidekick?.ability || this.getSpellcastingAbility(classData, subclassData);
    const maxSpellLevel = this.getMaxSpellLevel(casterProg, characterLevel);
    const slots = this.getSpellSlots(casterProg, characterLevel);
    const numCantrips = this.getNumCantrips(
      classData,
      subclassData,
      characterLevel,
    );
    const acquisitionType = this.getAcquisitionType(classData, subclassData);
    const numPrepared = this.getNumSpells(
      classData,
      subclassData,
      characterLevel,
      abilityMod,
    );
    const numSelectable = classSelections(this, classData, subclassData, characterLevel, abilityMod);
    const spellbookSize = this.getSpellbookSize(classData, characterLevel);
    const preparedFormula = classData.preparedSpells || null;

    const listName = ["Eldritch Knight", "Arcane Trickster"].includes(subclassName) ? "Wizard" : className;
    const lists = sidekick?.lists || [listName];
    const mergeLists = (getList) => {
      const entries = lists.flatMap(getList);
      return [...new Map(entries.map((entry) => [entry.name, entry])).values()];
    };
    const cantrips = numCantrips ? mergeLists((name) => this.getAvailableCantrips(name, classSource, variants)) : [];
    const spells = mergeLists((name) => this.getAvailableSpells(name, classSource, maxSpellLevel, variants));

    if (subclassData?.source === "EGW" && ["Chronurgy Magic","Graviturgy Magic"].includes(subclassData.name)) {
      for (const raw of this.loader.spellCatalog.other) {
        if (raw.source !== "EGW" || raw.level > maxSpellLevel) continue;
        (raw.level ? spells : cantrips).push(this._formatSpell(raw));
      }
    }
    const classSpells = this.getSubclassGrantedSpells(classData, characterLevel, maxSpellLevel);
    const subclassSpells = subclassData
      ? this.getSubclassGrantedSpells(subclassData, characterLevel, maxSpellLevel)
      : { prepared: [], expanded: [] };

    const always = [...classSpells.prepared, ...subclassSpells.prepared];
    for (const extra of [...classSpells.expanded, ...subclassSpells.expanded]) {
      const target = extra.level ? spells : cantrips;
      if (!target.some(s => s.name === extra.name)) target.push(extra);
    }
    const fixed = new Set(always.map(s => s.name.toLowerCase()));
    return {
      isCaster: true,
      casterProgression: casterProg,
      spellcastingAbility: spellAbility,
      acquisitionType,
      maxSpellLevel,
      spellSlots: slots,
      numCantrips,
      numSpells: numSelectable,
      numSelectable,
      numPrepared,
      spellbookSize,
      preparedFormula,
      cantrips: cantrips.filter(s => !fixed.has(s.name.toLowerCase())),
      spells: spells.filter(s => !fixed.has(s.name.toLowerCase())),
      alwaysPrepared: always,
      subclassAlwaysPrepared: subclassSpells.prepared,
      subclassExpandedList: subclassSpells.expanded,
    };
  }
}

export default SpellListResolver;
