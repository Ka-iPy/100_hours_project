import { maintainConcentration } from "./ItemBenefits.js";
import { canReact } from "./Budget.js";
import { randomDie, rollDice } from "./CatalogEngine.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";
import { mitigate } from "./CreatureReactions.js";
import { conditionalDefense, fortitudeSave, suppressRegeneration } from "./CreatureTraits.js";
import { wakeEffect } from "./CreatureEffects.js";
import { damagePacket, wardAction } from "./DefenseEngine.js";
import { adjacentAlly, aura, testParticipant, trait, withContext, within } from "./EncounterRolls.js";
import { heal } from "./Life.js";
import { evaluate } from "./ModifierEngine.js";
import { actorData, checkTarget, participant, self, validDamage, visible } from "./Participants.js";

export function healParticipant(char, actor, amount) {
  bounded(amount, 0, 100000);
  const data = actorData(char, actor);
  if (actor.regenerationDeath) return { healed:0, prevented:"Requires revival" };
  if (data.active("Chill Touch")) return { healed: 0, prevented: "Chill Touch" };
  const shape = data.effects.find(e => e.beastHP);
  if (shape) {
    const before = shape.beastHP;
    shape.beastHP = Math.min(shape.form.hp, before + amount);
    return { healed: shape.beastHP - before, beastHP: shape.beastHP };
  }
  if (actor.id === self) {
    const { healed } = heal(char, amount, evaluate(char).effectiveHP);
    return { healed, hp: char.currentHitPoints };
  }
  const before = actor.hp;
  actor.hp = Math.min(actor.maxHP + (actor.aidBonus || 0), before + amount);
  return { healed: actor.hp - before, hp: actor.hp };
}

export function grantTemporary(char, actor, amount, owner, replace = false) {
  bounded(amount, 0, 100000);
  const hero = actor.id === self;
  const before = hero ? char.tempHitPoints : actor.temp;
  if (before >= amount && !replace) return { retained: before };
  if (hero) {
    char.tempHitPoints = amount;
    delete char.encounter.heroismTemp;
    delete char.encounter.polymorphTemp;
  } else actor.temp = amount;
  actor.tempOwner = owner;
  return { temporary: amount };
}

export function damageRoll(expression, type, critical, roll = randomDie, bonus = 0) {
  validDamage(type);
  const regular = typeof expression === "number" ? { total: expression, dice: [] } : rollDice(expression, roll);
  const extra = critical && regular.dice.length ? rollDice(expression.split(/[+-]/)[0], roll) : null;
  return { ...regular, type, bonus, ...(extra && { criticalDice: extra.dice }), amount: Math.max(0, regular.total + bonus + (extra?.total || 0)) };
}

export function helpedDamage(char, actor, target, test, type, roll, weapon = true) {
  if (!type || !test?.success) return [];
  const result = [];
  const bonus = (name, dice) => result.push({ name, ...damageRoll(dice + "d6", type, test.critical, roll) });
  if (weapon && actor.martialTurn !== char.encounter.turn && trait(actorData(char,actor),"Martial Advantage") &&
      adjacentAlly(char,actor,target)) {
    actor.martialTurn = char.encounter.turn;
    bonus("Martial Advantage",2);
  }
  if (test.help?.damage) bonus("Inspiring Help", test.help.damage);
  if (actor.id === self && actor.budget.coordinated === target.id &&
      char.encounter.board.active === self && char.encounter.board.phase === "acting") {
    delete actor.budget.coordinated;
    bonus("Coordinated Strike", 2);
  }
  return result;
}

function creatureDamage(char, actor, data, parts, options, roll) {
  const { save, leading, project, spell, magical } = options;
  const evade = save?.ability === "dexterity" && save.half && (leading || trait(data, "Evasion") && !data.unable);
  const groups = new Map();
  for (const part of parts) groups.set(part.type, (groups.get(part.type) || 0) + part.amount);
  const values = [...groups].map(([type, amount]) => {
    if (save?.success && (!save.half || evade)) amount = 0;
    else if (save?.success || evade) amount = Math.floor(amount / 2);
    const active = data.active;
    const effect = key => data.effects.find(e => e.key === key && e.choice === type);
    const has = key => data[key]?.includes(type) || conditionalDefense(data,key,type,{ ...options,light:data.light });
    const immune = !!(has("immune") || active("Mind Blank") && type === "psychic");
    const physical = ["slashing","bludgeoning","piercing"].includes(type);
    const bypass = parts.some(p => p.type === type && p.ignoreResistance);
    const resist = !bypass && !!(has("resist") || data.has("petrified") || effect("Protection from Energy") ||
      active("Protection from Poison") && type === "poison" || active("Stoneskin") && physical && (char.revised || !magical && !spell) ||
      aura(char, data, "Aura of Warding") && (char.revised ? ["necrotic","psychic","radiant"].includes(type) : spell));
    const vulnerable = !!has("vulnerable");
    const reduction = effect("Resistance");
    let reduced = 0;
    if (amount && !immune && reduction?.source === "XPHB" && actor.reducedTurn !== char.encounter.turn) {
      reduced = roll(4);
      actor.reducedTurn = char.encounter.turn;
      amount = Math.max(0, amount - reduced);
    }
    return { type, amount, immune, resist, vulnerable, reduced };
  });
  const adjust = () => {
    for (const v of values) v.amount = v.immune ? 0 : (v.resist ? Math.floor(v.amount / 2) : v.amount) * (v.vulnerable ? 2 : 1);
  };
  const total = () => values.reduce((n, v) => n + v.amount, 0);
  if (char.revised) adjust();
  let ward = 0;
  if (project && total()) {
    const hero = participant(char, self);
    checkTarget(actorData(char, hero), data, 30, true);
    if (!canReact(char, hero)) invalid("No reaction available for Projected Ward.");
    const before = char.encounter.ward;
    wardAction(char, { type: "project", amount: total() });
    hero.budget.reaction--;
    ward = before - char.encounter.ward;
    let left = ward;
    for (const v of values) {
      const absorbed = Math.min(left, v.amount);
      left -= absorbed;
      v.amount -= absorbed;
    }
  }
  if (!char.revised) adjust();
  const amount = total();
  const temp = Math.min(amount, actor.temp);
  actor.temp -= temp;
  let lost = amount - temp;
  const form = actor.effects.find(e => e.form);
  if (form?.beastHP) {
    const used = Math.min(form.beastHP, lost);
    lost -= used;
    form.beastHP -= used;
  }
  if (form && !form.beastHP && (form.source !== "XPHB" || !actor.temp || actor.tempOwner !== form.parent))
    actor.effects = actor.effects.filter(e => e !== form);
  const fortitude = actor.hp > 0 && lost >= actor.hp && fortitudeSave(data.traits,values,amount,options.critical,
    dc => testParticipant(char,actor,{ ability:"constitution",dc },roll));
  suppressRegeneration(actor,data.traits,values);
  actor.hp = Math.max(fortitude?.success ? 1 : 0, actor.hp - lost);
  return { amount, temp, ward, parts: values, fortitude, hp: actor.hp, evasion: !!evade, leading: !!leading };
}

export function concentrationSave(char, roll = randomDie, sharpen = false) {
  const state = char.encounter;
  const dc = state.concentrationDC;
  if (!dc) return;
  const save = testParticipant(char, participant(char, self), { kind: "save", ability: "constitution", dc }, roll);
  return maintainConcentration(char, save, sharpen);
}

export function hitParticipant(char, actor, parts, options = {}, roll = randomDie) {
  if (!parts.length) return;
  const data = actorData(char, actor);
  const state = char.encounter;
  const { save, reaction, rescue, source, critical, attack, spell, magical } = options;
  for (const part of parts) {
    validDamage(part.type);
    bounded(part.amount, 0, 100000);
  }
  const sourceData = source && actorData(char, source);
  const defense = mitigate(char,actor,data,parts,options,sourceData,roll);
  if (defense) parts = defense.parts;
  let result;
  if (!data.hero) {
    result = creatureDamage(char, actor, data, parts, { ...options, blessed: sourceData?.active("Bless") }, roll);
  } else {
    const dex = save?.half && save.ability === "dexterity";
    const values = dex || !save?.success ? parts : parts.map(p => ({ ...p, amount: save.half ? Math.floor(p.amount / 2) : 0 }));
    if (reaction && (!canReact(char, actor) || !attack && ["Uncanny Dodge","Deflect Attacks"].includes(reaction)))
      invalid("This reaction cannot protect against that effect.");
    const physical = parts.find(p => ["bludgeoning","slashing","piercing"].includes(p.type));
    result = withContext(char, { attack:!!attack, silvered:!!options.silvered, adamantine:!!options.adamantine,
      blessed:!!sourceData?.active("Bless"), good:!!options.good, light:data.light, spellSource: !!spell, magical: !!magical || !!spell,
      sourceVisible: !sourceData || visible(data, sourceData), damage: physical?.type || parts[0].type }, () =>
      damagePacket(char, values, { critical, reaction, rescue, save: options.rescueSave,
        dexSave: dex ? save.success ? "passed" : "failed" : undefined }, roll));
    if (reaction) actor.budget.reaction--;
    if (state.concentrationDC) result.concentration = concentrationSave(char, roll, options.sharpen);
  }
  if (defense) result.reaction = defense.reaction;
  if (result.amount) {
    if (!data.hero) {
      actor.effects = actor.effects.filter(e => !e.untilDamage);
      for (const e of actor.effects) if (e.wakeOnDamage) wakeEffect(actor,e);
    }
    if (sourceData?.effects.some(e => e.breakOnDamageDealt)) {
      const store = sourceData.hero ? state : source;
      store.effects = store.effects.filter(e => !e.breakOnDamageDealt);
    }
    if (!data.hero && actor.effects.some(e => e.concentration)) {
      result.concentration = testParticipant(char,actor,{ ability:"constitution",dc:Math.max(10,Math.floor(result.amount/2)) },roll);
      if (!result.concentration.success) actor.effects = actor.effects.filter(e => !e.concentration);
    }
    actor.damagedTurn = state.turn;
  }
  return result;
}

// Resolve eligibility once, before anyone in a simultaneous area takes damage.
export function sharedEvasion(char, targets, save, ids) {
  if (!ids?.length) return new Set();
  const hero = participant(char, self);
  const s = situation(char);
  if (!Array.isArray(ids) || !targets.includes(hero) || !s.feature("Leading Evasion") || s.incapable ||
      save?.ability !== "dexterity" || !save.half || ids.some(id => id === self ||
        !targets.some(actor => actor.id === id && within(actor, hero, 5)))) invalid("Choose eligible creatures making the same nearby Dexterity save.");
  return new Set(ids);
}
