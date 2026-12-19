import { randomUUID } from "node:crypto";

import { hitPointLimit, syncHitPointBonus } from "./HitPoints.js";
import { elementalAdept, invocation } from "./SpellModifiers.js";
import { signatureName } from "./WizardSpells.js";
import { checkMetamagicTargets, empowerDamage, metamagicOptions, metamagicTraining, payMetamagic, prepareMetamagic, spellType } from "./Metamagic.js";
import { mendItem } from "./Corrosion.js";
import { distance } from "./Areas.js";
import { payCast } from "./Budget.js";
import { applySpellPlan } from "./SpellEffects.js";
import { planCast, targetRules } from "./SpellTargets.js";
import { evaluate } from "./ModifierEngine.js";
import { bounded, damageTypes, invalid, situation, SKILL_ABILITIES } from "./ConditionEngine.js";
import { randomDie, rollDice, rollExpressions } from "./CatalogEngine.js";
import { payCreatureSpell } from "./SidekickSpells.js";
import { grantPayment } from "./GrantedSpells.js";
import { checkComponents, consumeComponents } from "./Components.js";
import { wardCast } from "./DefenseEngine.js";
import { hasRune } from "./Runes.js";
import { planarCheck } from "./ItemSpells.js";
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

function sidekickBonus(char, spell, payment, requested) {
  if (requested === false) return;
  const ability = char.spellbooks["Spellcaster Sidekick"]?.spellcastingAbility;
  if (!ability) return;
  const name = spell.level === 0 ? "Potent Cantrips" :
    payment.book && char.sidekick?.school === spell.school ? "Empowered Spells" : null;
  if (!name || !situation(char).feature(name)) return;
  const value = char.abilityScores.getModifier(ability);
  if (value > 0 || requested) return { name, value };
}

function castDamage(char, spell, option, profile, modifier, rollDie, useMinimum, agonizing, sidekick, meta) {
  const rolls = profile.cantripRolls.length ? profile.cantripRolls :
    profile.damage ? [{ label: "Base damage", expression: profile.damage }] : [];
  const potent = !spell.level && char.features.some(f => f.name === "Potent Spellcasting" && f.isActive() &&
    f.source.sourceId.split("|")[1] === option.book);
  const empowered = option.book === "Wizard" && spell.school === "V" && char.getFeature("Empowered Evocation");
  return rolls.map(({ label, expression, modifier: addModifier }, i) => {
    const base = expression ? rollDice(expression, rollDie) : { expression: "Fixed", total: 0, dice: [] };
    const type = spell.damageInflict?.length === 1 ? spellType(meta, spell.damageInflict[0]) : undefined;
    const [damage] = empowerDamage(meta, [{ ...base, type }], rollDie);
    const roll = elementalAdept(char, damage, useMinimum);
    const bonuses = sidekick && (!i || sidekick.name === "Potent Cantrips") ? [sidekick] : [];
    if (addModifier) bonuses.push({ name: "Spellcasting ability", value: modifier });
    if (agonizing !== false && !spell.level && invocation(char, "Agonizing Blast", spell))
      bonuses.push({ name: "Agonizing Blast", value: char.abilityScores.getModifier("charisma") });
    if (potent) bonuses.push({ name: "Potent Spellcasting", value: char.abilityScores.getModifier("wisdom") });
    if (empowered && !i) bonuses.push({ name: "Empowered Evocation", value: Math.max(0, char.abilityScores.getModifier("intelligence")) });
    const total = Math.max(0, roll.total + bonuses.reduce((n, b) => n + b.value, 0));
    return { ...roll, label, bonuses, total };
  });
}

function recoveryChoices(char, spell, payment) {
  if (spell.school !== "D" || !payment.book || payment.level < 2 || !char.getFeature("Expert Divination")) return [];
  const book = char.spellbooks[char.spellbooks.Wizard?.sharedSlots || "Wizard"];
  if (!book || !char.revised && spell.level < 2) return [];
  return Object.values(book.slots.slots).flatMap((slot, i) => i < Math.min(5, payment.level - 1) && slot.used ? [i + 1] : []).reverse();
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

export function castingOptions(char, loader, details = true) {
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
      const grant = entry.grant || {};
      const prepared = book !== "Wizard" || sb.prepared.some(s => s.name === entry.name);
      if (!spell.level && !grant.pool) payments.push({ label: "Cantrip" });
      else if (entry.arcanum) {
        const pool = "Mystic Arcanum (" + spell.level + "th level)";
        if (char.resources[pool]?.currentUses) payments.push({ pool, label: pool });
      } else {
        if (book === "Wizard" && prepared) {
          if (entry.mastered && char.getFeature("Spell Mastery")) payments.push({ label: "Spell Mastery · at will" });
          const pool = signatureName(entry.name);
          if (entry.signature && char.resources[pool]?.currentUses) payments.push({ pool, label: "Signature Spell · free cast" });
        }
        grantPayment(char, grant, spell, payments);
        for (const pool of freeCasts.get(spell.name) || []) {
          if (grant.pool === pool || !char.classes.some(c => c.className === book)) continue;
          if (char.resources[pool]?.currentUses) payments.push({ pool, label: pool + " · free cast" });
        }
        if (prepared && grant.slots !== false) {
          for (const slot of slots) if (slot.level >= spell.level) payments.push({ ...slot, label: slot.book + " · slot " + slot.level });
        }
        if (grant.slots !== false && spell.meta?.ritual && (book === "Wizard" || prepared && (char.revised || ["Druid","Cleric","Bard"].includes(book))))
          payments.push({ ritual: true, label: "Ritual · extra 10 minutes" });
      }
      if (grant.time) for (const payment of payments) payment.time = grant.time;
      if (grant.rune) {
        if (!hasRune(char, grant.rune)) payments.length = 0;
        else for (const payment of payments) if (payment.pool === grant.pool) payment.noMaterial = true;
      }
      if (grant.pendingAbility) payments.length = 0;
      list.push({ book, name: spell.name, source: spell.source, level: spell.level, payments, grant, ability: entry.ability,
        forms: spell.name === "Polymorph" ? polymorphForms(char, spell.source === "XPHB").map(m => m.name) : undefined,
        profile: spellProfile(spell, spell.level, char.getTotalLevel()) });
    }
  }
  for (const option of itemSpells(char, loader)) {
    const spell = loader.getSpell(option.name, option.source);
    option.profile = spellProfile(spell, option.payments[0].level, char.getTotalLevel());
    if (option.payments[0].noConcentration) option.profile.concentration = false;
    if (spell.name === "Polymorph") option.forms = polymorphForms(char, spell.source === "XPHB").map(m => m.name);
    list.push(option);
  }
  const training = details && metamagicTraining(char);
  if (details) for (const option of list) {
    const spell = loader.getSpell(option.name, option.source);
    if (char.encounter.board || training) {
      const targets = option.payments.map(p => targetRules(spell, p.level ?? spell.level, char.getTotalLevel(), char));
      if (char.encounter.board) option.targets = targets.map((rules, i) =>
        rules && (option.grant?.self || option.payments[i].self) ? { ...rules, kind: "self", count: 1 } : rules);
      if (training) {
        option.metamagic = option.payments.map((p, i) => {
          const profile = (p.level ?? spell.level) === spell.level ? option.profile : spellProfile(spell, p.level, char.getTotalLevel());
          const rows = metamagicOptions(training, spell, p, profile, targets[i], option.grant?.self || p.self);
          const subtle = rows.find(row => row.name === "Subtle Spell");
          if (subtle) subtle.reasons = checkComponents(char, spell, {
            book: option.book, grant: p.noMaterial ? { ...option.grant, noMaterial: true } : option.grant, subtle: subtle.source,
          }).reasons;
          return rows;
        });
      }
    }
    const decision = checkComponents(char, spell, { book: option.book, grant: option.grant, fromItem: option.payments[0]?.index != null });
    if (option.grant?.rune && !hasRune(char, option.grant.rune))
      decision.reasons.push("Inscribe the " + option.grant.rune + " rune and carry its object.");
    if (option.grant?.pendingAbility) decision.reasons.push("Choose the spellcasting ability in the creator.");
    const { verbal, somatic, material } = decision.components;
    option.requirements = {
      verbal, somatic, material, ritualGP: option.grant?.ritualGP, requirement: option.grant?.requirement,
      intrinsic: option.grant?.intrinsicMaterial, self: option.grant?.self,
      waived: option.payments.map(p => p.noMaterial ? checkComponents(char, spell, {
        book: option.book, grant: { ...option.grant, noMaterial: true },
      }).reasons : null),
      source: decision.material.source, eligible: decision.material.eligible, reasons: decision.reasons,
      time: option.payments[0]?.time || spell.time?.map(t => t.number + " " + t.unit).join(" or "),
      recoveries: option.payments.map(p => recoveryChoices(char, spell, p)),
      elements: char.traitGrants.filter(t => t.key === "elementalAdept" && spell.damageInflict?.includes(t.value)).map(t => t.value),
      ward: spell.school === "A" && spell.level > 0 && !!char.getFeature("Arcane Ward") && char.encounter.ward == null,
    };
  }
  return list;
}

export function castSpell(char, action, loader, rollDie = randomDie) {
  const state = char.encounter;
  const s = situation(char);
  const options = castingOptions(char, loader, false).filter(o => o.book === action.book && o.name === action.name &&
    (action.source == null || o.source === action.source));
  if (options.length > 1) invalid("Select the spell's source.");
  const option = options[0];
  if (!option) invalid("The spell is not in this spellbook");
  const payment = option.payments[bounded(action.payment, 0, option.payments.length - 1)];
  const paidLevel = payment.level ?? option.level;
  const spell = loader.getSpell(option.name, option.source);
  const forceSelf = option.grant?.self === true || payment.self === true;
  const base = spellProfile(spell, paidLevel, char.getTotalLevel());
  const training = action.metamagic && metamagicTraining(char);
  const choices = training && metamagicOptions(training, spell, payment, base,
    targetRules(spell, paidLevel, char.getTotalLevel(), char), forceSelf);
  const meta = prepareMetamagic(char, action, choices, training);
  const slot = paidLevel + Number(meta?.twin === "level");
  const profile = slot === paidLevel ? base : spellProfile(spell, slot, char.getTotalLevel());
  if (meta?.rounds) profile.remaining = meta.rounds;
  if (meta?.range) profile.range = { type: "feet", amount: meta.range };
  payCast(char, spell, payment, meta?.quickened);
  if (s.incapable || s.active("Rage")) invalid("Cannot cast in the current state");
  if (s.polymorphed) invalid("Cannot cast in Polymorph");
  const material = spell.components?.m;
  const beastMaterial = !material || (char.revised || s.feature("Archdruid")) && !material.cost && !material.consume;
  if (s.form && !(s.feature("Beast Spells") && (char.revised || option.book === "Druid") && beastMaterial ||
    char.revised && s.feature("Circle Forms") && ["Cure Wounds","Starry Wisp","Moonbeam","Conjure Animals","Fount of Moonlight","Mass Cure Wounds"].includes(spell.name)))
    invalid("Cannot cast this spell in Wild Shape");
  const decision = checkComponents(char, spell, {
    book: option.book, grant: payment.noMaterial ? { ...option.grant, noMaterial: true } : option.grant, ritual: payment.ritual, fromItem: payment.index != null,
    materialAvailable: action.materialAvailable === true, materialItemIndex: action.materialItemIndex,
    consumeOptional: action.consumeOptional === true, subtle: meta?.subtle,
  });
  if (!decision.ok) invalid(decision.reasons.join(" "));
  const levels = recoveryChoices(char, spell, payment);
  const restore = action.restoreSlot ?? levels[0];
  if (restore !== undefined && restore !== 0 && !levels.includes(restore)) invalid("Choose an expended lower-level slot");
  const plan = planCast(char, spell, slot, action, forceSelf, meta);
  if (plan?.name === "Ice Knife") {
    const center = plan.targets[0].position;
    plan.secondary = state.board.actors.filter(a => a.cover !== 99 && distance(a.position, center) <= 5);
  }
  checkMetamagicTargets(meta, plan, plan?.secondary);
  if (action.maneuver) {
    if (plan?.kind !== "attack" || !spell.spellAttack?.length) invalid("Choose a spell with an attack roll.");
    bounded(action.maneuverAt ?? 0, 0, plan.targets.length - 1);
  }
  const self = plan ? !!plan.self : action.self === true || forceSelf;
  if (payment.noConcentration) profile.concentration = false;
  const choice = (self || plan) && (profile.choices.length || plan?.choices) ? action.choice : undefined;
  if ((self || plan) && profile.choices.length && !profile.choices.includes(choice)) invalid("Choose an eligible spell benefit");
  if (self && spell.name === "Mage Armor" && s.armor) invalid("Mage Armor requires an unarmored target");
  let form;
  if (self && spell.name === "Polymorph") {
    form = polymorphForms(char, spell.source === "XPHB").find(m => m.name === action.form);
    if (!form || s.form) invalid("Choose an eligible form while in normal shape");
  }
  const key = self ? spell.name : "external|" + spell.name;
  if (profile.remaining && s.active(key) && spell.name !== "Aid" && !(plan && (profile.concentration || key.startsWith("external|"))))
    invalid("End the existing effect first");
  const travel = payment.check ? planarCheck(char, payment.check) : undefined;
  if (travel) {
    state.lastTest = travel.test;
    if (!travel.test.success) {
      state.lastCast = { name: spell.name, source: spell.source, book: option.book, payment: payment.label, failed: true, travel };
      return;
    }
  }
  const item = payment.index != null ? payItem(char, payment) : undefined;
  if (payment.pool) spend(char, payment.pool, payment.amount ?? 1);
  if (payment.book && !char.spellbooks[payment.book].slots.use(payment.level)) invalid("Slot unavailable");
  if (state.effects.some(e => e.breakOnCast)) state.effects = state.effects.filter(e => !e.breakOnCast);
  if (profile.concentration || payment.ritual || spell.time?.some(t => ["minute","hour"].includes(t.unit))) {
    state.effects = state.effects.filter(e => !e.concentration);
    delete state.concentrationDC;
  }
  if (action.createWard !== false || state.ward != null) wardCast(char, spell, payment);
  const origin = { name: spell.name, source: spell.source, book: option.book, level: slot };
  const result = { ...origin, ...profile, item, dc: payment.dc, travel, choice: option.grant?.mode ?? choice, self, payment: payment.label };
  if (meta) {
    result.metamagic = meta;
    result.paidLevel = paidLevel;
  }
  if (action.useElementMinimum === false) result.useElementMinimum = false;
  result.components = { ...decision.components, source: decision.material.source,
    item: decision.material.matched?.name, ...consumeComponents(char, decision) };
  payCreatureSpell(char, option.grant, action, result);
  if (restore) {
    const book = char.spellbooks[char.spellbooks.Wizard.sharedSlots || "Wizard"];
    book.slots.slots[restore].used--;
    result.restoredSlot = restore;
  }
  let parent;
  if (profile.remaining) {
    const instance = randomUUID();
    parent = { ...origin, dependsOn: payment.dependsOn, instance, key, choice,
      name: spell.name + (self ? "" : " (other target)"), remaining: profile.remaining, concentration: profile.concentration, spell: true };
    if ((plan || spell.name === "Aid") && state.effects.some(e => e.key === key)) parent.key += "|" + instance;
    if (meta?.focus && parent.concentration) parent.extendedFocus = true;
    state.effects.push(parent);
    if (!plan && self && spell.name === "Aid") {
      parent.hpBonus = 5 * (slot - 1);
      result.grantedHP = syncHitPointBonus(char);
    }
  }
  if (form) {
    const effect = state.effects.find(e => e.key === key);
    effect.form = form;
    if (spell.source === "XPHB") {
      char.tempHitPoints = form.hp;
      state.polymorphTemp = true;
    } else effect.beastHP = form.hp;
  }
  const ability = option.ability || char.spellbooks[option.book]?.spellcastingAbility;
  const modifier = ability ? char.abilityScores.getModifier(ability) : 0;
  if (heals.has(spell.name) || profile.damage || profile.cantripRolls.length || plan && ["blast","save","attack"].includes(plan.kind))
    result.sidekickBonus = sidekickBonus(char, spell, payment, action.sidekickBonus);
  if (plan) {
    const stats = evaluate(char);
    const base = modifier + char.calculateProficiencyBonus();
    result.dc = payment.dc ?? (8 + base + stats.spellDC - Number(option.book !== "Sorcerer" && s.active("Innate Sorcery")));
    result.attack = payment.attack ?? (payment.dc != null ? payment.dc - 8 : base + stats.spellAttack);
    result.ability = ability || "intelligence";
    result.modifier = modifier;
    result.school = spell.school;
  }
  const revised = spell.source === "XPHB";
  if (self && spell.name === "Heroism") state.effects.find(e => e.key === key).heroism = Math.max(0, modifier);
  if ((self || plan) && spell.name === "Enhance Ability" && choice === "constitution") result.temporary = rollDice("2d6", rollDie).total;
  if (heals.has(spell.name)) {
    const count = slot - spell.level + (spell.name.startsWith("Mass") ? (revised ? 5 : 3) : revised ? 2 : 1);
    const sides = heals.get(spell.name);
    const roll = s.feature("Supreme Healing") ? { expression: count + "d" + sides, dice: Array(count).fill(sides), total: count * sides } :
      rollDice(count + "d" + sides, rollDie);
    result.healing = Math.max(0, roll.total + modifier + (result.sidekickBonus?.value || 0));
    state.lastRoll = { ...roll, title: spell.name + " before ability modifier" };
  } else if (spell.name === "Heal") result.healing = 70 + 10 * (slot - 6);
  else if (spell.name === "False Life") result.temporary = rollDice((revised ? 2 : 1) + "d4+4", rollDie).total + 5 * (slot - 1);
  else if (spell.name === "Armor of Agathys") result.temporary = 5 * slot;
  else if (!plan) {
    result.damageRolls = castDamage(char, spell, option, profile, modifier, rollDie, result.useElementMinimum, action.agonizing, result.sidekickBonus, meta);
    const first = result.damageRolls[0];
    if (first) state.lastRoll = { ...first, title: spell.name + " · " + first.label };
  }
  if (result.healing != null && (payment.book || !char.revised) && spell.level > 0) {
    if (s.feature("Disciple of Life")) result.healing += slot + 2;
    if ((!self || plan?.targets.some(a => a.id !== "self")) && s.feature("Blessed Healer")) {
      result.casterHealing = slot + 2;
      char.currentHitPoints = Math.min(hitPointLimit(char), char.currentHitPoints + result.casterHealing);
    }
  }
  if (self) {
    if (result.temporary) char.tempHitPoints = Math.max(char.tempHitPoints, result.temporary);
    if (result.healing && !plan) char.currentHitPoints = Math.min(hitPointLimit(char), char.currentHitPoints + result.healing);
  }
  if (spell.name === "Mending" && action.repair != null) result.repaired = mendItem(char,action.repair);
  if (plan) applySpellPlan(char, plan, result, spell, parent, action, rollDie);
  if (meta?.transmute) result.damageTypes = result.damageTypes.map(type => spellType(meta, type));
  payMetamagic(char, meta);
  state.lastCast = result;
}
