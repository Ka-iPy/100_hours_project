import { randomUUID } from "node:crypto";

import { rechargeSidekick } from "./SidekickSpells.js";
import { maneuverCheck, superiorityOptions } from "./Superiority.js";
import { metamagicTraining } from "./Metamagic.js";
import { artificeAction, artificeOptions, reconcileArtifice } from "./Artifice.js";
import { study, studyOptions } from "./Study.js";
import { checkSheetAction, startInitiative } from "./Budget.js";
import { boardAction, boardInfo } from "./Encounter.js";
import { consumeRollBenefits } from "./EncounterRolls.js";
import { changePreparation, closePreparation, preparationOptions } from "./Preparation.js";
import { changeMastery, masteryOptions } from "./Mastery.js";
import { syncBoard } from "./Ongoing.js";
import { inscribeRunes, runeOptions } from "./Runes.js";
import { spendHitDice } from "./HitDice.js";
import { advanceClock, interruptRest, restAction, restInfo, timeEvent } from "./Rest.js";
import { transact } from "./ActionHistory.js";
import { Equipment } from "../Character.js";
import { containerActions, containerSummary } from "./Containers.js";
import { sell, exchangeable, purseValue } from "./Trade.js";
import { toolCheck, toolProfile } from "./ToolChecks.js";
import { potionProfile } from "./Potions.js";
import { inventorySummary, unpack } from "./Inventory.js";
import { lifeAction, startLifeTurn, syncLife, tickLife } from "./Life.js";
import { activateItem, itemOptions, itemReactions, resolveConcentration, strengthTest } from "./ItemBenefits.js";
import { claimBonus } from "./RollEngine.js";
import { celestialResilience } from "./classes/subclasses.js";
import { featureActions, restoreFeatureCosts, useFeature } from "./FeatureActions.js";
import { castSpell, castingOptions } from "./SpellEngine.js";
import { randomDie, rollDice, ruleAction } from "./CatalogEngine.js";
import { changeStory, recheckRulings } from "./Story.js";
import { SKILL_ABILITIES, bounded, changeContext, conditions, damageTypes, invalid, situation } from "./ConditionEngine.js";
import { deathBursts } from "./CreatureTriggers.js";
import { advanceInfection, regenerate } from "./CreatureTraits.js";
import { sidekickBlock } from "./SidekickCatalog.js";
import { defenses, takeDamage, wardAction } from "./DefenseEngine.js";
import { recover, recoveryOptions, startTurn } from "./RecoveryEngine.js";
import { reconcileForms, formOptions, learnForm, transform } from "./Forms.js";
import { replaceTraining, trainingOptions } from "./OriginPassives.js";
import { checkHands, toggleWield } from "./Hands.js";
import { attunement, changeCharges, checkAttunement } from "./ItemEngine.js";
import { breakdown, evaluate, manualKinds, triggers } from "./ModifierEngine.js";
import { exchangeResource, convertSlot, recharge, spend, syncResources } from "./ResourceEngine.js";

const durations = { Bless: 10, Haste: 10, "Shield of Faith": 100, Longstrider: 600, "Mage Armor": 4800, "Hunter's Mark": 600 };
const concentration = ["Bless", "Haste", "Shield of Faith", "Hunter's Mark"];

function effects(char) {
  const state = situation(char);
  const list = [];
  if (state.polymorphed) return list;
  function add(name, remaining, pool, book, level) {
    const reason = state.incapable ? "Incapacitated" :
      state.active(name) ? "Already active" :
      (name === "Rage" && state.kind === "HA" || name === "Mage Armor" && state.armor) ? "Remove incompatible armor" :
      book && state.form ? "Use the spell casting panel in beast form" :
      book && state.active("Rage") ? "Cannot cast during Rage" :
      pool && char.resources[pool]?.currentUses === 0 ? "No uses remaining" :
      book && !level ? "No slots available" : "";
    list.push({ name, key: name, remaining, pool, book, level, concentration: concentration.includes(name), reason });
  }
  for (const name of ["Draconic Flight","Large Form","Stonecunning","Celestial Revelation"]) {
    if (char.resources[name]) add(name, name === "Celestial Revelation" ? 10 : 100, name);
  }
  for (const [name, duration] of [["Dragon Wings",600],["Giant's Might",10],["Psychic Veil",600],["Corona of Light",10]]) {
    if (char.resources[name]) add(name, duration, name);
  }
  if (char.resources["Cloak of Stars"]) add("Cloak of Stars", 10, "Cloak of Stars");
  if (char.resources["Borrowed Eyes"] && !state.active("Suppress Watchers")) add("Borrowed Eyes", 600, "Borrowed Eyes");
  if (char.resources.Rage) add("Rage", char.revised ? state.feature("Persistent Rage") ? 100 : 2 : 10, "Rage");
  if (state.feature("Armor of Shadows") && !state.active("Rage")) add("Mage Armor", 4800);
  if (state.feature("Reckless Attack")) add("Reckless Attack", 1);
  if (state.feature("Wrath of the Sea")) add("Wrath of the Sea", 100, "Wild Shape");
  if (char.resources["Wild Shape"]) add("Wild Shape", Math.max(1, Math.floor(char.getClassLevel("Druid") / 2)) * 600, "Wild Shape");
  if (char.resources["Innate Sorcery"]) {
    const extra = !char.resources["Innate Sorcery"].currentUses && state.feature("Sorcery Incarnate");
    add("Innate Sorcery", 10, extra ? "Sorcery Points" : "Innate Sorcery");
    if (extra) {
      const option = list.at(-1);
      option.cost = 2;
      if (!(char.resources["Sorcery Points"]?.currentUses >= 2)) option.reason = "Requires 2 Sorcery Points";
    }
  }
  if (char.resources["Hunter's Mark"] && !state.active("Rage")) add("Hunter's Mark", 600, "Hunter's Mark");
  for (const [book, sb] of Object.entries(char.spellbooks)) {
    for (const spell of book === "Wizard" ? sb.prepared : [...sb.prepared, ...sb.known]) {
      if (!Object.hasOwn(durations, spell.name) || list.some(e => e.name === spell.name && !e.reason)) continue;
      const payer = sb.sharedSlots || book;
      const slots = char.spellbooks[payer].slots;
      const level = Object.keys(slots.slots).map(Number).find(n => n >= spell.level && slots.getAvailable(n));
      add(spell.name, durations[spell.name], null, payer, level);
      list.at(-1).caster = book;
    }
  }
  return list;
}

function custom(char, action) {
  const { kind, trigger, scale = "fixed", value } = action;
  if (!manualKinds.includes(kind) || !triggers.includes(trigger) || !["fixed","pb","level",...Object.keys(char.abilityScores.scores)].includes(scale))
    invalid("Unknown modifier");
  if (typeof action.name !== "string" || !action.name.trim() || action.name.length > 80) invalid("Enter a modifier name");
  if (["resist","immune","vulnerable"].includes(kind)) {
    if (scale !== "fixed" || !damageTypes.includes(value)) invalid("Enter a damage type");
  } else if (kind === "dice") {
    if (scale !== "fixed" || typeof value !== "string" || !/^[1-9]\d?d[1-9]\d?$/.test(value)) invalid("Enter dice such as 1d6");
  } else if (kind === "minimum" || kind === "maximum") {
    if (scale !== "fixed") invalid("Choose a fixed die limit");
    bounded(value, 1, 20);
  } else bounded(value, -100, 100);
  const store = action.remaining ? char.encounter.effects : char.encounter.overrides;
  if (store.length >= 100) invalid("Too many effects");
  const ruleId = action.ruleId || null;
  if (ruleId && !char.encounter.rulings?.some(r => r.id === ruleId)) invalid("Pin this rule first");
  store.push({ ruleId, key: randomUUID(), name: action.name.trim(), kind, trigger, value, scale, remaining: bounded(action.remaining ?? 0, 0, 100000) });
}

export function refresh(char, loader, roll) {
  syncLife(char);
  reconcileArtifice(char, loader, roll);
  recheckRulings(char, loader);
  restoreFeatureCosts(char, loader);
  reconcileForms(char);
  char.refreshEquipmentModifiers();
  syncResources(char, loader);
  const s = situation(char);
  char.encounter.effects = s.effects.filter(e => {
    if (e.dependsOn && !s.effects.some(parent => parent.instance === e.dependsOn)) return false;
    if (e.key === "Cloak of Stars" && char.encounter.life.dead) return false;
    if (e.key === "Wild Shape" && (char.revised ? s.incapable : s.has("unconscious") || char.currentHitPoints <= 0)) return false;
    if (s.incapable && ["Draconic Flight","Wrath of the Sea"].includes(e.key)) return false;
    if (e.pool && !char.resources[e.pool]) return false;
    if (s.incapable && (e.concentration || e.key === "Rage" && (char.revised || s.has("unconscious")))) return false;
    if (e.key === "Mage Armor" && s.armor || e.key === "Rage" && char.revised && s.kind === "HA") return false;
    return true;
  });
  syncBoard(char);
  reconcileForms(char);
  if (s.effects.length !== char.encounter.effects.length) char.refreshEquipmentModifiers();
  if (!char.encounter.effects.some(e => e.concentration)) delete char.encounter.concentrationDC;
  if (char.encounter.heroismTemp) {
    if (char.tempHitPoints > char.encounter.heroismTemp) delete char.encounter.heroismTemp;
    else if (!char.encounter.effects.some(e => e.key === "Heroism" && e.source === "PHB")) {
      char.tempHitPoints = 0;
      delete char.encounter.heroismTemp;
    } else char.encounter.heroismTemp = char.tempHitPoints;
  }
  const pending = char.encounter.lastTest?.pending;
  if (pending && (pending.turn !== char.encounter.turn || !char.encounter.effects.some(e => e.instance === pending.instance)))
    delete char.encounter.lastTest.pending;
  const result = evaluate(char);
  char.currentHitPoints = Math.min(char.currentHitPoints, result.effectiveHP);
  syncLife(char);
  for (const [name, book] of Object.entries(char.spellbooks)) {
    if (!book.spellcastingAbility) continue;
    book.spellAttackBonus = char.calculateProficiencyBonus() + char.abilityScores.getModifier(book.spellcastingAbility);
    book.spellSaveDC = 8 + book.spellAttackBonus + result.spellDC - Number(name !== "Sorcerer" && s.active("Innate Sorcery"));
    book.spellAttackBonus += result.spellAttack;
  }
}

export function inspect(char, loader, { combat = true } = {}) {
  const rules = {
    ...evaluate(char), life: syncLife(char), masteries: masteryOptions(char, loader),
    artifice: artificeOptions(char, loader), study: studyOptions(char, loader),
    preparations: preparationOptions(char, loader), runes: runeOptions(char), rest: restInfo(char),
    training: trainingOptions(char), containers: containerSummary(char).containers, purse: purseValue(char.currency),
    goods: char.equipment.map(e => exchangeable(e.item)), tools: char.equipment.map(e => toolProfile(e.item)),
    inventory: inventorySummary(char), potions: char.equipment.map(e => potionProfile(e.item)),
    skills: Object.keys(SKILL_ABILITIES), forms: formOptions(char),
    attunement: char.equipment.map(e => attunement(char, e.item)), stats: breakdown(char),
    conditions, damageTypes, manualKinds, triggers,
  };
  if (!combat) return rules;
  return {
    ...rules, superiority: superiorityOptions(char), metamagic: metamagicTraining(char), board: boardInfo(char, loader),
    itemOptions: itemOptions(char), itemReactions: itemReactions(char), defenses: defenses(char),
    recovery: recoveryOptions(char), ability: situation(char).check, actions: featureActions(char),
    spells: castingOptions(char, loader), effects: effects(char),
  };
}

export function act(char, action, loader, options) {
  return transact(char, action, () => applyAction(char, action, loader, options?.roll), options);
}

function applyAction(char, action, loader, roll = randomDie) {
  refresh(char, loader);
  const { type, name, level } = action;
  const castBefore = char.encounter.lastCast;
  const restBefore = char.encounter.lastRest;
  const hpBefore = char.currentHitPoints + char.tempHitPoints;
  const state = char.encounter;
  if (state.board && type !== "board") {
    delete state.board.brace;
    delete state.board.maneuverMove;
  }
  if (state.board?.active === "self" && !(type === "board" && action.op === "attack"))
    delete state.board.actors[0].budget.approach;
  checkSheetAction(char, action);
  switch (type) {
    case "artifice":
      if (action.op === "refuel") activateItem(char, action, roll);
      else artificeAction(char, action, loader);
      break;
    case "activateItem": activateItem(char, action, roll); break;
    case "board": boardAction(char, action, loader, roll); break;
    case "transcribe": case "studyMastery": study(char, action, loader, roll); break;
    case "prepare": changePreparation(char, loader, action); break;
    case "changeMastery": changeMastery(char, loader, action); break;
    case "heal": case "stabilize": case "revive": case "death-save":
      lifeAction(char, action, undefined, evaluate(char).effectiveHP); break;
    case "store": case "storeCoins": case "retrieve": case "retrieveCoins": case "splitStack":
      containerActions(char, action); break;
    case "sell": sell(char, action, loader); break;
    case "toolCheck": state.lastTest = toolCheck(char, action, roll); break;
    case "claimBonus": claimBonus(char, roll); break;
    case "rollTest": {
      const { roll: kind, skill, check: ability } = situation(char);
      state.lastTest = maneuverCheck(char, strengthTest(char, action, roll), { kind, skill, ability }, action, roll);
      break;
    }
    case "useFeature": useFeature(char, action); break;
    case "cast": castSpell(char, action, loader, roll); break;
    case "story": changeStory(char, action, loader); break;
    case "addItem": case "pinRule": case "forgetRule": case "rollRule": ruleAction(char, action, loader); break;
    case "pickUp": {
      if (situation(char).incapable) invalid("Incapacitated");
      const ground = state.ground || [];
      const index = bounded(action.index, 0, ground.length - 1);
      char.equipment.push(Equipment.fromJSON(ground.splice(index, 1)[0]));
      break;
    }
    case "inscribe": inscribeRunes(char, action.choices); break;
    case "replaceTraining": replaceTraining(char, action.name); break;
    case "learnForm": learnForm(char, action); break;
    case "secondWind": {
      const roll = bounded(action.amount, 1, 10);
      if (situation(char).incapable) invalid("Incapacitated");
      spend(char, "Second Wind");
      char.currentHitPoints = Math.min(evaluate(char).effectiveHP, char.currentHitPoints + roll + (char.getClassLevel("Fighter") || char.getClassLevel("Warrior Sidekick")));
      break;
    }
    case "extendRage": {
      const rage = state.effects.find(e => e.key === "Rage");
      if (!rage || !char.revised || rage.remaining !== 1 || rage.extensions >= 98 || char.getFeature("Persistent Rage")) invalid("Rage cannot be extended");
      rage.remaining++;
      rage.extensions = (rage.extensions || 0) + 1;
      break;
    }
    case "damage": takeDamage(char, action, roll); break;
    case "project": case "wardSlot": wardAction(char, action); break;
    case "recover": recover(char, action); break;
    case "concentration": resolveConcentration(char, action, roll); break;
    case "hitDie": case "speedyRecovery":
      spendHitDice(char, { [name]: 1 }, { speedy: type === "speedyRecovery", manual: action.amount });
      break;
    case "context": changeContext(char, action.fields); break;
    case "spend": case "restore":
      spend(char, name, bounded(action.amount ?? 1, 1, 1000) * (type === "restore" ? -1 : 1));
      break;
    case "beginRest": case "resumeRest": case "interruptRest": case "cancelRest": case "advanceTime":
    case "shortRest": case "longRest": restAction(char, action); break;
    case "initiative":
      startInitiative(char, action);
      startLifeTurn(char);
      break;
    case "sorcerousRest": {
      const pool = char.resources["Sorcery Points"];
      if (!pool || pool.currentUses === pool.calculateMax()) invalid("No points spent");
      spend(char, "Sorcerous Restoration");
      char.shortRest();
      pool.currentUses = Math.min(pool.calculateMax(), pool.currentUses + Math.floor(char.getClassLevel("Sorcerer") / 2));
      break;
    }
    case "pactRecovery": {
      const slots = char.spellbooks.Warlock?.slots.slots;
      const slot = slots && Object.values(slots).find(s => s.used);
      if (!slot) invalid("No spent Pact Magic slots");
      spend(char, char.revised ? "Magical Cunning" : "Eldritch Master");
      if (char.revised) celestialResilience(char);
      slot.used = char.getFeature("Eldritch Master") ? 0 : Math.max(0, slot.used - Math.ceil(slot.max / 2));
      break;
    }
    case "drink": {
      const entry = char.equipment[bounded(action.index, 0, char.equipment.length - 1)];
      const potion = potionProfile(entry.item);
      const s = situation(char);
      if (!potion || entry.quantity < 1 || s.incapable || s.form) invalid("Cannot drink this potion");
      const { name, source } = entry.item;
      const key = "potion|" + name;
      if (s.active(key)) invalid("Already active");
      if (potion.dice) {
        state.lastRoll = { title: name + " (" + source + ")", ...rollDice(potion.dice) };
        char.currentHitPoints = Math.min(evaluate(char).effectiveHP, char.currentHitPoints + state.lastRoll.total);
      } else state.effects.push({ key, name, source, potion, remaining: potion.remaining });
      if (--entry.quantity === 0) char.equipment.splice(action.index, 1);
      break;
    }
    case "unpack": unpack(char, action.index, loader); break;
    case "useCharge": case "restoreCharge": {
      const entry = char.equipment[bounded(action.index, 0, char.equipment.length - 1)];
      const name = entry.item.name;
      const result = changeCharges(entry, type);
      if (result) state.depletion = { name, ...result };
      if (!entry.quantity) char.equipment.splice(action.index, 1);
      break;
    }
    case "dusk": case "midnight": case "dawn":
      timeEvent(char, type);
      break;
    case "turn": case "round":
      state.turn++;
      recharge(char, "turn");
      if (type === "round") {
        state.round++;
        advanceClock(char, 1);
        recharge(char, "round");
        for (const e of state.effects) advanceInfection(state,e,1);
        state.effects = state.effects.filter(e => --e.remaining > 0);
      } else if (!char.revised) state.effects = state.effects.filter(e => e.key !== "Reckless Attack");
      tickLife(char);
      startLifeTurn(char);
      startTurn(char);
      if (char.sidekick && !situation(char).form) {
        state.lastRegeneration = regenerate(state,sidekickBlock(char.sidekick).traits,char.currentHitPoints,
          evaluate(char).effectiveHP,n => lifeAction(char,{ type:"heal",amount:n }));
      }
      rechargeSidekick(char, roll);
      break;
    case "override": {
      custom(char, action);
      const { minimum, maximum } = evaluate(char);
      if (minimum > maximum) invalid("Minimum roll exceeds maximum");
      break;
    }
    case "end":
      if (![...state.effects, ...state.overrides].some(e => e.key === name)) invalid("Unknown effect");
      for (const field of ["effects","overrides"]) state[field] = state[field].filter(e => e.key !== name);
      break;
    case "start": {
      const effect = effects(char).find(e => e.name === name && !e.reason);
      if (!effect) invalid("Effect unavailable");
      if (effect.caster) {
        const option = castingOptions(char, loader, false).find(o => o.book === effect.caster && o.name === name);
        const payment = option?.payments.findIndex(p => p.level === effect.level && p.book === effect.book);
        if (!(payment >= 0)) invalid("No eligible spell slot");
        castSpell(char, { ...action, book: effect.caster, self: true, payment }, loader, roll);
        break;
      }
      if (name === "Wild Shape") transform(char, effect, action.form, action.gear);
      if (effect.pool) spend(char, effect.pool, effect.cost ?? 1);
      if (effect.concentration || name === "Rage") {
        state.effects = state.effects.filter(e => !e.concentration);
        delete state.concentrationDC;
      }
      if (name === "Rage" && char.revised && char.getFeature("Mindless Rage"))
        char.conditions = char.conditions.filter(c => c !== "frightened" && c !== "charmed");
      if (name === "Rage" && char.getFeature("Vitality of the Tree"))
        char.tempHitPoints = Math.max(char.tempHitPoints, char.getClassLevel("Barbarian"));
      state.effects.push(effect);
      break;
    }
    case "exchange": exchangeResource(char, action); break;
    case "createSlot": case "convertSlot": convertSlot(char, level, type === "createSlot"); break;
    case "useSlot":
      if (!Object.hasOwn(char.spellbooks, name) || !char.spellbooks[name].slots.use(bounded(level, 1, 9))) invalid("No slot available");
      break;
    case "arcaneRecovery": {
      if (!Array.isArray(action.levels) || !action.levels.length ||
          action.levels.reduce((sum, n) => sum + bounded(n, 1, 5), 0) > Math.ceil(char.getClassLevel("Wizard") / 2)) invalid("Invalid slot levels");
      const book = char.spellbooks.Wizard;
      if (!book) invalid("Wizard required");
      const slots = char.spellbooks[book.sharedSlots || "Wizard"].slots.slots;
      for (const n of new Set(action.levels)) if (slots[n].used < action.levels.filter(v => v === n).length) invalid("Slot already available");
      spend(char, "Arcane Recovery");
      char.shortRest();
      for (const n of action.levels) slots[n].used--;
      break;
    }
    case "wield": case "equip": case "attune": {
      const entry = char.equipment[bounded(action.index, 0, char.equipment.length - 1)];
      if (type === "wield") toggleWield(char, entry);
      else if (type === "equip") {
        const group = item => ["LA","MA","HA"].includes(item.type?.split("|")[0]) ? "armor" : item.type?.split("|")[0] === "S" ? "shield" : null;
        if (!entry.equipped && group(entry.item) === "shield") {
          checkHands(char.equipment.map(e => group(e.item) === "shield" ? { ...e, equipped: e === entry } : e));
        }
        if (!entry.equipped && group(entry.item)) for (const other of char.equipment) {
          if (group(other.item) === group(entry.item)) other.equipped = false;
        }
        entry.equipped = !entry.equipped;
        if (!entry.equipped) entry.wielded = false;
      } else {
        if (!entry.attuned) checkAttunement(char, entry);
        entry.attuned = !entry.attuned;
      }
      break;
    }
    default: invalid("Unknown rules action");
  }
  if (type === "initiative" || type === "board" && action.op === "begin" || state.lastCast !== castBefore || type === "advanceTime" && state.lastRest === restBefore)
    closePreparation(char);
  if (type === "initiative") interruptRest(char, "initiative");
  if (state.lastCast !== castBefore && state.lastCast?.level && !state.lastCast.failed) interruptRest(char, "casting");
  if (type === "damage" && char.currentHitPoints + char.tempHitPoints < hpBefore) interruptRest(char, "damage");
  if (type === "rollTest" || type === "toolCheck" || type === "concentration" && action.roll === true) consumeRollBenefits(char, state.lastTest);
  if (type === "context" && state.board) state.board.actors[0].light = state.light;
  const bursts = deathBursts(char,loader,roll);
  if (bursts.length) {
    if (type === "board") (state.lastAction.result.events ??= []).push(...bursts);
    else state.lastAction = { op:"deathBurst", result:{ events:bursts } };
  }
  refresh(char, loader, roll);
}
