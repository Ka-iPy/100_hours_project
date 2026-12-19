import { distance } from "./Areas.js";
import { randomDie } from "./CatalogEngine.js";
import { bounded, invalid, SKILL_ABILITIES, situation } from "./ConditionEngine.js";
import { allyReaction, parry, prepared, rerollSave } from "./CreatureReactions.js";
import { pay } from "./Budget.js";
import { hitParticipant } from "./EncounterDamage.js";
import { creatureRollTraits } from "./CreatureTraits.js";
import { abilities } from "./Creatures.js";
import { evaluate } from "./ModifierEngine.js";
import { actorData, modifier, participant, sameSide, self, visible } from "./Participants.js";
import { d20Test } from "./RollEngine.js";

export const within = (a, b, range) => distance(a.position, b.position) <= range;
export const trait = (data, name) => data.traits?.some(t => t.name === name);
export const otherActors = (char, actor) => char.encounter.board.actors.filter(a => a.id !== actor.id);
export function adjacentAlly(char, source, target) {
  return otherActors(char, source).some(a => a.id !== target.id && sameSide(source, a) && within(a, target, 5) &&
    !actorData(char, a).unable);
}
export function aura(char, data, name) {
  if (data.hero || data.role === "enemy") return false;
  const s = situation(char);
  if (!s.feature(name) || s.incapable) return false;
  return within(data, participant(char, self), char.getClassLevel("Paladin") >= 18 ? 30 : 10);
}

export function withContext(char, fields, perform) {
  const state = char.encounter;
  const previous = new Map(Object.keys(fields).map(key => [key, state[key]]));
  const absent = Object.keys(fields).filter(key => !Object.hasOwn(state, key));
  Object.assign(state, fields);
  try {
    return perform();
  } finally {
    for (const [key, value] of previous) state[key] = value;
    for (const key of absent) delete state[key];
  }
}

export function consumeRollBenefits(char, report) {
  const used = report.adjustments || [];
  // A save can be followed by an effect on the same participant. Keep the
  // effects array shared with the actor data used to apply that effect.
  const effects = char.encounter.effects;
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    if (e.source === "PHB" && ["Guidance","Resistance"].includes(e.key) && used.some(a => a.source === e.key))
      effects.splice(i,1);
  }
}

function creatureTest(char, data, fields, dc, roll) {
  const { check, skill, attackBonus, testBonus } = fields;
  const save = fields.roll === "save", attack = fields.roll === "attack", abilityCheck = !save && !attack;
  const title = (skill === "none" ? check : skill) + " " + fields.roll;
  if (save && ["strength","dexterity"].includes(check) && ["paralyzed","petrified","stunned","unconscious"].some(data.has))
    return { title, mode: "Automatic failure", dice: [], success: false, adjustments: [], explanation: "Automatic failure" };
  const traits = creatureRollTraits(data.traits,fields).filter(r => r.active);
  const shell = data.effects.some(e => e.shell);
  const fractal = data.effects.find(e => e.fractal)?.fractal;
  const sizeBonus = fractal === "T" ? attack || check === "dexterity" : ["M","L","H"].includes(fractal) && !attack && check === "strength";
  const advantage = fields.advantage || sizeBonus || save && (data.active("Squirming Dodge") ||
    shell && ["strength","constitution"].includes(check)) || traits.some(r => r.kind === "advantage") ||
    save && check === "dexterity" && data.active("Haste") ||
    abilityCheck && data.effects.some(e => e.key === "Enhance Ability" && e.choice === check);
  const fear = data.effects.find(e => e.conditions?.includes("frightened") && e.caster);
  const source = fear && char.encounter.board.actors.find(a => a.id === fear.caster);
  const frightened = data.has("frightened") && (!source || visible(data, actorData(char, source)));
  const disadvantage = fields.disadvantage || save && shell && check === "dexterity" || attack && data.effects.some(e => e.taunted) || traits.some(r => r.kind === "disadvantage") || !save && (data.has("poisoned") || frightened) ||
    attack && ["prone","restrained","blinded"].some(data.has) ||
    save && check === "dexterity" && data.has("restrained") ||
    abilityCheck && data.effects.some(e => e.key === "Hex" && e.choice === check);
  const mode = !!advantage === !!disadvantage ? "Normal" : advantage ? "Advantage" : "Disadvantage";
  const dice = [roll(20)];
  if (mode !== "Normal") dice.push(roll(20));
  const natural = mode === "Advantage" ? Math.max(...dice) : Math.min(...dice);
  const base = Number(attackBonus ?? (save ? data.saves?.[check.slice(0, 3)] : data.skills?.[skill]) ?? modifier(data, check));
  const adjustments = [];
  if (save && aura(char, data, "Aura of Protection")) adjustments.push({
    source: "Aura of Protection", value: Math.max(1, char.abilityScores.getModifier("charisma")),
  });
  for (const name of save || attack ? ["Bless","Bane",...(save ? ["Resistance"] : [])] : ["Guidance"]) {
    const effect = data.effects.find(e => e.key === name);
    if (!effect || name === "Resistance" && effect.source !== "PHB" || name === "Guidance" && effect.choice && effect.choice !== skill) continue;
    adjustments.push({ source: name, value: roll(4) * (name === "Bane" ? -1 : 1) });
    if (["Guidance","Resistance"].includes(name) && effect.source === "PHB") data.effects.splice(data.effects.indexOf(effect), 1);
  }
  const total = natural + base + testBonus + adjustments.reduce((sum, a) => sum + a.value, 0);
  const critical = attack && natural === 20;
  const success = critical || (attack && natural === 1 ? false : dc == null ? null : total >= dc);
  return { title, mode, dice, natural, base, adjustments, total, critical, target: dc, success,
    explanation: ["d20 " + dice.join(", "), "base " + base, testBonus && "situational " + testBonus,
      ...adjustments.map(a => a.source + " " + a.value)].filter(Boolean).join(" · ") };
}

export function testParticipant(char, actor, options, roll = randomDie) {
  const data = actorData(char, actor);
  const { kind = "save", ability, skill = "none", dc } = options;
  if (dc != null) bounded(dc, 0, 1000);
  if (!["save", "attack", "check", "initiative"].includes(kind) || !abilities.includes(ability) ||
      skill !== "none" && (!Object.hasOwn(SKILL_ABILITIES, skill) || kind !== "check")) invalid("Choose a valid test.");
  if (kind === "save" && options.careful) return {
    actor: actor.id, title: ability + " save", target: dc, mode: "Careful Spell", dice: [], adjustments: [],
    success: true, half: !!options.half && !options.prevent, explanation: "Careful Spell · automatic success",
  };
  const dexSave = kind === "save" && ability === "dexterity";
  const cover = dexSave && options.cover !== false && data.cover < 99 ? data.cover : 0;
  const dodging = actor.dodge && !data.unable && Object.values(data.speed).some(n => n > 0);
  const sliver = kind === "save" && data.effects.find(e => e.key === "Mind Sliver");
  const penalty = sliver ? roll(4) : 0;
  if (sliver) data.effects.splice(data.effects.indexOf(sliver), 1);
  const fields = { roll: kind, skill, check: ability, proficient: false, toolAbility: null, toolProficient: false,
    sunlight:data.sunlight, sense:"none", targetInjured:false, targetSurprised:false, round:char.encounter.round,
    magical: false, spellAttack: false, spellSource: false, against: "none", athletics: false, sight: false,
    attackBonus: undefined, sourceVisible: true, testBonus: cover + (options.bonus || 0) - penalty - (dexSave && data.active("Slow") ? 2 : 0),
    advantage: !!options.advantage || !!(dexSave && dodging), disadvantage: !!options.disadvantage,
    ...options.context };
  const aid = kind === "check" && actor.checkHelp;
  const help = aid || options.help;
  const inspiring = [];
  if (aid) {
    fields.advantage = true;
    delete actor.checkHelp;
  }
  if (help?.inspire && !help.damage) {
    for (let i = 0; i < help.inspire; i++) inspiring.push(roll(6));
    fields.testBonus += inspiring.reduce((sum,n) => sum + n, 0);
  }
  const encouragement = kind === "save" && !fields.advantage && allyReaction(char,actor,"Hold the Line");
  if (encouragement) fields.advantage = true;
  let result;
  if (data.hero) {
    result = withContext(char, fields, () => d20Test(char, dc, roll, false, options.indomitable));
    consumeRollBenefits(char, result);
    char.encounter.lastTest = result;
  } else result = creatureTest(char, data, fields, dc, roll);
  if (encouragement) result.encouragement = encouragement;
  if (kind === "save") rerollSave(char,actor,result,roll);
  if (help) result.help = { by: help.by, dice: inspiring, damage: help.damage && help.inspire || 0 };
  if (penalty) result.mindSliver = penalty;
  if (cover) result.cover = cover;
  result.actor = actor.id;
  return result;
}

export function attackTest(char, source, target, attack, roll) {
  const actor = actorData(char, source), victim = actorData(char, target);
  const close = within(actor, victim, 5);
  const unseen = !visible(victim, actor);
  const adjacent = adjacentAlly(char, actor, victim);
  const helper = target.help && target.help.side === (actor.role === "enemy") && target.help.by !== actor.id;
  const nearby = attack.ranged && !attack.closeRange && otherActors(char, actor).some(a => {
    if (sameSide(actor, a) || !within(a, actor, 5)) return false;
    const other = actorData(char, a);
    return !other.unable && visible(other, actor);
  });
  const dodge = target.dodge && !victim.unable && !unseen && Object.values(victim.speed).some(n => n > 0);
  const vex = victim.effects.find(e => e.key === "Mastery · Vex" && e.caster === actor.id);
  const penalties = actor.effects.filter(e => ["Mastery · Sap","Vicious Mockery"].includes(e.key) ||
    e.key === "Frostbite" && !attack.spell);
  const bolt = victim.effects.find(e => e.key === "Guiding Bolt");
  const distracted = victim.effects.find(e => e.key === "Distracting Strike" && actor.id !== e.caster);
  const goaded = actor.effects.some(e => e.key === "Goading Attack" && victim.id !== e.caster);
  const advantage = !!(distracted || unseen || helper || vex || bolt || victim.active("Faerie Fire") && visible(actor, victim) || target.exposed || victim.active("Reckless Attack") ||
    ["paralyzed","stunned","unconscious","restrained","blinded","petrified"].some(victim.has) ||
    victim.has("prone") && close || attack.advantage);
  const protection = !attack.disadvantage && !dodge && allyReaction(char,target,"Protection",actor);
  const disadvantage = !!(protection || victim.active("Squirming Dodge") || goaded || penalties.length || nearby || dodge || !visible(actor, victim) || victim.has("prone") && !close ||
    victim.active("Cloak of Stars") || victim.active("Blur") && !actor.senses.truesight && !actor.senses.blindsight ||
    attack.disadvantage);
  const help = helper && target.help;
  if (helper) delete target.help;
  for (const effect of penalties) actor.effects.splice(actor.effects.indexOf(effect), 1);
  if (distracted) victim.effects.splice(victim.effects.indexOf(distracted), 1);
  if (bolt) victim.effects.splice(victim.effects.indexOf(bolt), 1);
  if (vex) victim.effects.splice(victim.effects.indexOf(vex), 1);
  delete target.exposed;
  const marked = char.encounter.effects.some(e => e.name?.startsWith("Hunter's Mark") && e.targets?.includes(victim.id));
  const context = { distance: distance(actor.position, victim.position), unseen, melee: !attack.ranged,
    targetInjured:victim.hp < victim.maxHP, targetSurprised:!!target.surprised,
    eligibleAttack: !!attack.eligible, markedTarget: marked, adjacentAlly: adjacent, targetHasNotActed: !target.acted,
    target: victim.type, proficient: !!attack.proficient, attackBonus: attack.hit, spellAttack: !!attack.spell,
    spellSource: !!attack.spell, spellBook: attack.book, seekMiss: attack.seekMiss, sourceVisible: visible(actor, victim) };
  const focus = attack.spell && actor.hero && victim.cover === 2 &&
    situation(char).items.some(e => e.item.infusion === "Enhanced Arcane Focus" && e.attuned);
  const cover = attack.ignoreCover || focus ? 0 : victim.cover;
  const blade = victim.effects.some(e => e.key === "Blade Ward" && e.source === "XPHB") ? roll(4) : 0;
  const test = testParticipant(char, source, { kind: "attack", ability: attack.ability || "strength",
    dc: Math.max(0, victim.ac + cover), context, advantage, disadvantage, help, bonus: (attack.bonus || 0) - blade }, roll);
  if (protection) test.protection = protection;
  parry(char,actor,target,victim,attack,test);
  if (close && !attack.ranged && prepared(char,target,"Defensive Rebuke")) {
    pay(char,target,"reaction");
    const damage = hitParticipant(char,source,[{ type:"piercing",amount:4 }],{source:target},roll);
    test.reaction = { name:"Defensive Rebuke", by:target.id,damage:damage.amount };
  }
  if (blade) test.bladeWard = blade;
  if (cover) test.cover = cover;
  source.hidden = false;
  for (const e of actor.effects.filter(e => e.breakOnAttack || ["Invisibility","Psychic Veil","Sanctuary"].includes(e.key)))
    actor.effects.splice(actor.effects.indexOf(e), 1);
  source.budget.attacked = true;
  if (test.success && (close && (victim.has("paralyzed") || victim.has("unconscious")) ||
      actor.hero && !char.revised && target.surprised && situation(char).feature("Assassinate"))) test.critical = true;
  if (actor.hero) {
    const rows = withContext(char, { roll: "attack", skill: "none", check: attack.ability || "strength",
      ...context, advantage, disadvantage }, () => evaluate(char).rows);
    test.benefits = rows.filter(r => r.active && ["dice", "damage"].includes(r.kind) &&
      !["Bless","Bane"].includes(r.source.sourceName)).map(r => ({
        name: r.source.category === "variantRule" ? r.source.sourceName : r.source.sourceId.split("|")[0], value: r.value }));
  }
  return test;
}
