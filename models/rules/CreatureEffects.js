import { avoidProne } from "./ItemBenefits.js";
import { pay } from "./Budget.js";
import { conditions, invalid } from "./ConditionEngine.js";
import { sizes } from "./Creatures.js";
import { testParticipant } from "./EncounterRolls.js";
import { lifeAction, syncLife } from "./Life.js";
import { expireAfter, storeFor } from "./Ongoing.js";
import { actorData, checkTarget, participant, self } from "./Participants.js";

export const creatureOrigin = (actor, entry) => actor.id + "|" + entry.name;

function timer(char, actor, target, text) {
  const turn = /until the (start|end) of (.*?)next turn/i.exec(text);
  if (turn) return { expires: expireAfter(/^(?:its|the target|the creature)/i.test(turn[2]) ? target : actor, turn[1].toLowerCase()) };
  const duration = /(?:for|after) (\d+) (minute|hour)/i.exec(text);
  if (duration) return { born: char.encounter.turn, remaining: Number(duration[1]) * (/hour/i.test(duration[2]) ? 600 : 10) };
  return {};
}

function storeEffect(char, actor, target, entry, name, values) {
  const store = storeFor(char,target);
  const origin = creatureOrigin(actor,entry);
  const key = name + "|" + origin;
  const persist = target.id === self && values.remaining && !values.immunity && !values.grappler && !values.repeat && !values.freeCheck;
  const effect = { key, name, origin, caster: actor.id, boardOnly: !persist, ...values };
  const i = store.effects.findIndex(e => e.key === key);
  if (i >= 0) store.effects[i] = effect;
  else store.effects.push(effect);
  return effect;
}

export function creatureSave(char, actor, target, entry, action, roll) {
  const { save } = entry;
  const victim = actorData(char,target);
  const gaze = entry.name === "Sleep Gaze";
  const immune = victim.effects.some(e => e.immunity === creatureOrigin(actor,entry));
  if (immune || gaze && (victim.type === "undead" || (/Constructs and Undead/i.test(entry.text) ?
      victim.type === "construct" : victim.conditionImmune.includes("charmed"))))
    return { ...save, success: true, mode: "Immune", actor: target.id };
  let against = entry.conditions[0] || "none";
  if (entry.conditions.includes("petrified")) against = "petrified";
  if (entry.damage.some(d => d.onSave && d.type === "poison")) against = "poisoned";
  const result = { ...save, ...testParticipant(char,target, { ...save, indomitable: action.indomitable,
    context: { against, magical: /\bmagic(?:al|ally)?\b/i.test(entry.text) } }, roll) };
  if (gaze && result.success) storeEffect(char,actor,target,entry,"Sleep Gaze immunity", {
    immunity: creatureOrigin(actor,entry), remaining: 14400, born: char.encounter.turn,
  });
  return result;
}

// A single injury can carry several conditions with one saving throw. Keep
// them together so repeat saves, grapples, and early wake-ups don't stack.
export function creatureEffects(char, actor, target, entry, action, result, roll) {
  const { text, name } = entry;
  const save = result.save;
  const victim = actorData(char,target);
  const knockOut = /reduces? the target to 0|(?:target|creature) drops to 0/i.test(text);
  const beforeSave = /\bgrappled\b.*must succeed/i.test(text);
  if (knockOut && (victim.hp || !result.secondary?.amount)) return;
  if (save?.success && !knockOut && !beforeSave) return;
  if (entry.maxSize && sizes.indexOf(victim.size) > sizes.indexOf(entry.maxSize)) {
    result.conditions = [{ name: entry.conditions[0], tooLarge: true }];
    return;
  }
  const options = timer(char,actor,target,text);
  let names = entry.conditions.filter(c => conditions.includes(c));
  if (save?.success && beforeSave) names = ["grappled"];
  if (name === "Death Burst" && /gas spore/i.test(text) && /1d12/i.test(text)) {
    const disease = /disease/i.test(text);
    if (victim.conditionImmune.includes("poisoned") || disease && victim.conditionImmune.includes("disease")) return;
    const duration = (roll(12) + (disease ? victim.constitution : 0)) * 600;
    storeEffect(char,actor,target,entry,"Gas Spore infection",{
      conditions:disease ? ["disease"] : ["poisoned"], remaining:duration, born:char.encounter.turn,
      spores:{ poisonAt:disease ? duration / 2 : duration },
    });
    result.applied = "Gas Spore infection · " + duration / 600 + " hours";
    return;
  }
  if (name === "Sleep Gaze") names = ["unconscious"];
  if (name === "Taunt") {
    storeEffect(char,actor,target,entry,"Taunt",{ ...options, taunted:true });
    result.applied = "Disadvantage on attacks";
    return;
  }
  if (name.startsWith("Scale Dust")) {
    storeEffect(char,actor,target,entry,"Scale Dust",{ ...options, outlined: true });
    result.applied = "Outlined";
    return;
  }
  if (name === "Strength Drain" || name === "Extract Brain") return;
  if (save && /repeat.*sav/i.test(text)) {
    options.repeat = { phase: "end", save: { ability: save.ability, dc: save.dc } };
    if (/end of each minute/i.test(text)) options.repeat.interval = 10;
    if (names.includes("petrified") && names.includes("restrained")) {
      names = ["restrained"];
      options.repeat.petrify = /24 hours/i.test(text) ? 14400 : 100;
      delete options.remaining;
    }
  }
  if (names.includes("unconscious")) {
    const by = entry.failBy || Number(/fails?(?: the save)? by (\d+) or more/i.exec(text)?.[1]);
    const lower = Number(/result is (\d+) or lower/i.exec(text)?.[1]);
    if (by && save.dc - save.total < by || lower && save.total > lower) names = names.filter(n => n !== "unconscious");
    else {
      if (entry.failBy) {
        delete options.expires;
        Object.assign(options,{ remaining: 10, born: char.encounter.turn });
      }
      if (text.includes("1d10) minutes")) options.remaining = roll(10) * 10;
      if (/takes (?:any )?damage/i.test(text)) options.wakeOnDamage = true;
      if (/\b(?:wake|shake)\b/i.test(text)) options.wake = true;
    }
  }
  const hours = /for 1d(\d+) hours/i.exec(text);
  if (hours) Object.assign(options,{ remaining: roll(Number(hours[1])) * 600, born: char.encounter.turn });
  if (/speed (?:of|is) 0/i.test(text)) options.immobile = true;
  if (/speed is halved/i.test(text)) options.halfSpeed = true;
  if (/speed decreases by 10 feet/i.test(text)) options.speedPenalty = 10;
  if (/either an action or a bonus action/i.test(text)) options.limitedActions = true;
  const escape = /\bescape (?:DC )?(\d+)/i.exec(text);
  if (escape) options.escape = Number(escape[1]);
  const check = /(?:make|succeed on) a (\d+) Strength( \(Athletics\))? check/i.exec(text);
  if (check && names.includes("restrained")) options.freeCheck = { dc: Number(check[1]), skill: check[2] ? "athletics" : "none" };
  if (names.includes("grappled")) Object.assign(options,{ grappler: actor.id, reach: entry.reach });
  if (knockOut && target.id === self && /stable but poisoned/i.test(text)) {
    const life = syncLife(char);
    if (!life.stable && !life.dead && !life.deferred) lifeAction(char,{ type: "stabilize" });
  }
  if (names.includes("prone") && target.id === self && action.reaction === "Armor of Magical Strength" && !victim.has("prone")) {
    result.item = { name: avoidProne(char), prevented: "prone" };
    names = names.filter(n => n !== "prone");
  }
  const primary = names[0];
  if (entry.recurring) {
    options.recurring = structuredClone(entry.recurring);
    if (name === "Yellow Blossom") options.douse = true;
    if (name === "Red Blossom") options.release = true;
  }
  if (!primary && !options.speedPenalty && !options.recurring) return;
  const immune = n => victim.conditionImmune.includes(n);
  const gated = ["poisoned","charmed","grappled"].includes(primary) && immune(primary);
  result.conditions = names.map(n => immune(n) ? { name:n, immune:true } :
    { name:n, applied:!gated, target:target.name });
  const active = names.filter(n => !immune(n));
  if (gated || !active.length && !options.speedPenalty && (!options.recurring || primary)) return;
  storeEffect(char,actor,target,entry,active[0] || name,{ ...options, conditions: active });
}

export function wakeEffect(store, effect) {
  effect.conditions = effect.conditions.filter(c => c !== "unconscious");
  delete effect.wake;
  delete effect.wakeOnDamage;
  if (!effect.conditions.length) store.effects = store.effects.filter(e => e !== effect);
}

export function aidCreature(char, actor, action, roll) {
  const target = participant(char,action.target);
  const store = storeFor(char,target);
  const effect = store.effects.find(e => e.key === action.key && (e.wake || e.freeCheck || e.douse || e.release || e.recurring?.detach));
  if (!effect) invalid("Choose an effect that can be ended with an action.");
  checkTarget(actorData(char,actor),actorData(char,target),5);
  const detach = actor.id === effect.caster && effect.recurring?.detach;
  if (detach === "move") {
    const speed = Math.max(...Object.values(actorData(char,actor).speed));
    if (speed + actor.budget.dash - actor.budget.moved < 5) invalid("Need 5 feet of movement.");
    pay(char,actor,"free");
    actor.budget.moved += 5;
  } else pay(char,actor,detach || "action");
  if (effect.douse) {
    if (action.water !== true) invalid("Supply a pint of water.");
    const left = --effect.recurring.damage.fixed;
    if (!left) store.effects = store.effects.filter(e => e !== effect);
    return { target:target.id, applied: left ? left + " acid damage remaining" : "Sap removed" };
  }
  if (effect.release || effect.recurring?.detach) {
    if (effect.release && actor === target) invalid("Use Escape to free yourself.");
    store.effects = store.effects.filter(e => e !== effect);
    return { target:target.id, expired: effect.name };
  }
  if (effect.wake) {
    wakeEffect(store,effect);
    return { target: target.id, applied:"Awakened" };
  }
  const test = testParticipant(char,actor,{ kind:"check", ability:"strength", ...effect.freeCheck },roll);
  if (test.success) store.effects = store.effects.filter(e => e !== effect);
  return { target: target.id, test, expired: test.success && effect.name };
}
