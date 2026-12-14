import { randomUUID } from "node:crypto";

import { sell, exchangeable, purseValue } from "./Trade.js";
import { toolCheck, toolProfile } from "./ToolChecks.js";
import { potionProfile } from "./Potions.js";
import { inventorySummary, unpack } from "./Inventory.js";
import { d20Test } from "./RollEngine.js";
import { celestialResilience } from "./classes/subclasses.js";
import { featureActions, restoreFeatureCosts, useFeature } from "./FeatureActions.js";
import { castSpell, castingOptions } from "./SpellEngine.js";
import { rollDice, ruleAction } from "./CatalogEngine.js";
import { setStory } from "./PrerequisiteEngine.js";
import { SKILL_ABILITIES, bounded, changeContext, conditions, damageTypes, invalid, situation } from "./ConditionEngine.js";
import { defenses, takeDamage, wardAction } from "./DefenseEngine.js";
import { recover, recoveryOptions, startTurn } from "./RecoveryEngine.js";
import { reconcileForms, formOptions, learnForm, transform } from "./Forms.js";
import { attunement, changeCharges } from "./ItemEngine.js";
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
  if (char.resources.Rage) add("Rage", char.revised ? state.feature("Persistent Rage") ? 100 : 2 : 10, "Rage");
  if (state.feature("Armor of Shadows") && !state.active("Rage")) add("Mage Armor", 4800);
  if (state.feature("Reckless Attack")) add("Reckless Attack", 1);
  if (state.feature("Wrath of the Sea")) add("Wrath of the Sea", 100, "Wild Shape");
  if (char.resources["Wild Shape"]) add("Wild Shape", Math.max(1, Math.floor(char.getClassLevel("Druid") / 2)) * 600, "Wild Shape");
  if (char.resources["Innate Sorcery"]) add("Innate Sorcery", 10, "Innate Sorcery");
  if (char.resources["Hunter's Mark"] && !state.active("Rage")) add("Hunter's Mark", 600, "Hunter's Mark");
  for (const [book, sb] of Object.entries(char.spellbooks)) {
    for (const spell of book === "Wizard" ? sb.prepared : [...sb.prepared, ...sb.known]) {
      if (!Object.hasOwn(durations, spell.name) || list.some(e => e.name === spell.name && !e.reason)) continue;
      const payer = sb.sharedSlots || book;
      const slots = char.spellbooks[payer].slots;
      const level = Object.keys(slots.slots).map(Number).find(n => n >= spell.level && slots.getAvailable(n));
      add(spell.name, durations[spell.name], null, payer, level);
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

export function refresh(char, loader) {
  restoreFeatureCosts(char, loader);
  reconcileForms(char);
  char.refreshEquipmentModifiers();
  syncResources(char, loader);
  const s = situation(char);
  char.encounter.effects = s.effects.filter(e => {
    if (e.key === "Wild Shape" && (char.revised ? s.incapable : s.has("unconscious") || char.currentHitPoints <= 0)) return false;
    if (s.incapable && ["Draconic Flight","Wrath of the Sea"].includes(e.key)) return false;
    if (e.pool && !char.resources[e.pool]) return false;
    if (s.incapable && (e.concentration || e.key === "Rage" && (char.revised || s.has("unconscious")))) return false;
    if (e.key === "Mage Armor" && s.armor || e.key === "Rage" && char.revised && s.kind === "HA") return false;
    return true;
  });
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
  const result = evaluate(char);
  for (const [name, book] of Object.entries(char.spellbooks)) {
    if (!book.spellcastingAbility) continue;
    book.spellAttackBonus = char.calculateProficiencyBonus() + char.abilityScores.getModifier(book.spellcastingAbility);
    book.spellSaveDC = 8 + book.spellAttackBonus + result.spellDC - Number(name !== "Sorcerer" && s.active("Innate Sorcery"));
    book.spellAttackBonus += result.spellAttack;
  }
}

export function inspect(char, loader) {
  return { ...evaluate(char),
    purse: purseValue(char.currency), goods: char.equipment.map(e => exchangeable(e.item)),
    tools: char.equipment.map(e => toolProfile(e.item)), defenses: defenses(char), recovery: recoveryOptions(char), inventory: inventorySummary(char), potions: char.equipment.map(e => potionProfile(e.item)), skills: Object.keys(SKILL_ABILITIES), ability: situation(char).check, actions: featureActions(char), spells: castingOptions(char, loader), forms: formOptions(char), attunement: char.equipment.map(e => attunement(char, e.item)), stats: breakdown(char), effects: effects(char), conditions, damageTypes, manualKinds, triggers };
}

export function act(char, action, loader) {
  refresh(char, loader);
  const { type, name, level } = action;
  const state = char.encounter;
  switch (type) {
    case "sell": sell(char, action, loader); break;
    case "toolCheck": state.lastTest = toolCheck(char, action); break;
    case "rollTest": state.lastTest = d20Test(char, action.target); break;
    case "useFeature": useFeature(char, action); break;
    case "cast": castSpell(char, action, loader); break;
    case "story": setStory(char, action.campaign, action.renown); break;
    case "addItem": case "pinRule": case "forgetRule": case "rollRule": ruleAction(char, action, loader); break;
    case "learnForm": learnForm(char, action); break;
    case "secondWind": {
      const roll = bounded(action.amount, 1, 10);
      if (situation(char).incapable) invalid("Incapacitated");
      spend(char, "Second Wind");
      char.currentHitPoints = Math.min(evaluate(char).effectiveHP, char.currentHitPoints + roll + char.getClassLevel("Fighter"));
      break;
    }
    case "extendRage": {
      const rage = state.effects.find(e => e.key === "Rage");
      if (!rage || !char.revised || rage.remaining !== 1 || rage.extensions >= 98 || char.getFeature("Persistent Rage")) invalid("Rage cannot be extended");
      rage.remaining++;
      rage.extensions = (rage.extensions || 0) + 1;
      break;
    }
    case "damage": takeDamage(char, action); break;
    case "project": case "wardSlot": wardAction(char, action); break;
    case "recover": recover(char, action); break;
    case "concentration": {
      if (!state.concentrationDC || typeof action.success !== "boolean") invalid("No pending concentration check");
      if (!action.success) state.effects = state.effects.filter(e => !e.concentration);
      delete state.concentrationDC;
      break;
    }
    case "hitDie": {
      if (!Object.hasOwn(char.hitDice, name)) invalid("Unknown hit die");
      const roll = bounded(action.amount, 1, Number(name.slice(1)));
      if (!char.useHitDice(name)) invalid("No hit dice left");
      const gain = Math.max(0, roll + char.abilityScores.getModifier("constitution"));
      char.currentHitPoints = Math.min(evaluate(char).effectiveHP, char.currentHitPoints + gain);
      break;
    }
    case "context": changeContext(char, action.fields); break;
    case "spend": case "restore":
      spend(char, name, bounded(action.amount ?? 1, 1, 1000) * (type === "restore" ? -1 : 1));
      break;
    case "shortRest": case "longRest": char[type](); break;
    case "initiative": {
      const restoreTo = (key, minimum) => {
        const pool = char.resources[key];
        if (pool && pool.currentUses !== null) pool.currentUses = Math.max(pool.currentUses, Math.min(pool.calculateMax(), minimum));
      };
      if (char.getFeature("Superior Inspiration")) restoreTo("Bardic Inspiration", char.revised ? 2 : 1);
      if (char.getFeature("Perfect Focus")) restoreTo("Focus Points", 4);
      if (char.getFeature("Perfect Self") && !char.resources["Ki Points"]?.currentUses) restoreTo("Ki Points", 4);
      if (char.revised && char.getFeature("Archdruid")) restoreTo("Wild Shape", 1);
      if (action.persistent === true) {
        spend(char, "Persistent Rage");
        restoreTo("Rage", Infinity);
      }
      state.turn = state.round = 1;
      delete state.resurgenceTurn;
      delete state.resistanceTurn;
      delete state.reactionTurn;
      delete state.restoreTurn;
      recharge(char, "turn");
      recharge(char, "round");
      break;
    }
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
    case "useCharge": case "restoreCharge":
      changeCharges(char.equipment[bounded(action.index, 0, char.equipment.length - 1)], type);
      break;
    case "dusk": case "midnight": case "dawn":
      recharge(char, type);
      if (type === "dawn") for (const entry of char.equipment) for (const key of Object.keys(entry.spellUses || {})) {
        if (key.startsWith("daily|")) delete entry.spellUses[key];
      }
      for (const entry of char.equipment) if (Number.isInteger(entry.item.charges) && entry.item.charges > 0) changeCharges(entry, type);
      break;
    case "turn": case "round":
      state.turn++;
      recharge(char, "turn");
      if (type === "round") {
        state.round++;
        recharge(char, "round");
        state.effects = state.effects.filter(e => --e.remaining > 0);
      } else if (!char.revised) state.effects = state.effects.filter(e => e.key !== "Reckless Attack");
      startTurn(char);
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
      if (name === "Wild Shape") transform(char, effect, action.form);
      if (effect.pool) spend(char, effect.pool);
      if (effect.book && !char.spellbooks[effect.book].slots.use(effect.level)) invalid("No slot available");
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
    case "equip": case "attune": {
      const entry = char.equipment[bounded(action.index, 0, char.equipment.length - 1)];
      if (type === "equip") {
        const group = item => ["LA","MA","HA"].includes(item.type?.split("|")[0]) ? "armor" : item.type?.split("|")[0] === "S" ? "shield" : null;
        if (!entry.equipped && group(entry.item)) for (const other of char.equipment) {
          if (group(other.item) === group(entry.item)) other.equipped = false;
        }
        entry.equipped = !entry.equipped;
      } else {
        const cap = 3 + [10,14,18].filter(at => char.getClassLevel("Artificer") >= at).length;
        if (!entry.item.reqAttune || !entry.attuned && char.equipment.filter(e => e.attuned).length >= cap) invalid("Attunement unavailable");
        const test = attunement(char, entry.item);
        if (!entry.attuned && !test.ok && !test.manual) invalid(test.reason);
        if (!entry.attuned && char.equipment.some(other => other.attuned && other.item.name === entry.item.name)) invalid("Already attuned to this item");
        entry.attuned = !entry.attuned;
      }
      break;
    }
    default: invalid("Unknown rules action");
  }
  if (type === "rollTest" || type === "toolCheck") {
    const used = state.lastTest.adjustments || [];
    state.effects = state.effects.filter(e => !(e.source === "PHB" && ["Guidance","Resistance"].includes(e.key) &&
      used.some(a => a.source === e.key)));
  }
  refresh(char, loader);
}
