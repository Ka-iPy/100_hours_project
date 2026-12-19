import { advanceInfection } from "./CreatureTraits.js";
import { advanceArtifice } from "./Artifice.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";
import { equipmentLocations } from "./EquipmentLocations.js";
import { spendHitDice } from "./HitDice.js";
import { recoverItemSpells } from "./ItemMagic.js";
import { changeCharges } from "./ItemEngine.js";
import { syncLife, tickLife } from "./Life.js";
import { recharge } from "./ResourceEngine.js";

const hour = 600;
const day = hour * 24;
const boundaries = [["midnight", 0], ["dawn", 6 * hour], ["dusk", 18 * hour]];

export function timeEvent(char, event) {
  recharge(char, event);
  for (const { entry } of equipmentLocations(char)) {
    recoverItemSpells(entry, event);
    if (Number.isInteger(entry.item.charges) && entry.item.charges > 0) changeCharges(entry, event);
  }
}

export function advanceClock(char, rounds) {
  if (rounds) advanceArtifice(char, rounds);
  const clock = char.encounter.clock;
  if (!clock) return;
  const end = clock.now + rounds;
  for (let start = Math.floor(clock.now / day) * day; start <= end; start += day) {
    for (const [event, offset] of boundaries) {
      if (start + offset > clock.now && start + offset <= end) timeEvent(char, event);
    }
  }
  clock.now = end;
}

export function elapse(char, rounds) {
  if (!rounds) return;
  tickLife(char, rounds);
  advanceClock(char, rounds);
  for (const e of char.encounter.effects) advanceInfection(char.encounter,e,rounds);
  char.encounter.effects = char.encounter.effects.filter(e => (e.remaining -= rounds) > 0);
  syncLife(char);
}

export function longRestHours(char) {
  const s = situation(char);
  if (s.feature("Trance") || s.feature("Astral Trance") || char.race?.sourceId === "Reborn|VRGR") return 4;
  if (char.race?.sourceId === "Warforged|EFA") return 6;
  return 8;
}

export function restInfo(char) {
  const s = situation(char);
  const clock = s.clock;
  const long = longRestHours(char);
  const wait = clock?.lastLong == null ? 0 :
    Math.max(0, clock.lastLong + (char.revised ? 16 : 24 - long) * hour - clock.now);
  return {
    long, wait: Math.ceil(wait / 10), day: clock ? Math.floor(clock.now / day) + 1 : 1,
    time: clock && [Math.floor(clock.now / hour) % 24, Math.floor(clock.now / 10) % 60]
      .map(n => String(n).padStart(2, "0")).join(":"),
    speedy: s.feature("Durable")?.source.sourceId.endsWith("|XPHB"),
    chef: !!s.feature("Chef"), song: !!s.feature("Song of Rest"),
    active: clock?.rest,
  };
}

export function completeRest(char, action, elapsed = false) {
  const state = char.encounter;
  const { type } = action;
  const long = type === "longRest";
  const info = restInfo(char);
  if (!elapsed && info.active) invalid("Finish or cancel the rest in progress first.");
  if (!elapsed && long && info.wait) invalid("Wait " + info.wait + " minutes before another long rest.");
  if (syncLife(char).dead) invalid("Dead characters cannot rest");
  const rounds = elapsed ? 0 : (long ? info.long : 1) * hour;
  if (char.currentHitPoints < 1 && !elapsed && (long || char.revised)) {
    // A stable creature can wait for spontaneous recovery. No rest resources
    // recharge during that hour if it started with zero hit points.
    if (!long && state.life.stable && !action.dice) {
      elapse(char, rounds);
      state.lastRest = { type: "Recovery time", minutes: 60, benefits: false };
      return;
    }
    invalid("Start the rest with at least 1 HP.");
  }
  if (long && action.dice) invalid("Spend Hit Dice during a short rest.");
  if (state.effects.some(e => e.spores && e.remaining <= rounds)) {
    elapse(char,rounds);
    state.lastRest = { type, benefits:false, minutes:rounds/10 };
    return;
  }
  const report = { type, benefits: true, minutes: (long ? info.long : 1) * 60 };
  if (long) {
    const conscious = info.long < 8 || char.getFeature("Sentry's Rest") || char.getFeature("Aspect of the Moon");
    if (!conscious) state.effects = state.effects.filter(e => !e.concentration);
    report.refill = char.longRest(rounds, action.order);
    if (state.clock) state.clock.lastLong = state.clock.now;
  } else {
    char.shortRest(rounds);
    if (action.dice) report.spending = spendHitDice(char, action.dice, {
      meal: action.meal === true, ingredients: action.ingredients === true, song: action.song === true,
    });
  }
  state.lastRest = report;
}

export function interruptRest(char, reason) {
  const clock = char.encounter.clock;
  const rest = clock?.rest;
  if (!rest || rest.paused) return;
  if (!["initiative", "damage", "casting", "exertion", "other"].includes(reason)) invalid("Choose a rest interruption.");
  const long = rest.type === "longRest";
  if (long && !char.revised && reason !== "exertion" && reason !== "other") return;
  const partial = long && char.revised && rest.segment >= 60;
  if (long && char.revised) {
    rest.paused = true;
    rest.interruptions++;
    rest.required += 60;
    rest.segment = 0;
  } else delete clock.rest;
  if (partial && !syncLife(char).dead) completeRest(char, { type: "shortRest" }, true);
  char.encounter.lastRest = { type: rest.type, interruption: reason, minutes: rest.minutes, benefits: partial };
}

export function restAction(char, action) {
  const { type } = action;
  const state = char.encounter;
  if (type === "shortRest" || type === "longRest") return completeRest(char, action);
  const clock = state.clock ??= { now: bounded(action.hour ?? 8, 0, 23) * hour };
  const rest = clock.rest;
  if (type === "beginRest") {
    if (rest) invalid("A rest is already in progress.");
    if (!["shortRest", "longRest"].includes(action.name)) invalid("Choose a short or long rest.");
    const long = action.name === "longRest";
    const info = restInfo(char);
    if (syncLife(char).dead || (long || char.revised) && char.currentHitPoints < 1) invalid("Cannot begin resting at zero HP.");
    if (long && info.wait) invalid("Wait " + info.wait + " minutes before another long rest.");
    clock.rest = { type: action.name, minutes: 0, segment: 0, required: long ? info.long * 60 : 60, interruptions: 0 };
    return;
  }
  if (type === "advanceTime") {
    const minutes = bounded(action.minutes, 1, 43200);
    if (rest && !rest.paused && minutes > rest.required - rest.minutes) invalid("Finish this rest before advancing further.");
    elapse(char, minutes * 10);
    if (syncLife(char).dead && rest) {
      delete clock.rest;
      state.lastRest = { type:rest.type, minutes:rest.minutes + minutes, benefits:false };
      return;
    }
    if (rest && !rest.paused) {
      rest.minutes += minutes;
      rest.segment += minutes;
      if (rest.minutes === rest.required) {
        completeRest(char, { ...action, type: rest.type }, true);
        state.lastRest.minutes = rest.minutes;
        state.lastRest.interruptions = rest.interruptions;
        delete clock.rest;
      }
    }
    return;
  }
  if (!rest) invalid("No rest in progress.");
  if (type === "cancelRest") delete clock.rest;
  else if (type === "interruptRest" && !rest.paused) interruptRest(char, action.reason);
  else if (type === "resumeRest" && rest.paused) rest.paused = false;
  else invalid("That rest action is unavailable.");
}
