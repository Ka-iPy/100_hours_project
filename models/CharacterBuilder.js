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
import {
  isFeatureSelectable,
  extractAvailableOptions,
} from "../utils/featureSelectability.js";
import {
  categorizeFeature,
} from "../utils/featureCategory.js";
import SpellListResolver from "./SpellListResolver.js";
import { Cerberus } from "./Cerberus.js";

const abilityName = (key) => Object.keys(ABILITY_ABBREVS).find((name) => ABILITY_ABBREVS[name] === key) || key;

export class CharacterBuilder {
  constructor(loader) {
    this.loader = loader;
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
      selectedCantrips = [],
      selectedSpells = [],
      equipmentChoices = [],
    } = options;

    const character = new Character();
    character.name = name;
    character.player = player;
    character.playerID = playerID;
    character.alignment = alignment;

    const raceData = this.loader.getRace(race, raceSource);
    const subraceData = subrace
      ? this.loader.getSubrace(subrace, subraceSource || raceSource, race, raceSource)
      : null;

    this.applyRace(character, raceData, raceSource, subraceData, subraceSource);
    this.applyBackgrounds(character, backgrounds);
    this.applyAbilityScores(character, abilityScores);
    this.applyFeats(character, feats);
    this.applyClasses(character, classes);
    this.applyCharCreationOptions(character, charCreationOptions);

    this.applyStartingEquipment(
      character,
      startingEquipment,
      raceData,
      classes,
      equipmentChoices,
    );

    this.applySpellSelections(
      character,
      classes,
      selectedCantrips,
      selectedSpells,
    );

    // Cerberus Watchdog recursive evaluation
    character.cerberusReport = Cerberus.watchCharacter(character, this.loader);
    this.applyCerberusAutoGrantedSpells(character);
    this.calculateDerivedStats(character);

    return character;
  }

  applyCerberusAutoGrantedSpells(character) {
    if (!character.cerberusReport?.aggregatedAutoGrants?.spells) return;
    const grantedSpells = character.cerberusReport.aggregatedAutoGrants.spells;
    if (!grantedSpells.some((spell) => !spell.expanded)) return;

    const sbKeys = Object.keys(character.spellbooks);
    let targetSB = sbKeys.length > 0 ? character.spellbooks[sbKeys[0]] : null;

    if (!targetSB) {
      targetSB = new Spellbook();
      targetSB.spellcastingAbility = "int";
      character.spellbooks["Innate & Granted"] = targetSB;
    }

    grantedSpells.forEach((sp) => {
      if (sp.expanded) return;
      const spellData = this.loader.getSpell(sp.name, sp.source);
      const spellInfo = {
        name: spellData ? spellData.name : sp.name,
        source: spellData ? spellData.source : (sp.source || "PHB"),
        level: spellData ? (spellData.level || 0) : (sp.level || 0),
        school: spellData ? spellData.school : (sp.school || ""),
        expanded: sp.expanded || false,
      };

      const sourceRef = new SourceReference({
        category: SOURCE_CATEGORIES.SPECIAL,
        sourceName: sp.source || "Granted Spell",
        sourceId: "cerberusAutoGrant",
      });

      if (spellInfo.level === 0) {
        if (!targetSB.cantripsKnown.some((c) => c.name.toLowerCase() === spellInfo.name.toLowerCase())) {
          targetSB.cantripsKnown.push(spellInfo);
        }
      } else {
        if (!targetSB.known.some((s) => s.name.toLowerCase() === spellInfo.name.toLowerCase())) {
          targetSB.addKnown(spellInfo, sourceRef);
          targetSB.prepare(spellInfo);
        }
      }
    });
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
    }

    if (raceData.ability) {
      raceData.ability.forEach((ability) => {
        Object.entries(ability).forEach(([score, bonus]) => {
          if (score !== "choose") {
            character.abilityScores.addModifier(
              abilityName(score),
              new TracedModifier({ value: bonus }).addSource(character.race),
            );
          }
        });
      });
    }

    this.applySkillProficiencies(character, raceData.skillProficiencies || [], character.race);
    this.applyLanguageProficiencies(character, raceData.languageProficiencies || [], character.race);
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

    if (typeof subraceData.speed === "number") character.speed.baseValue = subraceData.speed;
    this.applySkillProficiencies(character, subraceData.skillProficiencies || [], character.subrace);
    this.applyLanguageProficiencies(character, subraceData.languageProficiencies || [], character.subrace);
    if (subraceData.ability) {
      subraceData.ability.forEach((ability) => {
        Object.entries(ability).forEach(([score, bonus]) => {
          if (score !== "choose") {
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

        if (bgData.skillProficiencies) {
          this.applySkillProficiencies(
            character,
            bgData.skillProficiencies,
            bgRef,
          );
        }

        if (bgData.languageProficiencies) {
          this.applyLanguageProficiencies(
            character,
            bgData.languageProficiencies,
            bgRef,
          );
        }

        if (bgData.toolProficiencies) {
          this.applyToolProficiencies(
            character,
            bgData.toolProficiencies,
            bgRef,
          );
        }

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
        asiSelections = {},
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

        this.applyClassFeatures(character, classLevel, classData);

        if (subclass) {
          this.applySubclassFeatures(
            character,
            classLevel,
            classData,
            subclass,
            subclassSource || source,
          );
        }

        this.applyAsiSelections(
          character,
          classLevel,
          classData,
          level,
          asiSelections,
        );

        character.addClass(classLevel);
      },
    );
  }

  applyClassFeatures(character, classLevel, classData) {
    const { className, classSource, level } = classLevel;

    const features = this.loader.getClassFeaturesUpToLevel(
      className,
      classSource,
      level,
    );
    features.forEach((featureData) => {
      const featureRef = SourceReference.classFeature(
        className,
        classSource,
        featureData.name,
        featureData.level,
      );
      const description = this.formatEntries(featureData.entries);
      const selectable = isFeatureSelectable(featureData.name, description);
      const availableOptions = selectable
        ? extractAvailableOptions(description)
        : null;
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
        selectable,
        availableOptions,
        category,
      });

      this.processFeatureEffects(character, feature, featureData);

      if (selectable) {
        character.addPendingSelection({
          id: `${className}|${classSource}|${featureData.name}|${featureData.level}`,
          featureName: featureData.name,
          source: featureRef,
          description,
          availableOptions,
          effects: [],
        });
      }

      classLevel.addFeature(feature);
      character.features.push(feature);
    });

    const die = "d" + (classData.hd?.faces || 8);
    character.hitDice[die] = (character.hitDice[die] || 0) + level;
    const starting = classData.startingProficiencies || {};
    for (const armor of starting.armor || []) character.proficiencies.addArmorProficiency(armor.full || armor, classLevel.source);
    for (const weapon of starting.weapons || []) character.proficiencies.addWeaponProficiency(weapon.full || weapon, classLevel.source);
    const hp = this.calculateHitPointsFromClass(character, classData, level);
    character.maxHitPoints += hp;
    character.currentHitPoints = character.maxHitPoints;

    if (!character.classes.length && classData.proficiency) {
      classData.proficiency.forEach((prof) => {
        character.proficiencies.addSavingThrowProficiency(
          abilityName(prof),
          classLevel.source,
        );
      });
    }
  }

  applySubclassFeatures(
    character,
    classLevel,
    classData,
    subclassName,
    subclassSource,
  ) {
    const { className, classSource, level } = classLevel;

    const features = this.loader.getSubclassFeaturesUpToLevel(
      className,
      classSource,
      subclassName,
      subclassSource,
      level,
    );
    features.forEach((featureData) => {
      const featureRef = SourceReference.subclassFeature(
        className,
        subclassName,
        subclassSource,
        featureData.name,
        featureData.level,
      );
      const description = this.formatEntries(featureData.entries);
      const selectable = isFeatureSelectable(featureData.name, description);
      const availableOptions = selectable
        ? extractAvailableOptions(description)
        : null;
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
        selectable,
        availableOptions,
        category,
      });

      this.processFeatureEffects(character, feature, featureData);

      if (selectable) {
        character.addPendingSelection({
          id: `${className}|${subclassName}|${subclassSource}|${featureData.name}|${featureData.level}`,
          featureName: featureData.name,
          source: featureRef,
          description,
          availableOptions,
          effects: [],
        });
      }

      classLevel.addFeature(feature);
      character.features.push(feature);
    });
  }

  applyAsiSelections(character, classLevel, classData, totalLevel, selections) {
    if (!selections || !Array.isArray(selections)) return;

    const asiLevels =
      classData.asiLevels || this.getDefaultAsiLevels(classData);

    selections.forEach((selection) => {
      const { level, increases, feats: selectedFeats } = selection;
      if (!asiLevels.includes(level) || level > totalLevel) return;

      const asisRef = SourceReference.asi(classData.name, level);

      if (increases && Array.isArray(increases)) {
        increases.forEach(({ ability, amount = 2 }) => {
          character.abilityScores.addModifier(
            ability,
            new TracedModifier({ value: amount }).addSource(asisRef),
          );
        });
      }

      if (selectedFeats && Array.isArray(selectedFeats)) {
        selectedFeats.forEach((featName) => {
          this.applyFeatToCharacter(character, featName, asisRef);
        });
      }
    });
  }

  getDefaultAsiLevels(classData) {
    return [4, 8, 12, 16, 19];
  }

  applyFeats(character, feats) {
    feats.forEach(({ name, source = "PHB" }) => {
      const featRef = SourceReference.feat(name, source);
      this.applyFeatToCharacter(character, name, featRef);
    });
  }

  applyFeatToCharacter(character, featName, sourceRef) {
    const featData = this.loader.getFeat(featName, sourceRef.category === "feat" ? sourceRef.sourceId.split("|").at(-1) : null);
    if (!featData) return;

    const feature = new TracedFeature({
      name: featData.name,
      description: this.formatEntries(featData.entries),
      source: sourceRef,
    });

    if (featData.ability) {
      featData.ability.forEach((ability) => {
        Object.entries(ability).forEach(([score, bonus]) => {
          if (score !== "choose") {
            character.abilityScores.addModifier(
              abilityName(score),
              new TracedModifier({ value: bonus }).addSource(sourceRef),
            );
          }
        });
      });
    }

    this.processFeatureEffects(character, feature, featData);

    character.feats.push(feature);
    character.features.push(feature);
  }

  applyCharCreationOptions(character, options) {
    options.forEach(({ name, source }) => {
      const data = this.loader.getCharCreationOption(name, source);
      if (!data) return;

      const optionRef = SourceReference.charCreationOption(name, source);
      character.charCreationOptions.push(optionRef);

      if (data.entries) {
        this.extractFeaturesFromEntries(character, data.entries, optionRef);
      }
    });
  }

  applyAbilityScores(character, scores) {
    Object.entries(scores).forEach(([ability, value]) => {
      if (typeof value === "number") {
        character.abilityScores.setBase(ability, value);
      }
    });
  }

  applyStartingEquipment(character, equipment, raceData, classes, equipmentChoices = []) {
    const mainClass = classes[0];
    const classData = mainClass
      ? this.loader.getClass(mainClass.name, mainClass.source)
      : null;

    if (classData?.startingEquipment) {
      this.applyEquipmentChoices(character, equipmentChoices, classes);
    }

    character.backgrounds.forEach((bg) => {
      const bgData = this.loader.getBackground(
        bg.sourceName,
        bg.sourceId.split("|")[1],
      );
      if (bgData?.startingEquipment) {
        this.applyBackgroundStartingEquipment(
          character,
          bgData.startingEquipment,
        );
      }
    });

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

  applyBackgroundStartingEquipment(character, groups) {
    for (const group of groups) {
      this.addGear(character, group._ || Object.values(group)[0] || [], "Background Equipment");
    }
  }

  addGear(character, items, sourceName) {
    const source = new SourceReference({ category: SOURCE_CATEGORIES.SPECIAL, sourceName, sourceId: sourceName });
    for (const entry of items) {
      const [name, book] = (typeof entry === "string" ? entry : entry.item || "").split("|");
      const item = name ? this.loader.getItem(name, book) || { name } : null;
      const label = entry.special || entry.equipmentType;
      if (item || label) character.equipment.push(new Equipment({
        item: item || { name: label }, quantity: entry.quantity || 1, source, equipped: true,
      }));
      const coins = entry.value || entry.containsValue || 0;
      character.currency.gp += Math.floor(coins / 100);
      character.currency.cp += coins % 100;
    }
  }

  calculateDerivedStats(character) {
    const totalLevel = character.getTotalLevel();
    character.proficiencyBonus.baseValue = Math.floor((totalLevel - 1) / 4) + 2;

    character.initiative.baseValue =
      character.abilityScores.getModifier("dexterity");

    character.armorClass.baseValue = 10 + character.initiative.baseValue;
    if (character.feats.some((f) => f.name === "Tough")) {
      character.maxHitPoints += totalLevel * 2;
      character.currentHitPoints = character.maxHitPoints;
    }

    if (character.currentHitPoints === 0) {
      character.currentHitPoints = character.maxHitPoints;
    }

    character.passivePerception =
      10 + character.abilityScores.getModifier("wisdom");
    if (character.proficiencies.skills["perception"]?.proficient) {
      character.passivePerception += character.proficiencyBonus.calculate();
    }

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
        mainClass.subclassSource || mainClass.source,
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

    // Add cantrips
    if (selectedCantrips && selectedCantrips.length > 0) {
      for (const cantrip of selectedCantrips) {
        const spellData = this.loader.getSpell(cantrip.name, cantrip.source);
        if (spellData) {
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
        const spellData = this.loader.getSpell(spell.name, spell.source);
        if (spellData) {
          const spellInfo = {
            name: spellData.name,
            source: spellData.source,
            level: spellData.level,
            school: spellData.school,
          };
          spellbook.addKnown(spellInfo, spellSource);
          // For prepared casters, initially prepare all known spells
          if (this.resolver.getAcquisitionType(classData, subclassData) !== "known" &&
              spellbook.prepared.length < this.resolver.getNumSpells(classData, subclassData,
                mainClass.level || 1, character.abilityScores.getModifier(spellbook.spellcastingAbility))) {
            spellbook.prepare(spellInfo);
          }
        }
      }
    }
  }

  /**
   * Apply equipment choices from the character creation form.
   * equipmentChoices is an array of { groupIndex, choiceKey } objects
   * where choiceKey is 'a', 'b', etc. from the defaultData.
   */
  applyEquipmentChoices(character, equipmentChoices, classes) {

    const mainClass = classes[0];
    if (!mainClass) return;

    const classData = this.loader.getClass(mainClass.name, mainClass.source);
    if (!classData?.startingEquipment?.defaultData) return;

    const defaultData = classData.startingEquipment.defaultData;
    for (const [index, group] of defaultData.entries()) {
      const choice = equipmentChoices.find((row) => row.groupIndex === index);
      const items = group[choice?.choiceKey] || Object.values(group)[0];
      if (Array.isArray(items)) this.addGear(character, items, "Starting Equipment");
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
          } else if (lang === "anyStandard" && typeof value === "number") {
            for (let i = 0; i < value; i++) {
              character.proficiencies.addLanguage(`any${i}`, source);
            }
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
        const selectable = isFeatureSelectable(entry.name, description);
        const availableOptions = selectable
          ? extractAvailableOptions(description)
          : null;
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
          selectable,
          availableOptions,
          category,
        });

        if (selectable) {
          character.addPendingSelection({
            id: `${source.sourceId}|${entry.name}`,
            featureName: entry.name,
            source,
            description,
            availableOptions,
            effects: [],
          });
        }

        character.features.push(feature);
      }
    });
  }

  processFeatureEffects(character, feature, featureData) {
    if (featureData.entries) {
      const desc = this.formatEntries(featureData.entries);

      if (desc.toLowerCase().includes("darkvision")) {
        const match = desc.match(/(\d+)\s*feet?/);
        if (match) {
          feature.addEffect({
            type: "sense",
            target: "darkvision",
            value: parseInt(match[1]),
          });
        }
      }
    }
  }

  calculateHitPointsFromClass(character, classData, level) {
    const hitDie = classData.hd?.faces || 8;
    const conMod = character.abilityScores.getModifier("constitution");
    const averageRoll = Math.floor(hitDie / 2) + 1;

    // Level 1: max hit die + CON mod. Subsequent levels: average + CON mod.
    let total = (character.classes.length ? averageRoll : hitDie) + conMod;
    for (let i = 1; i < level; i++) {
      total += Math.max(1, averageRoll + conMod);
    }
    return Math.max(total, level);
  }

  formatEntries(entries) {
    if (!entries) return "";
    if (typeof entries === "string") return entries;
    if (Array.isArray(entries)) {
      return entries.map((e) => this.formatEntry(e)).join("\n");
    }
    return String(entries);
  }

  formatEntry(entry) {
    if (typeof entry === "string") return entry;
    if (entry.type === "list") {
      return (
        entry.items
          ?.map((item) => {
            if (typeof item === "string") return `- ${item}`;
            if (item.entry) return `- ${item.entry}`;
            return "";
          })
          .join("\n") || ""
      );
    }
    if (entry.entries) {
      return this.formatEntries(entry.entries);
    }
    if (entry.name && entry.entry) {
      return `**${entry.name}**: ${entry.entry}`;
    }
    return String(entry);
  }
}

export default CharacterBuilder;
