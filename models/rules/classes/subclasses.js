// Records for grants whose pools are not represented by a class table.
const daily = new Set(["Undying Sentinel","Elder Champion","Holy Nimbus","Avenging Angel","Spell Thief",
  "Hurl Through Hell","Visions of the Past","Natural Recovery","Wholeness of Body","Tides of Chaos",
  "Searing Vengeance","Gift of the Depths","Gift of the Protectors","Rend Mind","Psychic Veil",
  "Arcane Abeyance","Unbreakable Majesty","Mantle of Majesty"]);
const perRest = new Set(["The Third Eye","Illusory Self","Clairvoyant Combatant","Fey Presence","Misty Escape",
  "Dark Delirium","Entropic Ward","Benign Transposition"]);
const revisedDaily = new Set(["Intimidating Presence","Dragon Wings","Dragon Companion","Fey Reinforcements",
  "Beguiling Defenses","Tamed Surge","Phantasmal Creatures","Contact Patron",
  "Telekinetic Movement","Psi-Powered Leap","Bulwark of Force"]);
const revisedWisdom = new Set(["Corona of Light","Flurry of Healing and Harm","Wholeness of Body","Misty Wanderer"]);
const revisedCharisma = new Set(["Restore Balance","Steps of the Fey","Dark One's Own Luck"]);

export function subclassPool(char, f, register) {
  const { name, source } = f;
  const revised = source.sourceId?.endsWith("|XPHB");
  const ability = key => Math.max(1, char.abilityScores.getModifier(key));
  const dailyUses = (amount, detail = "") => register(name, amount, "longRest", f, 0, detail);
  if (name === "Healing Light") dailyUses(1 + char.getClassLevel("Warlock"), "d6");
  else if (name === "Wrath of the Storm") dailyUses(ability("wisdom"));
  else if (name === "Chronal Shift") dailyUses(2);
  else if (name === "Unleash Incarnation") dailyUses(ability("constitution"));
  else if (name === "Giant's Might") dailyUses(char.calculateProficiencyBonus());
  else if (revised && revisedWisdom.has(name)) dailyUses(ability("wisdom"));
  else if (revised && revisedCharisma.has(name)) dailyUses(ability("charisma"));
  else if (!revised && name === "Dark One's Own Luck" || perRest.has(name)) register(name, 1, "shortRest", f);
  else if (daily.has(name) || revised && revisedDaily.has(name)) dailyUses(1);
}

export function celestialResilience(char) {
  if (!char.getFeature("Celestial Resilience")) return;
  const amount = char.getClassLevel("Warlock") + char.abilityScores.getModifier("charisma");
  char.tempHitPoints = Math.max(char.tempHitPoints, amount);
}
