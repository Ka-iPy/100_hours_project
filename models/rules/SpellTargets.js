import { modifyTargets } from "./SpellModifiers.js";
import { areaFor, distance, inArea } from "./Areas.js";
import { inCombat } from "./Budget.js";
import { invalid } from "./ConditionEngine.js";
import { abilities, creatures } from "./Creatures.js";
import { actorData, checkTarget, participant, position, self, visible } from "./Participants.js";

// Only rules with a defined consequence belong here. An area tag alone can
// refer to a secondary explosion, a selectable subset or a recurring zone.
const attacks = new Set(["Eldritch Blast","Fire Bolt","Ray of Frost","Chill Touch","Shocking Grasp","Starry Wisp",
  "Thorn Whip","Produce Flame","Guiding Bolt","Scorching Ray","Magic Missile","Ice Knife","Ray of Sickness"]);
const saves = new Set(["Toll the Dead","Vicious Mockery","Sacred Flame","Mind Sliver","Frostbite","Sapping Sting",
  "Dissonant Whispers","Disintegrate","Finger of Death","Blight","Harm"]);
const blasts = new Set(["Burning Hands","Fireball","Lightning Bolt","Cone of Cold","Thunderwave","Shatter","Ice Storm",
  "Flame Strike","Circle of Death","Destructive Wave","Thunderclap","Word of Radiance","Sword Burst","Arms of Hadar",
  "Synaptic Static","Erupting Earth","Aganazzar's Scorcher","Earth Tremor","Sunburst"]);
const heals = new Set(["Healing Word","Cure Wounds","Mass Healing Word","Mass Cure Wounds","Heal"]);
const benefits = new Set(["Bless","Fly","Haste","Shield of Faith","Heroism","Longstrider","Mage Armor",
  "Guidance","Resistance","Enhance Ability","Protection from Energy","Protection from Poison","Freedom of Movement",
  "Spider Climb","Darkvision","Water Breathing","Water Walk","Invisibility","Greater Invisibility","Barkskin",
  "True Seeing","Mind Blank","Stoneskin","Death Ward","Sanctuary","Warding Bond","Aid"]);
const controls = new Map([
  ["Hold Person", "paralyzed"], ["Hold Monster", "paralyzed"], ["Blindness/Deafness", "choice"],
  ["Charm Person", "charmed"], ["Charm Monster", "charmed"], ["Dominate Person", "charmed"],
  ["Dominate Monster", "charmed"], ["Cause Fear", "frightened"], ["Bane", null], ["Slow", null],
  ["Tasha's Hideous Laughter", "incapacitated"], ["Faerie Fire", null], ["Hypnotic Pattern","charmed"], ["Entangle","restrained"],
]);
const selfSpells = new Set(["Shield","Mage Armor","False Life","Blur","Blade Ward","Armor of Agathys","See Invisibility",
  "Mirror Image","Expeditious Retreat","Fire Shield"]);
const sight = new Set(["Healing Word","Mass Healing Word","Mass Cure Wounds","Magic Missile","Bane","Polymorph",
  "Hunter's Mark","Hex","Toll the Dead","Vicious Mockery","Mind Sliver","Sacred Flame","Disintegrate","Blight","Harm",
  "Haste","Shield of Faith","Heal","Finger of Death","Sapping Sting"]);
const scalable = new Set(["Hold Person","Hold Monster","Blindness/Deafness","Charm Person","Charm Monster","Cause Fear",
  "Bane","Bless","Fly","Heroism","Invisibility","Longstrider","Enhance Ability"]);
const willing = new Set(["Fly","Haste","Heroism","Mage Armor","Spider Climb","Water Breathing","Water Walk",
  "Enhance Ability","Protection from Energy","Protection from Poison","Stoneskin","Warding Bond"]);
const spellKey = spell => spell.name.replaceAll("’", "'");

export function targetRules(spell, slot, level, char) {
  const name = spellKey(spell);
  const revised = spell.source === "XPHB";
  const reach = spell.range?.distance;
  const range = reach?.type === "touch" ? 5 : reach?.type === "self" ? 0 :
    reach?.type === "miles" ? 5280 * reach.amount : reach?.amount;
  const rules = { name, range, count: 1, sight: sight.has(name), willing: willing.has(name), revised };
  if (attacks.has(name) || name === "Poison Spray" && revised || name === "Inflict Wounds" && !revised) {
    rules.kind = "attack";
    if (name === "Magic Missile" || name === "Scorching Ray") rules.count = 3 + slot - spell.level;
    if (name === "Eldritch Blast") rules.count = 1 + [5,11,17].filter(n => level >= n).length;
    if (name === "Produce Flame") rules.range = revised ? 60 : 30;
    rules.repeated = rules.count > 1;
  } else if (saves.has(name) || ["Poison Spray","Inflict Wounds"].includes(name) || name === "Acid Splash" && !revised) {
    rules.kind = "save";
    if (name === "Acid Splash") rules.count = 2;
    rules.half = ["Dissonant Whispers","Finger of Death","Blight","Harm","Inflict Wounds"].includes(name);
  } else if (blasts.has(name) || name === "Acid Splash") {
    if (name === "Destructive Wave") rules.choices = ["radiant","necrotic"];
    if (name === "Flame Strike" && !revised && slot > spell.level) rules.choices = ["fire","radiant"];
    rules.area = areaFor(spell) || (["Thunderclap","Word of Radiance"].includes(name) ? { type: "radius", size: 5, self: true } : null);
    if (!rules.area) return;
    rules.kind = "blast";
    rules.half = spell.level > 0 && !["Earth Tremor"].includes(name);
    rules.select = ["Word of Radiance","Destructive Wave"].includes(name);
  } else if (["Spirit Guardians","Moonbeam","Cloudkill","Insect Plague","Conjure Animals"].includes(name)) {
    rules.area = areaFor(spell);
    if (name === "Conjure Animals") {
      if (!revised) {
        const cap = slot >= 9 ? 4 : slot >= 7 ? 3 : slot >= 5 ? 2 : 1;
        return { ...rules, kind: "summon", cap, count: 8 * cap };
      }
      rules.area = { type: "sphere", size: 10 };
    }
    if (!rules.area) return;
    rules.kind = "zone";
    rules.half = name !== "Conjure Animals";
    if (name === "Spirit Guardians") rules.choices = ["radiant","necrotic"];
  } else if (heals.has(name)) {
    rules.kind = "heal";
    if (name.startsWith("Mass")) rules.count = 6;
    if (name === "Mass Cure Wounds") rules.area = { type: "sphere", size: 30 };
  } else if (controls.has(name)) {
    rules.kind = "control";
    rules.condition = controls.get(name);
    rules.sight = !["Faerie Fire","Entangle","Hypnotic Pattern","Slow"].includes(name);
    if (rules.condition === "choice") rules.choices = ["blinded","deafened"];
    if (name === "Bane") rules.count = 3;
    if (name === "Slow") rules.count = 6;
    if (["Slow","Faerie Fire","Hypnotic Pattern"].includes(name)) rules.area = areaFor(spell);
    if (name === "Entangle") rules.area = { type: "square", size: 20 };
    rules.select = name === "Slow";
    if (["Charm Person","Hold Person","Dominate Person"].includes(name)) rules.type = "humanoid";
  } else if (name === "Polymorph") {
    rules.kind = "shape";
  } else if (["Hunter's Mark","Hex"].includes(name)) {
    rules.kind = "mark";
    if (name === "Hex") rules.choices = abilities;
  } else if (benefits.has(name)) {
    rules.kind = "benefit";
    if (["Bless","Aid"].includes(name)) rules.count = 3;
    if (["Water Breathing","Water Walk"].includes(name)) rules.count = 10;
  } else if (["Lesser Restoration","Dispel Magic","Spare the Dying","Remove Curse"].includes(name)) {
    rules.kind = "restore";
    if (name === "Spare the Dying" && revised) rules.range = 15 * (2 ** [5,11,17].filter(n => level >= n).length);
    if (name === "Lesser Restoration") rules.choices = ["blinded","deafened","paralyzed","poisoned"];
  } else if (name === "Misty Step") return { ...rules, kind: "teleport", range: 30 };
  else if (selfSpells.has(name)) return { ...rules, kind: "self", range: 0 };
  else return;
  if (scalable.has(name)) rules.count += slot - spell.level;
  return modifyTargets(char, spell, rules);
}

function spellArea(char, rules, action, caster) {
  const { area } = rules;
  let point = area.self ? caster.position : position(action.point);
  if (!area.self && distance(caster.position, point) > rules.range) invalid("Area origin is out of range.");
  let aim;
  if (["cone","line"].includes(area.type) || area.type === "cube" && area.self) {
    aim = position(action.aim);
    const feet = distance(point, aim);
    if (!feet) invalid("Aim away from the origin.");
    if (area.type === "cube") point = Object.fromEntries(["x","y","z"].map(k =>
      [k, point[k] + (aim[k] - point[k]) * area.size / (2 * feet)]));
  }
  const inside = char.encounter.board.actors.filter(a => !(a.id === self && area.self) &&
    (a.cover !== 99 || a.id === self) && inArea(a.position, point, area, aim));
  return { point, aim, inside };
}

function targetList(char, rules, action) {
  const ids = action.targets ?? (action.self ? [self] : []);
  if (!Array.isArray(ids) || !ids.length || ids.length > rules.count || !rules.repeated && ids.length !== new Set(ids).size)
    invalid("Choose " + (rules.count === 1 ? "one target." : "up to " + rules.count + " eligible targets."));
  if (rules.repeated && ids.length === 1) return Array(rules.count).fill(participant(char, ids[0]));
  if (rules.repeated && ids.length !== rules.count) invalid("Assign each hit or choose one target for all of them.");
  return ids.map(id => participant(char, id));
}

function planSummons(char, rules, action, caster) {
  const summons = action.summons;
  if (!Array.isArray(summons) || !summons.length || summons.length > rules.count ||
      char.encounter.board.actors.length + summons.length > 32) invalid("Choose legal creatures to summon.");
  const max = [1,2,4,8].find(n => n * rules.cap >= summons.length);
  const occupied = char.encounter.board.actors.map(a => a.position);
  return summons.map(s => {
    const base = creatures(false).find(c => c.name === s?.name);
    if (!base || base.rating > 2 / max) invalid("The summoned creatures exceed the challenge rating limit.");
    const point = position(s.position);
    if (distance(caster.position, point) > rules.range || occupied.some(o => !distance(o, point))) invalid("Choose an unoccupied summoning space in range.");
    occupied.push(point);
    return { name: base.name, source: "MM", position: point, role: "summon" };
  });
}

export function planCast(char, spell, slot, action, forceSelf) {
  const board = char.encounter.board;
  if (!board || !inCombat(char) && !action.targets && !action.point && !action.summons) return;
  const rules = targetRules(spell, slot, char.getTotalLevel(), char);
  if (!rules) {
    if (action.targets?.length || action.point) invalid("This spell has no supported automatic targets.");
    return;
  }
  const caster = actorData(char, participant(char, self));
  const plan = { ...rules, targets: [] };
  if (action.repelling != null && (!rules.repel || !Array.isArray(action.repelling) ||
      action.repelling.length !== rules.count || action.repelling.some(n => ![0,5,10].includes(n))))
    invalid("Choose 0, 5 or 10 feet of push for each attack.");
  if (action.agonizing === false) plan.agonizing = false;
  if (action.lethargy && !rules.lethargy || action.pull && !rules.pull) invalid("Unavailable invocation.");
  if (rules.choices && !rules.choices.includes(action.choice)) invalid("Choose an eligible spell effect.");
  if (rules.kind === "summon") {
    plan.summons = planSummons(char, rules, action, caster);
    return plan;
  }
  if (rules.kind === "teleport") {
    plan.point = position(action.point);
    if (distance(plan.point, caster.position) > rules.range ||
        board.actors.some(a => !distance(a.position, plan.point))) invalid("Choose an unoccupied destination in range.");
    return plan;
  }
  if (rules.area) {
    const { point, aim, inside } = spellArea(char, rules, action, caster);
    plan.point = point;
    plan.aim = aim;
    if (rules.select || rules.kind === "heal") {
      plan.targets = targetList(char, { ...rules, count: rules.kind === "blast" ? 32 : rules.count }, action);
      if (plan.targets.some(a => !inside.includes(a))) invalid("Choose participants inside the area.");
    } else plan.targets = inside;
    if (rules.name === "Spirit Guardians") {
      plan.exclude = action.exclude ?? [];
      if (!Array.isArray(plan.exclude) || plan.exclude.some(id => !board.actors.some(a => a.id === id)))
        invalid("Choose participants to protect.");
      plan.targets = inside.filter(a => !plan.exclude.includes(a.id));
    }
  } else if (rules.kind === "self" || forceSelf) {
    if (action.targets?.some?.(id => id !== self)) invalid("This spell must target the caster.");
    plan.targets = [participant(char, self)];
  } else plan.targets = targetList(char, rules, action);
  for (const actor of plan.targets) {
    const target = actorData(char, actor);
    if (!rules.area) checkTarget(caster, target, rules.range, rules.sight);
    if (rules.area && rules.sight && !visible(caster, target)) invalid("Choose a visible target.");
    if (rules.willing && !target.willing) invalid("Choose a willing target.");
    if (rules.type && target.type.toLowerCase() !== rules.type) invalid("Requires a " + rules.type + " target.");
    if (rules.kind === "mark" && (target.hero || !target.hp)) invalid("Choose a living target other than the caster.");
    if (rules.name === "Spare the Dying" && (target.hp || target.hero && char.encounter.life.dead)) invalid("Target must be alive at 0 HP.");
    if (!rules.revised && ["heal","restore"].includes(rules.kind) && ["undead","construct"].includes(target.type) &&
        !["Lesser Restoration","Dispel Magic","Remove Curse"].includes(rules.name)) invalid("This spell cannot heal that creature type.");
    if (rules.name === "Polymorph") {
      const limit = target.hero ? char.getTotalLevel() : target.rating;
      plan.form = creatures(rules.revised).find(b => b.name === action.form && b.rating <= limit);
      if (!plan.form || target.form || !target.hp) invalid("Choose an eligible form for this target.");
    }
  }
  if (rules.name === "Acid Splash" && plan.targets.length === 2 && distance(...plan.targets.map(a => a.position)) > 5)
    invalid("Choose targets within 5 feet of each other.");
  plan.self = plan.targets.some(a => a.id === self) && ["self","benefit","shape","heal"].includes(rules.kind);
  return plan;
}
