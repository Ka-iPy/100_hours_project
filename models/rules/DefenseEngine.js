import { randomDie, rollDice } from "./CatalogEngine.js";
import { bounded, damageTypes, invalid, situation } from "./ConditionEngine.js";
import { d20Test } from "./RollEngine.js";
import { fortitudeSave, suppressRegeneration } from "./CreatureTraits.js";
import { consumeRollBenefits, withContext } from "./EncounterRolls.js";
import { wakeEffect } from "./CreatureEffects.js";
import { sidekickBlock } from "./SidekickCatalog.js";
import { harmAtZero } from "./Life.js";
import { absorbFormDamage } from "./Forms.js";
import { evaluate } from "./ModifierEngine.js";
import { spend } from "./ResourceEngine.js";

export function wardLimit(char) {
  return Math.max(0, 2 * char.getClassLevel("Wizard") + char.abilityScores.getModifier("intelligence"));
}

export function wardCast(char, spell, payment) {
  if (spell.school !== "A" || !spell.level || !char.getFeature("Arcane Ward") || char.revised && !payment.book) return;
  const state = char.encounter;
  const max = wardLimit(char);
  state.ward = state.ward == null ? max : Math.min(max, state.ward + 2 * (payment.level ?? spell.level));
}

export function wardAction(char, action) {
  const state = char.encounter;
  const s = situation(char);
  if (s.incapable || !s.feature("Arcane Ward") || state.ward == null) invalid("No active ward");
  if (action.type === "project") {
    if (!s.feature("Projected Ward") || state.reactionTurn === state.turn) invalid("Projection unavailable");
    const amount = bounded(action.amount, 1, 100000);
    const absorbed = Math.min(amount, state.ward);
    if (!absorbed) invalid("Ward depleted");
    state.ward -= absorbed;
    state.reactionTurn = state.turn;
    state.lastDefense = "Projected Ward absorbed " + absorbed + " · target takes " + (amount - absorbed);
    return;
  }
  const book = char.spellbooks[char.spellbooks.Wizard?.sharedSlots || "Wizard"];
  const level = bounded(action.level, 1, 9);
  if (!char.revised || state.ward >= wardLimit(char) || !book?.slots.getAvailable(level)) invalid("Cannot restore ward");
  book.slots.use(level);
  state.ward = Math.min(wardLimit(char), state.ward + 2 * level);
}

export function defenses(char) {
  const s = situation(char);
  const reactions = [], rescues = [];
  if (!s.incapable && s.reactionTurn !== s.turn) {
    if (s.feature("Shield Master") && s.shield) reactions.push("Shield Master");
    if (s.feature("Slow Fall")) reactions.push("Slow Fall");
    if (s.feature("Uncanny Dodge") && s.sourceVisible && !s.has("blinded")) reactions.push("Uncanny Dodge");
    if (s.feature("Deflect Attacks") && (s.feature("Deflect Energy") || ["bludgeoning","piercing","slashing"].includes(s.damage)))
      reactions.push("Deflect Attacks");
    if (s.feature("Unscarred Resilience") && char.resources["Unscarred Resilience"]?.currentUses) reactions.push("Unscarred Resilience");
    if (s.feature("Stone's Endurance") && char.resources["Stone's Endurance"]?.currentUses) reactions.push("Stone's Endurance");
  }
  if (char.currentHitPoints > 0) {
    for (const name of ["Undying Sentinel","Relentless Endurance","Hard to Kill"]) {
      if (s.feature(name) && char.resources[name]?.currentUses) rescues.push(name);
    }
    if (s.feature("Relentless Rage") && s.active("Rage")) rescues.push("Relentless Rage");
  }
  return { reactions, rescues, wardMax: s.feature("Arcane Ward") ? wardLimit(char) : 0,
    project: !!s.feature("Projected Ward") && !s.incapable && s.reactionTurn !== s.turn };
}

// All parts of a hit share one reaction, one ward, one death-save event
// and one concentration check. Resistances are resolved per damage type.
export function takeDamage(char, action, die = randomDie) {
  const damage = action.damageType ?? action.damage ?? char.encounter.damage;
  if (!damageTypes.includes(damage)) invalid("Choose a damage type.");
  const fields = { damage, attack:action.attack === true, silvered:action.silvered === true, adamantine:action.adamantine === true,
    magical:action.magical ?? char.encounter.magical, spellSource:action.spell ?? char.encounter.spellSource };
  return withContext(char,fields,() => damagePacket(char,[{ amount:bounded(action.amount,1,100000), type:damage }],action,die));
}

export function damagePacket(char, parts, action = {}, die = randomDie) {
  const state = char.encounter;
  const s = situation(char);
  const { effectiveHP } = evaluate(char);
  const { reaction, rescue } = action;
  const available = defenses(char);
  if (reaction && !available.reactions.includes(reaction)) invalid("Reaction unavailable");
  if (rescue && !available.rescues.includes(rescue)) invalid("Survival feature unavailable");
  const groups = new Map();
  for (const part of parts) {
    if (!damageTypes.includes(part.type)) invalid("Choose a damage type.");
    groups.set(part.type, (groups.get(part.type) || 0) + bounded(part.amount, 0, 100000));
  }
  const values = [...groups].map(([type, amount]) => ({ type, amount }));
  const total = () => values.reduce((n, v) => n + v.amount, 0);
  const subtract = n => {
    for (const v of values) {
      const reduction = Math.min(v.amount, n);
      v.amount -= reduction;
      n -= reduction;
    }
  };
  const halve = () => {
    let carry = 0;
    for (const v of values) {
      const amount = v.amount + carry;
      v.amount = Math.floor(amount / 2);
      carry = amount % 2;
    }
  };
  const steps = values.map(v => v.amount + " " + v.type);
  let roll;
  if (action.dexSave) {
    if (!["passed","failed"].includes(action.dexSave)) invalid("Invalid Dexterity save");
    const passed = action.dexSave === "passed";
    if (reaction && (reaction !== "Shield Master" || !passed)) invalid("Choose a compatible reaction for a Dexterity save");
    const evasion = (s.form || char.sidekick && sidekickBlock(char.sidekick))?.traits?.find(t => t.name === "Evasion");
    const evade = evasion && (!s.incapable || !/incapacitated/i.test(evasion.text)) || s.feature("Evasion") && (!char.revised || !s.incapable) || s.feature("Leading Evasion") && !s.incapable;
    if (passed && (evade || reaction)) subtract(total());
    else if (passed || evade) halve();
    steps.push((reaction || (evade ? "Evasion" : "Dexterity save")) + " · " + action.dexSave + " → " + total());
  } else if (reaction === "Shield Master") invalid("Requires a successful Dexterity save for half damage");
  else if (reaction) {
    if (reaction === "Uncanny Dodge") halve();
    else if (reaction === "Slow Fall") subtract(5 * char.getClassLevel("Monk"));
    else {
      const deflect = reaction === "Deflect Attacks";
      roll = { title: reaction, ...rollDice(deflect ? "1d10" : "1d12", die) };
      subtract(Math.max(0, roll.total + char.abilityScores.getModifier(deflect ? "dexterity" : "constitution") +
        (deflect ? char.getClassLevel("Monk") : 0)));
    }
    steps.push(reaction + " → " + total());
  }
  let resistanceRoll;
  for (const v of values) {
    const probe = Object.create(char);
    probe.encounter = { ...state, damage: v.type };
    const { immune, resist, vulnerable } = evaluate(probe);
    const reduction = state.effects.find(e => e.key === "Resistance" && e.source === "XPHB" && e.choice === v.type);
    if (v.amount && !immune && reduction && !resistanceRoll && state.resistanceTurn !== state.turn) {
      resistanceRoll = rollDice("1d4", die);
      v.amount = Math.max(0, v.amount - resistanceRoll.total);
      steps.push("Resistance −" + resistanceRoll.total);
    }
    v.immune = immune;
    v.resist = resist && !parts.some(p => p.type === v.type && p.ignoreResistance);
    v.vulnerable = vulnerable;
  }
  const adjust = () => {
    for (const v of values) {
      const before = v.amount;
      v.amount = v.immune ? 0 : (v.resist ? Math.floor(before / 2) : before) * (v.vulnerable ? 2 : 1);
      if (before !== v.amount) steps.push(v.type + " → " + v.amount);
    }
  };
  if (char.revised) adjust();
  const ward = s.feature("Arcane Ward") ? Math.min(state.ward || 0, total()) : 0;
  subtract(ward);
  if (ward) steps.push("Arcane Ward absorbed " + ward);
  if (!char.revised) adjust();
  const amount = total();
  const concentration = state.effects.find(e => e.concentration);
  if (amount && concentration && state.concentrationDC) invalid("Resolve the pending concentration save first");
  const temp = Math.min(char.tempHitPoints, amount);
  const beast = state.effects.find(e => e.form)?.beastHP || 0;
  const excess = amount - temp - beast - char.currentHitPoints;
  let recover = 0;
  if (rescue && excess >= 0 && excess < effectiveHP) {
    if (rescue === "Relentless Rage") {
      const dc = state.rageDC || 10;
      const success = bounded(action.save, -100, 1000) >= dc;
      state.rageDC = dc + 5;
      steps.push(rescue + " DC " + dc + (success ? " passed" : " failed"));
      if (success) recover = char.revised ? 2 * char.getClassLevel("Barbarian") : 1;
    } else {
      spend(char, rescue);
      recover = 1 + (char.revised && rescue === "Undying Sentinel" ? 3 * char.getClassLevel("Paladin") : 0);
      steps.push(rescue);
    }
  }
  const innate = !s.form && char.sidekick ? sidekickBlock(char.sidekick).traits : undefined;
  suppressRegeneration(state,innate,values);
  let fortitude;
  if (innate && !recover && char.currentHitPoints > 0 && excess >= 0) {
    fortitude = fortitudeSave(innate,values,amount,action.critical,dc => {
      const result = withContext(char,{ roll:"save",check:"constitution",skill:"none",toolAbility:null,
        testBonus:0,against:"none",magical:false,spellSource:false,advantage:false,disadvantage:false },
        () => d20Test(char,dc,die));
      consumeRollBenefits(char,result);
      return result;
    });
    if (fortitude) {
      if (fortitude.success) recover = 1;
      steps.push("Undead Fortitude DC " + fortitude.target + (fortitude.success ? " passed" : " failed"));
      state.lastTest = fortitude;
    }
  }
  if (reaction) state.reactionTurn = state.turn;
  if (["Stone's Endurance", "Unscarred Resilience"].includes(reaction)) spend(char, reaction);
  if (roll) state.lastRoll = roll;
  if (resistanceRoll) {
    state.lastRoll = { ...resistanceRoll, title: "Resistance" };
    state.resistanceTurn = state.turn;
  }
  if (ward) state.ward -= ward;
  if (amount && concentration && !s.feature("Focused Casting") && !(s.feature("Relentless Hunter") && ["Hunter's Mark","external|Hunter's Mark"].includes(concentration.key))) {
    const dc = Math.max(10, Math.floor(amount / 2));
    state.concentrationDC = char.revised ? Math.min(dc, 30) : dc;
  }
  char.tempHitPoints -= temp;
  const lost = absorbFormDamage(char, amount - temp);
  const before = char.currentHitPoints;
  char.currentHitPoints = Math.min(effectiveHP, Math.max(recover, before - lost));
  const life = harmAtZero(char, { before, damage: lost, critical: action.critical === true, max: effectiveHP });
  if (life.dead) steps.push(life.cause);
  else if (life.failures) steps.push(life.failures + " failed death saves");
  if (amount) {
    state.effects = state.effects.filter(e => !e.untilDamage);
    for (const e of state.effects) if (e.wakeOnDamage) wakeEffect(state,e);
  }
  if (temp) steps.push("Temporary HP absorbed " + temp);
  steps.push(amount + " damage taken", char.currentHitPoints + " HP left");
  state.lastDefense = steps.join(" · ");
  return { amount, ward, temp, parts: values, steps, fortitude, hp: char.currentHitPoints };
}
