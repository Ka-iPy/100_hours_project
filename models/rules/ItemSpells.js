import { randomInt } from "node:crypto";

import { spellReference } from "./AdditionalSpells.js";
import { prayerBeads } from "./ItemMagic.js";
import { d20Test } from "./RollEngine.js";

const shared = ["DMG", "XDMG"];
const modes = new Set(["charges", "daily", "rest", "limited", "ritual", "will"]);
const canScale = new Set(["Wand of Magic Missiles", "Wand of Fireballs", "Wand of Lightning Bolts",
  "Charred Wand of Magic Missiles", "Failed Experiment Wand"]);
const specials = new Map([
  ["Amulet of the Inferno|CoA", { time: "bonus" }],
  ["Blade of Avernus|BGDIA", { time: "action", label: "Recall to Avernus" }],
  ["Bottled Breath|PotA", { mode: "consume", label: "Exhale", noConcentration: true }],
  ["Calimemnon Crystal|FRAiF", { dc: 18 }],
  ["Charm of Plant Command|GoS", { mode: "charges", time: "action" }],
  ["Chime of Opening|XDMG", { mode: "limited", amount: 10, time: "action" }],
  ["Chip of Creation|AitFR-AVT", { label: "Linked demiplane only" }],
  ["Cracked Driftglobe|CM", { label: "Command word" }],
  ["Crown of Whirling Comets|BMT", { mode: "charges", amount: 3, dc: 16, time: "action" }],
  ["Danoth's Visor (Exalted)|EGW", { mode: "daily", time: "action" }],
  ["Ghost Lantern|ToA", { label: "Lantern spirit" }],
  ["Reincarnation Dust|EGW", { mode: "consume", label: "Willing dead humanoid" }],
  ["Tablet of Reawakening|HAT-LMI", { mode: "consume", time: "action" }],
  ["Vial of Stardust|WDMM", { mode: "consume", dc: 15, time: "action" }],
  ["Witchlight Vane|WBtW", { time: "action" }],
  ["Witchlight Watch|WBtW", { time: "action" }],
  ["Harp of Gilded Plenty|BGG", { mode: "days", days: "1d10+10", label: "Play for 10 minutes" }],
  ["Ruinblade|IMR", { mode: "days", days: 7, label: "Nonmagical object or magical force only" }],
]);

// Plain arrays also include books to copy from, effects bestowed by potions,
// triggered table entries and curses. A spell mention alone grants no cast.
function specific(item, ref) {
  const name = ref.split("|")[0].toLowerCase();
  if (shared.includes(item.source)) {
    if (item.name === "Cubic Gate") return { mode: "charges", time: "action", dc: 17 };
    if (item.name === "Amulet of the Planes") return { check: item.source === "DMG" ? "intelligence" : "arcana",
      time: "action", constraint: item.source === "DMG" ? "DC 15 Intelligence check" : "DC 15 Intelligence (Arcana) check" };
    if (["Crystal Ball", "Crystal Ball of True Seeing", "Crystal Ball of Mind Reading"].includes(item.name))
      return { dc: 17, requiresScrying: name === "detect thoughts", noConcentration: name === "detect thoughts" };
    if (item.name === "Axe of the Dwarvish Lords") return { mode: "days", days: 3, label: "Touch fixed dwarven stonework" };
  }
  const rule = specials.get(item.name + "|" + item.source);
  if (!rule) return;
  if (item.source === "WBtW" && ["invisibility", "polymorph"].includes(name))
    return { ...rule, mode: "daily", randomLock: true };
  if (item.name === "Calimemnon Crystal" && name === "invisibility") return { ...rule, self: true };
  return rule;
}

export function itemSpellCosts(item) {
  const data = item.attachedSpells;
  if (!data) return [];
  if (item.name === "Necklace of Prayer Beads" && shared.includes(item.source))
    return prayerBeads(item).map(r => ({ ...spellReference(null, r.ref), ...r }));
  if (["Efreeti Bottle", "Teeth of Dahlver-Nar", "The Infernal Machine of Lum the Mad"].includes(item.name)) return [];
  const rows = [];
  function append(ref, mode, uses) {
    if (typeof ref !== "string") return;
    const { name, source, castLevel } = spellReference(null, ref);
    const extra = mode === "other" ? specific(item, ref) : {};
    if (!extra) return;
    let amount = extra.amount ?? Number.parseInt(uses ?? "1", 10);
    if (!Number.isInteger(amount) || amount < 0) return;
    if (mode === "other") mode = extra.mode || "will";
    if (mode === "charges" && amount === 0) mode = "will";
    const row = { name, source, mode, amount, level: castLevel, ...extra };
    if (mode === "charges") {
      row.available = item.charges;
      row.recharge = item.recharge;
      row.variable = canScale.has(item.name) || item.name === "Eyes of Charming" && item.source === "XDMG";
    }
    if (mode === "limited") {
      row.amount = item.magicContents?.[name.toLowerCase()] ?? amount;
      if (item.name === "Necklace of Fireballs") {
        row.variable = true;
        row.dc = 15;
        row.time = "action";
      }
      if (item.name === "Helm of Brilliance") row.dc = 18;
    }
    if (uses?.endsWith("e")) row.each = true;
    rows.push(row);
  }
  if (Array.isArray(data)) for (const ref of data) append(ref, "other");
  else for (const [mode, group] of Object.entries(data)) {
    if (!modes.has(mode) && mode !== "other") continue;
    if (Array.isArray(group)) for (const ref of group) append(ref, mode);
    else for (const [amount, refs] of Object.entries(group)) for (const ref of refs) append(ref, mode, amount);
  }
  return rows;
}

// The failed travel check replaces the cast. Leave the ordinary roll context
// intact, including any previously selected tool or skill.
export function planarCheck(char, check, roll = sides => randomInt(1, sides + 1)) {
  const before = char.encounter;
  try {
    char.encounter = { ...before, roll: "check", check: "intelligence", skill: check === "arcana" ? check : "none",
      proficient: false, toolProficient: false, toolAbility: null };
    const test = d20Test(char, 15, roll);
    if (test.success) return { test };
    const d100 = roll(100);
    if (d100 <= 60) return { test, d100, destination: "Random location on the named plane" };
    if (check !== "arcana") return { test, d100, destination: "Random plane of existence" };
    if (d100 > 90) return { test, d100, destination: "Astral Plane" };
    const planes = d100 <= 70 ? ["Air", "Earth", "Fire", "Water", "Feywild", "Shadowfell"] :
      d100 <= 80 ? ["Arborea", "Arcadia", "Beastlands", "Bytopia", "Elysium", "Mechanus", "Mount Celestia", "Ysgard"] :
      ["Abyss", "Acheron", "Carceri", "Gehenna", "Hades", "Limbo", "Nine Hells", "Pandemonium"];
    const planeDie = roll(planes.length);
    return { test, d100, planeDie, destination: planes[planeDie - 1] };
  } finally {
    char.encounter = before;
  }
}
