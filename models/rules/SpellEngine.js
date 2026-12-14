import { bounded, damageTypes, invalid, situation, SKILL_ABILITIES } from "./ConditionEngine.js";
import { rollDice, rollExpressions } from "./CatalogEngine.js";
import { wardCast } from "./DefenseEngine.js";
import { itemSpells, payItem } from "./Inventory.js";
import { polymorphForms } from "./Forms.js";
import { spend } from "./ResourceEngine.js";
import { formatEntries } from "../../utils/featureSelectability.js";

const rounds = { round: 1, minute: 10, hour: 600, day: 14400 };
const heals = new Map([["Cure Wounds",8],["Healing Word",4],["Mass Cure Wounds",8],["Mass Healing Word",4]]);
const freeCasts = new Map([
  ["Misty Step", ["Steps of the Fey","Misty Wanderer"]],
  ["Summon Fey", ["Fey Reinforcements"]], ["Summon Dragon", ["Dragon Companion"]],
  ["Divine Smite", ["Paladin's Smite"]], ["Find Steed", ["Faithful Steed"]],
  ["Water Breathing", ["Gift of the Depths"]], ["Contact Other Plane", ["Contact Patron"]],
  ["Hunter's Mark", ["Hunter's Mark"]], ["Guiding Bolt", ["Star Map"]],
]);

function cantripRolls(spell, level) {
  if (spell.level) return [];
  if (spell.name === "Eldritch Blast") {
    const count = 1 + [5,11,17].filter(n => level >= n).length;
    return Array.from({ length: count }, (_, i) => ({ label: "Beam " + (i + 1), expression: "1d10" }));
  }
  if (spell.name === "Magic Stone") return [{ label: "Per stone", expression: "1d6", modifier: true }];
  const rolls = [];
  for (const entry of [spell.scalingLevelDice].flat()) {
    if (!entry) continue;
    const tier = Object.keys(entry.scaling).map(Number).filter(n => n <= level).at(-1);
    if (!tier) continue;
    const raw = entry.scaling[tier];
    const expression = raw.match(/^(\d+d\d+)/)?.[1];
    rolls.push({ label: entry.label, expression, modifier: raw.includes("{{spellcasting_mod}}") });
  }
  return rolls;
}

function castDamage(char, spell, option, profile, modifier) {
  const rolls = profile.cantripRolls.length ? profile.cantripRolls :
    profile.damage ? [{ label: "Base damage", expression: profile.damage }] : [];
  const potent = !spell.level && char.features.some(f => f.name === "Potent Spellcasting" && f.isActive() &&
    f.source.sourceId.split("|")[1] === option.book);
  const empowered = option.book === "Wizard" && spell.school === "V" && char.getFeature("Empowered Evocation");
  return rolls.map(({ label, expression, modifier: addModifier }, i) => {
    const roll = expression ? rollDice(expression) : { expression: "Fixed", total: 0, dice: [] };
    const bonuses = [];
    if (addModifier) bonuses.push({ name: "Spellcasting ability", value: modifier });
    if (potent) bonuses.push({ name: "Potent Spellcasting", value: char.abilityScores.getModifier("wisdom") });
    if (empowered && !i) bonuses.push({ name: "Empowered Evocation", value: Math.max(0, char.abilityScores.getModifier("intelligence")) });
    const total = Math.max(0, roll.total + bonuses.reduce((n, b) => n + b.value, 0));
    return { ...roll, label, bonuses, total };
  });
}

function expertDivination(char, spell, payment) {
  if (spell.school !== "D" || !payment.book || payment.level < 2 || !char.getFeature("Expert Divination")) return;
  const book = char.spellbooks[char.spellbooks.Wizard?.sharedSlots || "Wizard"];
  if (!book || !char.revised && spell.level < 2) return;
  for (let level = Math.min(5, payment.level - 1); level > 0; level--) {
    const slot = book.slots.slots[level];
    if (slot?.used) {
      slot.used--;
      return level;
    }
  }
}

function spellChoices(spell) {
  if (spell.name === "Protection from Energy") return ["acid", "cold", "fire", "lightning", "thunder"];
  if (spell.name === "Enhance Ability") {
    const abilities = ["strength","dexterity","intelligence","wisdom","charisma"];
    if (spell.source === "PHB") abilities.push("constitution");
    return abilities;
  }
  if (spell.source !== "XPHB") return [];
  if (spell.name === "Guidance") return Object.keys(SKILL_ABILITIES);
  if (spell.name === "Resistance") return damageTypes.filter(t => t !== "force" && t !== "psychic");
  return [];
}

export function spellProfile(spell, slot, characterLevel) {
  const duration = spell.duration?.find(d => d.type === "timed") || spell.duration?.[0];
  const span = duration?.duration;
  let remaining = span ? span.amount * rounds[span.type] : 0;
  if (["Hunter's Mark","Hex"].includes(spell.name) && slot >= 3) remaining = slot >= 5 ? 14400 : 4800;
  const text = formatEntries([spell.entries, spell.entriesHigherLevel]);
  const rolls = rollExpressions(text);
  const scaling = /\{@scaledamage (\d+)d(\d+)\|\d+-\d+\|(\d+)d(\d+)/.exec(text);
  const scaled = cantripRolls(spell, characterLevel);
  let damage;
  if (scaling && scaling[2] === scaling[4] && spell.level) {
    damage = (Number(scaling[1]) + (slot - spell.level) * Number(scaling[3])) + "d" + scaling[2];
  } else if (scaled.length === 1) damage = scaled[0].expression;
  else if (spell.level && spell.damageInflict?.length) {
    const matches = [...text.matchAll(/\{@damage (\d+d\d+)(?:[}|])/g)];
    if (matches.length === 1 && !spell.entriesHigherLevel) damage = matches[0][1];
  }
  return { remaining: remaining || 0, concentration: !!duration?.concentration, durationType: duration?.type,
    rolls, damage, choices: spellChoices(spell), cantripRolls: scaled, damageTypes: spell.damageInflict, conditions: spell.conditionInflict,
    saves: spell.savingThrow, attacks: spell.spellAttack, range: spell.range?.distance, ritual: !!spell.meta?.ritual };
}

export function castingOptions(char, loader) {
  if (!loader) return [];
  const slots = [];
  for (const [book, sb] of Object.entries(char.spellbooks)) {
    for (const level of Object.keys(sb.slots.slots).map(Number)) {
      if (sb.slots.getAvailable(level)) slots.push({ book, level });
    }
  }
  const list = [];
  for (const [book, sb] of Object.entries(char.spellbooks)) {
    const names = new Set();
    for (const entry of [...sb.cantripsKnown, ...sb.known, ...sb.prepared]) {
      if (!entry?.name || names.has(entry.name)) continue;
      const spell = loader.getSpell(entry.name, entry.source);
      if (!spell) continue;
      names.add(entry.name);
      const payments = [];
      const prepared = book !== "Wizard" || sb.prepared.some(s => s.name === entry.name);
      if (!spell.level) payments.push({ label: "Cantrip" });
      else if (entry.arcanum) {
        const pool = "Mystic Arcanum (" + spell.level + "th level)";
        if (char.resources[pool]?.currentUses) payments.push({ pool, label: pool });
      } else {
        for (const pool of freeCasts.get(spell.name) || []) {
          if (char.resources[pool]?.currentUses) payments.push({ pool, label: pool + " · free cast" });
        }
        if (prepared) {
          for (const slot of slots) if (slot.level >= spell.level) payments.push({ ...slot, label: slot.book + " · slot " + slot.level });
        }
        if (spell.meta?.ritual && (book === "Wizard" || prepared && (char.revised || ["Druid","Cleric","Bard"].includes(book))))
          payments.push({ ritual: true, label: "Ritual · extra 10 minutes" });
      }
      list.push({ book, name: spell.name, source: spell.source, level: spell.level, payments,
        forms: spell.name === "Polymorph" ? polymorphForms(char, spell.source === "XPHB").map(m => m.name) : undefined,
        profile: spellProfile(spell, spell.level, char.getTotalLevel()) });
    }
  }
  for (const option of itemSpells(char, loader)) {
    const spell = loader.getSpell(option.name, option.source);
    option.profile = spellProfile(spell, spell.level, char.getTotalLevel());
    if (spell.name === "Polymorph") option.forms = polymorphForms(char, spell.source === "XPHB").map(m => m.name);
    list.push(option);
  }
  return list;
}

export function castSpell(char, action, loader) {
  const state = char.encounter;
  const s = situation(char);
  const option = castingOptions(char, loader).find(o => o.book === action.book && o.name === action.name);
  if (!option) invalid("The spell is not in this spellbook");
  const payment = option.payments[bounded(action.payment, 0, option.payments.length - 1)];
  const slot = payment.level ?? option.level;
  const spell = loader.getSpell(option.name, option.source);
  const profile = spellProfile(spell, slot, char.getTotalLevel());
  if (s.incapable || s.active("Rage")) invalid("Cannot cast in the current state");
  if (s.polymorphed) invalid("Cannot cast in Polymorph");
  const material = spell.components?.m;
  const beastMaterial = !material || (char.revised || s.feature("Archdruid")) && !material.cost && !material.consume;
  if (s.form && !(s.feature("Beast Spells") && (char.revised || option.book === "Druid") && beastMaterial ||
    char.revised && s.feature("Circle Forms") && ["Cure Wounds","Starry Wisp","Moonbeam","Conjure Animals","Fount of Moonlight","Mass Cure Wounds"].includes(spell.name)))
    invalid("Cannot cast this spell in Wild Shape");
  const self = action.self === true;
  const choice = self && profile.choices.length ? action.choice : undefined;
  if (self && profile.choices.length && !profile.choices.includes(choice)) invalid("Choose an eligible spell benefit");
  if (self && spell.name === "Mage Armor" && s.armor) invalid("Mage Armor requires an unarmored target");
  let form;
  if (self && spell.name === "Polymorph") {
    form = polymorphForms(char, spell.source === "XPHB").find(m => m.name === action.form);
    if (!form || s.form) invalid("Choose an eligible form while in normal shape");
  }
  const key = self ? spell.name : "external|" + spell.name;
  if (profile.remaining && s.active(key)) invalid("End the existing effect first");
  if (payment.index != null) payItem(char, payment);
  if (payment.pool) spend(char, payment.pool);
  if (payment.book && !char.spellbooks[payment.book].slots.use(payment.level)) invalid("Slot unavailable");
  if (profile.concentration || payment.ritual || spell.time?.some(t => ["minute","hour"].includes(t.unit))) {
    state.effects = state.effects.filter(e => !e.concentration);
    delete state.concentrationDC;
  }
  wardCast(char, spell, payment);
  const origin = { name: spell.name, source: spell.source, book: option.book, level: slot };
  const result = { ...origin, ...profile, choice, self, payment: payment.label };
  result.restoredSlot = expertDivination(char, spell, payment);
  if (profile.remaining) state.effects.push({ ...origin, key, choice, name: spell.name + (self ? "" : " (other target)"),
    remaining: profile.remaining, concentration: profile.concentration, spell: true });
  if (form) {
    const effect = state.effects.find(e => e.key === key);
    effect.form = form;
    if (spell.source === "XPHB") {
      char.tempHitPoints = form.hp;
      state.polymorphTemp = true;
    } else effect.beastHP = form.hp;
  }
  const modifier = char.abilityScores.getModifier(char.spellbooks[option.book]?.spellcastingAbility || option.ability);
  const revised = spell.source === "XPHB";
  if (self && spell.name === "Heroism") state.effects.find(e => e.key === key).heroism = Math.max(0, modifier);
  if (self && spell.name === "Enhance Ability" && choice === "constitution") result.temporary = rollDice("2d6").total;
  if (heals.has(spell.name)) {
    const count = slot - spell.level + (spell.name.startsWith("Mass") ? (revised ? 5 : 3) : revised ? 2 : 1);
    const sides = heals.get(spell.name);
    const roll = s.feature("Supreme Healing") ? { expression: count + "d" + sides, dice: Array(count).fill(sides), total: count * sides } :
      rollDice(count + "d" + sides);
    result.healing = Math.max(0, roll.total + modifier);
    state.lastRoll = { ...roll, title: spell.name + " before ability modifier" };
  } else if (spell.name === "Heal") result.healing = 70 + 10 * (slot - 6);
  else if (spell.name === "False Life") result.temporary = rollDice((revised ? 2 : 1) + "d4+4").total + 5 * (slot - 1);
  else if (spell.name === "Armor of Agathys") result.temporary = 5 * slot;
  else {
    result.damageRolls = castDamage(char, spell, option, profile, modifier);
    const first = result.damageRolls[0];
    if (first) state.lastRoll = { ...first, title: spell.name + " · " + first.label };
  }
  if (result.healing != null && (payment.book || !char.revised) && spell.level > 0) {
    if (s.feature("Disciple of Life")) result.healing += slot + 2;
    if (!self && s.feature("Blessed Healer")) {
      result.casterHealing = slot + 2;
      char.currentHitPoints = Math.min(char.maxHitPoints, char.currentHitPoints + result.casterHealing);
    }
  }
  if (self) {
    if (result.temporary) char.tempHitPoints = Math.max(char.tempHitPoints, result.temporary);
    if (result.healing) char.currentHitPoints = Math.min(char.maxHitPoints, char.currentHitPoints + result.healing);
  }
  state.lastCast = result;
}
