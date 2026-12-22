import { extraSpellOption } from "./rules/SpellCatalog.js";
import { featLimit } from "./rules/FeatRules.js";
import { initializeSidekick } from "./rules/Sidekicks.js";
import { classHitPoints, sidekickHP } from "./rules/HitPoints.js";
import { restoreBooks } from "./rules/SheetEdits.js";
import { resolveRuleset, casterLevels } from "./rules/RulesetResolver.js";
import { campaignEligible, setStory } from "./rules/PrerequisiteEngine.js";
import { optionPiety, recordOption } from "./rules/CharacterOptions.js";
import { grantStartingGear } from "./rules/StartingGear.js";
import { speciesFor } from "./rules/Origins.js";
import { setWizardSpells, wizardPlan } from "./rules/WizardSpells.js";
import { advancementOrder } from "./rules/Progression.js";
import { syncResources } from "./rules/ResourceEngine.js";
import {
  Character,
  ABILITY_ABBREVS,
  ClassLevel,
  TracedFeature,
  Equipment,
  Spellbook,
} from "./Character.js";
import {
  SourceReference,
  TracedModifier,
  SOURCE_CATEGORIES,
} from "./TracedModifier.js";
import { formatEntries, grantedFeatures } from "../utils/featureSelectability.js";
import { Tags } from "../utils/parser.js";
import { FeatureResolver } from "./FeatureResolver.js";
import {
  categorizeFeature,
} from "../utils/featureCategory.js";
import SpellListResolver from "./SpellListResolver.js";
import { creationTables, setTableSelections } from "./rules/CreationTables.js";
import { Cerberus } from "./Cerberus.js";

const abilityName = (key) => Object.keys(ABILITY_ABBREVS).find((name) => ABILITY_ABBREVS[name] === key) || key;

export class CharacterBuilder {
  constructor(loader) {
    this.loader = loader;
    this.catalog = new WeakMap();
    this.resolver = new SpellListResolver(loader);
  }

  build(options) {
    const {
      name = "Unnamed Character",
      player = "",
      playerID = "",
      race,
      raceSource = "PHB",
      subrace = null,
      subraceSource = null,
      backgrounds = [],
      classes = [],
      feats = [],
      charCreationOptions = [],
      abilityScores = {},
      alignment = "true neutral",
      startingEquipment = [],
      selectedCantrips = classes[0]?.selectedCantrips || [],
      selectedSpells = classes[0]?.selectedSpells || [],
    } = options;

    const character = new Character();
    character.name = name;
    character.player = player;
    character.playerID = playerID;
    character.alignment = alignment;
    setStory(character, options.campaign, options.renown);

    character.revised = resolveRuleset(options).id === "2024";
    character.levelOrder = advancementOrder(classes, options.levelOrder);
    const block = initializeSidekick(character, this.loader, options);
    const { raceData, subraceData } = block ? {} : speciesFor(this.loader, options, character.revised);
    if (!block) {
      this.applyRace(character, raceData, raceSource, subraceData, subraceData?.source);
      this.applyBackgrounds(character, backgrounds);
      this.applyAbilityScores(character, abilityScores);
      this.applyFeats(character, feats);
    }
    this.applyClasses(character, classes);
    if (classes.length > 1) {
      for (const cls of character.classes) {
        const levels = [];
        character.levelOrder.forEach((name, i) => { if (name === cls.className) levels.push(i + 1); });
        cls.source.characterLevel = levels[0];
        for (const { source } of cls.features) source.characterLevel = levels[source.level - 1];
      }
      character.features.sort((a,b) => (a.source.characterLevel || 0) - (b.source.characterLevel || 0));
    }
    optionPiety(character, charCreationOptions, options.piety);
    this.applyCharCreationOptions(character, charCreationOptions);

    new FeatureResolver(character, this, options.featureSelections, options.preview || options.reconsider).resolve(options, raceData, subraceData, block);

    character.gear = grantStartingGear(this, character, options);
    this.applyExtraEquipment(character, startingEquipment);

    for (const entry of character.equipment) {
      const type = entry.item.type?.split("|")[0];
      if (["LA", "MA", "HA"].includes(type)) entry.equipped = options.wearArmor !== false;
      if (type === "S") entry.equipped = options.wearShield !== false;
    }

    this.applySpellSelections(
      character,
      classes,
      selectedCantrips,
      selectedSpells,
    );

    for (const secondary of classes.slice(1)) {
      this.applySpellSelections(character, [secondary], secondary.selectedCantrips, secondary.selectedSpells);
    }
    if (options.previous) restoreBooks(character, options.previous);
    const wizard = classes.find(c => c.name === "Wizard");
    if (wizard) setWizardSpells(character, wizardPlan(character, wizard, this.resolver));
    if (classes.length > 1) {
      const casters = classes.map(c => {
        const sub = c.subclass && this.loader.getSubclass(c.name, c.subclass, c.subclassSource || c.source, c.source);
        const progression = sub?.casterProgression || this.loader.getClass(c.name, c.source)?.casterProgression;
        return { ...c, progression };
      }).filter(c => c.progression && c.progression !== "pact" && this.resolver.getMaxSpellLevel(c.progression, c.level));
      if (casters.length > 1) {
        const shared = this.resolver.getSpellSlots("full", casterLevels(casters));
        const owner = casters[0].name;
        for (const caster of casters) {
          const book = character.spellbooks[caster.name];
          if (caster.name !== owner) book.sharedSlots = owner;
          for (let n = 1; n <= 9; n++) {
            book.slots.setMax(n, book.sharedSlots ? 0 : shared[n - 1] || 0);
            book.slots.sources[n] = book.slots.getAvailable(n) ? character.classes.filter(c => casters.some(x => x.name === c.className)).map(c => c.source) : [];
          }
        }
      }
    }
    // Class spellbooks stay first for the sheet and automatic spell grants.
    const primary = classes[0]?.name;
    if (character.spellbooks[primary]) {
      character.spellbooks = { [primary]: character.spellbooks[primary], ...character.spellbooks };
    }
    character.creationTables = creationTables(character, this.loader, this.catalog);
    setTableSelections(character, character.creationTables,
      options.tableSelections === undefined ? options.previous?.tableSelections || {} : options.tableSelections,
      options.preview || options.reconsider || options.tableSelections === undefined);
    if (options.preview) {
      this.calculateDerivedStats(character);
      return character;
    }
    // Cerberus Watchdog recursive evaluation
    character.cerberusReport = Cerberus.watchCharacter(character, this.loader, character.creationTables);
    // The report is diagnostic. FeatureResolver already placed each structured
    // grant in the book belonging to its source, including on previews.
    this.calculateDerivedStats(character);

    return character;
  }

  applyRace(character, raceData, raceSource, subraceData, subraceSource) {
    if (!raceData) return;

    character.race = SourceReference.race(
      raceData.name,
      raceSource,
      raceData.entries?.[0] || null,
    );

    if (raceData.speed) {
      const speed =
        typeof raceData.speed === "object"
          ? raceData.speed.walk
          : raceData.speed;
      character.speed.baseValue = speed;
      character.speed.baseSource = character.race;
    }

    if (raceData.ability) {
      raceData.ability.forEach((ability) => {
        Object.entries(ability).forEach(([score, bonus]) => {
          if (Object.values(ABILITY_ABBREVS).includes(score) && typeof bonus === "number") {
            character.abilityScores.addModifier(
              abilityName(score),
              new TracedModifier({ value: bonus }).addSource(character.race),
            );
          }
        });
      });
    }

    if (raceData.traitTags) {
      character.features.push(...this.extractTraits(raceData, character.race));
    }

    if (raceData.entries) {
      this.extractFeaturesFromEntries(
        character,
        raceData.entries,
        character.race,
      );
    }

    if (subraceData) {
      this.applySubrace(
        character,
        subraceData,
        subraceSource || raceSource,
        raceData,
      );
    }
  }

  applySubrace(character, subraceData, subraceSource, parentRace) {
    character.subrace = SourceReference.subrace(
      subraceData.name || "Standard",
      subraceSource,
      parentRace.name,
    );

    const walk = subraceData.speed?.walk ?? subraceData.speed;
    if (typeof walk === "number") {
      character.speed.baseValue = walk;
      character.speed.baseSource = character.subrace;
    }
    if (subraceData.ability) {
      subraceData.ability.forEach((ability) => {
        Object.entries(ability).forEach(([score, bonus]) => {
          if (Object.values(ABILITY_ABBREVS).includes(score) && typeof bonus === "number") {
            character.abilityScores.addModifier(
              abilityName(score),
              new TracedModifier({ value: bonus }).addSource(character.subrace),
            );
          }
        });
      });
    }

    if (subraceData.entries) {
      this.extractFeaturesFromEntries(
        character,
        subraceData.entries,
        character.subrace,
      );
    }
  }

  applyBackgrounds(character, backgrounds) {
    backgrounds.forEach(
      ({
        name,
        source = "PHB",
        skillChoices = [],
        languageChoices = [],
        toolChoices = [],
      }) => {
        const bgData = this.loader.getBackground(name, source);
        if (!bgData) return;

        const bgRef = SourceReference.background(name, source);
        character.backgrounds.push(bgRef);
        if (!campaignEligible(character, bgData, bgRef)) return;

        if (bgData.entries) {
          this.extractFeaturesFromEntries(character, bgData.entries, bgRef);
        }
      },
    );
  }

  applyClasses(character, classSelections) {
    classSelections.forEach(
      ({
        name,
        source = "PHB",
        level = 1,
        subclass = null,
        subclassSource = null,
        variants = [],
      }) => {
        const classData = this.loader.getClass(name, source);
        if (!classData) return;

        const classLevel = new ClassLevel({
          className: name,
          classSource: source,
          level,
          subclassName: subclass,
          subclassSource: subclassSource,
        });

        if (!Array.isArray(variants) || variants.some(v => typeof v !== "string"))
          throw Object.assign(new Error("Invalid optional class features"), { status: 400 });
        const features = this.loader.getClassFeaturesUpToLevel(name, source, level);
        const subFeatures = subclass ? this.loader.getSubclassFeaturesUpToLevel(name, source, subclass, subclassSource || source, level) : [];
        const options = [...features, ...subFeatures].filter(f => f.isClassFeatureVariant && f.name !== "Deft Explorer Improvement");
        options.push(...extraSpellOption(this.loader, classData, level));
        classLevel.variants = options.map(f => f.name).filter(n => variants.includes(n));
        classLevel.variantOptions = options.map(f => ({ name: f.name, level: f.level, source: f.source,
          description: f.description || Tags.stripTags(this.formatEntries(f.entries)) }));
        this.applyClassFeatures(character, classLevel, classData, features);

        if (subclass) {
          this.applySubclassFeatures(
            character,
            classLevel,
            subFeatures,
            subclass,
            subclassSource || source,
          );
        }

        character.addClass(classLevel);
      },
    );
  }

  applyClassFeatures(character, classLevel, classData, features) {
    const { className, classSource, level } = classLevel;
    grantedFeatures(features, classLevel.variants).forEach((featureData) => {
      const featureRef = SourceReference.classFeature(
        className,
        featureData.source || classSource,
        featureData.name,
        featureData.level,
      );
      const description = this.formatEntries(featureData.entries);
      const category = categorizeFeature(
        featureData.name,
        description,
        featureRef,
        featureData,
      );

      const feature = new TracedFeature({
        name: featureData.name,
        description,
        source: featureRef,
        category,
      });

      this.catalog.set(feature, featureData);
      classLevel.addFeature(feature);
      character.features.push(feature);
    });

    const die = "d" + (character.sidekick?.faces || classData.hd?.faces || 8);
    character.hitDice[die] = (character.hitDice[die] || 0) + level;
    const starting = (character.classes.length ? classData.multiclassing?.proficienciesGained : classData.startingProficiencies) || {};
    for (const armor of starting.armor || []) character.proficiencies.addArmorProficiency(armor.proficiency || armor.full || armor, classLevel.source);
    for (const weapon of starting.weapons || []) character.proficiencies.addWeaponProficiency(weapon.full || weapon, classLevel.source);
    if (!character.classes.length && classData.proficiency) {
      classData.proficiency.forEach((prof) => {
        character.proficiencies.addSavingThrowProficiency(
          abilityName(prof),
          classLevel.source,
        );
      });
    }
  }

  applySubclassFeatures(character, classLevel, features, subclassName, subclassSource) {
    const { className } = classLevel;
    grantedFeatures(features, classLevel.variants).forEach((featureData) => {
      const featureRef = SourceReference.subclassFeature(
        className,
        subclassName,
        featureData.source || subclassSource,
        featureData.name,
        featureData.level,
      );
      const description = this.formatEntries(featureData.entries);
      const category = categorizeFeature(
        featureData.name,
        description,
        featureRef,
        featureData,
      );

      const feature = new TracedFeature({
        name: featureData.name,
        description,
        source: featureRef,
        category,
      });

      this.catalog.set(feature, featureData);
      classLevel.addFeature(feature);
      character.features.push(feature);
    });
  }

  applyFeats(character, feats) {
    feats.forEach(({ name, source = "PHB" }) => {
      const data = this.loader.getFeat(name, source);
      if (!data || data.source !== source || featLimit(character, data))
        throw Object.assign(new Error("Check the feat and source for " + name), { status: 400 });
      const featRef = SourceReference.feat(name, source);
      this.applyFeatToCharacter(character, name, featRef);
    });
  }

  applyFeatToCharacter(character, featName, sourceRef) {
    const featData = this.loader.getFeat(featName, sourceRef.category === "feat" ? sourceRef.sourceId.split("|").at(-1) : null);
    if (!featData) return;
    if (featLimit(character, featData)) return;
    const repeats = character.feats.filter(f => f.name === featData.name).length;
    if (repeats) {
      const origin = sourceRef.description || "custom";
      sourceRef.sourceId = [featData.name, origin, sourceRef.level, featData.source].join("|");
      if (character.feats.some(f => f.source.sourceId === sourceRef.sourceId))
        sourceRef.sourceId = [featData.name, origin, sourceRef.level, repeats + 1, featData.source].join("|");
    }

    const feature = new TracedFeature({
      name: featData.name,
      description: this.formatEntries(featData.entries),
      source: sourceRef,
    });

    feature.featCategory = featData.category;
    if (!campaignEligible(character, featData, sourceRef)) {
      feature.active = false;
      character.feats.push(feature);
      return;
    }
    if (featData.ability) {
      featData.ability.forEach((ability) => {
        Object.entries(ability).forEach(([score, bonus]) => {
          if (Object.values(ABILITY_ABBREVS).includes(score)) {
            const current = character.abilityScores.getTotal(abilityName(score));
            const value = Math.min(bonus, Math.max(0, (ability.max || 20) - current));
            character.abilityScores.addModifier(
              abilityName(score),
              new TracedModifier({ value }).addSource(sourceRef),
            );
          }
        });
      });
    }

    this.catalog.set(feature, featData);

    character.feats.push(feature);
    character.features.push(feature);
    return feature;
  }

  applyCharCreationOptions(character, options) {
    options.forEach(({ name, source }) => {
      const data = this.loader.getCharCreationOption(name, source);
      if (!data) return;

      const optionRef = SourceReference.charCreationOption(name, source);
      character.charCreationOptions.push(optionRef);

      recordOption(this, character, data, optionRef);
    });
  }

  applyAbilityScores(character, scores) {
    Object.entries(scores).forEach(([ability, value]) => {
      if (typeof value === "number") {
        character.abilityScores.setBase(ability, value);
      }
    });
  }

  applyExtraEquipment(character, equipment) {
    equipment.forEach(({ item, quantity = 1 }) => {
      const itemData = this.loader.getItem(item);
      if (itemData) {
        character.equipment.push(
          new Equipment({
            item: itemData,
            quantity,
            source: new SourceReference({
              category: SOURCE_CATEGORIES.SPECIAL,
              sourceName: "Starting Equipment",
              sourceId: "startingEquipment",
            }),
            equipped: true,
          }),
        );
      }
    });
  }

  calculateDerivedStats(character) {
    const totalLevel = character.getTotalLevel();
    character.recalculateDerivedStats();
    character.armorClass.baseValue = 10 + character.initiative.baseValue;
    character.maxHitPoints = character.sidekick ? sidekickHP(character) : character.classes.reduce((sum, cls, index) => sum +
      this.calculateHitPointsFromClass(character, this.loader.getClass(cls.className, cls.classSource), cls.level, index === 0), 0);
    for (const { name, source } of character.features) {
      const bonus = value => new TracedModifier({ value }).addSource(source);
      if (source.category === "feat" && name === "Alert") {
        character.initiative.add(bonus(source.sourceId.endsWith("|XPHB") ? character.calculateProficiencyBonus() : 5));
      }
      if (source.category === "feat" && ["Mobile", "Boon of Speed"].includes(name)) {
        character.speed.add(bonus(name === "Mobile" ? 10 : 30));
      }
      if (name === "Draconic Resilience" && source.category === "subclass") {
        const value = character.getClassLevel("Sorcerer");
        character.maxHitPoints += value;
        character.traitGrants.push({ key: "hp", value, source });
      }
      if (name === "Boon of Fortitude" && source.category === "feat") {
        character.maxHitPoints += 40;
        character.traitGrants.push({ key: "hp", value: 40, source });
      }
      const perLevel = name === "Tough" && source.category === "feat" ? 2 : name === "Dwarven Toughness" ? 1 : 0;
      if (perLevel) {
        character.maxHitPoints += totalLevel * perLevel;
        character.traitGrants.push({ key: "hp", value: totalLevel * perLevel, source });
      }
    }
    character.currentHitPoints = character.maxHitPoints;
    character.refreshEquipmentModifiers();
    syncResources(character, this.loader);

    // Calculate spell save DC and spell attack bonus for each spellbook
    const profBonus = character.proficiencyBonus.calculate();
    Object.values(character.spellbooks).forEach((sb) => {
      if (sb.spellcastingAbility) {
        const abilityMod = character.abilityScores.getModifier(
          sb.spellcastingAbility,
        );
        sb.spellSaveDC = 8 + profBonus + abilityMod;
        sb.spellAttackBonus = profBonus + abilityMod;
      }
    });
  }

  /**
   * Apply selected cantrips and spells to the character's spellbook.
   */
  applySpellSelections(character, classes, selectedCantrips, selectedSpells) {
    const mainClass = classes[0];
    if (!mainClass) return;

    const classData = this.loader.getClass(mainClass.name, mainClass.source);
    if (!classData) return;

    const subclassData = mainClass.subclass
      ? this.loader.getSubclass(
        mainClass.name,
        mainClass.subclass,
        mainClass.subclassSource || mainClass.source, mainClass.source,
      )
      : null;

    const casterProg =
      subclassData?.casterProgression || classData.casterProgression;
    if (!casterProg) return;

    const spellAbility = mainClass.name === "Spellcaster Sidekick"
      ? this.resolver.sidekickRole(mainClass.role).ability
      : subclassData?.spellcastingAbility || classData.spellcastingAbility;
    const className = mainClass.name;

    // Create or get spellbook for this class
    if (!character.spellbooks[className]) {
      character.spellbooks[className] = new Spellbook();
    }
    const spellbook = character.spellbooks[className];
    spellbook.spellcastingAbility = abilityName(spellAbility);

    // Set spell slots
    const slots = this.resolver.getSpellSlots(casterProg, mainClass.level || 1);
    for (let i = 0; i < slots.length; i++) {
      if (slots[i] > 0) {
        const source = SourceReference.classFeature(
          className,
          mainClass.source,
          "Spellcasting",
          1,
        );
        spellbook.slots.setMax(i + 1, slots[i], source);
      }
    }

    const core = character.revised ? "XPHB" : "PHB";
    // Add cantrips
    if (selectedCantrips && selectedCantrips.length > 0) {
      for (const cantrip of selectedCantrips) {
        const spellData = this.loader.getSpell(cantrip.name, cantrip.source || core);
        if (spellData && !spellbook.cantripsKnown.some(s => s.name === spellData.name)) {
          spellbook.cantripsKnown.push({
            name: spellData.name,
            source: spellData.source,
            level: 0,
            school: spellData.school,
          });
        }
      }
    }

    // Add spells
    if (selectedSpells && selectedSpells.length > 0) {
      const spellSource = SourceReference.classFeature(
        className,
        mainClass.source,
        "Spellcasting",
        1,
      );
      for (const spell of selectedSpells) {
        const spellData = this.loader.getSpell(spell.name, spell.source || core);
        if (spellData) {
          const spellInfo = {
            name: spellData.name,
            source: spellData.source,
            level: spellData.level,
            school: spellData.school,
          };
          spellbook.addKnown(spellInfo, spellSource);
          const acquisition = this.resolver.getAcquisitionType(classData, subclassData);
          if (acquisition !== "known" && acquisition !== "spellbook" &&
              spellbook.prepared.filter(s => !s.grant).length < this.resolver.getNumSpells(classData, subclassData,
                mainClass.level || 1, character.abilityScores.getModifier(spellbook.spellcastingAbility))) {
            spellbook.prepare(spellInfo);
          }
        }
      }
    }
  }

  applySkillProficiencies(character, proficiencies, source) {
    proficiencies.forEach((prof) => {
      if (typeof prof === "object" && !Array.isArray(prof)) {
        Object.entries(prof).forEach(([skill, value]) => {
          if (value === true) {
            character.proficiencies.addSkillProficiency(
              skill,
              "proficient",
              source,
            );
          }
        });
      } else if (typeof prof === "string") {
        character.proficiencies.addSkillProficiency(prof, "proficient", source);
      }
    });
  }

  applyLanguageProficiencies(character, proficiencies, source) {
    proficiencies.forEach((prof) => {
      if (typeof prof === "object") {
        Object.entries(prof).forEach(([lang, value]) => {
          if (value === true) {
            character.proficiencies.addLanguage(lang, source);
          }
        });
      }
    });
  }

  applyToolProficiencies(character, proficiencies, source) {
    proficiencies.forEach((prof) => {
      if (typeof prof === "object") {
        Object.entries(prof).forEach(([tool, value]) => {
          if (value === true) {
            character.proficiencies.addToolProficiency(tool, source);
          }
        });
      }
    });
  }

  extractTraits(raceData, source) {
    const traits = [];
    if (raceData.traitTags?.includes("Darkvision")) {
      traits.push(
        new TracedFeature({
          name: "Darkvision",
          description:
            "You can see in dim light within 60 feet as if it were bright light, and in darkness as if it were dim light.",
          source,
        }),
      );
    }
    if (raceData.traitTags?.includes("Keen Senses")) {
      traits.push(
        new TracedFeature({
          name: "Keen Senses",
          description: "You have proficiency in the Perception skill.",
          source,
        }),
      );
    }
    return traits;
  }

  extractFeaturesFromEntries(character, entries, source) {
    if (!entries) return;

    entries.forEach((entry) => {
      if (entry.type === "entries" && entry.name && entry.entries) {
        const description = this.formatEntries(entry.entries);
        const category = categorizeFeature(
          entry.name,
          description,
          source,
          entry,
        );

        const feature = new TracedFeature({
          name: entry.name,
          description,
          source,
          category,
        });

        this.catalog.set(feature, entry);
        character.features.push(feature);
      }
    });
  }

  calculateHitPointsFromClass(character, classData, level, primary) {
    const hitDie = classData.hd?.faces || 8;
    const conMod = character.abilityScores.getModifier("constitution");
    return classHitPoints(hitDie, level, conMod, primary);
  }

  formatEntries(entries) {
    return formatEntries(entries);
  }
}

export default CharacterBuilder;
