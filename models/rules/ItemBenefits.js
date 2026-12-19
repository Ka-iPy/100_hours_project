import { distance } from "./Areas.js";
import { displace } from "./AttackBenefits.js";
import { expireAfter, followZones, zoneEvents } from "./Ongoing.js";
import { canReact, inCombat, pay } from "./Budget.js";
import { bounded, invalid, situation, weaponLight } from "./ConditionEngine.js";
import { sizes } from "./Creatures.js";
import { testParticipant, withContext } from "./EncounterRolls.js";
import { spendCharges } from "./ItemMagic.js";
import { evaluate } from "./ModifierEngine.js";
import { actorData, applyCondition, moveTo, participant, position, self, visible } from "./Participants.js";
import { d20Test } from "./RollEngine.js";

// Match only a learned infusion or an actual magic item. A feature in
// the character's list of known infusions has no equipment effects.
function matches(e, name, charged) {
  const item = e.item;
  if (item.nonmagical || item.reqAttune && !e.attuned) return false;
  if (charged && !((e.charges ?? item.charges) > 0)) return false;
  if ((item.weapon || item.weaponCategory) && !e.wielded) return false;
  return item.infusion === name || item.source === "EFA" && (item.name === name || item.variant === name);
}

export function wornItem(char, name, charged = false) {
  return situation(char).items.find(e => matches(e, name, charged));
}

const responses = ["Mind Sharpener", "Armor of Magical Strength", "Radiant Weapon", "Dazzling Weapon", "Repulsion Shield"];
export const itemReactions = char => responses.filter(name => wornItem(char, name, true));
export const isItemReaction = name => responses.includes(name);

function itemReaction(char, name) {
  const entry = wornItem(char, name, true);
  if (!entry) invalid("Equip the item with at least one charge.");
  if (inCombat(char)) pay(char, participant(char, self), "reaction");
  else {
    if (char.encounter.turn === char.encounter.reactionTurn || situation(char).incapable) invalid("Reaction unavailable.");
    char.encounter.reactionTurn = char.encounter.turn;
  }
  spendCharges(entry, 1);
  return entry;
}

export function maintainConcentration(char, save, requested) {
  const state = char.encounter;
  const incapable = situation(char).incapable;
  if (!save.success && !incapable && requested) {
    const name = "Mind Sharpener";
    if (!inCombat(char) || canReact(char, participant(char, self))) {
      itemReaction(char, name);
      save.overriddenBy = name;
      save.success = true;
    }
  }
  if (!save.success || incapable) state.effects = state.effects.filter(e => !e.concentration);
  delete state.concentrationDC;
  return save;
}

export function resolveConcentration(char, action, roll) {
  const dc = char.encounter.concentrationDC;
  if (!dc) invalid("No pending concentration check");
  let save;
  if (action.roll === true) {
    save = withContext(char, { roll: "save", check: "constitution", skill: "none", spellSource: false,
      against: "none", testBonus: 0 }, () => d20Test(char, dc, roll, false, action.indomitable));
  } else if (typeof action.success === "boolean") save = { title: "Constitution save", mode: "Manual", success: action.success, target: dc, manual: true };
  else invalid("Roll the concentration save or enter its outcome.");
  char.encounter.lastTest = maintainConcentration(char, save, action.sharpen);
}

export function strengthTest(char, action, roll) {
  if (!action.magicalStrength) return d20Test(char, action.target, roll, action.deferBonus === true, action.indomitable);
  const state = situation(char);
  const entry = wornItem(char, "Armor of Magical Strength", true);
  if (!entry || state.check !== "strength" || !["save","check"].includes(state.roll))
    invalid("Armor of Magical Strength requires a Strength check or save.");
  spendCharges(entry, 1);
  const value = char.abilityScores.getModifier("intelligence");
  const test = withContext(char, { testBonus: (state.testBonus || 0) + value },
    () => d20Test(char, action.target, roll, action.deferBonus === true, action.indomitable));
  test.itemBonus = { name: entry.item.name, value };
  return test;
}

export function avoidProne(char) {
  return itemReaction(char, "Armor of Magical Strength").item.name;
}

export function onWeaponHit(char, attacker, action, melee, feet, roll) {
  const name = action.reaction;
  if (!["Radiant Weapon", "Dazzling Weapon", "Repulsion Shield"].includes(name)) return;
  const data = actorData(char, attacker);
  const hero = participant(char, self);
  const entry = itemReaction(char, name);
  if (name === "Repulsion Shield") {
    const revised = entry.item.source === "EFA";
    if (!melee || revised && (feet > 5 || sizes.indexOf(data.size) > sizes.indexOf("L")))
      invalid("Repulsion Shield requires an eligible melee hit.");
    const amount = action.repel ?? 15;
    if (![5,10,15].includes(amount)) invalid("Choose 5, 10 or 15 feet.");
    return { name, ...displace(char, hero, attacker, amount, roll) };
  }
  const dc = name === "Dazzling Weapon" ? 15 : 8 + char.calculateProficiencyBonus() +
    char.abilityScores.getModifier("intelligence") + evaluate(char).spellDC;
  const save = testParticipant(char, attacker, { ability: "constitution", dc, context: { against: "blinded" } }, roll);
  const condition = !save.success && applyCondition(attacker, data, "blinded", name, { boardOnly: true, expires: expireAfter(attacker) });
  return { name, save, condition };
}

const ring = "Spell-Refueling Ring";
const ringUse = "daily|refuel";
function spentSlots(char) {
  return Object.entries(char.spellbooks).flatMap(([name, book]) => book.sharedSlots ? [] :
    Object.entries(book.slots.slots).flatMap(([level, row]) =>
      level <= 3 && row.used ? [{ name, level: Number(level), used: row.used }] : []));
}

function returnPoints(char) {
  if (!inCombat(char) || char.encounter.board.active !== self) return [];
  const actor = participant(char, self);
  const observer = actorData(char, actor);
  const lit = weaponLight(situation(char).items);
  return (actor.budget.visited || []).filter(({ point, light, obscured }) =>
    distance(observer.position, point) <= 15 &&
    !char.encounter.board.actors.some(other => !distance(other.position, point)) &&
    visible(observer, { position: point, obscured, light: lit ? "bright" : light, has: () => false })).map(p => p.point);
}

export function itemOptions(char) {
  const s = situation(char);
  const actions = [];
  for (const entry of s.items) {
    const index = char.equipment.indexOf(entry);
    const { item } = entry;
    const option = { index, name: item.name, cost: "bonus" };
    if (matches(entry, ring)) {
      const used = entry.spellUses?.[ringUse] || entry.charges === 0;
      const slots = used ? [] : spentSlots(char);
      actions.push({ ...option, op: "refuel", cost: item.infusion ? "action" : "bonus", slots,
        label: used ? "Used until dawn" : slots.length ? "Restore a slot" : "No spent level 1–3 slots" });
    } else if (matches(entry, "Radiant Weapon") || matches(entry, "Dazzling Weapon")) {
      actions.push({ ...option, op: "light", label: entry.lit ? "Extinguish" : "Shed light · 30 ft bright + 30 ft dim" });
    } else if (matches(entry, "Boots of the Winding Path")) {
      const points = returnPoints(char);
      actions.push({ ...option, op: "return", points, label: points.length ? "Teleport" : "No visible previous space within 15 ft this turn" });
    }
  }
  return actions;
}

export function activateItem(char, action, roll) {
  const option = itemOptions(char).find(o => o.index === action.index && o.op === action.op);
  if (!option || situation(char).incapable) invalid("This item is unavailable.");
  const entry = char.equipment[option.index];
  if (entry.quantity !== 1) invalid("Separate this item from the stack first.");
  if (inCombat(char)) pay(char, participant(char, self), option.cost);
  const result = { name: option.name, cost: option.cost };
  if (option.op === "refuel") {
    const level = bounded(action.level, 1, 3);
    const book = action.book || "Artificer";
    const pool = char.spellbooks[book]?.sharedSlots || book;
    if (!option.slots.some(s => s.name === pool && s.level === level)) invalid("Choose an expended level 1–3 spell slot before the ring is used.");
    char.spellbooks[pool].slots.slots[level].used--;
    (entry.spellUses ??= {})[ringUse] = 1;
    result.message = "Restored a level " + level + " slot for " + pool;
  } else if (option.op === "light") {
    entry.lit = !entry.lit;
    result.message = entry.lit ? "Bright light within 30 ft and dim light to 60 ft" : "Light extinguished";
  } else {
    const to = position(action.point);
    if (!option.points.some(p => !distance(p, to))) invalid("Choose an unoccupied previous space you can see within 15 feet.");
    const actor = participant(char, self);
    const before = moveTo(char, actor, to);
    result.events = [...zoneEvents(char, actor, "enter", roll, before), ...followZones(char, actor, before, roll)];
    result.message = "Teleported " + distance(before, to) + " ft";
  }
  char.encounter.lastItem = result;
}
