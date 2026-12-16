import { Equipment } from "../Character.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";
import { purseValue } from "./Trade.js";

const coins = ["cp", "sp", "ep", "gp", "pp"];
const coinWeight = purse => coins.reduce((n, key) => n + (purse?.[key] || 0), 0) / 50;
const round = n => Math.round(n * 10000) / 10000;
const empty = () => ({ items: [], coins: {} });
const profile = item => item.containerCapacity || (item.name === "Portable Hole" ? { weightless: true } : null);

function sections(item) {
  const capacity = profile(item);
  if (!capacity) return [];
  const length = Math.max(1, ...["weight","volume","item"].map(k => capacity[k]?.length || 0));
  return Array.from({ length }, (_, i) => ({
    maxWeight: capacity.weight?.[i], maxVolume: capacity.volume?.[i], items: capacity.item?.[i],
  }));
}

function carryLimit(char) {
  const s = situation(char);
  const large = s.active("Large Form") || s.active("Giant's Might");
  const size = s.form?.size || (large ? "L" : char.traitGrants.find(t => t.key === "size")?.value || "M");
  let multiplier = { T: .5, S: 1, M: 1, L: 2, H: 4, G: 8 }[size] ?? 1;
  if (s.feature("Powerful Build") || s.feature("Equine Build") || s.feature("Hippo Build"))
    multiplier = Math.min(8, multiplier * 2);
  const strength = s.form?.strength ?? char.abilityScores.getTotal("strength");
  const enhanced = s.effects.some(e => e.key === "Enhance Ability" && e.source === "PHB" && e.choice === "strength");
  return { size, capacity: 15 * strength * multiplier * (enhanced ? 2 : 1) };
}

// Contents belong to the specific instance. A move transfers a subtree, so
// a packed entry is absent from equipment, attunement, selling and casting.
function measure(items, purse, depth = 0) {
  if (depth > 24) invalid("Too many nested containers");
  let weight = coinWeight(purse), value = 0, unknownWeight = 0, unknownValue = 0, packedCoins = 0;
  for (const e of items) {
    if (Number.isFinite(e.item.weight)) weight += e.item.weight * e.quantity;
    else unknownWeight++;
    if (Number.isFinite(e.item.value)) value += e.item.value * e.quantity;
    else unknownValue++;
    for (const section of e.storage || []) {
      const inner = measure(section.items, section.coins, depth + 1);
      if (!profile(e.item)?.weightless) {
        weight += inner.weight;
        unknownWeight += inner.unknownWeight;
      }
      value += inner.value;
      unknownValue += inner.unknownValue;
      packedCoins += inner.packedCoins + purseValue(section.coins);
    }
  }
  return { weight: round(weight), value, unknownWeight, unknownValue, packedCoins };
}

export function inventorySummary(char) {
  const totals = measure(char.equipment, char.currency);
  const { size, capacity } = carryLimit(char);
  return { ...totals, capacity, size, coinWeight: round(coinWeight(char.currency)), over: totals.weight > capacity };
}

export function hasContents(entry) {
  return !!entry.storage?.some(s => s.items.length || coinWeight(s.coins));
}

export function containerSummary(char) {
  const inv = inventorySummary(char);
  const containers = [];
  for (const [index, e] of char.equipment.entries()) {
    const limits = sections(e.item);
    if (!limits.length || e.quantity !== 1) continue;
    const summary = { index, id: String(index), name: e.item.name, weightlessContents: !!profile(e.item).weightless, coins: {} };
    summary.sections = limits.map((limit, section) => {
      const { items, coins } = e.storage?.[section] || empty();
      for (const [key, n] of Object.entries(coins)) summary.coins[key] = (summary.coins[key] || 0) + n;
      return { ...limit, section, ...measure(items, coins), coins,
        volume: items.reduce((n, row) => n + (row.volume || 0) * row.quantity, 0),
        contents: items.map((row, i) => ({ id: index + "/" + section + "/" + i,
          name: row.item.name, quantity: row.quantity, nested: hasContents(row) })) };
    });
    containers.push(summary);
  }
  return { containers, encumbrance: { ...inv, carriedWeight: inv.weight, overCapacity: inv.over } };
}

function validateSection({ items, coins }, limit) {
  const { weight, unknownWeight } = measure(items, coins);
  if (limit.maxWeight != null) {
    if (unknownWeight) invalid("Cannot verify weight for this item");
    if (weight > limit.maxWeight) invalid("Container weight limit exceeded");
  }
  if (limit.maxVolume != null) {
    if (items.some(e => !Number.isFinite(e.volume) || e.volume <= 0)) invalid("Enter volume per item in cubic feet");
    if (items.reduce((n, e) => n + e.volume * e.quantity, 0) > limit.maxVolume + 1e-9) invalid("Volume limit exceeded");
  }
  if (limit.items) {
    let fraction = 0;
    for (const { item, quantity } of items) {
      const key = Object.keys(limit.items).find(ref => ref.split("|")[0] === item.name.toLowerCase());
      if (!key && limit.maxWeight == null) invalid("This compartment does not accept that item");
      if (key) fraction += quantity / limit.items[key];
    }
    if (fraction > 1 + 1e-9) invalid("Compartment item limit exceeded");
  }
}

function take(items, index, count) {
  const e = items[bounded(index, 0, items.length - 1)];
  const quantity = bounded(count ?? e.quantity, 1, e.quantity);
  if (e.attuned) invalid("End attunement before packing this item");
  if (e.quantity === quantity) items.splice(index, 1);
  else {
    if (hasContents(e)) invalid("Cannot split a filled container");
    items[index] = new Equipment({ ...e, quantity: e.quantity - quantity });
  }
  return new Equipment({ ...e, quantity, equipped: false, wielded: false, spellUses: e.spellUses && { ...e.spellUses } });
}

function magicInside(entry) {
  return profile(entry.item)?.weightless || entry.storage?.some(s => s.items.some(magicInside));
}

export function containerActions(char, action) {
  // Validate on detached arrays, then replace both the purse and inventory in
  // one step. A failed capacity or quantity check must leave no partial move.
  const gear = [...char.equipment];
  const purse = { ...char.currency };
  const { type, index, quantity } = action;
  if (type === "splitStack") {
    const e = gear[bounded(index, 0, gear.length - 1)];
    const count = bounded(quantity ?? 1, 1, e.quantity - 1);
    if (e.attuned || hasContents(e)) invalid("Cannot split an attuned or filled item");
    gear.push(take(gear, index, count));
    char.equipment = gear;
    return;
  }
  if (action.containerId != null && !/^\d+$/.test(action.containerId)) invalid("Retrieve the inner container first to prevent a cycle");
  const target = bounded(action.containerIndex ?? Number(action.containerId), 0, gear.length - 1);
  const container = gear[target];
  const limits = sections(container.item);
  if (!limits.length || container.quantity !== 1) invalid("Choose a single container");
  const part = bounded(action.section ?? 0, 0, limits.length - 1);
  const storage = limits.map((_, i) => container.storage?.[i] || empty());
  const section = { items: [...storage[part].items], coins: { ...storage[part].coins } };
  storage[part] = section;
  gear[target] = new Equipment({ ...container, storage });
  const result = {};
  if (type === "store") {
    if (index === target) invalid("Cannot pack a container into itself");
    const stored = take(gear, index, quantity);
    if (profile(container.item).weightless && magicInside(stored)) invalid("Incompatible extradimensional containers");
    if (limits[part].maxVolume != null) stored.volume = action.volume;
    section.items.push(stored);
    result.stored = stored;
  } else if (type === "retrieve") {
    const retrieved = take(section.items, action.contentIndex, quantity);
    gear.push(retrieved);
    result.retrieved = retrieved;
  } else if (type === "storeCoins" || type === "retrieveCoins") {
    const limit = limits[part];
    if (limit.maxVolume || limit.items && !limit.maxWeight) invalid("Choose a compartment that accepts coins");
    const changes = Object.entries(action.coins || {});
    if (!changes.length) invalid("Choose coins to move");
    const [from, to] = type === "storeCoins" ? [purse, section.coins] : [section.coins, purse];
    for (const [key, n] of changes) {
      if (!coins.includes(key)) invalid("Unknown coin");
      bounded(n, 1, from[key] ?? 0);
      from[key] -= n;
      to[key] = bounded((to[key] ?? 0) + n, 1, Number.MAX_SAFE_INTEGER);
    }
  } else invalid("Unknown container action");
  validateSection(section, limits[part]);
  const before = inventorySummary(char);
  const after = measure(gear, purse);
  if (after.weight > before.capacity && after.weight > before.weight) invalid("Carry capacity exceeded");
  char.equipment = gear;
  char.currency = purse;
  return result;
}
