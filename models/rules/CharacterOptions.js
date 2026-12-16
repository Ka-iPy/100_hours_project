import { Equipment, TracedFeature } from "../Character.js";
import { TracedModifier } from "../TracedModifier.js";
import { bounded, invalid } from "./ConditionEngine.js";
import { grantSpell } from "./GrantedSpells.js";

const thresholds = {
  "Iconoclast Hero": 5, "Iconoclast Paragon": 11, "Iconoclast Archetype": 17,
};
const piety = { Augur: 3, Seer: 10, Sibyl: 25, "Divine Oracle": 50 };
const activeAt = (name, char) => (thresholds[name] ?? 0) <= char.getTotalLevel() &&
  (piety[name] ?? 0) <= (char.encounter.piety ?? 0);
const short = new Set(["Unscarred Resilience", "Oracle's Insight", "Intrusive Echoes", "Ominous Will", "Voices from Beyond"]);
const daily = new Set(["Sudden Cacophony", "Hard to Kill", "Unsettling Presence", "Companion's Protection",
  "Cloak of Stars", "Pious Protection", "Sustained Symbiosis", "Borrowed Eyes", "Dread Presence"]);

export function optionPool(char, feature, register) {
  if (feature.source.category !== "charCreationOption") return;
  const { name } = feature;
  if (short.has(name)) register(name, 1, "shortRest", feature);
  if (daily.has(name)) register(name, 1, "longRest", feature);
  if (name === "Shadow Strike") register(name, char.calculateProficiencyBonus(), "longRest", feature);
}

export function recordOption(builder, char, data, source) {
  const add = (name, entries) => {
    if (!activeAt(name, char)) return;
    const feature = new TracedFeature({ name, description: builder.formatEntries(entries), source });
    char.features.push(feature);
    builder.catalog.set(feature, data);
  };
  const visit = entries => {
    for (const entry of entries) {
      if (entry.type !== "entries" || !entry.entries) continue;
      if (entry.name) add(entry.name, entry.entries);
      else visit(entry.entries);
    }
  };
  add(data.name, data.entries.filter(e => typeof e === "string"));
  visit(data.entries);
}

export function optionPiety(char, options, score) {
  const has = name => options.some(o => o.name === name && o.source === "MOT");
  if (!has("Pious") && !has("Oracle") && !has("Iconoclast")) return;
  if (has("Iconoclast") && (has("Oracle") || has("Pious"))) invalid("Reject the Gods is incompatible with piety gifts");
  if (!has("Iconoclast")) char.encounter.piety = bounded(score ?? (has("Pious") ? 3 : 0), 0, 1000000);
}

export function applyCharacterOption(resolver, source) {
  const char = resolver.character;
  const prof = char.proficiencies;
  const level = char.getTotalLevel();
  const trait = (key, value) => char.traitGrants.push({ key, value, source });
  const spell = (name, ability, grant) => grantSpell(char, source, resolver.loader.getSpell(name, "PHB"), ability, grant);
  const chooseCaster = (label, name, grant) => resolver.choose(source, label + " ability", 1,
    ["intelligence", "wisdom", "charisma"], ability => spell(name, ability, grant));
  const equipment = item => char.equipment.push(new Equipment({ item, source, quantity: 1 }));
  switch (source.sourceId) {
    case "Anvilwrought|MOT":
      trait("resist", "poison");
      trait("conditionImmune", "disease");
      trait("immuneToMagicSleep", true);
      trait("needsAirFoodWater", false);
      break;
    case "Inscrutable|MOT":
      trait("resist", "psychic");
      trait("immuneToMindReading", true);
      break;
    case "Nyxborn|MOT":
      trait("resist", "radiant");
      trait("resist", "necrotic");
      break;
    case "Lifelong Companion|MOT": trait("aura", 5); break;
    case "Hollow One|EGW":
      trait("detectedAs", "undead");
      trait("ageless", true);
      break;
    case "Littlest Yeti|IDRotF": prof.addLanguage("yeti", source); break;
    case "Midwinter Child|IDRotF": trait("resist", "cold"); break;
    case "Orc Stone|IDRotF":
      equipment({ name: "Orc Stone", source: "IDRotF", reqAttune: true, rarity: "uncommon", charges: 3 });
      break;
    case "Doppelganger|IDRotF":
      trait("darkvision", 60);
      trait("shapechanger", true);
      spell("Detect Thoughts", "intelligence", { atWill: true, noComponents: true, slots: false });
      break;
    case "Echoing Soul|VRGR":
      resolver.proficiencies({ skillProficiencies: [{ any: 2 }], languageProficiencies: [{ any: 1 }] }, source);
      break;
    case "Spirit Medium|VRGR":
      resolver.choose(source, "Divining tool", 1, ["Spirit board", "Tarokka deck", "Planchette", "Dowsing rods", "Tea cup", "Custom divining tool"], name => {
        prof.addToolProficiency(name.toLowerCase(), source);
        equipment({ name, source: "VRGR" });
      });
      break;
    case "Symbiotic Being|VRGR": {
      const skills = ["arcana", "deception", "history", "intimidation", "insight", "investigation", "nature", "religion", "perception", "persuasion"];
      resolver.choose(source, "Entwined Existence", 1, skills, name => prof.addSkillProficiency(name, "proficient", source));
      break;
    }
    case "Gathered Whispers|VRGR": chooseCaster("Spirit Whispers", "Message", { noComponents: true }); break;
    case "Living Shadow|VRGR": chooseCaster("Grasping Shadow", "Mage Hand", { noComponents: true }); break;
    case "Second Skin|VRGR": chooseCaster("Transformation", "Alter Self", { pool: "Transformation", self: true, mode: "Change Appearance" }); break;
    case "Mist Walker|VRGR": chooseCaster("Misty Step", "Misty Step", { pool: "Mist Walker" }); break;
    case "Iconoclast|MOT": {
      for (const [pool, name] of [["Enlightened Protection", "Protection from Evil and Good"], ["Iconoclast Hero", "Dispel Magic"],
        ["Iconoclast Paragon", "Dispel Evil and Good"], ["Iconoclast Archetype", "Antimagic Field"]]) {
        if (!activeAt(pool, char)) continue;
        spell(name, "wisdom", { pool, slots: false, noMaterial: true, self: pool === "Enlightened Protection",
          castLevel: name === "Dispel Magic" ? level >= 17 ? 5 : level >= 11 ? 4 : 3 : undefined });
      }
      break;
    }
    case "Oracle|MOT":
      prof.addLanguage("celestial", source);
      for (const [pool, name] of [["Augur", "Augury"], ["Seer", "Divination"], ["Sibyl", "Commune"]]) {
        if (activeAt(pool, char)) spell(name, "wisdom", { pool, slots: false, ritual: true });
      }
      if (activeAt("Divine Oracle", char)) resolver.choose(source, "Divine Oracle", 1, ["intelligence","wisdom"], ability => {
        char.abilityScores.addModifier(ability, new TracedModifier({ value: 2 }).addSource(source));
        trait("maximum " + ability, 2);
      });
      break;
  }
}
