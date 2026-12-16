import { randomInt } from "node:crypto";

import { itemSpellCosts } from "./ItemSpells.js";
import { spendCharges } from "./ItemMagic.js";
import { abilityName } from "./AdditionalSpells.js";
import { Equipment } from "../Character.js";
import { isPotion } from "./Potions.js";
import { SourceReference } from "../TracedModifier.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";

export { inventorySummary } from "./Containers.js";

export function unpack(char, index, loader) {
  const entry = char.equipment[bounded(index, 0, char.equipment.length - 1)];
  const { item } = entry;
  if (!item.packContents?.length || entry.quantity < 1) invalid("Choose an available pack");
  const source = SourceReference.item(item.name, item.source);
  const contents = item.packContents.map(part => {
    const [name, book] = (typeof part === "string" ? part : part.item || "").split("|");
    const data = name && loader.getItem(name, book);
    const fallback = part.special || name;
    if (!data && !fallback) invalid("Unknown pack content");
    return new Equipment({ item: data || { name: fallback, source: book || item.source },
      quantity: part.quantity ?? 1, source });
  });
  if (--entry.quantity === 0) char.equipment.splice(index, 1);
  char.equipment.push(...contents);
}

function prices(entry, index, spell, cost) {
  const { mode, amount, label, level = spell.level } = cost;
  const payment = { index, mode, level, check: cost.check, dc: cost.dc, time: cost.time,
    noConcentration: cost.noConcentration, requiresScrying: cost.requiresScrying, self: cost.self };
  const rate = (fields, text) => ({ ...payment, ...fields,
    label: [text, label, cost.constraint, fields.level > spell.level && "Level " + fields.level].filter(Boolean).join(" · ") });
  if (mode === "consume") return [rate({ consume: true }, "Consume one")];
  if (mode === "ritual") return [rate({ ritual: true }, "Ritual")];
  if (mode === "will") return [rate({}, "At will")];
  if (entry.quantity !== 1) return [];
  if (mode === "charges") {
    const left = entry.charges ?? entry.item.charges;
    if (!Number.isInteger(left) || left < amount) return [];
    const increase = cost.variable ? Math.min(9 - level, left - amount) : 0;
    return Array.from({ length: increase + 1 }, (_, extra) => {
      const charges = amount + extra;
      return rate({ charges, level: level + extra }, charges + " charge" + (charges === 1 ? "" : "s") + " · " + left + " left");
    });
  }
  const key = cost.key || (cost.each ? amount + "e|" + spell.name : String(amount));
  const counter = mode + "|" + (mode === "days" ? spell.name : key);
  const left = amount - (entry.spellUses?.[counter] || 0);
  if (left <= 0) return [];
  if (cost.variable && mode === "limited") {
    return Array.from({ length: left }, (_, extra) => {
      const effective = entry.item.source === "XDMG" ? Math.min(4, extra) : extra;
      return rate({ counter, units: extra + 1, level: level + effective },
        (extra + 1) + (extra ? " beads" : " bead") + " · " + left + " left");
    });
  }
  const limit = mode === "days" ? cost.days + " days" : mode + " · " + left + " / " + amount;
  return [rate({ counter, randomLock: cost.randomLock, days: cost.days }, limit)];
}

export function itemSpells(char, loader) {
  const options = [];
  const s = situation(char);
  if (s.form) return options;
  for (const [index, entry] of char.equipment.entries()) {
    const { item } = entry;
    if (!item.attachedSpells || isPotion(item) || !entry.equipped || entry.quantity <= 0 || item.reqAttune && !entry.attuned) continue;
    const book = item.name + " #" + (index + 1);
    const ability = abilityName(item.attachedSpells.ability) || Object.values(char.spellbooks).find(b => b.spellcastingAbility)?.spellcastingAbility ||
      (item.name === "Amulet of the Inferno" ? "intelligence" : undefined);
    for (const cost of itemSpellCosts(item)) {
      const spell = loader.getSpell(cost.name, cost.source.toUpperCase());
      if (!spell) continue;
      const parent = cost.requiresScrying && s.effects.find(e => e.book === book && e.key.split("|").at(-1) === "Scrying");
      if (cost.requiresScrying && !parent) continue;
      const payments = prices(entry, index, spell, cost);
      if (!payments.length) continue;
      if (parent) for (const p of payments) p.dependsOn = parent.instance;
      let option = options.find(o => o.book === book && o.name === spell.name && o.source === spell.source);
      if (!option) {
        option = { book, name: spell.name, level: spell.level, source: spell.source, payments: [], ability };
        options.push(option);
      }
      option.payments.push(...payments);
    }
  }
  return options;
}

export function payItem(char, payment, roll = sides => randomInt(1, sides + 1)) {
  const entry = char.equipment[payment.index];
  const item = entry.item;
  const result = { name: item.name, source: item.source };
  if (payment.charges) {
    const spent = spendCharges(entry, payment.charges, roll);
    if (spent) char.encounter.depletion = { ...result, ...spent };
    result.charges = payment.charges;
  }
  if (payment.counter) {
    const uses = entry.spellUses ??= {};
    let units = payment.units ?? 1;
    if (payment.days) units = payment.days === "1d10+10" ? roll(10) + 10 : payment.days;
    if (payment.randomLock) {
      result.lockDie = roll(8);
      if (![3, 8].includes(result.lockDie)) units = 0;
    }
    if (units) uses[payment.counter] = (uses[payment.counter] || 0) + units;
    result.units = units;
    if (item.name === "Chime of Opening" && uses[payment.counter] === 10) entry.quantity = 0;
    if (item.name === "Necklace of Fireballs" && uses[payment.counter] >= item.magicContents.fireball) entry.quantity = 0;
    if (item.name.startsWith("Elemental Gem, ") || item.name === "Candle of Invocation") entry.quantity = 0;
  }
  if (payment.consume) entry.quantity--;
  if (entry.quantity === 0) {
    result.consumed = true;
    char.equipment.splice(payment.index, 1);
  }
  return result;
}
