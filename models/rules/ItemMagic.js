import { randomInt } from "node:crypto";

import { invalid } from "./ConditionEngine.js";

const die = sides => randomInt(1, sides + 1);
const books = new Set(["DMG", "XDMG"]);
const sum = (count, roll) => Array.from({ length: count }, () => roll(10)).reduce((n, v) => n + v, 0);

// Variable contents belong to a particular copy. Roll when acquired and keep
// the result on the saved copy. Catalog lookups and inspection never roll.
export function instanceItem(item, roll = die) {
  if (!item?.attachedSpells || item.magicContents || item.nonmagical) return item;
  const key = item.name + "|" + item.source;
  if (key === "Planar Key|AitFR-THP" && item.charges == null) return { ...item, charges: roll(4) + 1 };
  if (key === "Staff of Charming|DMG" && item.charges == null)
    return { ...item, charges: 10, recharge: "dawn", rechargeAmount: "{@dice 1d8 + 2}" };
  if (!books.has(item.source)) return item;
  if (item.name === "Ring of Three Wishes" && item.charges == null) return { ...item, charges: 3 };
  if (item.name === "Necklace of Fireballs") return { ...item, magicContents: { fireball: roll(6) + 3 } };
  if (item.name === "Helm of Brilliance") return { ...item, magicContents: {
    "prismatic spray": roll(10), "wall of fire": sum(2, roll), fireball: sum(3, roll), daylight: sum(4, roll),
  } };
  if (item.name === "Necklace of Prayer Beads") return { ...item, magicContents: {
    beads: Array.from({ length: roll(4) + 2 }, () => roll(20)),
  } };
  return item;
}

export function prayerBeads(item) {
  const rows = item.entries?.find(e => e.rows)?.rows;
  if (!rows) return [];
  return (item.magicContents?.beads || []).flatMap((face, index) => {
    const row = rows.find(([range]) => {
      const [lo, hi = lo] = range.split("-").map(Number);
      return face >= lo && face <= hi;
    });
    if (!row) return [];
    return Array.from(row[2].matchAll(/\{@spell ([^}]+)\}/gi), ([, ref]) => ({
      ref, mode: "daily", amount: 1, key: "bead" + index, label: row[1] + " #" + (index + 1),
      level: /^cure wounds/i.test(ref) ? 2 : undefined, time: "bonus",
    }));
  });
}

function deplete(entry, roll) {
  const { item } = entry;
  const text = JSON.stringify(item.entries || []);
  if (item.name === "Ring of Three Wishes" || item.name === "Planar Key") return { nonmagical: true };
  const last = text.match(/(?:last|final) charge(?: is expended)?,?[^.]{0,48}(?:d20\}?)[^.]*\. On a 1, ([^.]+)/i);
  if (!last) {
    if (/last charge, the (?:talisman|item)[^.]*is destroyed/i.test(text)) return { destroyed: true };
    return;
  }
  const check = roll(20);
  if (check !== 1) return { check };
  const clause = last[1];
  if (/nonmagical quarterstaff/i.test(clause)) return { check, nonmagical: true, staff: true };
  if (/destroyed|lost forever/i.test(clause)) return { check, destroyed: true };
  if (/retains its \+2 bonus/i.test(clause)) return { check, losesProperties: true };
  return { check, review: clause };
}

export function spendCharges(entry, amount, roll = die) {
  const before = entry.charges ?? entry.item.charges;
  if (!Number.isInteger(amount) || amount < 1 || !Number.isInteger(before) || amount > before || entry.item.nonmagical)
    invalid("Item charge limit exceeded");
  if (entry.quantity !== 1) invalid("Separate this item from the stack first.");
  entry.charges = before - amount;
  if (entry.charges > 0) return;
  const result = deplete(entry, roll);
  if (result?.destroyed) entry.quantity = 0;
  if (result?.nonmagical || result?.losesProperties) {
    const { name, source, weight, type } = entry.item;
    entry.attuned = false;
    entry.item = { name: result.staff ? "Quarterstaff" : name, source, weight, type, nonmagical: !!result.nonmagical,
      ...(result.losesProperties ? { bonusWeapon: "+2" } : {}),
      ...(result.staff ? { type: "M", weaponCategory: "simple", dmg1: "1d6", dmg2: "1d8", dmgType: "B" } : {}) };
  }
  return result;
}

export function recoverItemSpells(entry, event) {
  for (const key of Object.keys(entry.spellUses || {})) {
    const [period] = key.split("|");
    if (period === "daily" && event === "dawn" || period === "dusk" && event === "dusk" ||
        period === "rest" && ["shortRest", "longRest"].includes(event)) delete entry.spellUses[key];
    if (period === "days" && event === "dawn" && --entry.spellUses[key] <= 0) delete entry.spellUses[key];
  }
}
