import { rollDice } from "./CatalogEngine.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";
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

export function takeDamage(char, action) {
  const state = char.encounter;
  const s = situation(char);
  const { immune, resist, vulnerable, effectiveHP } = evaluate(char);
  const { reaction, rescue } = action;
  const available = defenses(char);
  if (reaction && !available.reactions.includes(reaction)) invalid("Reaction unavailable");
  if (rescue && !available.rescues.includes(rescue)) invalid("Survival feature unavailable");
  let amount = bounded(action.amount, 1, 100000);
  const steps = [amount + " " + s.damage];
  let roll;
  if (action.dexSave) {
    if (!["passed","failed"].includes(action.dexSave)) invalid("Invalid Dexterity save");
    const passed = action.dexSave === "passed";
    if (reaction && (reaction !== "Shield Master" || !passed)) invalid("Choose a compatible reaction for a Dexterity save");
    const evade = s.feature("Evasion") && (!char.revised || !s.incapable) || s.feature("Leading Evasion") && !s.incapable;
    if (passed && (evade || reaction)) amount = 0;
    else if (passed || evade) amount = Math.floor(amount / 2);
    steps.push((reaction || (evade ? "Evasion" : "Dexterity save")) + " · " + action.dexSave + " → " + amount);
  } else if (reaction === "Shield Master") invalid("Requires a successful Dexterity save for half damage");
  else if (reaction) {
    let reduction;
    if (reaction === "Uncanny Dodge") reduction = Math.ceil(amount / 2);
    else if (reaction === "Slow Fall") reduction = 5 * char.getClassLevel("Monk");
    else {
      const deflect = reaction === "Deflect Attacks";
      roll = { title: reaction, ...rollDice(deflect ? "1d10" : "1d12") };
      reduction = roll.total + char.abilityScores.getModifier(deflect ? "dexterity" : "constitution") +
        (deflect ? char.getClassLevel("Monk") : 0);
    }
    amount = Math.max(0, amount - Math.max(0, reduction));
    steps.push(reaction + " → " + amount);
  }
  const reduction = state.effects.find(e => e.key === "Resistance" && e.source === "XPHB" && e.choice === s.damage);
  let resistanceRoll;
  if (amount && !immune && reduction && state.resistanceTurn !== state.turn) {
    resistanceRoll = rollDice("1d4");
    amount = Math.max(0, amount - resistanceRoll.total);
    steps.push("Resistance −" + resistanceRoll.total);
  }
  const adjust = n => immune ? 0 : (resist ? Math.floor(n / 2) : n) * (vulnerable ? 2 : 1);
  if (char.revised) amount = adjust(amount);
  const ward = s.feature("Arcane Ward") ? Math.min(state.ward || 0, amount) : 0;
  amount -= ward;
  if (ward) steps.push("Arcane Ward absorbed " + ward);
  if (!char.revised) amount = adjust(amount);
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
  if (reaction) state.reactionTurn = state.turn;
  if (["Stone's Endurance", "Unscarred Resilience"].includes(reaction)) spend(char, reaction);
  if (roll) state.lastRoll = roll;
  if (resistanceRoll) {
    state.lastRoll = { ...resistanceRoll, title: "Resistance" };
    state.resistanceTurn = state.turn;
  }
  if (ward) state.ward -= ward;
  if (amount && concentration && !(s.feature("Relentless Hunter") && ["Hunter's Mark","external|Hunter's Mark"].includes(concentration.key))) {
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
  if (temp) steps.push("Temporary HP absorbed " + temp);
  steps.push(amount + " damage taken", char.currentHitPoints + " HP left");
  state.lastDefense = steps.join(" · ");
}
