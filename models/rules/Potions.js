const healing = new Map([
  ["Potion of Healing", "2d4+2"], ["Potion of Greater Healing", "4d4+4"],
  ["Potion of Superior Healing", "8d4+8"], ["Potion of Supreme Healing", "10d4+20"],
]);
const benefits = new Map([
  ["Potion of Climbing", "climb"], ["Potion of Flying", "fly"],
  ["Potion of Water Breathing", "waterBreathing"], ["Potion of Speed", "Haste"],
  ["Potion of Invulnerability", "allResistance"],
]);

export const isPotion = item => item.type?.split("|")[0] === "P";

export function potionProfile(item) {
  if (!isPotion(item) || !["DMG","XDMG"].includes(item.source)) return;
  const dice = healing.get(item.name);
  if (dice) return { dice };
  if (item.resist?.length === 1 && item.name.endsWith(" Resistance")) return { resistance: item.resist[0], remaining: 600 };
  if (item.ability?.static?.str && item.name.endsWith(" Giant Strength")) return { strength: item.ability.static.str, remaining: 600 };
  const benefit = benefits.get(item.name);
  if (benefit) return { benefit, remaining: ["Haste","allResistance"].includes(benefit) ? 10 : 600 };
}
