import { Equipment } from "../Character.js";
import { isPotion } from "./Potions.js";
import { SourceReference } from "../TracedModifier.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";

export function inventorySummary(char) {
  const s = situation(char);
  const large = s.active("Large Form") || s.active("Giant's Might");
  const size = s.form?.size || (large ? "L" : char.traitGrants.find(t => t.key === "size")?.value || "M");
  let multiplier = { T: .5, S: 1, M: 1, L: 2, H: 4, G: 8 }[size] ?? 1;
  if (s.feature("Powerful Build") || s.feature("Equine Build") || s.feature("Hippo Build"))
    multiplier = Math.min(8, multiplier * 2);
  const strength = s.form?.strength ?? char.abilityScores.getTotal("strength");
  const enhanced = s.effects.some(e => e.key === "Enhance Ability" && e.source === "PHB" && e.choice === "strength");
  const capacity = 15 * strength * multiplier * (enhanced ? 2 : 1);
  let weight = 0, value = 0, unknownWeight = 0, unknownValue = 0;
  for (const e of char.equipment) {
    if (Number.isFinite(e.item.weight)) weight += e.item.weight * e.quantity;
    else unknownWeight++;
    if (Number.isFinite(e.item.value)) value += e.item.value * e.quantity;
    else unknownValue++;
  }
  return { weight: Math.round(weight * 1000) / 1000, value, capacity, unknownWeight, unknownValue,
    over: weight > capacity, size };
}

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

export function itemSpells(char, loader) {
  const options = [];
  if (situation(char).form) return options;
  for (const [index, entry] of char.equipment.entries()) {
    const { item } = entry;
    const spells = item.attachedSpells;
    if (isPotion(item) || !entry.equipped || entry.quantity <= 0 || item.reqAttune && !entry.attuned || !spells) continue;
    const book = item.name + " #" + (index + 1);
    const append = (values, mode, amount) => {
      for (const ref of values) {
        if (typeof ref !== "string") continue;
        const [name, source = "PHB"] = ref.split("|");
        const spell = loader.getSpell(name, source);
        if (!spell) continue;
        const price = { index, mode };
        if (mode === "charges") {
          const available = entry.charges ?? item.charges;
          if (!Number.isInteger(available)) continue;
          price.charges = Number(amount);
          if (price.charges > available) continue;
          price.label = amount + " charges · " + available + " left";
        } else if (["daily","rest","limited"].includes(mode)) {
          const limit = Number.parseInt(amount, 10);
          price.counter = mode + "|" + amount + (amount.endsWith("e") ? "|" + spell.name : "");
          const left = limit - (entry.spellUses?.[price.counter] || 0);
          if (left <= 0) continue;
          price.label = mode + " · " + left + " / " + limit;
        } else if (mode === "ritual") {
          price.label = "Ritual";
          price.ritual = true;
        } else if (mode === "will") price.label = "At will";
        else continue;
        let option = options.find(o => o.book === book && o.name === spell.name);
        if (!option) {
          option = { book, name: spell.name, level: spell.level, source: spell.source, payments: [], ability: spells.ability };
          options.push(option);
        }
        option.payments.push(price);
      }
    };
    for (const [mode, group] of Object.entries(spells)) {
      if (Array.isArray(group)) append(group, mode);
      else if (group && typeof group === "object") for (const [amount, refs] of Object.entries(group))
        if (Array.isArray(refs)) append(refs, mode, amount);
    }
  }
  return options;
}

export function payItem(char, payment) {
  const entry = char.equipment[payment.index];
  if (payment.charges) entry.charges = (entry.charges ?? entry.item.charges) - payment.charges;
  if (payment.counter) {
    const uses = entry.spellUses ??= {};
    uses[payment.counter] = (uses[payment.counter] || 0) + 1;
  }
}
