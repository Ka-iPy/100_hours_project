import { metamagicSave } from "./Metamagic.js";
import { elementalAdept } from "./SpellModifiers.js";
import { syncHitPointBonus } from "./HitPoints.js";
import { distance, inArea } from "./Areas.js";
import { advanceInfection } from "./CreatureTraits.js";
import { rollDice } from "./CatalogEngine.js";
import { harmAtZero } from "./Life.js";
import { pay } from "./Budget.js";
import { invalid } from "./ConditionEngine.js";
import { damageRoll, grantTemporary, hitParticipant } from "./EncounterDamage.js";
import { testParticipant, within } from "./EncounterRolls.js";
import { actorData, participant, position, sameSide, self, visible } from "./Participants.js";

export const storeFor = (char, actor) => actor.id === self ? char.encounter : actor;
const parentEffects = state => new Set(state.effects.map(e => e.instance).filter(Boolean));

export function expireAfter(actor, phase = "end") {
  return { actor: actor.id, phase, at: (actor.starts || 0) + 1 };
}

function leaveBoard(char, actor) {
  const board = char.encounter.board;
  board.actors = board.actors.filter(a => a !== actor);
  // Keep the active slot until next turn if the acting summon disappears.
  board.order = board.order.filter(id => id !== actor.id || id === board.active);
  if (board.active === actor.id) {
    board.phase = "between";
    delete board.interrupt;
  }
}

export function syncBoard(char) {
  const state = char.encounter;
  const board = state.board;
  if (!board) {
    syncHitPointBonus(char);
    return;
  }
  const actors = new Map(board.actors.map(a => [a.id, a]));
  for (const e of state.effects) {
    if (!e.targets) continue;
    e.targets = e.targets.filter(id => actors.has(id));
    if (e.trackTargets) e.targets = e.targets.filter(id => id === self ||
      actors.get(id).effects.some(child => child.parent === e.instance));
  }
  state.effects = state.effects.filter(e => !e.trackTargets || e.targets?.length);
  const parents = parentEffects(state);
  for (const actor of board.actors) {
    if (actor.summonedBy && (!parents.has(actor.summonedBy) || !actor.hp)) {
      leaveBoard(char, actor);
      continue;
    }
    const store = storeFor(char, actor);
    store.effects = store.effects.filter(e => {
      if (e.breakOnIncapacitated && actorData(char,actor).unable) return false;
      if (e.parent && !parents.has(e.parent)) return false;
      if (e.recurring?.detach) {
        const other = actors.get(e.caster);
        if (!other || !actorData(char,other).hp) return false;
      }
      if (e.grappler) {
        const other = actors.get(e.grappler);
        if (!other || actorData(char, other).unable || !within(actor, other, e.reach || 5)) return false;
      }
      return true;
    });
    syncHitPointBonus(char, actor.id === self ? undefined : actor);
    const haste = store.effects.some(e => e.key === "Haste");
    if (actor.hasted && !haste && board.phase !== "setup") {
      actor.budget.haste = 0;
      actor.budget.lethargic = true;
      actor.lethargy = true;
    } else if (!actor.hasted && haste && actor.id === board.active) actor.budget.haste = 1;
    actor.hasted = haste;
    if (actor.tempOwner && !parents.has(actor.tempOwner)) {
      if (actor.id === self) char.tempHitPoints = 0;
      else actor.temp = 0;
      delete actor.tempOwner;
    }
  }
  if (!state.effects.some(e => e.concentration)) delete state.concentrationDC;
}

export function clearEncounter(char) {
  const state = char.encounter;
  state.effects = state.effects.filter(e => !e.boardOnly && !e.parent && !e.grappler && !e.expires);
  for (const effect of state.effects) {
    delete effect.targets;
    delete effect.trackTargets;
    delete effect.tickActor;
    delete effect.born;
    delete effect.zone;
  }
  delete state.board;
}

export function applyRecurring(char, source, actor, event, roll, options = {}) {
  const { save, damage, spell } = event;
  const result = { source: event.name, target: actor.id };
  if (save) result.save = { ...save, ...testParticipant(char, actor, {
    ...save, ...metamagicSave(event.metamagic, actor.id), context: { against: event.conditions?.[0] || "none", spellSource: !!spell },
  }, roll) };
  if (damage?.length) {
    result.rolls = damage.map(d => {
      const part = damageRoll(d.expression ?? d.fixed, d.type, false, roll);
      return spell && source.id === self ? elementalAdept(char, part, event.useElementMinimum) : part;
    });
    result.damage = hitParticipant(char, actor, result.rolls, { ...options, source, spell, save: result.save }, roll);
  }
  return result;
}

export function zoneEvents(char, actor, phase, roll, before, only) {
  const results = [];
  for (const effect of char.encounter.effects) {
    const zone = effect.zone;
    if (!zone?.triggers.includes(phase) || only && only !== effect || zone.exclude?.includes(actor.id)) continue;
    const hero = participant(char, self);
    const origin = zone.follow ? hero.position : zone.point;
    if (zone.name === "Conjure Animals" && !visible(actorData(char, hero), actorData(char, actor))) continue;
    if (actor.cover === 99 && !zone.corners || actor.id === self && zone.skipSelf || zone.hostile && sameSide(hero, actor) ||
        !inArea(actor.position, origin, zone.area, zone.aim) ||
        before && inArea(before, origin, zone.area, zone.aim)) continue;
    const used = zone.used ??= {};
    if (used[actor.id] === char.encounter.turn) continue;
    used[actor.id] = char.encounter.turn;
    const source = zone.caster ? char.encounter.board.actors.find(a => a.id === zone.caster) : hero;
    const result = applyRecurring(char, source, actor, zone, roll);
    if (zone.name === "Fetid Cloud" && !result.save.success) {
      const store = storeFor(char,actor);
      const key = "Fetid Cloud|" + zone.caster;
      const immune = actorData(char,actor).conditionImmune.includes("poisoned");
      if (!immune && !store.effects.some(e => e.key === key)) {
        store.effects.push({ key, name:zone.name, conditions:["poisoned"], limitedActions:true, boardOnly:true,
          expires:expireAfter(actor,"start") });
        result.applied = "poisoned";
      }
    }
    if (zone.metamagic) {
      const m = zone.metamagic;
      if (!m.repeat && actor.id === m.heightened) delete m.heightened;
      if (m.careful?.includes(actor.id)) m.careful = m.careful.filter(id => id !== actor.id);
    }
    if (zone.name === "Moonbeam" && !result.save?.success && effect.source === "XPHB") {
      const store = storeFor(char, actor);
      if (store.effects.some(e => e.form)) {
        store.effects = store.effects.filter(e => !e.form);
        result.reverted = true;
      }
    }
    results.push(result);
  }
  return results;
}

export function phaseEffects(char, actor, phase, roll) {
  const state = char.encounter;
  const reports = [];
  if (actor.id === self && phase === "start") {
    for (const effect of state.effects.filter(e => e.zone?.name === "Cloudkill")) {
      const before = effect.zone.point;
      const feet = distance(before, actor.position);
      if (!feet || effect.remaining <= 1) continue;
      const after = Object.fromEntries(["x","y","z"].map(k =>
        [k, before[k] + 5 * Math.round(2 * (before[k] - actor.position[k]) / feet)]));
      effect.zone.point = after;
      reports.push(...swept(char, effect, before, after, roll));
    }
  }
  for (const target of state.board.actors) {
    const store = storeFor(char, target);
    for (const e of [...store.effects]) {
      const until = e.expires;
      const tick = phase === "start" && e.remaining != null && (e.tickActor || target.id) === actor.id && (e.born ?? 1) < state.turn;
      if (tick) advanceInfection(store,e,1);
      const timed = tick && --e.remaining <= 0;
      if (timed || until?.actor === actor.id && until.phase === phase && actor.starts >= until.at) {
        store.effects = store.effects.filter(effect => effect !== e);
        if (e.safeLanding && target.position.z > 0 && !actorData(char,target).speed.fly)
          target.position = { ...target.position, z:0 };
        reports.push({ expired: e.name, target: target.id });
      }
    }
  }
  syncBoard(char);
  if (phase === "start") {
    for (const target of state.board.actors) {
      const store = storeFor(char,target);
      for (const e of [...store.effects]) {
        const power = e.recurring;
        if (!power || (power.detach ? e.caster : target.id) !== actor.id) continue;
        const source = state.board.actors.find(a => a.id === e.caster);
        if (power.drain) {
          const hp = actorData(char,target).hp;
          const lost = Math.min(hp,rollDice(power.drain,roll).total);
          if (target.id === self) {
            char.currentHitPoints -= lost;
            harmAtZero(char,{ before:hp, damage:lost });
          } else target.hp -= lost;
          power.drained = (power.drained || 0) + lost;
          if (power.drained >= 10 || lost >= hp) store.effects = store.effects.filter(a => a !== e);
          reports.push({ target:target.id, applied:lost + " HP lost to blood drain" });
        } else if (power.damage) {
          reports.push(applyRecurring(char,source,target,{ name:e.name, damage:[power.damage] },roll));
        }
      }
    }
  }
  if (phase === "start" && actor.id !== self) {
    for (const e of actor.effects) {
      if (e.key === "Heroism" && e.heroism > actor.temp) {
        reports.push(grantTemporary(char, actor, e.heroism, e.source === "PHB" ? e.parent : undefined));
      }
    }
  }
  const store = storeFor(char, actor);
  for (const e of [...store.effects]) {
    if (e.repeat?.phase !== phase || !store.effects.includes(e)) continue;
    if (e.repeat.interval && (e.ticks = (e.ticks || 0) + 1) % e.repeat.interval) continue;
    const source = state.board.actors.find(a => a.id === e.caster);
    const result = applyRecurring(char, source, actor,
      { ...e.repeat, spell: e.spell, conditions: e.conditions, name: e.name }, roll);
    reports.push(result);
    if (!result.save?.success && e.repeat.petrify) {
      const immune = actorData(char,actor).conditionImmune.includes("petrified");
      if (immune) store.effects = store.effects.filter(effect => effect !== e);
      else Object.assign(e,{ remaining: e.repeat.petrify, name:"petrified", conditions:["petrified"], born: state.turn });
      delete e.repeat;
      result.applied = immune ? "Immune to petrification" : "petrified";
    } else if (result.save?.success && e.repeat.ends !== false) {
      store.effects = store.effects.filter(effect => effect !== e);
      result.ended = true;
    }
  }
  syncBoard(char);
  return [...reports, ...zoneEvents(char, actor, phase, roll)];
}

// Moving an area over a creature and a creature moving into an area are
// different events. The spell determines which ones trigger its save.
function swept(char, effect, before, after, roll) {
  const { zone } = effect;
  if (!zone.triggers.includes("moved")) return [];
  return char.encounter.board.actors.flatMap(actor => {
    if (!inArea(actor.position, after, zone.area, zone.aim) || inArea(actor.position, before, zone.area, zone.aim)) return [];
    return zoneEvents(char, actor, "moved", roll, undefined, effect);
  });
}

export function followZones(char, actor, before, roll) {
  if (actor.id !== self) return [];
  return char.encounter.effects.filter(e => e.zone?.follow)
    .flatMap(e => swept(char, e, before, actor.position, roll));
}

export function relocateZone(char, actor, action, roll) {
  const effect = char.encounter.effects.find(e => e.instance === action.instance && e.zone);
  if (actor.id !== self || !effect) invalid("Choose an active area.");
  const { zone } = effect;
  const to = position(action.point);
  const before = zone.point;
  const feet = distance(before, to);
  if (!feet || feet > (zone.name === "Moonbeam" ? 60 : 30)) invalid("Choose a destination within the movement limit.");
  if (zone.name === "Moonbeam" && effect.born < char.encounter.turn) pay(char, actor, "action", "magic");
  else if (zone.name === "Conjure Animals" && actor.budget.moved && !actor.budget.packMoved) {
    if (char.encounter.board.actors.some(a => !distance(a.position, to))) invalid("Choose an unoccupied space.");
    actor.budget.packMoved = true;
  } else invalid("You cannot move this area now.");
  zone.point = to;
  return { name: zone.name, before, to, events: swept(char, effect, before, to, roll) };
}
