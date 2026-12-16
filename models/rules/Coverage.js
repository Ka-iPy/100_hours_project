import { potionProfile } from "./Potions.js";
import { exchangeable } from "./Trade.js";
import { toolProfile } from "./ToolChecks.js";

// "Automated" only covers the exact catalog grant and edition tested below.
const verified = new Map([
  ["Tough|PHB", "Maximum HP increases by 2 per character level"],
  ["Tough|XPHB", "Maximum HP increases by 2 per character level"],
  ["Dwarven Toughness|XPHB", "Maximum HP increases by 1 per character level"],
]);
const supported = new Set([
  "Implements of Mercy", "Iron Mind", "Slippery Mind", "Diamond Soul", "Disciplined Survivor",
  "Thieves' Cant", "Druidic", "Vitality of the Tree", "Vitality Surge",
  "Archdruid", "Wild Resurgence", "Nature Magician", "Font of Inspiration",
  "Epic Boon", "Primal Champion", "Body and Mind", "Divine Order", "Primal Order",
  "Protector", "Thaumaturge", "Student of War", "Assassin's Tools", "Martial Training",
  "Healing Light", "Misty Wanderer", "Steps of the Fey", "Rend Mind", "Dragon Companion",
  "Restore Balance", "Arcane Shot", "Flurry of Healing and Harm", "Tamed Surge",
  "Ability Score Improvement", "Action Surge", "Adrenaline Rush", "Alert",
  "Arcane Recovery", "Bardic Inspiration", "Breath Weapon", "Channel Divinity",
  "Cleansing Touch", "Combat Superiority", "Cosmic Omen", "Defense",
  "Divine Intervention", "Divine Sense", "Eldritch Invocations", "Eldritch Master",
  "Expertise", "Faithful Steed", "Fast Movement", "Favored Enemy",
  "Fighting Style", "Flash of Genius", "Font of Magic", "Giant Ancestry",
  "Glorious Defense", "Healing Hands", "Indomitable", "Infuse Item",
  "Jack of All Trades", "Ki", "Lay on Hands", "Lucky",
  "Magical Cunning", "Medium Armor Master", "Metamagic", "Monk's Focus",
  "Moonlight Step", "Mystic Arcanum", "Nature's Veil", "Pact Magic",
  "Paladin's Smite", "Perfect Focus", "Persistent Rage", "Portent",
  "Psionic Power", "Relentless Endurance", "Resourceful", "Roving",
  "Second Wind", "Sorcerous Restoration", "Spell-Storing Item", "Spellcasting",
  "Star Map", "Stroke of Luck", "Superior Inspiration", "Tireless",
  "Tough", "Unarmored Defense", "Unarmored Movement", "Uncanny Metabolism",
  "War Priest", "Warding Flare", "Warrior of the Gods", "Weapon Mastery",
]);
const conditional = new Set([
  "Guidance", "Resistance", "Enhance Ability", "Protection from Energy", "Heroism",
  "Aura of Alacrity", "Leading Evasion", "Shield Master",
  "Empowered Evocation", "Expert Divination", "Potent Spellcasting",
  "Arcane Ward", "Projected Ward", "Spell Resistance", "Uncanny Dodge", "Slow Fall", "Deflect Attacks",
  "Deflect Energy", "Relentless Rage", "Undying Sentinel", "Survivor", "Heroic Rally", "Self-Restoration",
  "Restoring Touch", "Precise Hunter", "Relentless Hunter", "Psychic Defenses", "Otherworldly Glamour",
  "Elegant Courtier", "Dark One's Blessing", "Wholeness of Body", "Tool Expertise", "Stone's Endurance",
  "Beast Spells", "Mindless Rage", "Wrath of the Sea", "Primal Knowledge",
  "Disciple of Life", "Supreme Healing", "Blessed Healer",
  "Extra Attack", "Two Extra Attacks", "Three Extra Attacks", "Extra Attack (2)", "Extra Attack (3)",
  "Trance of Order", "Superior Defense", "Giant's Might", "Psychic Veil", "Dragon Wings",
  "Thought Shield", "Inured to Undeath", "Aura of Warding", "Corona of Light", "Polymorph",
  "Armor of Shadows", "Assassinate", "Aura of Courage", "Aura of Protection",
  "Bless", "Brave", "Celestial Revelation", "Circle Forms",
  "Danger Sense", "Draconic Flight", "Draconic Resilience", "Dread Ambusher",
  "Dwarven Resilience", "Eldritch Mind", "Evasion", "Feral Instinct",
  "Feral Senses", "Fey Ancestry", "Frenzy", "Gift of the Depths",
  "Gnome Cunning", "Gnomish Cunning", "Haste", "Hunter's Mark",
  "Improved Critical", "Indomitable Might", "Innate Sorcery", "Large Form",
  "Longstrider", "Luck", "Mage Armor", "Magic Resistance",
  "Rage", "Rakish Audacity", "Reckless Attack", "Reliable Talent",
  "Remarkable Athlete", "Shield of Faith", "Sneak Attack", "Stonecunning",
  "Sunlight Sensitivity", "Superior Critical", "Tactical Wit", "War Caster",
  "Wild Shape", "Witch Sight",
]);
const fields = [
  "additionalSpells", "bonusAbilityCheck", "bonusAc", "bonusProficiencyBonus",
  "bonusSavingThrow", "bonusSpellAttack", "bonusSpellSaveDc", "charges",
  "conditionImmune", "immune", "languageProficiencies", "modifySpeed",
  "resist", "skillProficiencies", "toolProficiencies", "vulnerable",
];
export function coverage(entity, collection = "features") {
  const name = entity.name;
  if (collection === "magicVariants" && entity.requires) return ["partial", "Compatible base items and inherited properties"];
  if (collection === "skills" || collection === "languages") return ["descriptive", "Reference entry"];
  const book = typeof entity.source === "string" ? entity.source : entity.source?.sourceId?.split("|").at(-1);
  const exact = verified.get(name + "|" + book);
  if (exact && ["feats", "races", "features"].includes(collection)) return ["automated", exact];
  if (entity.consumes || entity.effects?.some(e => e.type === "consume")) return ["partial", "Feature cost can be spent from its resource pool"];
  if (collection === "spells" && entity.duration && !conditional.has(name))
    return ["partial", "Casting, payment, duration and concentration tracked. Check target effects"];
  if (collection === "items" || collection === "classes" || collection === "subclasses") {
    if (collection === "items" && exchangeable(entity)) return ["partial", "Purchase and exchange at catalog value"];
    if (collection === "items" && toolProfile(entity)) return ["partial", "Listed tool checks with difficulty and proficiency"];
    if (collection === "items" && potionProfile(entity)) return ["partial", "Consume one dose to roll healing or apply a timed benefit"];
    if (collection === "items" && entity.packContents?.length) return ["partial", "Unpack into inventory with source tracking"];
    if (entity.charges || entity.casterProgression || entity.modifySpeed || entity.ability || entity.reqAttuneTags || fields.some(k => entity[k]))
      return ["partial", "Check structured grants, restrictions and remaining text"];
    return ["unsupported", "No verified automatic handler"];
  }
  if (["races","subraces"].includes(collection) && (entity.speed || entity.creatureTypes || entity.size || entity.darkvision))
    return ["partial", "Movement or species traits tracked"];
  if (entity.selectable || entity.entries?.some(e => e.type === "options")) return ["choice", "Check selected options and any remaining picks"];
  if (name === "Second-Story Work" && book === "XPHB") return ["partial", "Climb speed matches walking speed"];
  if (conditional.has(name)) return ["situational", "Check the encounter and any remaining text"];
  if (supported.has(name) || entity.ability || fields.some(k => entity[k]) || entity.selectedOption || name.startsWith("Mystic Arcanum"))
    return ["partial", "Some grants, counters or choices are tracked"];
  return ["unsupported", "No verified automatic handler"];
}

export const collections = ["classes","subclasses","classFeatures","subclassFeatures","races","subraces",
    "backgrounds","feats","optionalFeatures","charoptions","items","itemGroups","itemEntries","magicVariants","spells","skills","languages"];

export function* catalog(loader) {
  for (const collection of collections) {
    function* walk(entity, path, source) {
      if (!entity || typeof entity !== "object") return;
      if (Array.isArray(entity)) {
        for (const [i, child] of entity.entries()) yield* walk(child, path + "/" + i, source);
        return;
      }
      if (!entity.name && collection === "subraces" && !path.includes("/")) {
        yield { collection, path, name: "Standard " + entity.raceName, status: "partial", reason: "Default ancestry package" };
      }
      if (entity.name) {
        const [status, reason] = coverage(entity.source ? entity : { ...entity, source }, collection);
        yield { collection, path, name: entity.name, status, reason };
      }
      for (const key of ["entries","items","entry"]) if (entity[key]) yield* walk(entity[key], path + "/" + key, source);
    }
    for (const [i, entity] of (loader[collection] || []).entries()) {
      for (const row of walk(entity, String(i), entity.source)) yield { ...row, source: entity.source, parent: entity.name, level: entity.level, owner: entity.className };
    }
  }
}
