import { invalid } from "./ConditionEngine.js";
import { hasContents } from "./Containers.js";
import { itemMatches } from "./PrerequisiteEngine.js";
import { planItem } from "./ArtificerPlans.js";

export const armorResistances = ["acid","cold","fire","force","lightning","necrotic","poison","psychic","radiant","thunder"];
const enhancements = { "Enhanced Weapon": "bonusWeapon", "Enhanced Defense": "bonusAc", "Enhanced Arcane Focus": "bonusSpellAttack" };
const charges = {
  "Armor of Magical Strength": [6, "{@dice 1d6}"], "Mind Sharpener": [4, "{@dice 1d4}"],
  "Radiant Weapon": [4, "{@dice 1d4}"], "Repulsion Shield": [4, "{@dice 1d4}"],
};
const equivalents = {
  "bag of holding": /bag|sack|pouch|backpack/, "alchemy jug": /jug|pitcher/,
  "sending stones": /stones|pebbles/, "cap of water breathing": /cap|hat/,
  "eyes of charming": /lenses|goggles|spectacles/, "eyes of minute seeing": /lenses|goggles|spectacles/,
  "eyes of the eagle": /lenses|goggles|spectacles/,
  "winged boots": /boots/, "dimensional shackles": /shackles|manacles/,
  "arcane propulsion arm": /prosthetic|arm/, "ventilating lungs": /lungs/,
};

export function canInfuse(entry, rule) {
  if (entry.artifice || hasContents(entry) || entry.quantity !== 1 || entry.attuned || entry.runes?.length) return false;
  const item = entry.item;
  if (!item.nonmagical && item.rarity && item.rarity !== "none") return false;
  if (rule.infusion) return itemMatches(item, rule.infusion.prerequisite[0].item[0]);
  if (rule.variants.length) return rule.variants.some(v => v.base.name === item.name && v.base.source === item.source);
  const name = item.name.toLowerCase();
  const target = rule.item.name.toLowerCase();
  if (equivalents[target]) return equivalents[target].test(name);
  const object = target.split(" of ")[0].split(",")[0].split(" ").at(-1);
  return name.split(/[^a-z]+/).includes(object) || object === "gem" && item.type?.split("|")[0] === "$G";
}

export function enhanceItem(item, level) {
  const field = enhancements[item.infusion];
  return field ? { ...item, [field]: level < 10 ? "+1" : "+2" } : item;
}

export function imbue(entry, rule, level, resistance) {
  if (!canInfuse(entry, rule)) invalid("Choose a compatible single nonmagical object.");
  if (!rule.infusion) {
    const base = rule.variants.find(v => v.base.name === entry.item.name && v.base.source === entry.item.source);
    return planItem(rule, base?.id);
  }
  const { name, prerequisite, entries } = rule.infusion;
  const item = { ...entry.item, name: entry.item.name + " · " + name, source: "TCE", infusion: name,
    baseItem: entry.item.name + "|" + entry.item.source, entries, rarity: "varies", nonmagical: false,
    reqAttune: prerequisite[0].item[0].includes("requires attunement") };
  if (["Returning Weapon", "Repeating Shot", "Radiant Weapon"].includes(name)) item.bonusWeapon = "+1";
  if (name === "Repeating Shot") item.property = (item.property || []).filter(p => p.split("|")[0] !== "LD");
  if (name === "Repulsion Shield") item.bonusAc = "+1";
  if (name === "Resistant Armor") {
    if (!armorResistances.includes(resistance)) invalid("Choose the armor's damage resistance.");
    item.resist = [resistance];
  }
  if (name === "Arcane Propulsion Armor") item.modifySpeed = { bonus: { "*": 5 } };
  if (charges[name]) {
    [item.charges, item.rechargeAmount] = charges[name];
    item.recharge = "dawn";
  }
  return enhanceItem(item, level);
}
