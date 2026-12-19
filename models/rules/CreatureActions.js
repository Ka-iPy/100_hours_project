import { distance, inArea } from "./Areas.js";
import { isItemReaction, onWeaponHit } from "./ItemBenefits.js";
import { hostile } from "./AttackBenefits.js";
import { chooseDie, useDie } from "./Superiority.js";
import { heroAttack, payAttack } from "./Combat.js";
import { pay } from "./Budget.js";
import { bounded, damageTypes, invalid, situation } from "./ConditionEngine.js";
import { rustOnHit, rustTouch } from "./Corrosion.js";
import { approachAttack } from "./CreatureTraits.js";
import { creatureEffects, creatureSave } from "./CreatureEffects.js";
import { creatureUtility, useUtility } from "./CreatureUtilities.js";
import { useCreaturePower, usesLeft } from "./CreaturePowers.js";
import { sizes } from "./Creatures.js";
import { damageRoll, helpedDamage, hitParticipant, sharedEvasion } from "./EncounterDamage.js";
import { attackTest, testParticipant } from "./EncounterRolls.js";
import { multiattackPlans } from "./Multiattack.js";
import { storeFor } from "./Ongoing.js";
import { actorData, checkTarget, participant, position, sameSide, self } from "./Participants.js";

export function supportsAction(entry) {
  if (entry.unavailable) return false;
  if (entry.name === "Antennae" && entry.save?.ability === "dexterity" && /nonmagical.*metal/i.test(entry.text)) return true;
  return (entry.hit != null || entry.save?.ability) && (entry.damage.length || entry.conditions.length || entry.recurring) &&
    entry.damage.every(d => damageTypes.includes(d.type) && (d.fixed != null || /^\d{1,2}d\d{1,3}(?:[+-]\d+)?$/.test(d.expression))) &&
    (entry.limit?.deplete || !/\b(?:swallowed|swallows|roll a d\d+|rolls? on the following)\b/i.test(entry.text));
}

export function creatureActions(data, char, actor) {
  const actions = data.actions || [];
  return actions.map((entry, index) => {
    const supported = action => supportsAction(action) &&
      !(action.exclusive && actor && char.encounter.board.actors.some(target =>
        storeFor(char,target).effects.some(e => e.origin === actor.id + "|" + action.name))) && !data.dropped?.some(d => d.name === action.name) &&
      (!action.name.includes("(Requires Alter Self)") || data.active?.("Alter Self"));
    const plans = multiattackPlans(actions,entry).filter(p => p.sequence.every(n => supported(actions[n])));
    const sequence = plans[0]?.sequence || [];
    const utility = creatureUtility(entry);
    const emerging = entry.name === "Shell Defense" && data.active?.(entry.name);
    const enabled = plans.length > 0 || !!supported(entry) || !!utility;
    return { index, name: entry.name, text: entry.text, area: entry.area, cost: emerging ? "bonus" : entry.cost, enabled, sequence, plans,
      utility, emerging, damageChoices:entry.damageChoices,
      left: usesLeft(char, actor, data, entry), max: entry.limit?.uses,
      hit: entry.hit, dc: entry.save?.dc, adjustment: entry.damage[0]?.adjustment,
      canReact: !!entry.melee && !!supportsAction(entry), recharge: entry.recharge };
  });
}

function rollParts(entry, data, critical, roll, test, action) {
  const parts = entry.damage.filter((d, i, arr) => {
    if (i > 0 && i === arr.length - 1 && /(?:had|has) advantage on the attack roll/i.test(entry.text))
      return test?.mode === "Advantage";
    if (i < 2 && arr.length > 1 && /if used with two hands/i.test(entry.text) && arr[0].type === arr[1].type)
      return i === Number(!!action?.versatile && !action.ranged);
    if (entry.name === "Quantum Strike" && arr.length === 2) return i === Number(sizes.indexOf(data.size) >= 2);
    if (!entry.charged && arr.length === 2 && /or .*?(?:if|when) (?:used|the|it)/i.test(entry.text) && arr[0].type === arr[1].type)
      return i === Number(/bloodied/i.test(entry.text) && data.hp <= data.maxHP / 2);
    return true;
  });
  return parts.map(d => ({ ...damageRoll(d.expression ?? d.fixed, d.type, critical && !d.onSave, roll, d.adjustment || 0), save: !!d.onSave }));
}

export function burst(char, actor, entry, action, roll, loader) {
  const data = actorData(char,actor);
  const area = entry.area;
  const anchor = () => participant(char,action.target).position;
  const point = area.self ? actor.position : action.point ? position(action.point) : anchor();
  if (area.ground && point.z) invalid("Choose a point on the ground.");
  if (area.sight && !action.point) checkTarget(data,actorData(char,participant(char,action.target)),area.range,true);
  if (!area.self && distance(actor.position,point) > area.range) invalid("Choose an area origin in range.");
  let aim;
  if (["line","cone"].includes(area.type)) {
    aim = action.aim ? position(action.aim) : anchor();
    if (!distance(aim,point)) invalid("Choose a direction.");
  }
  const inside = char.encounter.board.actors.filter(other => {
    if (entry.cost === "trait" && (other.id === self ? char.encounter.life.dead : !other.hp)) return false;
    if (area.self && actor === other || area.hostile && sameSide(actor,other) || other.cover === 99 && other !== actor) return false;
    if (!inArea(other.position,point,area,aim)) return false;
    if (entry.name === "Spores (1/Day)" && ["construct","elemental","plant","undead"].includes(actorData(char,other).type)) return false;
    return true;
  });
  let targets = inside;
  if (area.choose) {
    const ids = action.chosen ?? [action.target];
    if (!Array.isArray(ids) || new Set(ids).size !== ids.length || ids.length > inside.length ||
        ids.some(id => !inside.some(other => other.id === id))) invalid("Choose participants in the area.");
    targets = inside.filter(other => ids.includes(other.id));
  }
  const cloud = entry.name.startsWith("Fetid Cloud") && /starts its turn/i.test(entry.text);
  const plants = entry.name === "Entangling Plants";
  if (!targets.length && entry.cost === "trait") return { name:entry.name, attacks:[] };
  if (!targets.length && !cloud && !plants) invalid("No eligible creatures in that area.");
  const leading = sharedEvasion(char, targets, entry.save, action.shareEvasion);
  const supply = useCreaturePower(char,actor,data,entry,roll);
  if (cloud || plants) {
    const name = plants ? "Entangling Plants" : "Fetid Cloud";
    const zone = { name, area, point: { ...point }, triggers: cloud ? ["start"] : [], caster: actor.id };
    if (cloud) Object.assign(zone,{ save:entry.save, conditions:["poisoned"], corners:true });
    const key = "Creature area|" + name + "|" + actor.id;
    char.encounter.effects.push({ name, key, zone, boardOnly:true, remaining:10, born:char.encounter.turn, tickActor:actor.id });
    if (cloud) return { name, area, point, applied:"Cloud for 1 minute" };
  }
  const rolls = rollParts(entry,data,false,roll);
  const attacks = targets.map(target => {
    const options = target.id === self ? action : { project: action.project && action.target === target.id };
    return resolve(char,actor,target,entry,options,roll,loader,null,{ rolls, leading: leading.has(target.id) });
  });
  return { name: entry.name, area, point, aim, attacks, supply };
}

function resolve(char, actor, target, entry, action, roll, loader, command, shared) {
  const data = actorData(char, actor);
  const victim = actorData(char, target);
  if (!shared && actor === target) invalid("Choose another creature.");
  if (entry.damageChoices) {
    const type = action.damageChoice ?? entry.damageChoices[0];
    if (!entry.damageChoices.includes(type)) invalid("Choose a listed damage type.");
    entry = { ...entry, damage:entry.damage.map(d => ({ ...d,type })) };
  }
  const ranged = !!entry.range && (!entry.melee || action.ranged === true);
  const feet = shared ? distance(actor.position,target.position) : checkTarget(data, victim, ranged ? entry.longRange : entry.reach, /can see/i.test(entry.text));
  if (/one .*?(?:or smaller|or Tiny) creature/i.test(entry.text) && entry.maxSize && sizes.indexOf(victim.size) > sizes.indexOf(entry.maxSize))
    invalid("That participant is too large.");
  if (/against a prone|one prone|target must be prone/i.test(entry.text) && !victim.has("prone")) invalid("Requires a prone target.");
  if (!shared) useCreaturePower(char, actor, data, entry, roll);
  if (entry.hit != null) entry = approachAttack(actor,data,target,victim,entry,ranged);
  const result = { name: entry.name, target: target.id, charge:entry.charged };
  const counter = ["Parry","Riposte"].includes(action.reaction);
  if (counter && (ranged || target.id !== self || entry.hit == null || actor.id === self))
    invalid("Choose a reaction to a melee attack against you.");
  if (entry.cost !== "trait") hostile(char, actor, target);
  if (entry.name === "Antennae") return rustTouch(char,actor,target,entry,action.rustItem,loader,roll);
  if (entry.hit != null) {
    if (action.defend) {
      const protector = participant(char, self);
      if (actor === protector || target === protector || char.sidekick?.martialRole !== "Defender" ||
          !situation(char).feature("Martial Role")) invalid("Defend another target as a Warrior sidekick.");
      checkTarget(actorData(char, protector), data, 5, true);
      pay(char, protector, "reaction");
    }
    result.test = attackTest(char, actor, target, { hit: entry.hit, ability: entry.ability, ranged,
      disadvantage: action.defend || ranged && feet > entry.range }, roll);
    if (action.defend) result.test.defender = self;
    if (!result.test.success) {
      if (action.reaction === "Riposte")
        result.counter = heroAttack(char, target, actor, { index: action.counterIndex ?? -1, maneuverPool: action.maneuverPool },
          loader, roll, "Riposte");
      return result;
    }
    if (target.id === self && isItemReaction(action.reaction))
      result.item = onWeaponHit(char, actor, action, !ranged, feet, roll);
  }
  const magical = data.hero && !!situation(char).feature("Primal Strike") ||
    data.traits?.some(t => t.name === "Magic Weapons");
  const options = { source: actor, ranged, leading: shared?.leading, attack: !!result.test, critical: result.test?.critical, magical,
    ...(target.id === self ? { reaction: counter || isItemReaction(action.reaction) ? undefined : action.reaction,
      sharpen: action.reaction === "Mind Sharpener", rescue: action.rescue, rescueSave: action.rescueSave } :
      { project: action.project === true }) };
  const rolls = shared ? shared.rolls.map(p => ({ ...p })) : rollParts(entry,data,options.critical,roll,result.test,action);
  rolls.push(...helpedDamage(char, actor, target, result.test, rolls[0]?.type, roll));
  if (command && result.test && rolls.length) {
    const extra = damageRoll("1d" + command.sides, rolls[0].type, result.test.critical, roll);
    command.die = extra.amount;
    rolls.push({ ...extra, name: command.name });
  }
  result.rolls = rolls;
  const first = rolls.filter(p => !p.save);
  if (action.reaction === "Parry" && first.some(p => p.amount > 0)) {
    const choice = chooseDie(char, action, "Parry");
    const ability = action.maneuverAbility || (choice.revised && victim.strength > victim.dexterity ? "strength" : "dexterity");
    if (!choice.revised && ability !== "dexterity") invalid("This version of Parry requires Dexterity.");
    pay(char, target, "reaction");
    result.maneuver = useDie(char, choice, roll);
    choice.ability = ability;
    let left = Math.max(0, choice.die + char.abilityScores.getModifier(ability));
    choice.reduction = 0;
    for (const part of first) {
      const amount = Math.min(left, part.amount);
      part.amount -= amount;
      choice.reduction += amount;
      left -= amount;
    }
  }
  if (first.length) result.damage = hitParticipant(char, target, first, options, roll);
  const save = entry.save;
  if (save?.ability) {
    actor.budget.forcedSave = true;
    result.save = creatureSave(char,actor,target,entry,action,roll);
  }
  const after = rolls.filter(p => p.save);
  if (after.length) result.secondary = hitParticipant(char, target, after, { ...options, attack: false,
    save: result.save, reaction: !first.length ? options.reaction : undefined, project: !first.length && options.project, critical: false }, roll);
  creatureEffects(char,actor,target,entry,action,result,roll);
  if (entry.follow && actorData(char,target).has("prone") && actor.budget.bonus)
    actor.budget.followUp = { name:entry.follow, target:target.id };
  if (result.test?.success) result.rust = rustOnHit(char,actor,victim,{ name:entry.name, magical, ranged, thrown:entry.melee },loader,roll);
  return result;
}

export function useCreatureAction(char, actor, action, roll, reaction, loader, command) {
  const data = actorData(char, actor);
  const actions = data.actions || [];
  const index = bounded(action.action, 0, actions.length - 1);
  const entry = actions[index];
  const option = creatureActions(data,char,actor)[index];
  if (!option.enabled || (command ? option.sequence.length || entry.hit == null : reaction && !option.canReact)) invalid("Choose a supported creature action.");
  if (option.utility) {
    if (reaction || command) invalid("This ability cannot replace an attack.");
    return useUtility(char,actor,entry,option.utility,action,roll,(attack,target) =>
      resolve(char,actor,target,attack,action,roll,loader));
  }
  const plan = option.plans.length ? option.plans[bounded(action.plan ?? 0, 0, option.plans.length - 1)] : null;
  const sequence = plan?.sequence || [index];
  if (sequence.length > 1 && data.active("Slow")) invalid("Slow limits this creature to one attack.");
  const ids = action.targets || [action.target];
  if (!Array.isArray(ids) || ![1, sequence.length].includes(ids.length)) invalid("Choose one target or one per action.");
  if (plan?.follow && ids.length > 1 && ids.at(-1) !== ids.at(-2)) invalid("Follow up against the same target.");
  if (/can't make both attacks against the same target/i.test(entry.text) && new Set(ids).size < 2)
    invalid("Choose different targets.");
  if (action.followUp) {
    const offer = actor.budget.followUp;
    if (!offer || reaction || command || entry.name !== offer.name || ids[0] !== offer.target ||
        !actorData(char,participant(char,offer.target)).has("prone")) invalid("Choose the available follow-up attack.");
    pay(char,actor,"bonus");
    delete actor.budget.followUp;
  } else if (data.sidekick && entry.hit != null && entry.cost === "action" && sequence.length === 1) {
    const mode = reaction ? "normal" : action.mode || "normal";
    if (!["normal","haste"].includes(mode)) invalid("Choose Attack or Haste.");
    payAttack(char, actor, null, { index: "creature|" + index, ranged: !entry.melee || action.ranged === true }, { mode }, reaction);
  } else {
    if (data.sidekick && entry.name === "Multiattack") {
      if (actor.budget.attackAction) invalid("Extra Attack and Multiattack cannot be combined.");
      actor.budget.multiattack = true;
    }
    pay(char, actor, reaction ? "reaction" : entry.cost);
  }
  if (entry.area) return burst(char,actor,entry,action,roll,loader);
  const attacks = [];
  const count = plan?.die ? roll(plan.die) : sequence.length;
  for (const [i, n] of sequence.slice(0,count).entries()) {
    if (plan?.follow && i === count - 1 && !attacks[i-1].test?.success) break;
    const target = participant(char, ids[i] ?? ids[0]);
    if (i && attacks.some(a => a.item?.after) && actions[n].melee &&
        !action.ranged && distance(actor.position, target.position) > actions[n].reach) {
      attacks.push({ name: actions[n].name, target: target.id, prevented: "Pushed out of reach" });
      continue;
    }
    const options = i === (action.reactAt ?? 0) ? { ...action } : {};
    if (plan) options.ranged = plan.ranged[i];
    if (actions[n].name === "Antennae") {
      options.rustItem = action.rustItems?.[i] ?? action.rustItem;
      if (attacks.some(a => a.target === target.id && a.rust?.broken && a.rustItem === options.rustItem)) continue;
    }
    attacks.push(resolve(char, actor, target, actions[n], options, roll, loader, command));
    if (actorData(char, actor).unable || data.form && !actorData(char, actor).form) break;
  }
  return { name: entry.name, attacks };
}

export function escape(char, actor, action, roll) {
  const store = storeFor(char, actor);
  const effect = store.effects.find(e => e.escape && (!action.key || e.key === action.key));
  if (!effect) invalid("No available escape check.");
  pay(char, actor);
  const skill = action.skill === "acrobatics" ? "acrobatics" : "athletics";
  const contest = effect.contest && testParticipant(char, participant(char, effect.grappler),
    { kind: "check", skill: "athletics", ability: "strength" }, roll);
  const test = testParticipant(char, actor, { kind: "check", skill, dc: contest ? Math.max(0, contest.total + 1) : effect.escape,
    ability: skill === "acrobatics" ? "dexterity" : "strength" }, roll);
  if (test.success) store.effects = store.effects.filter(e => e.origin !== effect.origin);
  return { name: effect.name, test, contest };
}
