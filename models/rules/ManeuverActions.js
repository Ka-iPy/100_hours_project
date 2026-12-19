import { distance } from "./Areas.js";
import { inCombat, pay } from "./Budget.js";
import { attacksAvailable, payAttack } from "./Combat.js";
import { invalid, situation } from "./ConditionEngine.js";
import { useCreatureAction } from "./CreatureActions.js";
import { grantTemporary } from "./EncounterDamage.js";
import { within } from "./EncounterRolls.js";
import { companion } from "./ManeuverAttacks.js";
import { leftToMove } from "./Movement.js";
import { expireAfter, followZones, zoneEvents } from "./Ongoing.js";
import { actorData, checkTarget, moveTo, participant, self, visible } from "./Participants.js";
import { elapse } from "./Rest.js";
import { spend } from "./ResourceEngine.js";
import { chooseDie, superiorityOptions, useDie } from "./Superiority.js";

function armorBonus(char, hero, to, maneuver) {
  const effects = actorData(char, to).effects;
  const { name, die } = maneuver;
  const bonus = { key: name, name, maneuverAC: die, caster: self, boardOnly: true, expires: expireAfter(hero, "start") };
  const prior = effects.find(e => e.key === name);
  if (prior) Object.assign(prior, bonus);
  else effects.push(bonus);
}

export function specialManeuver(char, hero, action, loader, roll) {
  if (hero.id !== self) invalid("Choose a maneuver on your turn.");
  const choice = chooseDie(char, action);
  if (choice.kind !== "action") invalid("Choose a standalone maneuver.");
  const { name, revised } = choice;
  const data = actorData(char, hero);
  const result = { name, maneuver: choice };
  const mode = action.mode || "walk";
  if (name === "Evasive Footwork" || name === "Lunging Attack") {
    pay(char, hero, "bonus");
    if (name === "Lunging Attack") {
      if (!Object.hasOwn(data.speed, mode) || !data.speed[mode]) invalid("Choose a speed for Dash.");
      result.additional = data.speed[mode];
      hero.budget.dash += result.additional;
      hero.budget.lunge = { ...useDie(char, choice) };
      delete hero.budget.approach;
    } else {
      hero.disengaged = true;
      armorBonus(char, hero, hero, useDie(char, choice, roll));
    }
    return result;
  }
  const target = participant(char, action.target);
  result.target = target.id;
  if (name === "Bait and Switch") {
    pay(char, hero, "free");
    const other = actorData(char, target);
    if (hero === target || !other.willing || other.unable || !within(hero, target, 5))
      invalid("Choose a willing, capable creature within 5 feet.");
    if (!Object.hasOwn(data.speed, mode) || leftToMove(data, hero.budget, mode) < 5) invalid("Spend at least 5 feet of movement.");
    hero.budget.moved += 5;
    const before = moveTo(char, hero, target.position);
    const old = moveTo(char, target, before);
    const recipient = action.protectAlly ? target : hero;
    result.protected = recipient.id;
    armorBonus(char, hero, recipient, useDie(char, choice, roll));
    result.events = [...zoneEvents(char, hero, "enter", roll, before), ...zoneEvents(char, target, "enter", roll, old),
      ...followZones(char, hero, before, roll)];
  } else if (name === "Rally") {
    companion(char, hero, target.id);
    if (revised && !within(hero, target, 30)) invalid("Choose an ally within 30 feet.");
    pay(char, hero, "bonus");
    useDie(char, choice, roll);
    const bonus = revised ? Math.floor(char.getClassLevel("Fighter") / 2) : char.abilityScores.getModifier("charisma");
    Object.assign(result, grantTemporary(char, target, Math.max(0, choice.die + bonus)));
  } else if (name === "Commander's Strike") {
    companion(char, hero, target.id, revised);
    if (!revised) pay(char, hero, "bonus");
    payAttack(char, hero, null, { index: "command" }, { mode: "normal" });
    useDie(char, choice);
    result.result = useCreatureAction(char, target, {
      action: action.allyAttack, target: action.maneuverTarget, ranged: !!action.ranged,
    }, roll, "command", loader, choice);
  } else invalid("Unknown maneuver.");
  return result;
}

export function braceOptions(char, moved, before, loader) {
  const board = char.encounter.board;
  if (!before || !board || !moved || moved === self || !situation(char).feature("Brace")) return;
  const hero = participant(char, self);
  const target = participant(char, moved);
  if (!hero.budget.reaction || !visible(actorData(char, hero), actorData(char, target))) return;
  const weapons = attacksAvailable(char, loader).filter(a => !a.ranged && !a.unarmed &&
    distance(hero.position, before) > a.reach && within(hero, target, a.reach));
  if (weapons.length) board.brace = { target: moved, weapons: weapons.map(a => a.index) };
}

export const comparisons = ["strength","dexterity","constitution","ac","hp","levels","fighter"];

export function knowEnemy(char, action) {
  const name = "Know Your Enemy";
  const s = situation(char);
  const feature = s.feature(name);
  if (!feature || s.incapable) invalid("Know Your Enemy unavailable.");
  const hero = participant(char, self);
  const target = participant(char, action.target);
  if (target === hero) invalid("Choose another creature.");
  const a = actorData(char, hero), b = actorData(char, target);
  const result = { name, target: target.id };
  if (feature.source.sourceId.endsWith("|XPHB")) {
    checkTarget(a, b, 30, true);
    if (inCombat(char)) pay(char, hero, "bonus");
    if (!char.resources[name]?.currentUses) {
      const die = superiorityOptions(char)?.dice.find(d => d.pool !== "Relentless" && d.left &&
        (action.maneuverPool == null || d.pool === action.maneuverPool));
      if (!die) invalid("Spend a superiority die to recover Know Your Enemy.");
      spend(char, die.pool);
      result.restoredWith = die.pool;
      spend(char, name, -1);
    }
    spend(char, name);
    result.defenses = Object.fromEntries(["immune","vulnerable","resist","conditionImmune"].map(key =>
      [key, [...(b[key] || []), ...(b.conditional?.[key] || []).flatMap(entry =>
        (entry[key] || []).map(type => [type,entry.note].filter(Boolean).join(" ")))] ]));
  } else {
    if (inCombat(char) || !visible(a, b) && (!within(hero, target, 5) || !target.willing))
      invalid("Observe or interact with this creature for one minute outside combat.");
    const picks = action.comparisons;
    if (!Array.isArray(picks) || new Set(picks).size !== 2 || picks.length !== 2 || picks.some(k => !comparisons.includes(k)))
      invalid("Choose two different characteristics.");
    const own = { ...a, levels: char.getTotalLevel(), fighter: char.getClassLevel("Fighter") };
    // Monster stat blocks have a challenge rating, not player class levels.
    result.comparisons = Object.fromEntries(picks.map(key => {
      const value = b[key] ?? 0;
      return [key, value === own[key] ? "equal" : value > own[key] ? "superior" : "inferior"];
    }));
    elapse(char, 10);
  }
  return result;
}
