import { randomInt } from "node:crypto";

import { Equipment, TracedFeature } from "../Character.js";
import { SourceReference } from "../TracedModifier.js";
import { bounded, invalid, SKILL_ABILITIES } from "./ConditionEngine.js";
import { abilities } from "./Creatures.js";
import { sidekickSpells } from "./SidekickSpells.js";
import { sidekickBlock } from "./SidekickCatalog.js";

const expert = "Expert Sidekick";
const warrior = "Warrior Sidekick";
const caster = "Spellcaster Sidekick";
const training = {
  [expert]: { saves: ["dexterity","intelligence","charisma"], count: 5 },
  [caster]: { saves: ["wisdom","intelligence","charisma"], count: 2,
    skills: ["arcana","history","insight","investigation","medicine","performance","persuasion","religion"] },
  [warrior]: { saves: ["strength","dexterity","constitution"], count: 2,
    skills: ["acrobatics","animal handling","athletics","intimidation","nature","perception","survival"] },
};
const schools = { Abjuration: "A", Conjuration: "C", Divination: "D", Enchantment: "E", Evocation: "V",
  Illusion: "I", Necromancy: "N", Transmutation: "T" };
const randomDie = sides => randomInt(1, sides + 1);
const mod = score => Math.floor((score - 10) / 2);

function startingGear(loader, block) {
  const gear = new Map();
  function add(name, source, weapon = false, quantity = 1) {
    const item = loader.getItem(name, source);
    if (!item || weapon && !item.weaponCategory) return;
    gear.set(item.name, { item, quantity });
  }
  for (const ref of block.gear) {
    const [name, source = "PHB"] = (ref.item || ref).split("|");
    add(name, source.toUpperCase(), false, ref.quantity);
  }
  for (const name of block.armor) add(name, "PHB");
  for (const action of block.actions) {
    if (action.hit != null && !gear.has(action.name)) add(action.name, "PHB", true);
  }
  return [...gear.values()];
}

function applyBlock(char, block, gear, className) {
  const origin = char.race = SourceReference.race(block.name, block.source, "Sidekick stat block · CR " + block.cr);
  for (const ability of abilities) {
    char.abilityScores.setBase(ability, block[ability]);
    char.abilityScores.tracedScores[ability].baseSource = origin;
  }
  char.speed.baseValue = block.speed.walk || 0;
  char.speed.baseSource = origin;
  const grant = (key, value) => char.traitGrants.push({ key, value, source: origin });
  grant("creatureType", block.type);
  if (block.sizes.length === 1) grant("size", block.size);
  for (const [mode, value] of Object.entries(block.speed)) if (mode !== "walk") grant(mode, value);
  for (const key of ["resist","immune","vulnerable","conditionImmune"]) for (const value of block[key]) grant(key, value);
  for (const sense of block.senses) {
    const parsed = /(blindsight|darkvision|tremorsense|truesight) (\d+)/i.exec(sense);
    if (parsed) grant(parsed[1].toLowerCase(), Number(parsed[2]));
    else grant("sense", sense);
  }
  const prof = char.proficiencies;
  for (const language of block.spoken) prof.addLanguage(language, origin);
  for (const language of block.understood) grant("understands", language);
  for (const [skill, bonus] of Object.entries(block.skills)) {
    const ability = SKILL_ABILITIES[skill];
    if (!ability || !Number.isFinite(Number(bonus))) continue;
    const extra = Number(bonus) - mod(block[ability]);
    const expertise = extra >= 4;
    prof.addSkillProficiency(skill, expertise ? "expertise" : "proficient", origin);
    const offset = extra - (expertise ? 4 : 2);
    if (offset) (char.sidekick.skills ??= {})[skill] = offset;
  }
  // Several printed totals include an adjustment beyond proficiency.
  // Preserve that difference when an ASI or a new proficiency tier applies.
  const passive = block.passive - 10 - Number(block.skills.perception ?? mod(block.wisdom));
  if (passive) grant("passivePerception", passive);
  for (const short of Object.keys(block.saves)) {
    const ability = abilities.find(a => a.startsWith(short));
    if (!ability) continue;
    prof.addSavingThrowProficiency(ability, origin);
    const offset = Number(block.saves[short]) - mod(block[ability]) - 2;
    if (offset) (char.sidekick.saves ??= {})[ability] = offset;
  }
  for (const { name, text, limit } of [...block.traits, ...block.actions]) {
    if (className === caster && name === "Spellcasting") continue;
    // Stat block totals already include traits such as Unarmored Movement.
    // Keep these distinct from identically named player class features.
    const trait = new TracedFeature({ name: "Creature · " + name, description: text, source: origin });
    if (limit?.rest) trait.addEffect({ type: "creaturePower", ...limit });
    trait.displayName = name;
    char.addFeature(trait);
  }
  char.sidekick.weapons = gear.filter(e => e.item.weaponCategory).map(e => e.item.name);
  for (const { item, quantity } of gear) {
    const type = item.type?.split("|")[0];
    const equipped = ["LA","MA","HA","S"].includes(type);
    if (item.weaponCategory) prof.addWeaponProficiency(item.name.toLowerCase(), origin);
    if (equipped) prof.addArmorProficiency(item.name.toLowerCase(), origin);
    char.equipment.push(new Equipment({ item, quantity, equipped, source: origin }));
  }
}

export function initializeSidekick(char, loader, options) {
  const row = options.classes?.[0];
  const previous = options.previous;
  if (!options.sidekick && !previous?.sidekick) return;
  if (!options.sidekick || options.classes.length !== 1 || row.source !== "TCE" || !Object.hasOwn(training, row.name) ||
      options.feats?.length || options.charCreationOptions?.length || options.subrace || options.startingGold || options.equipmentChoices?.length)
    invalid("Choose just one sidekick class and a creature stat block.");
  const block = sidekickBlock(options.sidekick);
  if (row.name !== warrior && !block.canSpeak) invalid("Experts and spellcasters need a creature that can speak a language.");
  if (row.name === caster && !["Mage","Healer","Prodigy"].includes(row.role ?? "Mage")) invalid("Choose a spellcaster role.");
  const role = row.name === caster ? row.role || "Mage" : undefined;
  if (previous && (previous.classes[0]?.className !== row.name || !previous.sidekick ||
      previous.sidekick.source !== block.source || previous.sidekick.name !== block.name || previous.sidekick.role !== role))
    invalid("Keep the original creature, sidekick class and spellcasting role when advancing.");
  const gear = startingGear(loader, block);
  const { faces, dice, name, source } = block;
  const rolls = [...previous?.sidekick?.rolls || []];
  if (rolls.length > row.level) invalid("Advancement cannot remove sidekick levels.");
  const roll = options.sidekickRoll || randomDie;
  // Previewing a draft cannot reroll existing dice or expose a future roll.
  while (rolls.length < row.level) rolls.push(options.preview ? Math.floor(faces / 2) + 1 : bounded(roll(faces), 1, faces));
  char.sidekick = { name, source, role, rolls, faces, dice, baseHP: block.hp, baseConstitution: block.constitution,
    armed: block.type === "humanoid" || gear.some(({ item: i }) => i.weaponCategory),
    naturalArmor: gear.some(({ item: i }) => i.ac && ["LA","MA","HA"].includes(i.type?.split("|")[0])) ? 0 :
      block.ac - 10 - mod(block.dexterity) - (gear.some(({ item: i }) => i.type?.split("|")[0] === "S") ? 2 : 0) };
  char.hitDice["d" + faces] = dice;
  applyBlock(char, block, gear, row.name);
  sidekickSpells(char, loader, block, options);
  return block;
}

export function chooseSidekickOrigin(resolver, block) {
  if (!block) return;
  const char = resolver.character;
  if (block.extra) resolver.proficiencies({ languageProficiencies: [{ any: block.extra }] }, char.race);
  if (block.sizes.length > 1) resolver.choose(char.race, "Size", 1, block.sizes.map(value => ({
    value, name: ({ T: "Tiny", S: "Small", M: "Medium", L: "Large", H: "Huge", G: "Gargantuan" })[value],
  })), ({ value }) => char.traitGrants.push({ key: "size", value, source: char.race }));
}

export function chooseSidekickFeature(resolver, feature, className) {
  const { name, source } = feature;
  const char = resolver.character;
  const prof = char.proficiencies;
  const rules = training[className];
  function save(options) {
    const eligible = options.filter(a => !prof.isProficient(a));
    if (eligible.length) resolver.choose(source, "Saving Throw", 1, eligible, a => prof.addSavingThrowProficiency(a, source));
  }
  if (name === "Bonus Proficiencies") {
    save(rules.saves);
    resolver.proficiencies({ skillProficiencies: [{ choose: { from: rules.skills || Object.keys(SKILL_ABILITIES), count: rules.count } }] }, source);
    const armed = char.sidekick?.armed ?? true;
    for (const kind of className === warrior ? ["light","medium","heavy"] : ["light"]) prof.addArmorProficiency(kind, source);
    if (armed) {
      prof.addWeaponProficiency("simple", source);
      if (className === warrior) {
        prof.addWeaponProficiency("martial", source);
        prof.addArmorProficiency("shields", source);
      }
      if (className === expert) resolver.proficiencies({ toolProficiencies: [{ any: 2 }] }, source);
    }
  }
  if (name === "Sharp Mind") save(["intelligence","wisdom","charisma"]);
  if (name === "Martial Role") resolver.choose(source, name, 1, ["Attacker","Defender"], role => {
    if (char.sidekick) char.sidekick.martialRole = role;
  }, feature);
  if (name === "Empowered Spells") resolver.choose(source, "School of magic", 1, Object.keys(schools), school => {
    if (char.sidekick) char.sidekick.school = schools[school];
  }, feature);
}

const attacks = new WeakMap();
// A creature can include flat bonuses in addition to the usual PB + ability.
// Start from its printed numbers and change only the components that grew.
export function sidekickActions(char) {
  const row = char.sidekick;
  const pb = char.calculateProficiencyBonus() - 2;
  const signature = [row.name, row.source, pb, ...abilities.map(k => char.abilityScores.getTotal(k))].join("|");
  if (attacks.get(char)?.signature === signature) return attacks.get(char).value;
  const block = sidekickBlock(row);
  const delta = key => char.abilityScores.getModifier(key) - mod(block[key]);
  function dependsOn(value, candidates) {
    const same = candidates.filter(key => mod(block[key]) === value);
    return same.sort((a,b) => delta(b) - delta(a))[0] || candidates[0];
  }
  function adjust(action) {
    const attack = { ...action };
    if (attack.hit != null) {
      const physical = attack.melee ? ["strength","dexterity"] : ["dexterity","strength"];
      const ability = dependsOn(attack.hit - 2, physical);
      const changed = delta(ability);
      attack.ability = ability;
      attack.hit += pb + changed;
      if (changed) attack.damage = action.damage.map((d,i) => i || d.onSave ? d : { ...d, adjustment: changed });
    }
    if (action.save) {
      const ability = dependsOn(action.save.dc - 10, ["strength","constitution","dexterity","wisdom","charisma","intelligence"]);
      attack.save = { ...action.save, dc: action.save.dc + pb + delta(ability) };
    }
    return attack;
  }
  const actions = block.actions.map(adjust);
  const traits = block.traits.map(t => t.save ? adjust(t) : t);
  const value = { sidekick: true, traits, held: block.held, actions, conditional: block.conditional };
  attacks.set(char, { signature, value });
  return value;
}
