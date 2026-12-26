import { actors, health, maxHealth } from "./domain.js";

// The projector and preview share this allow-list. A projector never receives
// a campaign, a combatant object, a full map, or even a hidden combatant's ID.
const text = value => typeof value === "string" ? value : "";
const number = value => Number.isFinite(value) ? value : null;

export function publicItem(item) {
  return { name: text(item.name), quantity: number(item.quantity), identity: item.revealed === true ? text(item.secret) : "" };
}

export function projection(state) {
  const d = state?.display;
  if (d?.blank !== false) return { blank: true };
  const result = { blank: false };
  if (d.card) {
    result.card = { title: text(d.card.title), body: text(d.card.body), image: text(d.card.image) };
  }
  if (d.track === true && state.combat) {
    const fight = state.combat;
    const index = new Map(actors(state).map(a => [a.id, a]));
    result.round = number(fight.round);
    result.order = [];
    for (const id of fight.order) {
      const a = index.get(id);
      if (!a || a.held || a.hidden || a.removed) continue;
      const row = { name: d.names === true ? text(a.name) : `Turn ${result.order.length + 1}`,
        active: id === fight.active, initiative: number(a.initiative) };
      if (a.kind !== "lair") {
        if (d.health === true) row.health = health(a, maxHealth(state, a));
        if (d.conditions === true) row.conditions = a.effects.filter(e => !e.secret).map(e => text(e.name));
      }
      result.order.push(row);
    }
  }
  if (d.treasury === true) {
    result.treasury = { gold: number(state.world.gold), items: state.world.items.filter(i => !i.owner).map(publicItem) };
  }
  result.rolls = d.rolls.map(r => ({ label: text(r.label), total: number(r.total), formula: text(r.formula), detail: text(r.detail) }));
  return result;
}

export function playerHealth(state, sheetId) {
  const pc = state.party.find(a => a.sheetId === sheetId);
  if (!pc) return null;
  return {
    name: text(pc.name), hp: number(pc.hp), temp: number(pc.temp), maxHP: maxHealth(state, pc), xp: number(pc.xp),
    items: state.world.items.filter(i => i.owner === pc.id).map(publicItem),
  };
}
