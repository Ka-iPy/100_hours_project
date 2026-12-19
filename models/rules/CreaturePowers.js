import { invalid } from "./ConditionEngine.js";
import { spend } from "./ResourceEngine.js";

export function creatureLimit(name, recharge) {
  if (name === "Stuffing") return { uses:1, rest:"manual", deplete:2 };
  if (name === "Poison Bomb") return { uses: 1, rest: "manual", deplete: 4 };
  if (recharge) return { uses: 1, rest: "shortRest", die: recharge };
  const daily = name.match(/\((\d+)\/(Day|Short Rest|Long Rest)\)/i);
  if (daily) return { uses: Number(daily[1]), rest: /^short/i.test(daily[2]) ? "shortRest" : "longRest" };
  if (/\(recharges after a short or long rest\)/i.test(name)) return { uses: 1, rest: "shortRest" };
  if (/\(recharges after a long rest\)/i.test(name)) return { uses: 1, rest: "longRest" };
  if (/recharges when .* has no creatures grappled/i.test(name)) return { uses: 1, noGrapple: true };
}

export const creaturePool = name => "Creature · " + name;

export function usesLeft(char, actor, data, entry) {
  const limit = entry.limit;
  if (!limit || !actor) return;
  if (limit.noGrapple) {
    const held = char.encounter.board.actors.some(a => (a.id === "self" ? char.encounter : a).effects.some(e => e.grappler === actor.id));
    return held ? 0 : 1;
  }
  if (data.sidekick) return char.resources[creaturePool(entry.name)]?.currentUses ?? 0;
  if (limit.die) return actor.recharge?.includes(entry.name) ? 0 : 1;
  return actor.limits?.[entry.name] ?? limit.uses;
}

export function useCreaturePower(char, actor, data, entry, roll) {
  const left = usesLeft(char, actor, data, entry);
  if (left === 0 || actor.recharge?.includes(entry.name)) invalid("This ability is recharging.");
  if (entry.limit?.noGrapple) return;
  let supply;
  if (entry.limit?.deplete) {
    const die = roll(6);
    supply = { die, depleted: die <= entry.limit.deplete };
    if (!supply.depleted) return supply;
  }
  if (entry.limit && data.sidekick) spend(char, creaturePool(entry.name));
  else if (entry.recharge) (actor.recharge ??= []).push(entry.name);
  else if (entry.limit) (actor.limits ??= {})[entry.name] = left - 1;
  return supply;
}
