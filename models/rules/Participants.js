import { distance } from "./Areas.js";
import { bounded, conditions, damageTypes, invalid, situation } from "./ConditionEngine.js";
import { abilities, creatures, sizes } from "./Creatures.js";
import { evaluate } from "./ModifierEngine.js";

export const self = "self";
export const roles = ["enemy", "ally", "companion", "summon"];
export const lights = ["bright", "dim", "darkness"];
export const terrain = ["clear", "difficult", "water", "climb"];
const blocks = new Map();

export function block(name, source) {
  if (!["MM", "XMM"].includes(source)) invalid("Choose a creature source");
  if (!blocks.has(source)) blocks.set(source, new Map(creatures(source === "XMM", "all").map(b => [b.name, b])));
  const record = blocks.get(source).get(name);
  if (!record) invalid("Unknown creature");
  return record;
}

export function participant(char, id) {
  const actor = char.encounter.board?.actors.find(a => a.id === id);
  if (!actor) invalid("Choose a participant");
  return actor;
}

export function position(point) {
  if (!point || typeof point !== "object") invalid("Choose a position");
  const coords = { x: point.x, y: point.y, z: point.z ?? 0 };
  for (const n of Object.values(coords)) {
    if (bounded(n, -10000, 10000) % 5 !== 0) invalid("Use a five-foot grid");
  }
  return coords;
}

function choice(options, value, label) {
  if (!options.includes(value)) invalid("Choose a valid " + label);
  return value;
}

export function setFacts(actor, fields) {
  if (fields.cover != null) actor.cover = choice([0, 2, 5, 99], fields.cover, "cover");
  if (fields.light != null) actor.light = choice(lights, fields.light, "light level");
  if (fields.terrain != null) actor.terrain = choice(terrain, fields.terrain, "terrain");
  for (const key of ["obscured", "hidden", "willing"]) {
    if (fields[key] != null) actor[key] = choice([true, false], fields[key], key);
  }
  if (fields.conditions != null && actor.id !== self) {
    if (!Array.isArray(fields.conditions) || fields.conditions.length > conditions.length) invalid("Invalid conditions");
    actor.conditions = [...new Set(fields.conditions.map(c => choice(conditions, c, "condition")))];
  }
}

const defaults = () => ({ cover: 0, light: "bright", terrain: "clear", hidden: false, obscured: false,
  effects: [], conditions: [], position: { x: 0, y: 0, z: 0 }, budget: {}, temp: 0 });

export function openBoard(char) {
  if (char.encounter.board) invalid("An encounter is already open");
  char.encounter.board = { actors: [{ ...defaults(), id: self, role: "hero", name: char.name,
    willing: true, light: char.encounter.light }], phase: "setup", serial: 0, order: [], round: 0, turn: 0 };
}

export function addParticipant(char, input) {
  const board = char.encounter.board;
  if (board.actors.length >= 32) invalid("An encounter can have up to 32 participants.");
  const { name, source } = input;
  const role = choice(roles, input.role, "role");
  const stats = block(name, source);
  const alias = input.alias || stats.name;
  if (typeof alias !== "string" || !alias.trim() || alias.length > 80) invalid("Choose a name up to 80 characters");
  const actor = { ...defaults(), id: "c" + ++board.serial, role, name: alias.trim(), base: stats.name, source,
    willing: role !== "enemy", hp: stats.hp, maxHP: stats.hp, position: position(input.position), recharge: [] };
  setFacts(actor, input);
  board.actors.push(actor);
  return actor;
}

const speedKinds = ["walk", "fly", "climb", "swim", "burrow"];
export function actorData(char, actor) {
  const hero = actor.id === self;
  const s = hero && situation(char);
  const form = hero ? s.form : actor.effects.find(e => e.form)?.form;
  const base = hero ? {} : block(actor.base, actor.source);
  const data = form || base;
  const effects = hero ? s.effects : actor.effects;
  const active = key => effects.some(e => e.key === key);
  const immune = hero ? [...s.immunities] : [...(data.conditionImmune || [])];
  if (active("Heroism")) immune.push("frightened");
  const hp = hero ? char.currentHitPoints : actor.hp;
  const sourceConditions = hero ? char.conditions : actor.conditions;
  const current = [...new Set([...sourceConditions, ...effects.flatMap(e => e.conditions || [])])].filter(c => !immune.includes(c));
  const has = c => current.includes(c);
  const unable = hero ? s.incapable : hp <= 0 || ["incapacitated", "stunned", "unconscious", "paralyzed", "petrified"].some(has);
  let ac = hero ? char.calculateArmorClass() : data.ac;
  const speed = { ...data.speed };
  const scores = Object.fromEntries(abilities.map(key => [key, data[key] ?? char.abilityScores.getTotal(key)]));
  const senses = {};
  for (const sense of data.senses || []) {
    const match = /(blindsight|truesight|darkvision|tremorsense) (\d+)/i.exec(sense);
    if (match) senses[match[1].toLowerCase()] = Number(match[2]);
  }
  let size = data.size, type = data.type;
  if (hero) {
    speed.walk = char.calculateSpeed();
    const rows = evaluate(char).rows;
    for (const { kind, value, active } of rows) {
      if (!active) continue;
      if (kind === "size") size = value;
      if (kind === "creatureType") type = value;
      if (["blindsight","truesight","darkvision","tremorsense","Devil's Sight"].includes(kind))
        senses[kind] = Math.max(senses[kind] || 0, Number(value) || 0);
      if (speedKinds.includes(kind) && kind !== "walk")
        speed[kind] = Math.max(speed[kind] || 0, value === "Walking speed" ? speed.walk : Number(value) || 0);
    }
  } else {
    if (active("Mage Armor")) ac = Math.max(ac, 13 + Math.floor((scores.dexterity - 10) / 2));
    if (active("Shield of Faith")) ac += 2;
    if (active("Shield")) ac += 5;
    if (active("Longstrider")) speed.walk = (speed.walk || 0) + 10;
    if (active("Fly")) speed.fly = Math.max(60, speed.fly || 0);
    if (active("Haste")) {
      ac += 2;
      for (const key of Object.keys(speed)) speed[key] *= 2;
    }
  }
  const stopped = hero ? s.stopped : hp <= 0 || ["grappled","restrained","petrified","stunned","paralyzed","unconscious"].some(has);
  if (stopped) for (const key of Object.keys(speed)) speed[key] = 0;
  return { ...data, ...scores, id: actor.id, name: hero ? char.name : actor.name, hero, hp,
    maxHP: hero ? char.maxHitPoints : actor.maxHP, temp: hero ? char.tempHitPoints : actor.temp, speed, ac,
    senses, size: size || "M", type: type || "humanoid", conditions: current, conditionImmune: immune, unable,
    role: actor.role, effects, position: actor.position, cover: actor.cover, light: actor.light,
    terrain: actor.terrain, hidden: actor.hidden, obscured: actor.obscured, willing: actor.willing, form, has, active };
}

export const sameSide = (a, b) => (a.role === "enemy") === (b.role === "enemy");
export const modifier = (data, key) => Math.floor((data[key] - 10) / 2);

export function visible(observer, target) {
  if (observer.id === target.id) return true;
  const feet = distance(observer.position, target.position);
  if (target.cover === 99 || target.hidden) return false;
  if (observer.senses.blindsight >= feet) return true;
  if (observer.has("blinded") || target.obscured) return false;
  if (observer.senses.truesight >= feet) return true;
  if (target.has("invisible")) return false;
  return target.light !== "darkness" || observer.senses.darkvision >= feet || observer.senses["Devil's Sight"] >= feet;
}

export function checkTarget(actor, target, range, sight = false) {
  if (actor.id !== target.id && target.cover === 99) invalid("Target has total cover.");
  const feet = distance(actor.position, target.position);
  if (feet > range) invalid("Target is out of range (" + feet + " ft).");
  if (sight && !visible(actor, target)) invalid("You cannot see the target.");
  return feet;
}

export function applyCondition(target, data, name, origin, options = {}) {
  choice(conditions, name, "condition");
  if (data.conditionImmune.includes(name)) return { name, immune: true };
  if (options.maxSize && sizes.indexOf(data.size) > sizes.indexOf(options.maxSize)) return { name, tooLarge: true };
  const effect = { key: name + "|" + origin, name, conditions: [name], ...options };
  const old = data.effects.find(e => e.key === effect.key);
  if (old) Object.assign(old, effect);
  else data.effects.push(effect);
  return { name, applied: true, target: target.name };
}

export const validDamage = type => choice(damageTypes, type, "damage type");
