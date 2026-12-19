import { displace } from "./AttackBenefits.js";
import { canReact, pay } from "./Budget.js";
import { invalid, situation } from "./ConditionEngine.js";
import { sizes } from "./Creatures.js";
import { damageRoll, hitParticipant } from "./EncounterDamage.js";
import { testParticipant, within } from "./EncounterRolls.js";
import { handsUsed } from "./Hands.js";
import { expireAfter } from "./Ongoing.js";
import { actorData, applyCondition, checkTarget, modifier, participant, sameSide, self, visible } from "./Participants.js";
import { addDie, chooseDie, useDie } from "./Superiority.js";

const saves = {
  "Disarming Attack": "strength", "Goading Attack": "wisdom", "Menacing Attack": "wisdom",
  "Pushing Attack": "strength", "Trip Attack": "strength",
};
const effects = { "Disarming Attack": "disarmed", "Trip Attack": "prone", "Menacing Attack": "frightened" };
const onAttempt = ["Lunging Attack","Feinting Attack","Quick Toss","Riposte","Brace"];

export function companion(char, hero, id, willing = false) {
  const actor = participant(char, id);
  const ally = actorData(char, actor);
  if (hero === actor || (willing ? !ally.willing : !sameSide(hero, actor)) ||
      !visible(ally, actorData(char, hero)) && (ally.has("deafened") || char.encounter.silenced))
    invalid("Choose a companion who can see or hear you.");
  return actor;
}

// Validate optional decisions before the d20. The actual hit and miss
// triggers below decide whether to spend the selected die.
export function prepareManeuver(char, actor, target, attack, action, reaction) {
  const counter = ["Riposte","Brace"].includes(reaction);
  const b = actor.budget;
  const lunge = b.lunge && b.approach && !attack.ranged && !reaction && !attack.spell &&
    (!action.mode || action.mode === "normal") && action.lunge !== false;
  delete b.approach;
  if (!action.maneuver && !counter) {
    if (!lunge) return;
    return b.lunge;
  }
  if (counter && action.maneuver) invalid("Only one maneuver per attack.");
  if (target === actor) invalid("Choose another target for the maneuver.");
  const choice = chooseDie(char, action, counter ? reaction : action.maneuver);
  const { name, revised } = choice;
  if (counter ? attack.ranged || name === "Brace" && attack.unarmed :
      choice.kind !== "attack" || attack.spell && !choice.spell)
    invalid("Choose a maneuver that applies to this attack.");
  if (["Grappling Strike","Sweeping Attack","Lunging Attack"].includes(name) && attack.ranged)
    invalid("Choose a melee attack.");
  if (["Lunging Attack","Grappling Strike","Feinting Attack","Quick Toss"].includes(name) && reaction)
    invalid("Choose a maneuver available on a reaction attack.");
  if (name === "Feinting Attack") {
    if (!within(actor, target, 5)) invalid("Feint against a creature within 5 feet.");
    pay(char, actor, "bonus");
    attack.advantage = true;
  }
  if (name === "Lunging Attack") attack.reach += 5;
  if (name === "Quick Toss" && (!attack.thrown || !attack.ranged || action.mode && action.mode !== "normal"))
    invalid("Use Quick Toss with a thrown weapon.");
  if (name === "Grappling Strike") {
    const data = actorData(char, actor);
    const held = char.encounter.board.actors.filter(a => a.effects.some(e => e.grappler === actor.id)).length;
    if (handsUsed(situation(char).items) + held >= 2 || !within(actor, target, 5) ||
        sizes.indexOf(actorData(char, target).size) > sizes.indexOf(data.size) + 1)
      invalid("Grappling Strike requires a free hand and an eligible target within 5 feet.");
    if (!b.bonus) invalid("No bonus action left for Grappling Strike.");
  }
  if (name === "Sweeping Attack") {
    const other = participant(char, action.maneuverTarget);
    if ([actor,target].includes(other) || !within(target, other, 5)) invalid("Choose another creature within 5 feet of the target.");
    checkTarget(actorData(char, actor), actorData(char, other), attack.reach);
    choice.other = other.id;
  }
  if (name === "Disarming Attack") {
    const held = actorData(char, target).held || [];
    const item = action.disarm || held[0];
    if (!item || !held.includes(item)) invalid("Choose an object the target is holding.");
    choice.item = item;
  }
  if (name === "Maneuvering Attack") {
    const ally = companion(char, actor, action.maneuverTarget, revised);
    if (ally === target || !canReact(char, ally)) invalid("Choose a companion with a reaction.");
    choice.other = ally.id;
  }
  if (name === "Pushing Attack") {
    choice.feet = action.maneuverFeet ?? 15;
    if (![0,5,10,15].includes(choice.feet)) invalid("Push up to 15 feet.");
  }
  if (onAttempt.includes(name)) useDie(char, choice);
  return choice;
}

export function resolveManeuver(char, actor, target, attack, result, choice, roll) {
  if (!choice) return;
  const { name } = choice;
  const { test } = result;
  if (name === "Precision Attack") {
    if (test.success) return;
    addDie(test, useDie(char, choice, roll));
    result.maneuver = choice;
    return;
  }
  if (choice === actor.budget.lunge) {
    if (!test.success) return;
    delete actor.budget.lunge;
  }
  if (!test.success && !onAttempt.includes(name)) return;
  if (!onAttempt.includes(name)) useDie(char, choice);
  result.maneuver = choice;
  if (!test.success || name === "Grappling Strike") return;
  if (name === "Sweeping Attack") {
    const other = participant(char, choice.other);
    const data = actorData(char, other);
    const ac = data.ac + data.cover;
    choice.hit = test.critical || test.total >= ac;
    if (choice.hit) {
      choice.die = roll(choice.sides);
      choice.damage = hitParticipant(char, other, [{ amount: choice.die, type: attack.type }],
        { source: actor, attack: true, magical: attack.magical, silvered: attack.silvered, adamantine: attack.adamantine }, roll);
    }
    return;
  }
  const extra = damageRoll("1d" + choice.sides, attack.type, test.critical, roll);
  choice.die = extra.amount;
  return { ...extra, name };
}

function grapple(char, actor, target, choice, roll) {
  pay(char, actor, "bonus");
  const data = actorData(char, target);
  const bonus = skill => Number(data.skills?.[skill] ?? modifier(data, skill === "athletics" ? "strength" : "dexterity"));
  const strength = bonus("athletics") >= bonus("acrobatics");
  choice.die = roll(choice.sides);
  const test = choice.test = testParticipant(char, actor,
    { kind: "check", skill: "athletics", ability: "strength", bonus: choice.die }, roll);
  choice.contest = testParticipant(char, target, { kind: "check", skill: strength ? "athletics" : "acrobatics",
    ability: strength ? "strength" : "dexterity" }, roll);
  if (test.total > choice.contest.total)
    choice.condition = applyCondition(target, data, "grappled", choice.name,
      { boardOnly: true, caster: actor.id, grappler: actor.id, contest: true, reach: 5, escape: choice.dc });
}

export function finishManeuver(char, actor, target, result, roll) {
  const choice = result.maneuver;
  if (!choice || !result.test?.success) return;
  const { name, dc } = choice;
  const victim = actorData(char, target);
  if (name === "Grappling Strike") return grapple(char, actor, target, choice, roll);
  if (name === "Maneuvering Attack") {
    char.encounter.board.maneuverMove = { actor: choice.other, avoid: target.id, turn: char.encounter.turn };
    return;
  }
  if (["Trip Attack","Pushing Attack"].includes(name) && ["H","G"].includes(victim.size)) {
    choice.prevented = "Too large";
    return;
  }
  if (saves[name]) {
    actor.budget.forcedSave = true;
    choice.save = testParticipant(char, target, { ability: saves[name], dc,
      context: { against: effects[name] || "none" } }, roll);
    if (choice.save.success) return;
  }
  const fields = { boardOnly: true, caster: self };
  if (name === "Pushing Attack" && choice.feet) choice.movement = displace(char, actor, target, choice.feet, roll);
  if (name === "Trip Attack") choice.condition = applyCondition(target, victim, "prone", name, fields);
  if (name === "Menacing Attack")
    choice.condition = applyCondition(target, victim, "frightened", name, { ...fields, expires: expireAfter(actor) });
  if (name === "Disarming Attack") {
    (target.dropped ??= []).push({ name: choice.item, position: { ...target.position } });
    choice.dropped = choice.item;
  }
  if (["Distracting Strike","Goading Attack"].includes(name)) {
    const expires = expireAfter(actor, name === "Goading Attack" ? "end" : "start");
    const prior = victim.effects.find(e => e.key === name);
    if (prior) prior.expires = expires;
    else victim.effects.push({ key: name, name, expires, ...fields });
  }
}
