import { distance } from "./Areas.js";
import { canReact, pay } from "./Budget.js";
import { situation } from "./ConditionEngine.js";
import { useCreaturePower, usesLeft } from "./CreaturePowers.js";
import { actorData, sameSide, visible } from "./Participants.js";

const reactions = new Set(["Parry","Uncanny Dodge","Tricksy Parry","Deflect Missile","Safe Descent",
  "Protection","Hold the Line","Beginner's Luck (2/Day)","Defensive Rebuke","Reflexive Antennae"]);

export function reactionChoices(data) {
  return (data.actions || []).filter(a => a.cost === "reaction" && reactions.has(a.name)).map(a => a.name);
}

export function prepared(char, actor, name) {
  if (actor.autoReaction !== name || !canReact(char,actor)) return;
  const data = actorData(char,actor);
  const entry = data.actions?.find(a => a.cost === "reaction" && a.name === name);
  return entry && usesLeft(char,actor,data,entry) !== 0 ? entry : undefined;
}

export function allyReaction(char, target, name, attacker) {
  for (const ally of char.encounter.board.actors) {
    if (ally === target || !sameSide(ally,target) || distance(ally.position,target.position) > 5 || !prepared(char,ally,name)) continue;
    if (attacker) {
      const data = actorData(char,ally);
      if (!visible(data,attacker) || (data.hero ? !situation(char).shield : !data.armorItems?.some(n => /^shield$/i.test(n)))) continue;
    }
    pay(char,ally,"reaction");
    return { name, by:ally.id };
  }
}

export function rerollSave(char, actor, test, roll) {
  if (test.success !== false || !test.dice?.length || test.indomitable) return;
  const entry = prepared(char,actor,"Beginner's Luck (2/Day)");
  if (!entry) return;
  pay(char,actor,"reaction");
  useCreaturePower(char,actor,actorData(char,actor),entry,roll);
  const die = roll(20);
  const old = test.value ?? test.natural;
  test.reaction = { name:entry.name, original:test.total, dice:test.dice };
  test.total += die - old;
  test.value = test.natural = die;
  test.dice = [die];
  test.success = test.total >= test.target;
  test.explanation = entry.name + " · rerolled " + old + " → " + die + " · total " + test.total;
}

export function parry(char, actor, target, data, attack, test) {
  if (!test.success || test.critical) return;
  const entry = prepared(char,target,"Parry");
  if (!entry || attack.ranged && !/ranged/i.test(entry.text) || attack.spell && /weapon attack/i.test(entry.text)) return;
  if (/see/i.test(entry.text) && !visible(data,actor)) return;
  if (/wielding|holding/i.test(entry.text)) {
    const melee = /melee weapon/i.test(entry.text);
    const weapon = data.actions.some(a => !a.unavailable && (!melee || a.melee) &&
      (data.held.includes(a.name) || a.name === "Cane" && !data.dropped.some(d => d.name === a.name)));
    if (!weapon && !(data.hero && situation(char).items.some(e => e.wielded && e.item.weaponCategory && (!melee || e.item.type.startsWith("M"))))) return;
  }
  const bonus = Number(/adds (\d+) to/i.exec(entry.text)?.[1]);
  if (!bonus || test.total >= test.target + bonus) return;
  pay(char,target,"reaction");
  test.target += bonus;
  test.success = false;
  test.reaction = { name:entry.name, bonus, by:target.id };
}

export function mitigate(char, actor, data, parts, options, source, roll) {
  const name = actor.autoReaction;
  if (!name || options.reaction || !prepared(char,actor,name)) return;
  const total = parts.reduce((sum,p) => sum+p.amount,0);
  if (!total || options.save?.success && !options.save.half) return;
  let reduction;
  if (name === "Uncanny Dodge" && options.attack && source && visible(data,source))
    reduction = Math.ceil(total / 2);
  else if (name === "Safe Descent" && options.fall && (!data.hero || situation(char).kind !== "HA")) reduction = total;
  else if (name === "Tricksy Parry" && !options.save) reduction = roll(4);
  else if (name === "Deflect Missile" && options.attack && options.ranged && !options.spell) reduction = roll(10)+2;
  else return;
  pay(char,actor,"reaction");
  let left = reduction;
  const reduced = parts.map(p => {
    const used = Math.min(left,p.amount);
    left -= used;
    return { ...p,amount:p.amount-used };
  });
  return { parts:reduced, reaction:{ name, prevented:reduction-left } };
}
