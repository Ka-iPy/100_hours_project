import { invalid } from "./ConditionEngine.js";

const kind = item => item.type?.split("|")[0];
export const canWield = item => ["M", "R"].includes(kind(item));
export const property = (item, code) => !!item.property?.some(p => (p.uid || p).split("|")[0] === code);
export const twoHanded = item => property(item, "2H");

// Wearing a carried item doesn't imply holding it. A shield occupies one hand,
// and each wielded copy has its own equipment entry, even in a stack.
export function handsUsed(equipment) {
  return equipment.reduce((count, e) => {
    if (!e.equipped || e.quantity <= 0) return count;
    if (kind(e.item) === "S") return count + 1;
    return count + (e.wielded && canWield(e.item) ? twoHanded(e.item) ? 2 : 1 : 0);
  }, 0);
}

export function checkHands(equipment) {
  if (handsUsed(equipment) > 2) invalid("Free a hand by stowing an item or removing your shield.");
}

export function toggleWield(char, entry) {
  if (!canWield(entry.item) || entry.quantity < 1) invalid("Choose a weapon in your inventory.");
  if (entry.wielded) {
    entry.wielded = false;
    return;
  }
  checkHands(char.equipment.map(e => e === entry ? { ...entry, equipped: true, wielded: true } : e));
  entry.equipped = entry.wielded = true;
}
