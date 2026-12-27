import {
  active, actor, actors, advanceClock, endConcentration, event, exhaustion, fromMonster, integer, maxHealth, newActor,
  note, restoreHP, session, uid,
} from "./domain.js";
import { d20, die, logRoll, rollFormula } from "./dice.js";

export function damageAfterDefenses(a, amount, type, override = "auto") {
  const points = integer(amount);
  if (override === "normal") return points;
  const has = key => override === "auto" ? a[key].includes(type) : override === key;
  if (has("immune")) return 0;
  const petrified = override === "auto" && a.effects.some(e => e.name.toLowerCase() === "petrified");
  return (has("resist") || petrified ? Math.floor(points / 2) : points) * (has("vulnerable") ? 2 : 1);
}

// Preview uses the same defenses, temporary HP and maximum as the commit.
// Death saves, concentration and the event log only change on submission.
export function previewHP(state, a, action, amount, type = "", override = "auto") {
  const n = integer(amount);
  if (action === "damage") {
    const taken = damageAfterDefenses(a, n, type, override);
    const absorbed = Math.min(a.temp, taken);
    return { hp: Math.max(0, a.hp - (taken - absorbed)), temp: a.temp - absorbed, taken, absorbed };
  }
  if (action === "heal" || action === "set") {
    return { hp: Math.min(maxHealth(state, a), action === "heal" ? a.hp + n : n), temp: a.temp };
  }
  return { hp: a.hp, temp: action === "temporary" ? Math.max(a.temp, n) : action === "replace" ? n : a.temp };
}

export function damage(state, a, amount, type = "", override = "auto", critical = false) {
  const { hp, temp, taken, absorbed } = previewHP(state, a, "damage", amount, type, override);
  const loss = taken - absorbed;
  const before = a.hp;
  a.temp = temp;
  a.hp = hp;
  if (taken > 0 && !a.hp) {
    endConcentration(state, a);
    if (a.kind === "pc") {
      if (!before) {
        a.stable = false;
        a.deathLosses = Math.min(3, a.deathLosses + (critical ? 2 : 1));
      }
      if (loss - before >= maxHealth(state, a) || a.deathLosses >= 3) a.dead = true;
    }
  } else if (taken > 0 && a.concentration) {
    const dc = Math.max(10, Math.floor(taken / 2));
    a.checks.push({ id: uid(), dc: state.edition === "2024" ? Math.min(30, dc) : dc, amount: taken });
  }
  const detail = [absorbed ? `${absorbed} temporary` : "", taken !== amount ? `from ${amount}` : ""].filter(Boolean);
  event(state, `${a.name}: ${taken} ${type || "untyped"} damage${detail.length ? ` (${detail.join(", ")})` : ""} · ${a.hp} HP`);
  if (state.combat) state.combat.damage += taken;
  return taken;
}

export function changeHP(state, a, action, amount, type, override, critical) {
  const n = integer(amount);
  if (action === "damage") return damage(state, a, n, type, override, critical);
  const { hp, temp } = previewHP(state, a, action, n);
  a.temp = temp;
  if (action === "heal" || action === "set") {
    restoreHP(a, hp);
    if (!a.hp) endConcentration(state, a);
  }
  event(state, `${a.name}: ${a.hp}/${a.maxHP} HP · ${a.temp} temporary`);
}

export function deathSave(state, a, natural = die(20), modifier = 0) {
  if (a.hp || a.stable || a.dead || a.kind !== "pc") throw new Error("This character does not need a death save.");
  if (natural === 20) restoreHP(a, 1);
  else if (natural !== 1 && natural + modifier >= 10) a.deathWins++;
  else a.deathLosses = Math.min(3, a.deathLosses + (natural === 1 ? 2 : 1));
  if (a.deathWins >= 3) {
    a.stable = true;
    a.deathWins = a.deathLosses = 0;
  }
  if (a.deathLosses >= 3) a.dead = true;
  a.deathDue = false;
  event(state, `${a.name}: death save ${natural} · ${a.hp ? "regained 1 HP" : a.dead ? "dead" :
    a.stable ? "stable" : `${a.deathWins} successes, ${a.deathLosses} failures`}`);
}

export function concentrationSave(state, a, passed) {
  const check = a.checks.shift();
  if (!check) return;
  event(state, `${a.name}: ${passed ? "maintained" : "lost"} concentration on ${a.concentration} (DC ${check.dc})`);
  if (!passed) endConcentration(state, a);
}

export function saveBonus(state, a, ability) {
  return a.saves[ability] - exhaustion(state, a, "save").penalty;
}

export function areaSaves(state, ids, ability, dc, random = die) {
  return [...new Set(ids)].map(id => {
    const a = actor(state, id);
    const result = d20(saveBonus(state, a, ability), exhaustion(state, a, "save").disadvantage ? "dis" : "normal", random);
    const automatic = ["str", "dex"].includes(ability) &&
      (!a.hp || a.effects.some(e => ["paralyzed", "petrified", "stunned", "unconscious"].includes(e.name.toLowerCase())));
    return { id, name: a.name, result, automatic, passed: !automatic && result.total >= dc };
  });
}

// A save modifies the packet before immunity, resistance, vulnerability and temp HP.
export function applyArea(state, rows, { amount, ability, dc, type, half }) {
  for (const row of rows) {
    const a = actor(state, row.id);
    if (!a) continue;
    logRoll(state, `${a.name}: ${ability.toUpperCase()} DC ${dc} · ${row.passed ? "saved" : "failed"}`, row.result);
    damage(state, a, row.passed ? (half ? Math.floor(amount / 2) : 0) : amount, type);
  }
}

export function sortInitiative(state) {
  const fight = state.combat;
  fight.order.sort((l, r) => {
    const a = actor(state, l), b = actor(state, r);
    return (b.initiative ?? -Infinity) - (a.initiative ?? -Infinity) ||
      Number(a.kind === "lair") - Number(b.kind === "lair");
  });
}

export function initiative(state, a, random = die) {
  const { penalty, disadvantage } = exhaustion(state, a);
  const result = d20(a.initBonus - penalty, disadvantage ? "dis" : "normal", random);
  logRoll(state, `${a.name} · initiative`, result);
  a.initiative = result.total;
}

function enlist(state, a, held) {
  const fight = state.combat;
  a.held = !!held;
  if (!held) fight.order.push(a.id);
  fight.enemies.push(a);
}

export function addMonster(state, creature, held = false, random = die) {
  const fight = state.combat;
  const a = fromMonster(creature, !!fight.lair);
  const duplicates = fight.enemies.filter(other => other.block?.name === creature.name);
  if (duplicates.length) {
    if (duplicates[0].name === creature.name) duplicates[0].name += " 1";
    a.name += ` ${duplicates.length + 1}`;
  }
  enlist(state, a, held);
  if (!held) initiative(state, a, random);
  if (fight.running && !held) sortInitiative(state);
  return a;
}

export function launch(state, encounter, random = die) {
  if (state.combat) throw new Error("Finish the current encounter before launching another.");
  if (encounter.groups.reduce((sum, group) => sum + group.count, 0) > 150) {
    throw new Error("Use up to 150 creatures per encounter. Split larger encounters into waves.");
  }
  state.mode = "Combat";
  const fight = state.combat = {
    name: encounter.name, encounterId: encounter.id, notes: encounter.notes, treasure: encounter.treasure,
    mapId: encounter.mapId, lair: encounter.lair, round: 1, order: [], active: "", running: false,
    enemies: [], damage: 0, started: Date.now(),
  };
  for (const p of state.party) {
    if (p.absent) continue;
    p.initiative = null;
    p.reaction = true;
    fight.order.push(p.id);
  }
  for (const g of encounter.groups) {
    for (let i = 0; i < g.count; i++) addMonster(state, g.creature, g.held, random);
  }
  if (encounter.lair) {
    const lair = newActor({ name: "Lair action", notes: encounter.lair }, "lair");
    lair.initiative = 20;
    enlist(state, lair, false);
  }
  sortInitiative(state);
  event(state, `Prepared ${fight.name}`);
}

export function reinforce(state, id, random = die) {
  const a = actor(state, id);
  if (!a?.held) return;
  a.held = false;
  if (a.initiative == null) initiative(state, a, random);
  state.combat.order.push(id);
  sortInitiative(state);
  event(state, `${a.name} joined the battle`);
}

export function reorder(rows, id, destination, key = row => row.id) {
  const from = rows.findIndex(row => key(row) === id);
  if (from < 0 || destination < 0 || destination >= rows.length) return;
  rows.splice(destination, 0, rows.splice(from, 1)[0]);
}

function tick(state, anchor, timing) {
  for (const a of actors(state)) {
    if (!a.effects.length) continue;
    a.effects = a.effects.filter(e => {
      if (e.anchorId !== anchor || e.timing !== timing || --e.remaining > 0) return true;
      event(state, `${a.name}: ${e.name} expired`);
      return false;
    });
  }
}

function turnOrder(fight) {
  if (!fight?.order.length) throw new Error("Add combatants to the order first.");
  const current = fight.order.indexOf(fight.active);
  const next = (current + 1) % fight.order.length;
  return { outgoing: fight.order[current], incoming: fight.order[next], newRound: current !== -1 && !next };
}

// Only the incoming participant resets resources and rolls recharges. Effects
// on anyone can expire at either end of a turn or when the clock advances.
export function copyForTurn(state) {
  const fight = state.combat;
  const { incoming } = turnOrder(fight);
  const copy = a => a.id === incoming || a.effects.length ? structuredClone(a) : a;
  return {
    ...state, party: state.party.map(copy), combat: { ...fight, enemies: fight.enemies.map(copy) },
    log: state.log.slice(), display: { ...state.display },
  };
}

export function nextTurn(state, random = die) {
  const fight = state.combat;
  const { outgoing, incoming, newRound } = turnOrder(fight);
  if (outgoing) tick(state, outgoing, "end");
  if (newRound) {
    fight.round++;
    advanceClock(state, 6);
  }
  fight.running = true;
  fight.active = incoming;
  tick(state, fight.active, "start");
  const a = active(state);
  a.reaction = true;
  a.legendary = a.legendaryMax;
  for (const r of a.resources) if (r.reset === "turn") r.left = r.max;
  a.deathDue = a.kind === "pc" && !a.hp && !a.dead && !a.stable;
  for (const power of a.recharge) {
    if (power.ready) continue;
    const result = rollFormula("1d6", "normal", random);
    power.ready = result.total >= power.threshold;
    power.last = result.total;
    logRoll(state, `${a.name}: ${power.name} ${power.ready ? "recharged" : "not ready"}`, result);
  }
  event(state, `Round ${fight.round} · ${a.name}`);
  return a;
}

export function removeCombatant(state, id) {
  const fight = state.combat;
  if (fight.active === id) {
    if (fight.order.length > 1) nextTurn(state);
    else { fight.active = ""; fight.running = false; }
  }
  fight.order = fight.order.filter(value => value !== id);
  const leaving = actor(state, id);
  if (leaving?.kind === "monster") {
    // Keep defeated monsters for XP accounting even when removed from initiative.
    leaving.removed = true;
    leaving.held = false;
  }
}

export function finishCombat(state, { xp, treasure, gold = 0, summary }) {
  const fight = state.combat;
  const participants = state.party.filter(p => fight.order.includes(p.id));
  const share = participants.length ? Math.floor(integer(xp, 0, 100000000) / participants.length) : 0;
  for (const p of state.party) {
    if (participants.includes(p)) p.xp += share;
    p.initiative = null;
    p.deathDue = false;
    p.reaction = true;
    p.effects = p.effects.filter(e => e.timing === "manual" || e.timing === "minutes");
    p.effects = p.effects.filter(e => !e.linked || state.party.some(a => a.id === e.sourceId));
  }
  state.world.gold += integer(gold, 0, 100000000);
  if (treasure.trim()) state.world.items.push({
    id: uid(), name: treasure.trim(), secret: "", revealed: false, owner: "", quantity: 1,
  });
  const report = {
    id: uid(), sessionId: session(state).id, name: fight.name, rounds: fight.round, damage: fight.damage,
    enemies: fight.enemies.filter(a => a.kind === "monster" && !a.held).map(a => a.name),
    xp, share, gold, treasure, summary, at: Date.now(),
  };
  state.reports.unshift(report);
  note(state, `${fight.name} · ${fight.round} rounds · ${fight.damage} damage · ${xp} XP (${share} each)` +
    (gold ? ` · ${gold} gp` : "") + (treasure ? ` · ${treasure}` : "") + (summary ? `\n${summary}` : ""));
  for (const map of state.maps) {
    map.tokens = map.tokens.filter(t => !fight.enemies.some(a => a.id === t.actorId));
  }
  state.combat = null;
  state.mode = "Explore";
  return report;
}
