import { hitPointLimit } from "./HitPoints.js";
import { isPotion } from "./Potions.js";
import { rulesFor } from "./RulesetResolver.js";

export const SKILL_ABILITIES = {
  acrobatics: "dexterity",
  "animal handling": "wisdom",
  arcana: "intelligence",
  athletics: "strength",
  deception: "charisma",
  history: "intelligence",
  insight: "wisdom",
  intimidation: "charisma",
  investigation: "intelligence",
  medicine: "wisdom",
  nature: "intelligence",
  perception: "wisdom",
  performance: "charisma",
  persuasion: "charisma",
  religion: "intelligence",
  "sleight of hand": "dexterity",
  stealth: "dexterity",
  survival: "wisdom",
};

export const conditions = ["blinded", "charmed", "deafened", "frightened", "grappled", "incapacitated",
  "invisible", "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"];
export const damageTypes = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic",
  "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];

export function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}

export function bounded(value, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) invalid("Expected a whole number from " + min + " to " + max);
  return value;
}

export function initialState() {
  return {
    secretDoor: false, trap: false, fastTravel: false,
    influencingYeti: false, aboutDeity: false, aboutSpirits: false, watchersVisible: false, scrying: false,
    silenced: false, handsBound: false, spellSource: false, primalKnowledge: false, targetHasNotActed: false, athletics: false, magical: false, unseen: false, touchingStone: false, eligibleAttack: false, markedTarget: false, light: "bright", underwater: false, distance: 5, target: "other", damage: "fire",
    sense: "none", skill: "none", check: "strength", roll: "check", against: "none", sunlight: false, sight: false, sourceVisible: true, melee: false, spellAttack: false, proficient: false, adjacentAlly: false, advantage: false,
    disadvantage: false, effects: [], round: 1, turn: 1, notes: [], overrides: [],
  };
}

export function changeContext(char, fields) {
  const enums = {
    light: ["bright", "dim", "darkness"], target: ["other", "undead", "fiend", "humanoid", "beast", "dragon", "fey", "construct"],
    sense: ["none","hearing","sight","smell"], skill: ["none", ...Object.keys(SKILL_ABILITIES)], damage: damageTypes, against: ["none", ...conditions], check: Object.keys(char.abilityScores.scores), roll: ["check", "save", "attack", "initiative"],
  };
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) invalid("Invalid encounter context");
  for (const [key, value] of Object.entries(fields)) {
    if (key === "conditions") {
      if (!Array.isArray(value) || !value.every(c => conditions.includes(c))) invalid("Unknown condition");
      char.conditions = [...new Set(value)];
    } else if (key === "exhaustion") char.exhaustion = bounded(value, 0, 6);
    else if (key === "distance") char.encounter.distance = bounded(value, 0, 10000);
    else if (Object.hasOwn(enums, key) && enums[key].includes(value)) char.encounter[key] = value;
    else if (["secretDoor", "trap", "fastTravel", "influencingYeti", "aboutDeity", "aboutSpirits", "watchersVisible", "scrying", "silenced", "handsBound", "spellSource", "primalKnowledge", "targetHasNotActed", "athletics", "magical", "unseen", "eligibleAttack", "touchingStone", "markedTarget", "underwater", "sunlight", "sight", "sourceVisible", "melee", "spellAttack", "proficient", "adjacentAlly", "advantage", "disadvantage"].includes(key) &&
      typeof value === "boolean") char.encounter[key] = value;
    else invalid("Invalid encounter field " + key);
  }
}

export function weaponLight(entries) {
  return entries.some(e => e.lit && e.equipped && e.wielded && e.attuned && e.quantity && !e.item.nonmagical &&
    (e.item.infusion === "Radiant Weapon" || e.item.variant === "Dazzling Weapon" && e.item.source === "EFA"));
}

export function situation(char) {
  const shape = char.encounter.effects.find(e => e.form);
  const form = shape?.form;
  const polymorphed = shape?.key === "Polymorph";
  const items = char.equipment.filter(e => (!form || e.wornInForm && !polymorphed) && !isPotion(e.item) && e.equipped && e.quantity > 0);
  const armor = items.find(e => ["LA", "MA", "HA"].includes(e.item.type?.split("|")[0]) && e.item.ac)?.item;
  const shield = items.find(e => e.item.type?.split("|")[0] === "S")?.item;
  const kind = armor?.type.split("|")[0];
  const immunities = new Set((polymorphed ? [] : char.traitGrants)
    .filter(t => t.key === "conditionImmune" && !(form && char.revised && ["race","subrace"].includes(t.source.category))).map(t => t.value));
  for (const value of form?.conditionImmune || []) immunities.add(value);
  for (const entry of items) if (!entry.item.reqAttune || entry.attuned) {
    for (const value of [entry.item.conditionImmune].flat()) if (typeof value === "string") immunities.add(value);
  }
  if (char.encounter.effects.some(e => e.key === "Heroism")) immunities.add("frightened");
  if (char.encounter.effects.some(e => e.key === "Borrowed Eyes")) immunities.add("blinded");
  const has = condition => !immunities.has(condition) && (char.conditions.includes(condition) ||
    char.encounter.effects.some(e => e.conditions?.includes(condition)));
  const incapable = char.currentHitPoints <= 0 && !char.encounter.life?.beyond || ["incapacitated", "stunned", "paralyzed", "petrified", "unconscious"].some(has);
  const exhaustion = rulesFor(char).exhaustion(char.exhaustion);
  const stopped = exhaustion.immobilized || ["grappled", "restrained", "paralyzed", "stunned", "petrified", "unconscious"].some(has);
  const features = new Map();
  for (const f of polymorphed ? [] : char.features) if (f.source &&
    !(form && char.revised && ["race", "subrace"].includes(f.source.category)) && f.isActive() && !features.has(f.name)) features.set(f.name, f);
  if (features.get("Purity of Body")?.source.sourceId.endsWith("|PHB")) {
    immunities.add("poisoned");
    immunities.add("disease");
  }
  if (features.has("Aura of Courage") && !incapable) immunities.add("frightened");
  const active = key => char.encounter.effects.some(e => e.key === key || e.potion?.benefit === key);
  if (features.has("Mindless Rage") && active("Rage")) {
    immunities.add("frightened");
    immunities.add("charmed");
  }
  if (features.has("Aura of Devotion") && !incapable) immunities.add("charmed");
  const skill = char.encounter.roll === "check" ? char.encounter.skill : "none";
  const primal = char.encounter.primalKnowledge && features.has("Primal Knowledge") && active("Rage") &&
    ["acrobatics","intimidation","perception","stealth","survival"].includes(skill);
  const check = char.encounter.toolAbility || (primal ? "strength" : char.encounter.roll === "initiative" ? "dexterity" : SKILL_ABILITIES[skill] || char.encounter.check);
  const proficient = !!char.encounter.toolProficient || (skill !== "none" ? !!char.proficiencies.skills[skill]?.proficient : char.encounter.proficient);
  const athletics = skill !== "none" ? skill === "athletics" : char.encounter.athletics;
  const light = weaponLight(items) ? "bright" : char.encounter.light;
  return { ...char.encounter, light, magical: char.encounter.magical || char.encounter.spellSource, skill, check, proficient, athletics, form, polymorphed, immunities, has, active, incapable, stopped, items, armor, shield, kind, exhaustion,
    feature: name => features.get(name), bloodied: char.currentHitPoints * 2 <= hitPointLimit(char) };
}
