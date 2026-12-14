import { bounded, invalid } from "./ConditionEngine.js";

const denominations = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 };
const coins = Object.entries(denominations);
export const priced = item => Number.isSafeInteger(item.value) && item.value > 0;
export const exchangeable = item => priced(item) && ["$A","$G","$C","TG"].includes(item.type?.split("|")[0]);

export function purseValue(currency) {
  return coins.reduce((sum, [key, rate]) => sum + (currency[key] ?? 0) * rate, 0);
}

// Spend exact denominations first. Break only one larger coin for change.
function transact(char, item, quantity, sale) {
  if (!priced(item)) invalid("No whole copper price");
  const cost = quantity * item.value;
  const purse = { ...char.currency };
  const total = purseValue(purse);
  if (!Number.isSafeInteger(cost) || !Number.isSafeInteger(total + cost) ||
      coins.some(([key]) => !Number.isSafeInteger(purse[key] ?? 0) || purse[key] < 0)) invalid("Invalid currency or price");
  if (!sale && total < cost) invalid("Insufficient coins");
  let change = cost;
  if (!sale) {
    for (const [key, rate] of coins.toReversed()) {
      const count = Math.min(purse[key] ?? 0, Math.floor(change / rate));
      purse[key] = (purse[key] ?? 0) - count;
      change -= count * rate;
    }
    if (change) {
      const [key, rate] = coins.find(([k, value]) => value > change && purse[k]);
      purse[key]--;
      change = rate - change;
    }
  }
  for (const [key, rate] of coins.toReversed()) {
    purse[key] = (purse[key] ?? 0) + Math.floor(change / rate);
    change %= rate;
  }
  char.currency = purse;
  char.encounter.lastTrade = { name: item.name, source: item.source, quantity, delta: sale ? cost : -cost };
}

export function purchase(char, item, quantity) {
  transact(char, item, bounded(quantity, 1, 1000), false);
}

export function sell(char, action, loader) {
  const index = bounded(action.index, 0, char.equipment.length - 1);
  const entry = char.equipment[index];
  const quantity = bounded(action.quantity, 1, entry.quantity);
  const item = loader.getItem(entry.item.name, entry.item.source);
  if (!item || item.source !== entry.item.source || !exchangeable(item)) invalid("Select catalog treasure or trade goods");
  transact(char, item, quantity, true);
  entry.quantity -= quantity;
  if (!entry.quantity) char.equipment.splice(index, 1);
}
