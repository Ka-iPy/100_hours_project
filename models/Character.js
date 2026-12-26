import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { reconcileForms } from "./rules/Forms.js";
import { syncLife } from "./rules/Life.js";
import { initialState, invalid } from "./rules/ConditionEngine.js";
import { celestialResilience } from "./rules/classes/subclasses.js";
import { recharge } from "./rules/ResourceEngine.js";
import { fadeRunes } from "./rules/Runes.js";
import { allowPreparation } from "./rules/Preparation.js";
import { allowMasteryChanges } from "./rules/Mastery.js";
import { restoreHitDice } from "./rules/HitDice.js";
import { elapse, longRestHours } from "./rules/Rest.js";
import { applyModifiers } from "./rules/ModifierEngine.js";
import { equipmentLocations } from "./rules/EquipmentLocations.js";
import { instanceItem, recoverItemSpells } from "./rules/ItemMagic.js";
import { changeCharges, syncItemStats } from "./rules/ItemEngine.js";
import {
  SourceReference,
  TracedModifier,
  TracedValue,
  TracedResource,
  SOURCE_CATEGORIES,
  STACKING_MODES,
} from "./TracedModifier.js";

import { writeJSON } from "../utils/atomic_json.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const characterDir = process.env.CHARACTER_DIR || path.join(__dirname, "..", "data", "generated", "characters");
let hallIndex;
let hallChangedAt;

function indexCharacter(data) {
  const { id, name, race, subrace, classes = [] } = data;
  const owner = data.playerID || data.player;
  if (!owner || !Array.isArray(classes)) return;
  if (!hallIndex.has(owner)) hallIndex.set(owner, new Map());
  hallIndex.get(owner).set(id, {
    id, name, race: race?.sourceName || race?.name, subrace: subrace?.sourceName || subrace?.name,
    className: classes.map(c => c.className).join(" / "), level: classes.reduce((sum, cl) => sum + Number(cl.level), 0),
  });
}

export const ABILITY_SCORES = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
];
export const ABILITY_ABBREVS = {
  strength: "str",
  dexterity: "dex",
  constitution: "con",
  intelligence: "int",
  wisdom: "wis",
  charisma: "cha",
};

export const SAVING_THROW_PROFICIENCIES = {
  barbarian: ["strength", "constitution"],
  fighter: ["strength", "constitution"],
  paladin: ["wisdom", "charisma"],
  ranger: ["strength", "dexterity"],
  rogue: ["dexterity", "intelligence"],
  monk: ["strength", "dexterity"],
  cleric: ["wisdom", "charisma"],
  druid: ["intelligence", "wisdom"],
  wizard: ["intelligence", "wisdom"],
  warlock: ["wisdom", "charisma"],
  sorcerer: ["constitution", "charisma"],
  bard: ["dexterity", "charisma"],
};

export class AbilityScoreSet {
  constructor() {
    this.scores = {
      strength: 10,
      dexterity: 10,
      constitution: 10,
      intelligence: 10,
      wisdom: 10,
      charisma: 10,
    };
    this.tracedScores = Object.fromEntries(
      ABILITY_SCORES.map((score) => [score, new TracedValue(10)]),
    );
  }

  setBase(ability, value) {
    if (this.scores.hasOwnProperty(ability)) {
      this.scores[ability] = value;
      this.tracedScores[ability].baseValue = value;
    }
  }

  addModifier(ability, modifier) {
    if (!this.tracedScores[ability]) return;
    if (modifier instanceof TracedModifier) {
      this.tracedScores[ability].add(modifier);
    } else {
      this.tracedScores[ability].add(new TracedModifier({ value: modifier }));
    }
  }

  getModifier(ability) {
    return Math.floor((this.getTotal(ability) - 10) / 2);
  }

  getTotal(ability) {
    return this.tracedScores[ABILITY_SCORES.find((key) => ABILITY_ABBREVS[key] === ability) || ability]?.calculate() ?? 10;
  }

  getModifierBreakdown(ability) {
    return this.tracedScores[ability]?.getModifierBreakdown() || [];
  }

  getAllSources(ability) {
    return this.tracedScores[ability]?.getAllSources() || [];
  }

  toJSON() {
    return {
      scores: { ...this.scores },
      tracedScores: Object.fromEntries(
        Object.entries(this.tracedScores).map(([k, v]) => [k, v.toJSON()]),
      ),
    };
  }

  static fromJSON(json) {
    const ass = new AbilityScoreSet();
    ass.scores = json.scores;
    Object.keys(ass.tracedScores).forEach((key) => {
      if (json.tracedScores[key]) {
        ass.tracedScores[key] = TracedValue.fromJSON(json.tracedScores[key]);
      }
    });
    return ass;
  }
}

export class ClassLevel {
  constructor({
    className,
    classSource = "PHB",
    level,
    subclassName = null,
    subclassSource = null,
  }) {
    this.className = className;
    this.classSource = classSource;
    this.level = level;
    this.subclassName = subclassName;
    this.subclassSource = subclassSource;
    this.variants = [];
    this.features = [];
    this.source = new SourceReference({
      category: SOURCE_CATEGORIES.CLASS,
      sourceName: className,
      sourceId: `${className}|${classSource}`,
      level,
    });
  }

  addFeature(feature) {
    this.features.push(feature);
  }

  getSource() {
    return this.source;
  }

  toJSON() {
    return {
      className: this.className,
      classSource: this.classSource,
      level: this.level,
      subclassName: this.subclassName,
      subclassSource: this.subclassSource,
      variants: this.variants,
      features: this.features.map((f) => f.toJSON()),
    };
  }

  static fromJSON(json) {
    const cl = new ClassLevel({
      className: json.className,
      classSource: json.classSource,
      level: json.level,
      subclassName: json.subclassName,
      subclassSource: json.subclassSource,
    });
    cl.variants = json.variants || [];
    cl.features = (json.features || []).map((f) => TracedFeature.fromJSON(f));
    return cl;
  }
}

import { FEATURE_CATEGORIES } from "../utils/featureCategory.js";

export class TracedFeature {
  constructor({
    name,
    description = "",
    source,
    active = true,
    selectable = false,
    availableOptions = null,
    category = FEATURE_CATEGORIES.REAL_FEATURE,
  }) {
    this.name = name;
    this.description = description;
    this.source = source;
    this.active = active;
    this.selectable = selectable;
    this.availableOptions = availableOptions;
    this.selectedOption = null;
    this.effects = [];
    this.prerequisites = [];
    this.category = category;
  }

  addEffect(effect) {
    this.effects.push(effect);
    return this;
  }

  addPrerequisite(prereq) {
    this.prerequisites.push(prereq);
    return this;
  }

  isActive() {
    return this.active && this.prerequisites.every((p) => p.satisfied);
  }

  toJSON() {
    return {
      name: this.name,
      description: this.description,
      source: this.source ? this.source.toJSON() : null,
      active: this.active,
      selectable: this.selectable,
      availableOptions: this.availableOptions,
      selectedOption: this.selectedOption,
      effects: this.effects,
      prerequisites: this.prerequisites,
      displayName: this.displayName,
      hidden: this.hidden,
      featCategory: this.featCategory,
      category: this.category,
    };
  }

  static fromJSON(json) {
    const tf = new TracedFeature({
      name: json.name,
      description: json.description,
      source: json.source ? SourceReference.fromJSON(json.source) : null,
      active: json.active,
      selectable: json.selectable ?? false,
      availableOptions: json.availableOptions ?? null,
      category: json.category ?? FEATURE_CATEGORIES.REAL_FEATURE,
    });
    tf.displayName = json.displayName;
    tf.hidden = json.hidden;
    tf.featCategory = json.featCategory;
    tf.selectedOption = json.selectedOption ?? null;
    tf.effects = json.effects || [];
    tf.prerequisites = json.prerequisites || [];
    return tf;
  }
}

export class ProficiencySet {
  constructor() {
    this.savingThrows = {
      strength: false,
      dexterity: false,
      constitution: false,
      intelligence: false,
      wisdom: false,
      charisma: false,
    };
    this.skills = {};
    this.armor = [];
    this.weapons = [];
    this.tools = [];
    this.languages = [];

    this.saveSources = {};
    this.skillSources = {};
    this.armorSources = [];
    this.weaponSources = [];
    this.toolSources = [];
    this.languageSources = [];
  }

  addSavingThrowProficiency(ability, source) {
    if (this.savingThrows.hasOwnProperty(ability)) {
      this.savingThrows[ability] = true;
      if (source) this.saveSources[ability] = source;
    }
    return this;
  }

  addSkillProficiency(skill, level = "proficient", source) {
    if (!this.skills[skill]) {
      this.skills[skill] = { proficient: false, expertise: false };
    }
    if (level === "expertise") {
      this.skills[skill].expertise = true;
      this.skills[skill].proficient = true;
    } else if (level === "proficient") {
      this.skills[skill].proficient = true;
    }
    this.skillSources[skill] = this.skillSources[skill] || [];
    if (source) this.skillSources[skill].push(source);
  }

  addArmorProficiency(armor, source) {
    if (!this.armor.includes(armor)) {
      this.armor.push(armor);
      if (source) this.armorSources.push(source);
    }
  }

  addWeaponProficiency(weapon, source) {
    if (!this.weapons.includes(weapon)) {
      this.weapons.push(weapon);
      if (source) this.weaponSources.push(source);
    }
  }

  addToolProficiency(tool, source) {
    if (!this.tools.includes(tool)) {
      this.tools.push(tool);
      if (source) this.toolSources.push(source);
    }
  }

  addLanguage(language, source) {
    if (!this.languages.includes(language)) {
      this.languages.push(language);
      if (source) this.languageSources.push(source);
    }
  }

  isProficient(ability) {
    return !!this.savingThrows[ability];
  }

  getSkillModifier(skill, abilityModifier, proficiencyBonus = 0) {
    const skillData = this.skills[skill];
    if (!skillData || !skillData.proficient) return abilityModifier;
    let bonus = abilityModifier + proficiencyBonus;
    if (skillData.expertise) bonus += proficiencyBonus;
    return bonus;
  }

  getSkillSources(skill) {
    return this.skillSources[skill] || [];
  }

  toJSON() {
    return {
      saveSources: this.saveSources,
      savingThrows: { ...this.savingThrows },
      skills: { ...this.skills },
      armor: [...this.armor],
      weapons: [...this.weapons],
      tools: [...this.tools],
      languages: [...this.languages],
      skillSources: Object.fromEntries(
        Object.entries(this.skillSources).map(([k, v]) => [
          k,
          v.map((s) => s.toJSON()),
        ]),
      ),
      armorSources: this.armorSources.map((s) => s.toJSON()),
      weaponSources: this.weaponSources.map((s) => s.toJSON()),
      toolSources: this.toolSources.map((s) => s.toJSON()),
      languageSources: this.languageSources.map((s) => s.toJSON()),
    };
  }

  static fromJSON(json) {
    const ps = new ProficiencySet();
    ps.savingThrows = json.savingThrows || ps.savingThrows;
    ps.saveSources = json.saveSources || {};
    ps.skills = json.skills || {};
    ps.armor = json.armor || [];
    ps.weapons = json.weapons || [];
    ps.tools = json.tools || [];
    ps.languages = json.languages || [];
    ps.skillSources = Object.fromEntries(
      Object.entries(json.skillSources || {}).map(([k, v]) => [
        k,
        v.map((s) => SourceReference.fromJSON(s)),
      ]),
    );
    ps.armorSources = (json.armorSources || []).map((s) =>
      SourceReference.fromJSON(s),
    );
    ps.weaponSources = (json.weaponSources || []).map((s) =>
      SourceReference.fromJSON(s),
    );
    ps.toolSources = (json.toolSources || []).map((s) =>
      SourceReference.fromJSON(s),
    );
    ps.languageSources = (json.languageSources || []).map((s) =>
      SourceReference.fromJSON(s),
    );
    return ps;
  }
}

export class SpellSlots {
  constructor() {
    this.slots = {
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
    this.sources = {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
      8: [],
      9: [],
    };
  }

  setMax(level, max, source) {
    if (this.slots[level]) {
      this.slots[level].max = max;
      if (source) this.sources[level].push(source);
    }
  }

  getAvailable(level) {
    return this.slots[level]
      ? this.slots[level].max - this.slots[level].used
      : 0;
  }

  use(level) {
    if (this.slots[level] && this.slots[level].used < this.slots[level].max) {
      this.slots[level].used++;
      return true;
    }
    return false;
  }

  longRest() {
    Object.keys(this.slots).forEach((level) => {
      const slot = this.slots[level];
      slot.max = Math.max(0, slot.max - (slot.temporary || 0));
      delete slot.temporary;
      slot.used = 0;
    });
  }

  toJSON() {
    return {
      slots: { ...this.slots },
      sources: Object.fromEntries(
        Object.entries(this.sources).map(([k, v]) => [
          k,
          v.map((s) => s.toJSON()),
        ]),
      ),
    };
  }

  static fromJSON(json) {
    const ss = new SpellSlots();
    ss.slots = json.slots || ss.slots;
    ss.sources = Object.fromEntries(
      Object.entries(json.sources || {}).map(([k, v]) => [
        k,
        v.map((s) => SourceReference.fromJSON(s)),
      ]),
    );
    return ss;
  }
}

export class Spellbook {
  constructor() {
    this.known = [];
    this.prepared = [];
    this.slots = new SpellSlots();
    this.cantripsKnown = [];
    this.spellcastingAbility = null;
    this.spellSaveDC = 0;
    this.spellAttackBonus = 0;
  }

  addKnown(spell, source) {
    if (!this.known.find((s) => s.name === spell.name)) {
      this.known.push({ ...spell, origin: source });
    }
  }

  prepare(spell) {
    if (!this.prepared.find((s) => s.name === spell.name)) {
      this.prepared.push(spell);
    }
  }

  unprepare(spell) {
    this.prepared = this.prepared.filter((s) => s.name !== spell.name);
  }

  toJSON() {
    return {
      known: this.known,
      prepared: this.prepared,
      slots: this.slots.toJSON(),
      cantripsKnown: this.cantripsKnown,
      sharedSlots: this.sharedSlots,
      spellcastingAbility: this.spellcastingAbility,
      spellSaveDC: this.spellSaveDC,
      spellAttackBonus: this.spellAttackBonus,
    };
  }

  static fromJSON(json) {
    const sb = new Spellbook();
    sb.known = json.known || [];
    sb.prepared = json.prepared || [];
    sb.slots = SpellSlots.fromJSON(json.slots || {});
    sb.cantripsKnown = json.cantripsKnown || [];
    sb.sharedSlots = json.sharedSlots;
    sb.spellcastingAbility = json.spellcastingAbility;
    sb.spellSaveDC = json.spellSaveDC || 0;
    sb.spellAttackBonus = json.spellAttackBonus || 0;
    return sb;
  }
}

export class Equipment {
  constructor({
    item,
    quantity = 1,
    source,
    attuned = false,
    equipped = false,
    wielded = false,
    charges, spellUses, storage, volume, wornInForm, runes, artifice, lit, rust,
  }) {
    this.item = instanceItem(item);
    this.quantity = quantity;
    this.source = source;
    this.attuned = attuned;
    this.equipped = equipped;
    this.wielded = wielded;
    this.wornInForm = wornInForm;
    this.runes = runes;
    this.artifice = artifice;
    this.lit = lit;
    this.rust = rust;
    this.charges = charges;
    this.spellUses = spellUses;
    this.storage = storage;
    this.volume = volume;
  }

  toJSON() {
    return {
      item: this.item,
      quantity: this.quantity,
      source: this.source ? this.source.toJSON() : null,
      attuned: this.attuned,
      equipped: this.equipped,
      wielded: this.wielded, wornInForm: this.wornInForm,
      artifice: this.artifice, lit: this.lit, rust: this.rust, runes: this.runes, charges: this.charges, spellUses: this.spellUses, volume: this.volume,
      storage: this.storage?.map(s => ({ coins: s.coins, items: s.items.map(e => e.toJSON()) })),
    };
  }

  static fromJSON(json) {
    return new Equipment({
      item: json.item,
      quantity: json.quantity,
      source: json.source ? SourceReference.fromJSON(json.source) : null,
      attuned: json.attuned,
      equipped: json.equipped,
      wielded: json.wielded, wornInForm: json.wornInForm,
      artifice: json.artifice, lit: json.lit, rust: json.rust, runes: json.runes, charges: json.charges, spellUses: json.spellUses, volume: json.volume,
      storage: json.storage?.map(s => ({ coins: s.coins, items: s.items.map(Equipment.fromJSON) })),
    });
  }
}

export class Character {
  constructor() {
    this.id = crypto.randomUUID();
    this.revision = 0;
    this.creation = null;
    this.advancements = [];
    this.player = "";
    this.playerID = "";
    this.name = "";
    this.alignment = "";
    this.experience = 0;

    this.race = null;
    this.subrace = null;
    this.backgrounds = [];
    this.charCreationOptions = [];

    this.classes = [];
    this.levelOrder = [];
    this.feats = [];

    this.abilityScores = new AbilityScoreSet();
    this.proficiencies = new ProficiencySet();

    this.equipment = [];
    this.currency = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };

    this.maxHitPoints = 0;
    this.currentHitPoints = 0;
    this.tempHitPoints = 0;
    this.hitDice = {}; // e.g., { 'd12': 1 }
    this.usedHitDice = {};

    this.armorClass = new TracedValue(10);
    this.initiative = new TracedValue(0);
    this.speed = new TracedValue(30);
    this.proficiencyBonus = new TracedValue(2);

    this.passivePerception = 10;
    this.passiveInvestigation = 10;
    this.features = [];
    this.spellbooks = {};
    this.resources = {};
    this.inspiration = false;
    this.traits = { personalityTrait: "", ideal: "", bond: "", flaw: "" };
    this.conditions = [];
    this.encounter = initialState();
    this.exhaustion = 0;
    this.revised = false;
    this.featureSelections = {};
    this.tableSelections = {};
    this.expandedSpells = [];
    this.traitGrants = [];
    this.toolExpertise = [];
    this.pendingFeatureSelections = [];
    this.deathSaveSuccess1 = false;
    this.deathSaveSuccess2 = false;
    this.deathSaveSuccess3 = false;
    this.deathSaveFail1 = false;
    this.deathSaveFail2 = false;
    this.deathSaveFail3 = false;
    this.otherProficiencies = [];
    this.portrait = "";
    this.moniker = "";
    this.theme = "classic";
    this.customSections = [];
    this.stickers = [];
  }

  getTotalLevel() {
    return this.classes.reduce((sum, cl) => sum + cl.level, 0);
  }

  getClassLevel(className) {
    const cls = this.classes.find(
      (c) => c.className.toLowerCase() === className.toLowerCase(),
    );
    return cls ? cls.level : 0;
  }

  getPrimaryClass() {
    return this.classes[0] || null;
  }

  addClass(classLevel) {
    const existing = this.classes.find(
      (c) => c.className === classLevel.className,
    );
    if (existing) {
      existing.level += classLevel.level;
    } else {
      this.classes.push(classLevel);
    }
    this.recalculateDerivedStats();
  }

  addFeature(feature) {
    this.features.push(feature);
  }

  addPendingSelection(pendingSelection) {
    this.pendingFeatureSelections.push(pendingSelection);
  }

  completeFeatureSelection(selectionId, selectedOption) {
    const pendingIndex = this.pendingFeatureSelections.findIndex(
      (p) => p.id === selectionId,
    );
    if (pendingIndex === -1) return false;

    const pending = this.pendingFeatureSelections[pendingIndex];

    const newFeature = new TracedFeature({
      name: pending.featureName,
      description: selectedOption.description || pending.featureName,
      source: pending.source,
      selectable: false,
    });
    newFeature.selectedOption = selectedOption;
    newFeature.effects = pending.effects || [];

    this.features.push(newFeature);
    this.pendingFeatureSelections.splice(pendingIndex, 1);
    return true;
  }

  getPendingSelections() {
    return [...this.pendingFeatureSelections];
  }

  hasPendingSelections() {
    return this.pendingFeatureSelections.length > 0;
  }

  getFeature(name) {
    const lookup = name.toLowerCase();
    const match = f => f.name.toLowerCase() === lookup;
    const direct = this.features.find(match);
    if (direct) return direct;
    for (const cls of this.classes) {
      const feature = cls.features.find(match);
      if (feature) return feature;
    }
  }

  getAllFeatures() {
    const allFeatures = [...this.features];
    this.classes.forEach((cls) => {
      allFeatures.push(...cls.features);
    });
    return [...new Map(allFeatures.map((feature) => [
      JSON.stringify([feature.name, feature.source?.sourceId, feature.source?.level, feature.source ? null : feature.description]),
      feature,
    ])).values()];
  }

  calculateArmorClass() {
    return this.armorClass.calculate();
  }

  calculateInitiative() {
    return this.initiative.calculate();
  }

  calculateSpeed() {
    return this.speed.calculate();
  }

  calculateProficiencyBonus() {
    return this.proficiencyBonus.calculate();
  }

  getACBreakdown() {
    return this.armorClass.getModifierBreakdown();
  }

  getInitiativeBreakdown() {
    return this.initiative.getModifierBreakdown();
  }

  getSpeedBreakdown() {
    return this.speed.getModifierBreakdown();
  }

  // Rebuild only the dependent modifiers. Preserve manual adjustments and
  // independent grants such as a species speed bonus across sheet edits.
  refreshEquipmentModifiers() {
    syncItemStats(this);
    const condition = "Worn equipment";
    for (const stat of [this.armorClass, this.speed]) {
      stat.modifiers = stat.modifiers.filter(m => !m.conditions.includes(condition) &&
        !m.sources[0]?.sourceId?.startsWith("Unarmored Defense|"));
    }
    const add = (stat, value, source) => stat.add(new TracedModifier({ value }).addSource(source).addCondition(condition));
    const worn = this.equipment.filter(e => e.equipped && e.quantity > 0).map(e => e.item);
    const shell = this.race?.sourceName === "Tortle" && this.features.some(f => f.name === "Natural Armor" && f.active);
    const armor = shell ? undefined : worn.find(i => ["LA", "MA", "HA"].includes(i.type?.split("|")[0]) && i.ac);
    const shield = worn.find(i => i.type?.split("|")[0] === "S");
    const kind = armor?.type.split("|")[0];
    const dex = this.abilityScores.getModifier("dexterity");
    const feature = name => this.features.find(f => f.name === name && f.active && f.source);
    // Compare alternative formulas as offsets from the default 10 + DEX.
    const natural = feature("Natural Armor");
    const naturalBonus = natural && {
      Lizardfolk: 3, Locathah: 2, Loxodon: 2 + this.abilityScores.getModifier("constitution") - dex,
      Tortle: 7 - dex,
    }[natural.source.sourceName];
    if (armor) {
      const source = SourceReference.item(armor.name, armor.source);
      const cap = feature("Medium Armor Master") ? 3 : 2;
      const allowed = kind === "HA" ? 0 : kind === "MA" ? Math.min(cap, dex) : dex;
      const wornBonus = Number(armor.ac) - 10 + allowed - dex;
      if (naturalBonus > wornBonus) add(this.armorClass, naturalBonus, natural.source);
      else add(this.armorClass, wornBonus, source);
      if (Number(armor.strength) > this.abilityScores.getTotal("strength") &&
          !(this.race?.sourceId === "Dwarf|PHB" && !this.revised)) add(this.speed, -10, source);
      const defense = feature("Defense");
      if (defense) add(this.armorClass, 1, defense.source);
    } else {
      const defense = feature("Unarmored Defense");
      const monk = defense?.source.sourceId.includes("|Monk|");
      const dancer = defense?.source.sourceId.includes("|Bard|");
      const draconic = feature("Draconic Resilience");
      const options = [];
      if (naturalBonus != null) options.push([naturalBonus, natural.source]);
      for (const [name, bonus] of [["Armored Casing", 3], ["Chameleon Carapace", 3], ["Grit", 1]]) {
        const trait = feature(name);
        if (trait?.source.category === "race") options.push([bonus, trait.source]);
      }
      if (this.sidekick?.naturalArmor) options.push([this.sidekick.naturalArmor, this.race]);
      if (defense && !((monk || dancer) && shield)) options.push([this.abilityScores.getModifier(monk ? "wisdom" : dancer ? "charisma" : "constitution"), defense.source]);
      if (draconic) options.push([draconic.source.sourceId.endsWith("|XPHB") ? this.abilityScores.getModifier("charisma") : 3, draconic.source]);
      if (this.encounter.effects.some(e => e.key === "Mage Armor")) options.push([3, new SourceReference({
        category: SOURCE_CATEGORIES.SPECIAL, sourceName: "Mage Armor", sourceId: "Mage Armor|spell",
      })]);
      const best = options.sort(([a],[b]) => b - a)[0];
      if (best && (best[0] > 0 || shell || this.sidekick && best[1] === this.race)) add(this.armorClass, ...best);
      const movement = feature("Unarmored Movement");
      if (!shield && movement) {
        const level = this.getClassLevel("Monk");
        add(this.speed, 10 + 5 * [6, 10, 14, 18].filter(n => level >= n).length, movement.source);
      }
    }
    if (shield) add(this.armorClass, 2, SourceReference.item(shield.name, shield.source));
    for (const { item, rust } of this.equipment) {
      if (!rust || item !== armor && item !== shield) continue;
      for (const source of ["MM","XMM"]) if (rust[source])
        add(this.armorClass, -rust[source], SourceReference.item(item.name + " · Rust Monster",source));
    }
    if (kind !== "HA") {
      for (const name of ["Fast Movement", "Roving", "Speedy"]) {
        const grant = feature(name);
        if (grant) add(this.speed, name === "Roving" && !this.revised ? 5 : 10, grant.source);
      }
    }
    applyModifiers(this);
  }

  skillBenefits(skill) {
    const jack = this.features.find(f => f.name === "Jack of All Trades" && f.active);
    const order = this.features.find(f => f.active && (
      (f.name === "Thaumaturge" && ["arcana", "religion"].includes(skill)) ||
      (f.name === "Magician" && ["arcana", "nature"].includes(skill))));
    return { jack: jack?.source, order: order?.source };
  }

  saveBonus(ability) {
    if (!this.proficiencies.savingThrows[ability]) return 0;
    return this.calculateProficiencyBonus() + (this.sidekick?.saves?.[ability] || 0);
  }

  skillModifier(skill, ability) {
    const pb = this.calculateProficiencyBonus();
    const { jack, order } = this.skillBenefits(skill);
    const extra = this.proficiencies.skills[skill]?.proficient ? this.sidekick?.skills?.[skill] || 0 : 0;
    return extra + this.proficiencies.getSkillModifier(skill, this.abilityScores.getModifier(ability), pb) +
      (jack && !this.proficiencies.skills[skill]?.proficient ? Math.floor(pb / 2) : 0) +
      (order ? Math.max(1, this.abilityScores.getModifier("wisdom")) : 0);
  }

  recalculateDerivedStats() {
    const level = this.getTotalLevel();
    // PB: 2 at level 1, +1 every 4 levels (5, 9, 13, 17)
    this.proficiencyBonus.baseValue = Math.floor((level - 1) / 4) + 2;
    this.initiative.baseValue = this.abilityScores.getModifier("dexterity");

    if (this.encounter) this.encounter.passiveBonus = 0;
    this.passiveInvestigation = 10 + this.skillModifier("investigation", "intelligence");
    this.passivePerception = 10 + this.skillModifier("perception", "wisdom");
  }

  addResource(name, resource) {
    this.resources[name] = resource;
  }

  getResource(name) {
    return this.resources[name] || null;
  }

  longRest(rounds = longRestHours(this) * 600, order) {
    if (syncLife(this).dead) invalid("Dead characters cannot rest");
    for (const { entry: e } of equipmentLocations(this)) if (Number.isInteger(e.item.charges) && e.item.charges > 0) changeCharges(e, "longRest");
    fadeRunes(this);
    allowMasteryChanges(this);
    if (this.encounter.training) (this.encounter.restChoices ??= {}).training = true;
    if (this.revised && this.resources["Wild Shape"]) this.encounter.replaceForm = true;
    if (this.getFeature("Resourceful")) this.inspiration = true;
    this.currentHitPoints = this.maxHitPoints;
    this.tempHitPoints = 0;
    this.exhaustion = Math.max(0, this.exhaustion - 1);

    const refill = restoreHitDice(this, order);
    for (const book of Object.values(this.spellbooks)) book.slots.longRest();
    this.finishRest("longRest", rounds);
    return refill;
  }

  shortRest(rounds = 600) {
    if (syncLife(this).dead) invalid("Dead characters cannot rest");
    this.spellbooks.Warlock?.slots.longRest();
    this.finishRest("shortRest", rounds);
  }

  finishRest(event, rounds) {
    allowPreparation(this, event);
    elapse(this, rounds);
    if (event === "longRest" && this.getClassLevel("Artificer") >= 2)
      (this.encounter.restChoices ??= {}).artifice = { used: [] };
    else if (this.encounter.restChoices) delete this.encounter.restChoices.artifice;
    delete this.encounter.life.saveTurn;
    recharge(this, event);
    celestialResilience(this);
    for (const { entry } of equipmentLocations(this)) recoverItemSpells(entry, event);
    reconcileForms(this);
    syncLife(this);
    this.encounter.round = this.encounter.turn = 1;
    delete this.encounter.resurgenceTurn;
    delete this.encounter.resistanceTurn;
    delete this.encounter.reactionTurn;
    delete this.encounter.restoreTurn;
    delete this.encounter.rageDC;
    if (event === "longRest") delete this.encounter.ward;
    if (event === "shortRest" && this.getFeature("Tireless")) this.exhaustion = Math.max(0, this.exhaustion - 1);
    this.refreshEquipmentModifiers();
  }

  useHitDice(dieType, quantity = 1) {
    if (!Number.isInteger(quantity) || quantity < 1 || !Object.hasOwn(this.hitDice, dieType)) return false;
    const available =
      (this.hitDice[dieType] || 0) - (this.usedHitDice[dieType] || 0);
    if (available >= quantity) {
      this.usedHitDice[dieType] = (this.usedHitDice[dieType] || 0) + quantity;
      return true;
    }
    return false;
  }

  toJSON() {
    return {
      id: this.id,
      revision: this.revision,
      creation: this.creation,
      advancements: this.advancements,
      player: this.player,
      playerID: this.playerID,
      name: this.name,
      alignment: this.alignment,
      experience: this.experience,
      ...(this.sidekick && { sidekick: this.sidekick }),
      race: this.race?.toJSON() ?? null,
      subrace: this.subrace?.toJSON() ?? null,
      backgrounds: this.backgrounds.map((b) => b.toJSON()),
      charCreationOptions: this.charCreationOptions.map((o) => o.toJSON()),
      classes: this.classes.map((c) => c.toJSON()),
      levelOrder: this.levelOrder,
      feats: this.feats.map((f) => f.toJSON()),
      abilityScores: this.abilityScores.toJSON(),
      proficiencies: this.proficiencies.toJSON(),
      equipment: this.equipment.map((e) => e.toJSON()),
      currency: { ...this.currency },
      maxHitPoints: this.maxHitPoints,
      currentHitPoints: this.currentHitPoints,
      tempHitPoints: this.tempHitPoints,
      hitDice: { ...this.hitDice },
      usedHitDice: { ...this.usedHitDice },
      armorClass: this.armorClass?.toJSON
        ? this.armorClass.toJSON()
        : { baseValue: this.armorClass ?? 10, modifiers: [] },
      initiative: this.initiative?.toJSON
        ? this.initiative.toJSON()
        : { baseValue: this.initiative ?? 0, modifiers: [] },
      speed: this.speed?.toJSON
        ? this.speed.toJSON()
        : { baseValue: this.speed ?? 30, modifiers: [] },
      proficiencyBonus: this.proficiencyBonus?.toJSON
        ? this.proficiencyBonus.toJSON()
        : { baseValue: this.proficiencyBonus ?? 2, modifiers: [] },
      passivePerception: this.passivePerception,
      passiveInvestigation: this.passiveInvestigation,
      features: this.features.map((f) => f.toJSON()),
      spellbooks: Object.fromEntries(
        Object.entries(this.spellbooks).map(([k, v]) => [k, v.toJSON()]),
      ),
      resources: Object.fromEntries(
        Object.entries(this.resources).map(([k, v]) => [k, v.toJSON()]),
      ),
      inspiration: this.inspiration,
      traits: { ...this.traits },
      conditions: [...this.conditions],
      ruleWarnings: this.ruleWarnings || [],
      encounter: this.encounter,
      exhaustion: this.exhaustion,
      revised: this.revised,
      featureSelections: this.featureSelections,
      tableSelections: this.tableSelections,
      expandedSpells: this.expandedSpells,
      traitGrants: this.traitGrants,
      toolExpertise: this.toolExpertise,
      pendingFeatureSelections: this.pendingFeatureSelections,
      deathSaveSuccess1: this.deathSaveSuccess1,
      deathSaveSuccess2: this.deathSaveSuccess2,
      deathSaveSuccess3: this.deathSaveSuccess3,
      deathSaveFail1: this.deathSaveFail1,
      deathSaveFail2: this.deathSaveFail2,
      deathSaveFail3: this.deathSaveFail3,
      otherProficiencies: [...this.otherProficiencies],
      customProficiencies: !!this.customProficiencies,
      portrait: this.portrait,
      moniker: this.moniker || "",
      theme: this.theme || "classic",
      customSections: this.customSections || [],
      stickers: this.stickers || [],
    };
  }

  static fromJSON(json) {
    const char = new Character();
    char.id = json.id || crypto.randomUUID();
    char.revision = json.revision ?? 0;
    char.creation = json.creation ?? null;
    char.advancements = json.advancements ?? [];
    char.player = json.player || "";
    char.playerID = json.playerID || "";
    char.name = json.name || "";
    char.alignment = json.alignment || "";
    char.experience = json.experience || 0;
    if (json.sidekick) char.sidekick = json.sidekick;
    char.race = json.race ? SourceReference.fromJSON(json.race) : null;
    char.subrace = json.subrace ? SourceReference.fromJSON(json.subrace) : null;
    char.backgrounds = (json.backgrounds || []).map((b) =>
      SourceReference.fromJSON(b),
    );
    char.charCreationOptions = (json.charCreationOptions || []).map((o) =>
      SourceReference.fromJSON(o),
    );
    char.classes = (json.classes || []).map((c) => ClassLevel.fromJSON(c));
    char.levelOrder = json.levelOrder?.length ? [...json.levelOrder] :
      char.classes.flatMap(c => Array(c.level).fill(c.className));
    char.feats = (json.feats || []).map((f) => TracedFeature.fromJSON(f));
    char.abilityScores = AbilityScoreSet.fromJSON(json.abilityScores);
    char.proficiencies = ProficiencySet.fromJSON(json.proficiencies);
    char.equipment = (json.equipment || []).map((e) => Equipment.fromJSON(e));
    char.currency = json.currency || char.currency;
    char.maxHitPoints = json.maxHitPoints || 0;
    char.currentHitPoints = json.currentHitPoints || 0;
    char.tempHitPoints = json.tempHitPoints || 0;
    char.hitDice = json.hitDice || {};
    char.usedHitDice = json.usedHitDice || {};
    char.armorClass = TracedValue.fromJSON(json.armorClass);
    char.initiative = TracedValue.fromJSON(json.initiative);
    char.speed = TracedValue.fromJSON(json.speed);
    char.proficiencyBonus = TracedValue.fromJSON(json.proficiencyBonus);
    char.passivePerception = json.passivePerception ?? 10;
    char.passiveInvestigation = json.passiveInvestigation ?? 10;
    char.features = (json.features || []).map((f) => TracedFeature.fromJSON(f));
    char.spellbooks = Object.fromEntries(
      Object.entries(json.spellbooks || {}).map(([k, v]) => [
        k,
        Spellbook.fromJSON(v),
      ]),
    );
    char.resources = Object.fromEntries(
      Object.entries(json.resources || {}).map(([k, v]) => [
        k,
        TracedResource.fromJSON(v),
      ]),
    );
    char.inspiration = !!json.inspiration;
    char.traits = json.traits || char.traits;
    char.conditions = json.conditions || [];
    char.ruleWarnings = json.ruleWarnings || [];
    char.encounter = { ...initialState(), ...json.encounter };
    char.exhaustion = json.exhaustion || 0;
    char.revised = json.revised ?? (["XPHB", "EFA"].includes(char.classes[0]?.classSource));
    char.featureSelections = json.featureSelections || {};
    char.tableSelections = json.tableSelections || {};
    char.expandedSpells = json.expandedSpells || [];
    for (const key of ["traitGrants", "toolExpertise"]) {
      char[key] = (json[key] || []).map(row => ({ ...row, source: SourceReference.fromJSON(row.source) }));
    }
    char.pendingFeatureSelections = (json.pendingFeatureSelections || []).map((entry) => ({
      ...entry, source: entry.source ? SourceReference.fromJSON(entry.source) : null,
    }));
    char.deathSaveSuccess1 = !!json.deathSaveSuccess1;
    char.deathSaveSuccess2 = !!json.deathSaveSuccess2;
    char.deathSaveSuccess3 = !!json.deathSaveSuccess3;
    char.deathSaveFail1 = !!json.deathSaveFail1;
    char.deathSaveFail2 = !!json.deathSaveFail2;
    char.deathSaveFail3 = !!json.deathSaveFail3;
    char.customProficiencies = !!json.customProficiencies;
    char.otherProficiencies = json.otherProficiencies || [];
    char.portrait = json.portrait || "";
    char.moniker = json.moniker || "";
    char.theme = json.theme || "classic";
    char.customSections = json.customSections || [];
    char.stickers = json.stickers || [];
    return char;
  }

  async save(filepath = null) {
    const savePath = filepath || path.join(characterDir, this.id + ".json");
    const dir = path.dirname(savePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!filepath && (this.revision > 0 || fs.existsSync(savePath))) {
      const current = fs.existsSync(savePath) && JSON.parse(fs.readFileSync(savePath, "utf8"));
      if (!current || (current.revision ?? 0) !== this.revision) {
        throw Object.assign(new Error("Character changed. Reload before saving."), { status: 409 });
      }
    }
    writeJSON(savePath, { ...this.toJSON(), revision: this.revision + 1 });
    this.revision++;
    if (!filepath && hallIndex) {
      indexCharacter(this);
      hallChangedAt = fs.statSync(characterDir).mtimeMs;
    }
    return savePath;
  }

  static async load(id) {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) return null;
    const filepath = path.join(characterDir, id + ".json");
    if (!fs.existsSync(filepath)) return null;
    const data = JSON.parse(fs.readFileSync(filepath, "utf8"));
    return data.id === id ? Character.fromJSON(data) : null;
  }

  // The Hall needs only summary fields. Rebuild after external directory changes.
  static summariesForPlayer(playerId) {
    if (!playerId || !fs.existsSync(characterDir)) return [];
    const changedAt = fs.statSync(characterDir).mtimeMs;
    if (!hallIndex || hallChangedAt !== changedAt) {
      hallIndex = new Map();
      for (const file of fs.readdirSync(characterDir)) {
        if (!file.endsWith(".json")) continue;
        try {
          const data = JSON.parse(fs.readFileSync(path.join(characterDir, file), "utf8"));
          if (file === data.id + ".json") indexCharacter(data);
        } catch (error) {
          console.error("Cannot index character", file, error.message);
        }
      }
      hallChangedAt = changedAt;
    }
    return Array.from(hallIndex.get(playerId)?.values() || []);
  }

  static async loadAllForPlayer(playerId) {
    const dir = characterDir;
    if (!fs.existsSync(dir)) return [];
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
    const characters = [];
    for (const file of files) {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
        if (playerId && (data.playerID || data.player) === playerId && file === data.id + ".json") {
          characters.push(Character.fromJSON(data));
        }
      } catch (error) {
        console.error("Cannot read character", file, error.message);
      }
    }
    return characters;
  }

  async delete() {
    const filepath = path.join(characterDir, this.id + ".json");
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
      hallIndex?.get(this.playerID || this.player)?.delete(this.id);
      hallChangedAt = fs.statSync(characterDir).mtimeMs;
    }
  }
}

export default Character;
