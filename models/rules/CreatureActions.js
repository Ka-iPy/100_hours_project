import { distance } from "./Areas.js";
import { avoidProne, isItemReaction, onWeaponHit } from "./ItemBenefits.js";
import { hostile } from "./AttackBenefits.js";
import { pay } from "./Budget.js";
import { bounded, conditions, damageTypes, invalid, situation } from "./ConditionEngine.js";
import { sizes } from "./Creatures.js";
import { damageRoll, hitParticipant } from "./EncounterDamage.js";
import { attackTest, testParticipant } from "./EncounterRolls.js";
import { expireAfter, storeFor } from "./Ongoing.js";
import { actorData, applyCondition, checkTarget, participant, self } from "./Participants.js";

const counts = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

// Only schedule actions actually named by the Multiattack. Some stat blocks
// offer a menu or a conditional replacement. Never guess from list order.
export function sequenceFor(actions, action) {
  if (action.name !== "Multiattack") return [];
  const text = action.text.toLowerCase().split(".")[0];
  const sequence = [];
  for (const match of text.matchAll(/\b(one|two|three|four|five|six|uses) (?:with (?:its|a|the) )?([^,.]+)/g)) {
    let tail = match[2].replace(/^(?:two|three|four|five|six) attacks: /, "");
    const expected = /^attacks: /.test(tail);
    const entries = expected ? tail.slice(9).split(/ and /) : [match[1] + " " + tail, ...tail.split(/ and /).slice(1)];
    for (const part of entries) {
      const split = /^(one|two|three|four|five|six|uses) (?:with (?:its|a|the) )?(.+)$/.exec(part);
      if (!split) continue;
      const name = split[2].split(/ attacks?\b| and /)[0].trim();
      const found = actions.findIndex(a => a.name.toLowerCase() === name || a.name.toLowerCase() + "s" === name);
      if (found >= 0 && actions[found] !== action && actions[found].cost === "action")
        sequence.push(...Array(counts[split[1]] || 1).fill(found));
    }
  }
  return sequence.length > 1 && sequence.length <= 10 ? sequence : [];
}

export function supportsAction(entry) {
  return (entry.hit != null || entry.save?.ability) && (entry.damage.length || entry.conditions.length) &&
    entry.damage.every(d => damageTypes.includes(d.type) && (d.fixed != null || /^\d{1,2}d\d{1,3}(?:[+-]\d+)?$/.test(d.expression))) &&
    !/\b(?:swallowed|swallows|roll a d\d+|rolls? on the following)\b/i.test(entry.text);
}

export function creatureActions(data) {
  const actions = data.actions || [];
  return actions.map((entry, index) => {
    const sequence = sequenceFor(actions, entry);
    const enabled = sequence.length ? sequence.every(n => supportsAction(actions[n])) : !!supportsAction(entry);
    return { index, name: entry.name, text: entry.text, cost: entry.cost, enabled, sequence,
      canReact: !!entry.melee && !!supportsAction(entry), recharge: entry.recharge };
  });
}

function conditionOptions(char, actor, target, entry, save) {
  const options = { maxSize: entry.maxSize, boardOnly: true, caster: actor.id };
  const text = entry.text;
  if (/until the (?:start|end) of .*?next turn/i.test(text)) {
    const phase = text.includes("until the start") ? "start" : "end";
    options.expires = expireAfter(/until the (?:start|end) of (?:its|the target)/i.test(text) ? target : actor, phase);
  } else if (/for 1 minute/i.test(text)) {
    options.remaining = 10;
    options.born = char.encounter.turn;
  }
  if (save && /repeat.*sav/i.test(text)) options.repeat = { phase: "end", save: { ability: save.ability, dc: save.dc } };
  const escape = /\bescape (\d+)/i.exec(text);
  if (escape) options.escape = Number(escape[1]);
  if (entry.conditions.includes("grappled")) Object.assign(options, { grappler: actor.id, reach: entry.reach });
  return options;
}

function resolve(char, actor, target, entry, action, roll) {
  const data = actorData(char, actor);
  const victim = actorData(char, target);
  if (actor === target) invalid("Choose another creature.");
  if (actor.recharge?.includes(entry.name)) invalid("This ability is recharging.");
  const ranged = !!entry.range && (!entry.melee || action.ranged === true);
  const feet = checkTarget(data, victim, ranged ? entry.longRange : entry.reach, /can see/i.test(entry.text));
  if (/one .*?or smaller creature/i.test(entry.text) && entry.maxSize && sizes.indexOf(victim.size) > sizes.indexOf(entry.maxSize))
    invalid("That participant is too large.");
  if (/against a prone|one prone|target must be prone/i.test(entry.text) && !victim.has("prone")) invalid("Requires a prone target.");
  if (entry.recharge) (actor.recharge ??= []).push(entry.name);
  const result = { name: entry.name, target: target.id };
  hostile(char, actor, target);
  if (entry.hit != null) {
    result.test = attackTest(char, actor, target, { hit: entry.hit, ranged, disadvantage: ranged && feet > entry.range }, roll);
    if (!result.test.success) return result;
    if (target.id === self && isItemReaction(action.reaction))
      result.item = onWeaponHit(char, actor, action, !ranged, feet, roll);
  }
  const magical = data.hero && !!situation(char).feature("Primal Strike") ||
    data.traits?.some(t => t.name === "Magic Weapons");
  const options = { source: actor, attack: !!result.test, critical: result.test?.critical, magical,
    ...(target.id === self ? { reaction: isItemReaction(action.reaction) ? undefined : action.reaction,
      sharpen: action.reaction === "Mind Sharpener", rescue: action.rescue, rescueSave: action.rescueSave } :
      { project: action.project === true }) };
  const parts = entry.damage.filter((d, i, arr) => {
    if (arr.length === 2 && /or .*?(?:if|when) (?:used|the|it)/i.test(entry.text) && arr[0].type === arr[1].type)
      return i === Number(/bloodied/i.test(entry.text) && data.hp <= data.maxHP / 2);
    return true;
  });
  const rolls = parts.map(d => ({ ...damageRoll(d.expression ?? d.fixed, d.type, options.critical && !d.onSave, roll), save: !!d.onSave }));
  result.rolls = rolls;
  const first = rolls.filter(p => !p.save);
  if (first.length) result.damage = hitParticipant(char, target, first, options, roll);
  const save = entry.save;
  if (save?.ability) {
    actor.budget.forcedSave = true;
    result.save = { ...save, ...testParticipant(char, target, { ...save,
      context: { against: entry.conditions[0] || "none" } }, roll) };
  }
  const after = rolls.filter(p => p.save);
  if (after.length) result.secondary = hitParticipant(char, target, after, { ...options, attack: false,
    save: result.save, reaction: !first.length ? options.reaction : undefined, project: !first.length && options.project, critical: false }, roll);
  const restricted = /reduces? the target to 0|(?:target|creature) drops to 0/i.test(entry.text);
  if (!result.save?.success && (!restricted || !actorData(char, target).hp)) {
    const options = conditionOptions(char, actor, target, entry, result.save);
    result.conditions = [];
    for (const name of entry.conditions.filter(c => conditions.includes(c))) {
      if (name === "restrained" && options.grappler && !actorData(char, target).has("grappled")) continue;
      if (name === "prone" && target.id === self && action.reaction === "Armor of Magical Strength" && !victim.has("prone")) {
        result.item = { name: avoidProne(char), prevented: name };
        continue;
      }
      result.conditions.push(applyCondition(target, actorData(char, target), name, actor.id + "|" + entry.name, options));
    }
  }
  return result;
}

export function useCreatureAction(char, actor, action, roll, reaction) {
  const data = actorData(char, actor);
  const actions = data.actions || [];
  const index = bounded(action.action, 0, actions.length - 1);
  const entry = actions[index];
  const option = creatureActions(data)[index];
  if (!option.enabled || reaction && !option.canReact) invalid("Choose a supported creature action.");
  const sequence = option.sequence.length ? option.sequence : [index];
  if (sequence.length > 1 && data.active("Slow")) invalid("Slow limits this creature to one attack.");
  const ids = action.targets || [action.target];
  if (!Array.isArray(ids) || ![1, sequence.length].includes(ids.length)) invalid("Choose one target or one per action.");
  if (/can't make both attacks against the same target/i.test(entry.text) && new Set(ids).size < 2)
    invalid("Choose different targets.");
  pay(char, actor, reaction ? "reaction" : entry.cost);
  const attacks = [];
  for (const [i, n] of sequence.entries()) {
    const target = participant(char, ids[i] ?? ids[0]);
    if (i && attacks.some(a => a.item?.after) && actions[n].melee &&
        !action.ranged && distance(actor.position, target.position) > actions[n].reach) {
      attacks.push({ name: actions[n].name, target: target.id, prevented: "Pushed out of reach" });
      continue;
    }
    attacks.push(resolve(char, actor, target, actions[n], i === (action.reactAt ?? 0) ? action : {}, roll));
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
  const test = testParticipant(char, actor, { kind: "check", skill, dc: effect.escape,
    ability: skill === "acrobatics" ? "dexterity" : "strength" }, roll);
  if (test.success) store.effects = store.effects.filter(e => e.origin !== effect.origin);
  return { name: effect.name, test };
}
