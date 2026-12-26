import { chooseSidekickFeature, chooseSidekickOrigin } from "./rules/Sidekicks.js";
import { choosePlans } from "./rules/ArtificerPlans.js";
import { checkReplacements, checkUnlocks } from "./rules/AdvancementLimits.js";
import { chooseElement, featChoices, featLimit, importAdvancements } from "./rules/FeatRules.js";
import { chooseTraining, lineageOptions } from "./rules/Origins.js";
import { grantKnownLanguages, languageCatalog, languageRows, startingLanguages } from "./rules/Languages.js";
import { originBenefits } from "./rules/OriginPassives.js";
import { chooseRunes } from "./rules/Runes.js";
import { chooseMasteries } from "./rules/Mastery.js";
import { chooseForms } from "./rules/Forms.js";
import { applyGroup, finishInvocations } from "./rules/OptionalFeatures.js";
import { featureCost } from "./rules/FeatureActions.js";
import { prerequisites } from "./rules/PrerequisiteEngine.js";
import { ABILITY_ABBREVS, Equipment, TracedFeature, Spellbook } from "./Character.js";
import { SourceReference, TracedModifier } from "./TracedModifier.js";
import { applySpellList, classSpellGrants, selectList } from "./rules/SpellGrants.js";
import { applyCharacterOption } from "./rules/CharacterOptions.js";
import { checkTransition, revisedClass } from "./rules/Progression.js";
import { featureGroups, selectionId } from "../utils/featureSelectability.js";

const abilities = Object.values(ABILITY_ABBREVS);
const fullName = key => Object.keys(ABILITY_ABBREVS).find(a => ABILITY_ABBREVS[a] === key);
const skills = "acrobatics|animal handling|arcana|athletics|deception|history|insight|intimidation|investigation|medicine|nature|perception|performance|persuasion|religion|sleight of hand|stealth|survival".split("|");
const artisanTools = ["alchemist's supplies", "brewer's supplies", "calligrapher's supplies", "carpenter's tools",
  "cartographer's tools", "cobbler's tools", "cook's utensils", "glassblower's tools", "jeweler's tools",
  "leatherworker's tools", "mason's tools", "painter's supplies", "potter's tools", "smith's tools",
  "tinker's tools", "weaver's tools", "woodcarver's tools"];

const instruments = ["bagpipes", "drum", "dulcimer", "flute", "lute", "lyre", "horn", "pan flute", "shawm", "viol"];
const games = ["dice set", "dragonchess set", "playing card set", "three-dragon ante set"];
const tools = [...artisanTools, ...instruments, ...games, "disguise kit", "forgery kit", "herbalism kit",
  "navigator's tools", "poisoner's kit", "thieves' tools"];

function invalid(name) {
  throw Object.assign(new Error("Invalid selection for " + name), { status: 400 });
}

// A single allocation represents one complete mode, including equal weights.
function allocations(modes) {
  const result = new Map();
  function expand(from, weights, bonuses) {
    if (!weights.length) {
      const name = abilities.filter(a => bonuses[a]).map(a => a.toUpperCase() + " +" + bonuses[a]).join(", ");
      if (name) result.set(name, { name, bonuses });
      return;
    }
    for (const key of from) {
      expand(from.filter(a => a !== key), weights.slice(1), { ...bonuses, [key]: weights[0] });
    }
  }
  for (const { choose } of modes) {
    if (!choose) continue;
    const { from, weights } = choose.weighted || choose;
    if (from) expand(from, weights || Array(choose.count || 1).fill(choose.amount || 1), {});
  }
  return [...result.values()];
}

export class FeatureResolver {
  constructor(character, builder, selections = {}, preview = false) {
    if (!selections || typeof selections !== "object" || Array.isArray(selections)) invalid("features");
    this.character = character;
    this.builder = builder;
    this.loader = builder.loader;
    this.languages = languageCatalog(this.loader, character.revised);
    this.selections = { ...selections };
    this.importedSlots = new Set();
    this.preview = preview;
    this.ids = new Set();
    this.groups = new Set();
    this.deferred = [];
    character.featureChoices = [];
    character.lockedChoices = [];
    character.ruleWarnings = [];
  }

  choose(source, featureName, count, options, apply, parent) {
    const id = selectionId(source, featureName);
    if (this.ids.has(id)) return;
    this.ids.add(id);
    const names = new Map(options.map(o => {
      const name = typeof o === "string" ? o : o.name;
      return [name.toLowerCase(), name];
    }));
    const availableOptions = options.map(o => {
      if (typeof o === "string") return { name: o };
      const entry = { name: o.name, source: o.source, description: o.description };
      if (o.label) entry.label = o.label;
      if (o.hint) entry.hint = o.hint;
      if (o.repeatable) entry.repeatable = true;
      const conditions = o.entity?.prerequisite;
      if (conditions?.length && !conditions.every(p => p.optionalfeature)) {
        const test = prerequisites(this.character, conditions, this.context);
        if (!test.ok) entry.hint = test.reason;
      }
      if (conditions?.length && conditions.every(p => p.optionalfeature)) {
        const unmet = conditions.filter(p => !prerequisites(this.character, [{ optionalfeature: p.optionalfeature }], this.context).ok);
        if (unmet.length === conditions.length) {
          entry.requires = unmet.map(p => p.optionalfeature.map(key => {
            const name = key.split("|")[0];
            return names.get(name.toLowerCase()) || name;
          }));
        }
      }
      return entry;
    });
    const choice = { id, source, featureName, count, availableOptions, description: parent?.description || featureName };
    this.character.featureChoices.push(choice);
    if (parent) {
      parent.selectable = true;
      // The full descriptions are for the wizard. Avoid duplicating them in
      // both copies of each class feature and again in the pending choices.
      parent.availableOptions = availableOptions.map(({ name, source }) => ({ name, source }));
    }
    const selected = this.selections[id];
    const byName = new Map(availableOptions.map(o => [o.name, o]));
    let valid = [];
    if (Array.isArray(selected)) {
      valid = selected.slice(0, count).filter((name, i) => byName.has(name) &&
        (byName.get(name).repeatable || selected.indexOf(name) === i));
      // Removing a prerequisite can invalidate more than one link.
      let prior;
      do {
        prior = valid.length;
        valid = valid.filter(name => {
          const required = byName.get(name).requires;
          return !required || required.some(group => group.every(key => valid.includes(key)));
        });
      } while (valid.length < prior);
    }
    if (Object.hasOwn(this.selections, id) && (!Array.isArray(selected) || selected.length !== valid.length)) {
      if (!this.preview) invalid(featureName);
      choice.warning = "Review the available options and prerequisites. Invalid choices were removed.";
    }
    if (valid.length < count) {
      if (!this.preview && selected && (!this.allowPartial || !valid.length)) invalid(featureName);
      this.character.addPendingSelection({
        ...choice, count: count - valid.length, selected: valid,
        availableOptions: availableOptions.map(({ description, ...option }) => option),
      });
      return;
    }
    const chosen = valid.map(name => options[availableOptions.findIndex(o => o.name === name)]);
    for (const option of chosen) {
      const requirement = (option.entity || option.feat)?.prerequisite;
      if (!requirement) continue;
      if (requirement.some(p => p.pact || p.spell)) {
        this.deferred.push({ requirement, choice, option, selected: valid.filter(name => name !== option.name) });
        continue;
      }
      const test = prerequisites(this.character, requirement, { ...this.context,
        level: option.feat ? source.characterLevel || source.level || 1 : undefined,
        selected: valid.filter(name => name !== option.name) });
      if (test.ok) continue;
      const reason = option.name + " · " + test.reason;
      if (!this.preview && !test.manual) throw Object.assign(new Error(reason), { status: 400 });
      choice.warning = reason;
      this.character.ruleWarnings.push({ reason, manual: test.manual });
    }
    for (const option of chosen) apply(option);
    if (parent) parent.selectedOption = valid;
    this.character.featureSelections[id] = valid;
  }

  proficiencies(data, source) {
    const prof = this.character.proficiencies;
    const addTool = s => prof.addToolProficiency(s, source);
    const toolOptions = { anyArtisansTool: artisanTools, anyMusicalInstrument: instruments, anyGamingSet: games, any: tools };
    const pools = { ...toolOptions, "gaming set": games, "musical instrument": instruments };
    // Keys within a package are independent grants. Only choose.from shares a pool.
    const rows = data.toolProficiencies || [];
    // Class starting proficiencies (Monk) bypass chooseTraining and offer
    // alternative categories for a single pick.
    if (rows.length > 1) {
      const options = rows.flatMap(row => row.choose?.from || Object.keys(row).flatMap(key => toolOptions[key] || []));
      this.choose(source, "Tools", 1, [...new Set(options)].filter(t => !prof.tools.includes(t)), addTool);
    } else if (rows.length) {
      const [row] = rows;
      const groups = Object.keys(row).filter(key => key === "choose" || toolOptions[key]);
      for (const [index, key] of groups.entries()) {
        const options = key === "choose" ? row.choose.from.flatMap(name => pools[name] || [name]) : toolOptions[key];
        const count = key === "choose" ? row.choose.count || 1 : row[key];
        const label = index ? `Tools (${index + 1})` : "Tools";
        this.choose(source, label, count, [...new Set(options)].filter(t => !prof.tools.includes(t)), addTool);
      }
    }
    for (const row of data.skillToolLanguageProficiencies || []) {
      if (row.anyLanguage || row.anyTool) {
        this.proficiencies({ languageProficiencies: row.anyLanguage ? [{ any: row.anyLanguage }] : [],
          toolProficiencies: row.anyTool ? [{ any: row.anyTool }] : [] }, source);
      }
      for (const choice of row.choose || []) {
        const pool = choice.from.flatMap(key => {
          if (key === "anyLanguage") return this.languageOptions();
          if (key === "anySkill") return skills.filter(s => !prof.skills[s]?.proficient);
          if (key === "anyTool") return tools.filter(t => !prof.tools.includes(t));
          return [];
        });
        if (pool.length) this.choose(source, "Proficiencies", choice.count || 1,
          pool,
          s => typeof s !== "string" ? prof.addLanguage(s.name, source)
            : skills.includes(s) ? prof.addSkillProficiency(s, "proficient", source) : addTool(s));
      }
    }
    for (const entry of data.skillProficiencies || []) {
      const from = entry.choose?.from || (entry.any && skills);
      if (Array.isArray(from) && from.every(s => typeof s === "string")) {
        const pool = from.filter(s => !prof.skills[s]?.proficient);
        if (pool.length) this.choose(source, "Skills", Math.min(entry.choose?.count || entry.any || 1, pool.length),
          pool, s => prof.addSkillProficiency(s, "proficient", source));
      }
    }
    for (const entry of data.languageProficiencies || []) {
      if (entry.choose?.from) {
        this.extraLanguages(source, entry.choose.count || 1, { from: entry.choose.from });
        // Feylost has one restricted pick. Haunted One also grants a free pick.
        if (data.name === "Haunted One" && data.source === "VRGR")
          this.extraLanguages(source, 1, { label: "Additional language" });
      } else if (data.name === "Cult of the Dragon Initiate" && data.source === "FRHoF" && entry.any) {
        this.extraLanguages(source, entry.any, { books: ["XPHB", "FRHoF"] });
      } else if (entry.anyStandard || entry.any) {
        this.extraLanguages(source, entry.anyStandard || entry.any, { preferStandard: !!entry.anyStandard });
      }
    }
  }

  ability(modes, source, parent) {
    const scores = this.character.abilityScores;
    const resilient = source.sourceName === "Resilient";
    const limit = modes[0]?.max || 20;
    const capped = parent || this.character.revised || source.category === "background";
    const options = allocations(modes).filter(o => Object.entries(o.bonuses).every(([key, value]) =>
      (!resilient || !this.character.proficiencies.isProficient(fullName(key))) &&
      (!capped || scores.getTotal(key) + value <= limit)));
    if (options.length) this.choose(source, "Ability Score Improvement", 1, options, option => {
      for (const [key, value] of Object.entries(option.bonuses)) {
        if (resilient) this.character.proficiencies.addSavingThrowProficiency(fullName(key), source);
        scores.addModifier(fullName(key), new TracedModifier({ value }).addSource(source));
      }
    }, parent);
  }

  featOptions(categories, level) {
    return featChoices(this, categories, level);
  }

  addFeat(feat, source) {
    const ref = SourceReference.feat(feat.name, feat.source, source.sourceId);
    ref.level = source.level;
    if (source.characterLevel) ref.characterLevel = source.characterLevel;
    const feature = this.builder.applyFeatToCharacter(this.character, feat.name, ref);
    if (feature) this.grants(feat, ref);
  }

  advancement(feature) {
    const { source, name } = feature;
    const modes = [[2], [1, 1]].map(weights => ({ choose: { weighted: { from: abilities, weights } } }));
    const imported = this.importedSlots.has(selectionId(source, name + " or feat"));
    if (!this.character.revised && !this.legacySlots && !imported) return this.ability(modes, source, feature);
    const at = source.characterLevel ?? source.level;
    const categories = name === "Epic Boon" ? ["EB", "G", "D", "O"] : ["G", "D", "O"];
    const options = this.featOptions(this.character.revised ? categories : null, at);
    const increases = allocations(modes).filter(o => Object.entries(o.bonuses)
      .every(([key, value]) => this.character.abilityScores.getTotal(key) + value <= 20));
    this.choose(source, name + " or feat", 1, [...increases, ...options], option => {
      if (option.feat) return this.addFeat(option.feat, source);
      for (const [key, value] of Object.entries(option.bonuses)) {
        this.character.abilityScores.addModifier(fullName(key), new TracedModifier({ value }).addSource(source));
      }
    }, feature);
  }

  subclassTraining(feature, data) {
    const { name, source } = feature;
    const sub = data.subclassShortName;
    const prof = this.character.proficiencies;
    const tool = key => prof.addToolProficiency(key, source);
    const skill = key => prof.addSkillProficiency(key, "proficient", source);
    const armor = key => prof.addArmorProficiency(key, source);
    const martial = () => prof.addWeaponProficiency("martial", source);
    if (name === "Blessings of Knowledge" || name === "Master of Intrigue") this.extraLanguages(source, 2);
    if (name === "Draconic Disciple" || name === "Draconic Gift") this.extraLanguages(source, 1);
    if (name === "Knightly Envoy" && data.source === "FRHoF")
      this.extraLanguages(source, 1, { books: ["XPHB", "FRHoF"] });
    if (name === "Giant Power") {
      if (prof.languages.includes("giant")) this.extraLanguages(source, 1);
      else prof.addLanguage("giant", source);
    }
    if (["Tool Proficiency","Tools of the Trade"].includes(name) && data.className === "Artificer") {
      const tools = { Alchemist: "alchemist's supplies", Armorer: "smith's tools", Artillerist: "woodcarver's tools",
        "Battle Smith": "smith's tools", Cartographer: "cartographer's tools" };
      const key = tools[sub];
      if (sub === "Armorer") armor("heavy");
      if (key && prof.tools.includes(key)) this.proficiencies({ toolProficiencies: [{ anyArtisansTool: 1 }] }, source);
      else if (key) tool(key);
    }
    if (name === "Iron Mind" || name === "Elegant Courtier") {
      if (!prof.savingThrows.wisdom) prof.addSavingThrowProficiency("wisdom", source);
      else this.choose(source, "Saving throw", 1, ["intelligence","charisma"].filter(key => !prof.savingThrows[key]),
        key => prof.addSavingThrowProficiency(key, source));
    }
    if (name === "Implements of Mercy") {
      skill("insight");
      skill("medicine");
      tool("herbalism kit");
    }
    if (name === "Otherworldly Glamour")
      this.proficiencies({ skillProficiencies: [{ choose: { from: ["deception","performance","persuasion"] } }] }, source);
    if (name === "Battle Ready" && sub === "Battle Smith") martial();
    if (name === "Assassin's Tools" && sub === "Assassin") {
      for (const key of ["Disguise Kit","Poisoner's Kit"]) {
        const item = this.loader.getItem(key, "XPHB");
        if (item) this.character.equipment.push(new Equipment({ item, source }));
        tool(key.toLowerCase());
      }
    }
    if (!["Bonus Proficiency","Bonus Proficiencies","Martial Training"].includes(name)) return;
    if (sub === "Lore") this.proficiencies({ skillProficiencies: [{ any: 3 }] }, source);
    if (sub === "Valor") { armor("medium"); armor("shield"); martial(); }
    if (sub === "Swords") { armor("medium"); prof.addWeaponProficiency("scimitar", source); }
    if (sub === "Assassin") { tool("disguise kit"); tool("poisoner's kit"); }
    if (sub === "Rune Knight") { tool("smith's tools"); prof.addLanguage("giant", source); }
    if (sub === "Drunken Master") { skill("performance"); tool("brewer's supplies"); }
    if (["Cavalier","Samurai"].includes(sub)) {
      const options = ["history","insight","performance","persuasion"];
      if (sub === "Cavalier") options.push("animal handling");
      const available = options.filter(s => !prof.skills[s]?.proficient);
      const tongues = this.languageOptions();
      this.choose(source, "Skill or language", 1, [...available,...tongues],
        key => available.includes(key) ? skill(key) : prof.addLanguage(key.name, source));
    }
    if (data.className === "Cleric") {
      if (["Death","Tempest","War","Zeal (PSA)","Twilight"].includes(sub)) martial();
      if (["Life","Nature","Tempest","War","Solidarity (PSA)","Strength (PSA)","Zeal (PSA)","Order","Twilight","Forge"].includes(sub)) armor("heavy");
      if (sub === "Forge") tool("smith's tools");
      if (sub === "Order") this.proficiencies({ skillProficiencies: [{ choose: { from: ["intimidation","persuasion"] } }] }, source);
    }
  }

  classBenefits(feature, cls, owner) {
    const { name, source } = feature;
    const char = this.character;
    const prof = char.proficiencies;
    const revised = revisedClass(cls.classSource);
    if (cls.className === "Warlock" && name.startsWith("Mystic Arcanum")) {
      const level = (source.level + 1) / 2;
      const spells = this.builder.resolver.getAvailableSpells("Warlock", cls.classSource, level)
        .filter(spell => spell.level === level);
      this.choose(source, "Mystic Arcanum · Level " + level, 1, spells, spell => {
        const book = char.spellbooks.Warlock ??= new Spellbook();
        book.addKnown({ name: spell.name, source: spell.source, level, school: spell.school, arcanum: true }, source);
      }, feature);
    }
    if (revised && name === "Thieves' Cant") this.extraLanguages(source, 1, { books: ["XPHB"] });
    if (cls.className === "Ranger" && !revised && name.startsWith("Favored Enemy") &&
        cls.features.some(f => f.name === "Favored Enemy" && f.active)) {
      const none = "No spoken language";
      this.choose(source, "Favored Enemy language", 1, [none, ...this.languageOptions()],
        option => { if (option !== none) prof.addLanguage(option.name, source); });
    }
    if (name === "Primal Knowledge") {
      const count = !revised && cls.level >= 10 ? 2 : 1;
      this.proficiencies({ skillProficiencies: [{ choose: { count, from: owner.startingProficiencies.skills[0].choose.from } }] }, source);
    }
    if (name === "Disciplined Survivor" || name === "Diamond Soul") {
      for (const key of Object.keys(ABILITY_ABBREVS)) prof.addSavingThrowProficiency(key, source);
    }
    if (name === "Slippery Mind") {
      prof.addSavingThrowProficiency("wisdom", source);
      if (revised) prof.addSavingThrowProficiency("charisma", source);
    }
    const capstone = { "Primal Champion": ["strength", "constitution"], "Body and Mind": ["dexterity", "wisdom"] }[name];
    if (capstone) for (const key of capstone) {
      const value = Math.max(0, Math.min(4, (revised ? 25 : 24) - char.abilityScores.getTotal(key)));
      char.abilityScores.addModifier(key, new TracedModifier({ value }).addSource(source));
    }
  }

  languageOptions({ from, preferStandard, standardOnly, books } = {}) {
    const prof = this.character.proficiencies;
    return this.languages.filter(l => !prof.languages.includes(l.name) &&
      (!from || from.includes(l.name)) && (!standardOnly || l.standard) && (!books || books.includes(l.source)))
      .map(l => preferStandard && !l.standard ? { ...l, hint: [l.hint, "DM approval"].filter(Boolean).join(" · ") } : l);
  }

  extraLanguages(source, count, options = {}) {
    const pool = this.languageOptions(options);
    if (pool.length) this.choose(source, options.label || "Languages", Math.min(count, pool.length), pool,
      language => this.character.proficiencies.addLanguage(language.name, source));
  }

  selectedBenefit(group, option, source, casting) {
    const { name } = option;
    const char = this.character;
    const prof = char.proficiencies;
    if (group === "Animal Enhancement" || group === "Animal Enhancement (level 5)") {
      if (name === "Nimble Climber") char.traitGrants.push({ key: "climb", value: "Walking speed", source });
      if (name === "Underwater Adaptation") char.traitGrants.push(
        { key: "swim", value: "Walking speed", source }, { key: "waterBreathing", value: true, source });
    }
    if (["Divine Order", "Primal Order"].includes(group)) {
      if (["Protector", "Warden"].includes(name)) {
        prof.addArmorProficiency(name === "Protector" ? "heavy" : "medium", source);
        prof.addWeaponProficiency("martial", source);
      } else {
        const caster = name === "Magician" ? "Druid" : "Cleric";
        this.grants({ name, source: "XPHB", additionalSpells: [
          { ability: "wis", known: { _: [{ choose: "level=0|class=" + caster }] } },
        ] }, source);
      }
    }
    if (group === "Kobold Legacy") {
      const race = this.loader.getRace("Kobold", "MPMM");
      if (name === "Craftiness") this.proficiencies({ skillProficiencies: race.skillProficiencies }, source);
      if (name === "Draconic Sorcery") this.grants({ name, additionalSpells: race.additionalSpells }, source);
      if (name === "Defiance") char.traitGrants.push({ key: "advantage", value: "frightened", source });
    }
    if (group === "Gnomish Lineage") {
      const known = name === "Forest Gnome" ? ["minor illusion|xphb"]
        : ["mending|xphb", "prestidigitation|xphb"];
      this.grants({ name, source: "XPHB", selectedBenefit: true, additionalSpells: [{
        ability: { choose: ["int", "wis", "cha"] }, known: { 1: known },
        innate: name === "Forest Gnome" ? { 1: { daily: { 1: ["speak with animals|xphb"] } } } : {},
      }] }, source);
    }
    if (option.entity.additionalSpells || option.entity.skillProficiencies || option.entity.toolProficiencies) {
      const lists = option.entity.additionalSpells?.map(list => ({
        ...list, ability: casting ?? list.ability ?? (group === "Eldritch Invocations" ? "cha" : undefined),
      }));
      this.grants({ ...option.entity, selectedBenefit: true, additionalSpells: lists }, source);
    }
    if (name === "Gift of the Depths") {
      char.traitGrants.push({ key: "swim", value: "Walking speed", source }, { key: "waterBreathing", value: true, source });
    }
    if (name === "Devil's Sight") char.traitGrants.push({ key: "Devil's Sight", value: 120, source });
    if (name === "Blind Fighting") char.traitGrants.push({ key: "blindsight", value: 10, source });
  }

  grants(data, source) {
    if (!data) return;
    const char = this.character;
    chooseElement(this, data, source);
    this.ability(data.ability || [], source);
    data = chooseTraining(this, data, source);
    const prof = char.proficiencies;
    for (const row of data.armorProficiencies || []) {
      for (const [key, grant] of Object.entries(row)) if (grant === true) prof.addArmorProficiency(key, source);
    }
    for (const row of data.weaponProficiencies || []) {
      for (const [key, grant] of Object.entries(row)) if (grant === true) prof.addWeaponProficiency(key.split("|")[0], source);
      if (row.choose?.fromFilter) {
        const martialOnly = !row.choose.fromFilter.includes(";");
        const pool = this.loader.items.filter(i => i.source === "PHB" && i.weaponCategory &&
          (!martialOnly || i.weaponCategory === "martial") && !prof.weapons.includes(i.name.toLowerCase()));
        this.choose(source, "Weapon proficiency", row.choose.count || 1, pool, item => prof.addWeaponProficiency(item.name.toLowerCase(), source));
      }
    }
    if (data.name === "Human (Ixalan)" && data.source === "PSX" && data.languageProficiencies?.[0]?.other)
      this.extraLanguages(source, 1, { label: "Native language", from: ["itzocan", "coalition pidgin", "vampire"] });
    data.languageProficiencies = languageRows(data);
    grantKnownLanguages(prof, data.languageProficiencies, source);
    for (const [field, type, pool] of [
      ["skillProficiencies", "Skills", skills],
      ["toolProficiencies", "Tools", tools],
    ]) {
      let replacements = 0;
      const has = name => type === "Skills" ? prof.skills[name]?.proficient :
        prof.tools.includes(name);
      const add = name => type === "Skills" ? prof.addSkillProficiency(name, "proficient", source) :
        prof.addToolProficiency(name, source);
      for (const row of data[field] || []) {
        for (const [name, grant] of Object.entries(row)) {
          if (grant !== true) continue;
          if (!has(name)) add(name);
          else replacements++;
        }
      }
      if (replacements && !(type === "Skills" && data.name === "Boon of Skill" && data.source === "XPHB")) {
        const choices = pool.filter(n => !has(n));
        if (choices.length) this.choose(source, "Replacement " + type.toLowerCase(), Math.min(replacements, choices.length), choices, add);
      }
    }
    for (const [key, value] of (data.senses || []).flatMap(Object.entries)) char.traitGrants.push({ key, value, source });
    for (const [key, value] of (data.bonusSenses || []).flatMap(Object.entries)) {
      const current = Math.max(0, ...char.traitGrants.filter(t => t.key === key).map(t => t.value));
      char.traitGrants.push({ key, value: current + value, source });
    }
    this.proficiencies(data, source);
    for (const key of ["resist", "immune", "conditionImmune", "vulnerable", "darkvision", "blindsight", "tremorsense", "truesight"]) {
      for (const value of [data[key]].flat()) {
        if (value?.choose?.from && !data.name?.startsWith("Dragonborn") && !["Tiefling","Scion of the Outer Planes"].includes(data.name)) {
          this.choose(source, key, value.choose.count || 1, value.choose.from,
            selected => char.traitGrants.push({ key, value: selected, source }));
        }
        if (typeof value === "string" || typeof value === "number") char.traitGrants.push({ key, value, source });
      }
    }
    if (data.feats?.length > 1) {
      const feats = data.feats.flatMap(row => Object.keys(row).map(key => this.loader.getFeat(...key.split("|")))).filter(Boolean);
      this.choose(source, "Feat", 1, feats.filter(f => !featLimit(char, f)).map(feat => ({ name: feat.name, feat,
        description: this.builder.formatEntries(feat.entries) })), option =>
        this.builder.applyFeatToCharacter(char, option.name, SourceReference.feat(option.name, option.feat.source, source.sourceId)));
    }
    for (const row of data.feats?.length === 1 ? data.feats : []) {
      const grant = feat => {
        if (!feat) return;
        this.builder.applyFeatToCharacter(char, feat.name, SourceReference.feat(feat.name, feat.source, source.sourceId));
      };
      for (const [key, value] of Object.entries(row)) {
        if (value !== true) continue;
        const [name, book] = key.split("|");
        grant(this.loader.getFeat(name, book));
      }
      const limit = row.anyFromCategory;
      if (limit && char.revised) {
        this.choose(source, "Feat", limit.count || 1, this.featOptions(limit.category, 1), o => grant(o.feat));
        continue;
      }
      if (row.any && (char.revised || this.legacySlots)) {
        const options = this.featOptions(char.revised ? ["O"] : null, 1).map(o => ({ ...o, name: o.name + " (" + o.source + ")" }));
        this.choose(source, "Feat", row.any, options, o => grant(o.feat));
        continue;
      }
      if (row.any || limit) this.choose(source, "Feat", row.any || limit.count || 1, this.loader.getFeats()
        .filter(f => (!this.legacySlots || !f.category) && (!limit || limit.category.includes(f.category)) && !featLimit(char, f)).map(feat =>
        ({ name: feat.name + " (" + feat.source + ")", feat, description: this.builder.formatEntries(feat.entries) })), o => grant(o.feat));
    }
    if (data.name === "Rune Shaper" && data.source === "BGG") return chooseRunes(this, source, this.previous);
    const list = selectList(this, data, source);
    if (list) {
      if (data.source === "XPHB" && data.name === "Elf") {
        if (list.name === "Wood Elf") char.speed.add(new TracedModifier({ value: 5 }).addSource(source));
        if (list.name === "Drow") {
          const sight = char.traitGrants.find(t => t.source === source && t.key === "darkvision");
          if (sight) sight.value = 120;
        }
      }
      if (data.name === "Scion of the Outer Planes") {
        const value = { Chaotic: "poison", Evil: "necrotic", Good: "radiant", Lawful: "force", The: "psychic" }[list.name?.split(" ")[0]];
        if (value) char.traitGrants.push({ key: "resist", value, source });
      }
      if (data.source === "XPHB" && data.name === "Tiefling") {
        const value = { Abyssal: "poison", Chthonic: "necrotic", Infernal: "fire" }[list.name];
        char.traitGrants.push({ key: "resist", value, source });
      }
      applySpellList(this, data, source, list);
    }
  }

  resolve(options, race, subrace, block) {
    const char = this.character;
    this.previous = options.previous;
    this.allowPartial = options.saveDraft === true;
    this.legacySlots = options.ruleset === "2014";
    importAdvancements(this, options.classes || []);
    this.context = { loader: this.loader, spells: (options.classes || []).flatMap((c, i) => [
      ...((!i && options.selectedCantrips) || c.selectedCantrips || []),
      ...((!i && options.selectedSpells) || c.selectedSpells || []),
    ].map(spell => ({ ...spell, className: c.name }))) };
    const warlock = char.classes.find(c => c.className === "Warlock");
    if (warlock) this.context.warlockCantrips = new Set(this.builder.resolver.getAvailableCantrips("Warlock", warlock.classSource).map(c => c.name));
    const origin = char.revised && new SourceReference({ category: "variantRule", sourceName: "Starting languages", sourceId: "languages|XPHB" });
    if (origin) char.proficiencies.addLanguage("common", origin);
    startingLanguages(char, this.loader, race, subrace);
    if (origin) this.extraLanguages(origin, 2, { standardOnly: true });
    chooseSidekickOrigin(this, block);
    for (const bg of char.backgrounds) {
      if (char.encounter.blockedOrigins?.includes(bg.sourceId)) continue;
      let data = this.loader.getBackground(...bg.sourceId.split("|"));
      // This printing lists its feat in the background text only.
      if (data.name === "Genie Touched" && data.source === "FRHoF" && !data.feats)
        data = { ...data, feats: [{ "magic initiate; wizard|XPHB": true }] };
      if (char.revised && data.edition !== "one") {
        data = { ...data, ability: data.ability || [[2, 1], [1, 1, 1]].map(weights => ({ choose: { weighted: { from: abilities, weights } } })),
          feats: data.feats || [{ anyFromCategory: { category: ["O"], count: 1 } }] };
      }
      this.grants(data, bg);
    }
    if (race) {
      const types = subrace?.creatureTypes || race.creatureTypes || ["humanoid"];
      for (const value of types) char.traitGrants.push({ key: "creatureType", value, source: char.race });
      const size = subrace?.size || race.size || ["M"];
      const sizes = size.includes("V") ? [char.getTotalLevel() >= 5 ? "M" : "S"] : size;
      const grantSize = value => char.traitGrants.push({ key: "size", value, source: char.race });
      if (sizes.length === 1) grantSize(sizes[0]);
      else this.choose(char.race, "Size", 1, sizes.map(key => ({ name: key === "M" ? "Medium" : "Small", key })),
        option => grantSize(option.key));
      const speed = typeof subrace?.speed === "object" ? { ...race.speed, ...subrace.speed } : subrace?.speed || race.speed;
      if (typeof speed === "object" && speed) {
        for (const [key, value] of Object.entries(speed)) {
          if (key === "walk" || !value) continue;
          char.traitGrants.push({ key, value: value === true ? "Walking speed" : value.number ?? value, source: subrace?.speed?.[key] ? char.subrace : char.race });
        }
      }
    }
    if (race) this.grants(originBenefits(this, lineageOptions(this, race, char.race), char.race, options.previous), char.race);
    this.grants(originBenefits(this, subrace, char.subrace), char.subrace);
    if (char.race?.sourceId === "Khoravar|EFA") {
      char.encounter.training = [...skills, ...tools];
    }
    for (const option of char.charCreationOptions) {
      this.grants(this.loader.getCharCreationOption(...option.sourceId.split("|")), option);
      applyCharacterOption(this, option);
    }
    for (const feat of char.feats) if (feat.active) this.grants(this.builder.catalog.get(feat), feat.source);
    const primary = char.classes[0];
    if (primary) {
      const start = this.loader.getClass(primary.className, primary.classSource).startingProficiencies || {};
      this.builder.applyToolProficiencies(char, start.toolProficiencies || [], primary.source);
      // Starting proficiencies belong to first level even if the wizard changes the target level.
      const startingSource = new SourceReference({ ...primary.source, level: 1 });
      this.proficiencies({ skillProficiencies: start.skills, toolProficiencies: start.toolProficiencies }, startingSource);
    }
    for (const cls of char.classes) {
      if (!cls.subclassName || cls.subclassName === "The Genie") continue;
      const owner = this.loader.getSubclass(cls.className, cls.subclassName, cls.subclassSource || cls.classSource, cls.classSource);
      const lists = owner?.additionalSpells;
      if (lists?.length > 1 && lists.every(list => list.name) && cls.features.some(f => f.source.category === "subclass")) {
        this.choose(cls.source, "Subclass spell list", 1, lists, list => {
          char.addFeature(new TracedFeature({ name: list.name, description: owner.name + " spell list", source: cls.source }));
        });
      }
    }
    const joined = new Set();
    const joinThrough = level => {
      for (const [i, name] of char.levelOrder.entries()) {
        if (i >= level) break;
        if (joined.has(name)) continue;
        const cls = char.classes.find(c => c.className === name);
        if (joined.size) {
          for (const member of [...joined, name]) {
            const book = char.classes.find(c => c.className === member).classSource;
            checkTransition(char, this.loader.getClass(member, book), i + 1, this.preview, options.enforceMulticlass);
          }
          const start = this.loader.getClass(name, cls.classSource).multiclassing?.proficienciesGained || {};
          const source = new SourceReference({ ...cls.source, level: 1, characterLevel: i + 1 });
          this.builder.applyToolProficiencies(char, start.toolProficiencies || [], source);
          this.proficiencies({ skillProficiencies: start.skills, toolProficiencies: start.toolProficiencies }, source);
        }
        joined.add(name);
      }
    };
    for (const feature of char.features) {
      if (feature.source.characterLevel) joinThrough(feature.source.characterLevel);
      const data = this.builder.catalog.get(feature);
      if (!data) continue;
      const cost = featureCost(data.consumes);
      if (cost) feature.addEffect({ type: "consume", ...cost });
      const { source, name } = feature;
      if (name === "Wild Shape" && data.className === "Druid") chooseForms(this, feature);
      const cls = char.classes.find(c => c.className === data.className);
      const owner = data.subclassShortName ? this.loader.getSubclass(data.className, cls.subclassName, cls.subclassSource || cls.classSource, cls.classSource)
        : cls && this.loader.getClass(cls.className, cls.classSource);
      if (name === "Replicate Magic Item" && cls?.className === "Artificer" && data.source === "EFA") {
        checkUnlocks(this, choosePlans(this, cls, feature), cls, source);
        continue;
      }
      if (name === "The Genie" && data.source === "TCE") {
        const kinds = { Dao: "bludgeoning", Djinni: "thunder", Efreeti: "fire", Marid: "cold" };
        this.choose(source, "Genie Kind", 1, Object.keys(kinds), kind => {
          char.addFeature(new TracedFeature({ name: kind, description: "Genie patron", source }));
          const gift = cls.features.find(f => f.name === "Elemental Gift");
          if (gift) char.traitGrants.push({ key: "resist", value: kinds[kind], source: gift.source });
        }, feature);
      }
      if (data.source === "XGE" && ["Storm Soul", "Raging Storm"].includes(name)) {
        const aura = cls.features.find(f => f.name === "Storm Aura")?.selectedOption?.[0];
        const benefit = data.entries.find(e => e.type === "options")?.entries.find(e => e.name === aura);
        if (benefit) {
          feature.description = this.builder.formatEntries([data.entries[0], benefit]);
          if (name === "Storm Soul") {
            const value = { Desert: "fire", Sea: "lightning", Tundra: "cold" }[aura];
            char.traitGrants.push({ key: "resist", value, source });
            if (aura === "Sea") char.traitGrants.push({ key: "swim", value: 30, source });
          }
        }
      }
      if (cls?.classSource === "TCE" && cls.className.endsWith(" Sidekick"))
        chooseSidekickFeature(this, feature, cls.className);
      if (cls && !data.subclassShortName) this.classBenefits(feature, cls, owner);
      if (cls && data.subclassShortName) this.subclassTraining(feature, data);
      const explorer = name === "Deft Explorer" && ["XPHB","TCE"].includes(data.source);
      if (explorer) this.extraLanguages(source, 2, data.source === "XPHB" ? { books: ["XPHB"] } : {});
      for (const row of data.expertise || []) {
        for (const [skill, grant] of Object.entries(row)) {
          if (grant === true) char.proficiencies.addSkillProficiency(skill, "expertise", source);
        }
      }
      const scholar = name === "Scholar" && data.className === "Wizard" && data.source === "XPHB";
      const expertiseCount = data.expertise?.[0]?.anyProficientSkill || (explorer || scholar ? 1 : name === "Expertise" && cls ? 2 : 0);
      if (expertiseCount) {
        const eligible = Object.keys(char.proficiencies.skills).filter(s => {
          const skill = char.proficiencies.skills[s];
          if (scholar && !["arcana", "history", "investigation", "medicine", "nature", "religion"].includes(s)) return false;
          return skill.proficient && !skill.expertise;
        });
        const tools = "thieves' tools";
        if (data.className === "Rogue" && data.source === "PHB" && !char.toolExpertise.length) eligible.push(tools);
        this.choose(source, "Expertise", expertiseCount, eligible, skill => {
          if (skill === tools) char.toolExpertise.push({ name: skill, source });
          else char.proficiencies.addSkillProficiency(skill, "expertise", source);
        }, feature);
      }
      if (["Ability Score Improvement", "Epic Boon"].includes(name) && cls) this.advancement(feature);
      if (name === "Student of War" && cls) {
        if (data.source === "XPHB") {
          const start = this.loader.getClass(cls.className, cls.classSource).startingProficiencies;
          this.proficiencies({ skillProficiencies: [{ choose: { from: start.skills[0].choose.from } }] }, source);
        }
        this.proficiencies({ toolProficiencies: [{ anyArtisansTool: 1 }] }, source);
      }
      if (name === "Weapon Mastery" && data.source === "XPHB") continue;
      if (name === "Animal Enhancement" && source.sourceId === "Simic Hybrid|GGR") {
        // Level 5 adds a second pick from both lists, excluding the first pick.
        const lists = data.entries.filter(entry => entry.type === "list").map(list =>
          list.items.map(entity => ({ name: entity.name, description: this.builder.formatEntries(entity.entry), entity })));
        const group = { name, count: 1, options: lists[0] };
        applyGroup(this, group, feature, cls);
        if (char.getTotalLevel() >= 5 && feature.selectedOption?.length) {
          const options = lists.flat().filter(o => !feature.selectedOption.includes(o.name));
          const extra = new TracedFeature({ name: "Animal Enhancement (level 5)", source });
          char.addFeature(extra);
          applyGroup(this, { ...group, name: extra.name, options }, extra, cls);
        }
        continue;
      }
      for (const group of featureGroups(data, this.loader, cls?.level || char.getTotalLevel(), owner)) {
        // Subclass introductions often embed the same block as the child feature.
        const key = JSON.stringify([data.className, data.level, data.subclassShortName, group.options.map(o => o.name)]);
        if (this.groups.has(key)) continue;
        if (cls && data.subclassShortName && name === cls.subclassName &&
            cls.features.some(f => f !== feature && f.name === group.name && f.source.level === data.level)) continue;
        this.groups.add(key);
        applyGroup(this, group, feature, cls);
      }
    }
    if (char.classes.length > 1) joinThrough(char.getTotalLevel());
    classSpellGrants(this);
    // Pact Boon appears after Invocations in the legacy class table.
    chooseMasteries(this);
    finishInvocations(this);
    if (!options.reconsider) checkReplacements(this, options.classes || []);
    for (const { requirement, choice, option, selected } of this.deferred) {
      const test = prerequisites(char, requirement, { ...this.context, selected });
      if (test.ok) continue;
      const reason = option.name + " · " + test.reason;
      if (!this.preview && !test.manual) throw Object.assign(new Error(reason), { status: 400 });
      choice.warning = reason;
      char.ruleWarnings.push({ reason, manual: test.manual });
    }
    const requirements = [
      ...(options.feats || []).map(feat => this.loader.getFeat(feat.name, feat.source)),
      ...(options.backgrounds || []).map(bg => this.loader.getBackground(bg.name, bg.source)),
      ...(options.charCreationOptions || []).map(opt => this.loader.getCharCreationOption(opt.name, opt.source)),
    ];
    for (const feat of requirements.filter(Boolean)) {
      const subject = char.feats.find(f => f.name === feat.name && f.source.sourceId.endsWith("|" + feat.source));
      const test = prerequisites(char, feat.prerequisite, { ...this.context, subject });
      if (test.ok) continue;
      const reason = feat.name + " · " + test.reason;
      if (!this.preview && !test.manual) throw Object.assign(new Error(reason), { status: 400 });
      char.ruleWarnings.push({ reason, manual: test.manual });
    }
    for (const sourceId of char.encounter.blockedOrigins || []) {
      const name = sourceId.split("|")[0];
      if (!char.ruleWarnings.some(w => w.reason.startsWith(name + " · ")))
        char.ruleWarnings.push({ reason: name + " · waiting for a matching campaign", manual: true });
    }
    if (!this.preview) {
      for (const id of Object.keys(this.selections)) if (!this.ids.has(id)) invalid("features");
    }
  }
}
