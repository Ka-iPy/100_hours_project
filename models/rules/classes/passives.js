import { damageTypes } from "../ConditionEngine.js";

const sourceOf = (s, name) => s.feature(name)?.source?.sourceId || "";
const from = (s, name, book) => sourceOf(s, name).endsWith("|" + book);

export function addPassives(char, s, feature) {
  const pb = char.calculateProficiencyBonus();
  const mod = key => char.abilityScores.getModifier(key);
  const save = s.roll === "save";
  const check = s.roll === "check";
  const init = s.roll === "initiative";
  const death = save && s.check === "death";

  if (char.getClassLevel("Warrior Sidekick")) {
    if (char.sidekick?.martialRole === "Attacker" || s.feature("Martial Role")?.selectedOption?.[0] === "Attacker")
      feature("Martial Role", "attack", 2, s.roll === "attack", "Only on attack rolls");
    feature("Battle Readiness", "advantage", "Initiative", init, "Only on initiative");
    feature("Improved Defense", "armorClass", 1);
  }
  if (from(s, "Observant", "PHB")) {
    feature("Observant", "passivePerception", 5);
    feature("Observant", "passiveInvestigation", 5);
  }
  const delver = from(s, "Dungeon Delver", "PHB");
  if (delver) {
    feature("Dungeon Delver", "advantage", "secret doors",
      check && ["perception", "investigation"].includes(s.skill) && !!s.secretDoor, "Only to detect secret doors");
    feature("Dungeon Delver", "advantage", "trap saves", save && !!s.trap, "Only saves against traps");
    feature("Dungeon Delver", "resist", s.damage, !!s.trap, "Only damage from traps");
  }
  if (from(s, "Dual Wielder", "PHB")) {
    const hands = s.items.filter(e => e.item.type?.split("|")[0] === "M" && e.wielded).length;
    feature("Dual Wielder", "armorClass", 1, hands === 2, "Requires a melee weapon in each hand");
  }
  if (from(s, "Purity of Body", "PHB")) {
    feature("Purity of Body", "immune", "poison");
    feature("Purity of Body", "conditionImmune", "poisoned");
    feature("Purity of Body", "conditionImmune", "disease");
  }
  if (from(s, "Blindsense", "PHB")) feature("Blindsense", "awareness", 10, !s.has("deafened"), "Requires hearing");
  if (from(s, "Skulker", "XPHB")) feature("Skulker", "blindsight", 10);
  if (from(s, "Durable", "XPHB")) feature("Durable", "advantage", "Death saves", death, "Only on death saving throws");
  if (from(s, "Boon of Truesight", "XPHB")) feature("Boon of Truesight", "truesight", 60);
  if (from(s, "Boon of the Night Spirit", "XPHB")) {
    const dim = s.light === "dim" || s.light === "darkness";
    for (const type of damageTypes.filter(t => !["psychic", "radiant"].includes(t)))
      feature("Boon of the Night Spirit", "resist", type, dim, "Requires dim light or darkness");
  }
  if (from(s, "Aura of the Sentinel", "TCE")) feature("Aura of the Sentinel", "initiative", pb, !s.incapable, "Incapacitated");
  if (from(s, "Ambush Master", "XGE")) feature("Ambush Master", "advantage", "initiative", init, "Only on initiative");
  if (from(s, "Temporal Awareness", "EGW")) feature("Temporal Awareness", "initiative", mod("intelligence"));
}
