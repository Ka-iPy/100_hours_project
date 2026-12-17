import { maintainConcentration } from "./ItemBenefits.js";
import { canReact } from "./Budget.js";
import { randomDie, rollDice } from "./CatalogEngine.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";
import { damagePacket, wardAction } from "./DefenseEngine.js";
import { aura, testParticipant, trait, withContext, within } from "./EncounterRolls.js";
import { heal } from "./Life.js";
import { evaluate } from "./ModifierEngine.js";
import { actorData, checkTarget, participant, self, validDamage, visible } from "./Participants.js";

export function healParticipant(char, actor, amount) {
  bounded(amount, 0, 100000);
  const data = actorData(char, actor);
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

function conditional(data, key, type, options) {
  return data.conditional?.[key]?.some(e => {
    if (e.special === "damage from spells") return !!options.spell;
    if (!e[key]?.includes(type)) return false;
    const note = [e.preNote, e.note].join(" ");
    if (/Bless spell/i.test(note)) return options.attack && options.blessed;
    return /nonmagical/.test(note) && (!/attacks/.test(note) || options.attack) && !options.magical && !options.spell &&
      !(options.silvered && /silvered/.test(note)) && !(options.adamantine && /adamantine/.test(note));
  });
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
    const has = key => data[key]?.includes(type) || conditional(data, key, type, options);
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
  actor.hp = Math.max(0, actor.hp - lost);
  return { amount, temp, ward, parts: values, hp: actor.hp, evasion: !!evade, leading: !!leading };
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
  let result;
  if (!data.hero) {
    result = creatureDamage(char, actor, data, parts, { ...options, blessed: sourceData?.active("Bless") }, roll);
  } else {
    const dex = save?.half && save.ability === "dexterity";
    const values = dex || !save?.success ? parts : parts.map(p => ({ ...p, amount: save.half ? Math.floor(p.amount / 2) : 0 }));
    if (reaction && (!canReact(char, actor) || !attack && ["Uncanny Dodge","Deflect Attacks"].includes(reaction)))
      invalid("This reaction cannot protect against that effect.");
    const physical = parts.find(p => ["bludgeoning","slashing","piercing"].includes(p.type));
    result = withContext(char, { spellSource: !!spell, magical: !!magical || !!spell,
      sourceVisible: !sourceData || visible(data, sourceData), damage: physical?.type || parts[0].type }, () =>
      damagePacket(char, values, { critical, reaction, rescue, save: options.rescueSave,
        dexSave: dex ? save.success ? "passed" : "failed" : undefined }, roll));
    if (reaction) actor.budget.reaction--;
    if (state.concentrationDC) result.concentration = concentrationSave(char, roll, options.sharpen);
  }
  if (result.amount) {
    const store = data.hero ? state : actor;
    store.effects = store.effects.filter(e => !e.untilDamage);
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
