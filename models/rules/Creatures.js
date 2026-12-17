import { readFileSync } from "node:fs";

import { formatEntries } from "../../utils/featureSelectability.js";

export const abilities = ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];
export const sizes = ["T", "S", "M", "L", "H", "G"];
const clean = text => text.replace(/\{@(?:atk|atkr|h|actSaveFail|actSaveSuccess)\b[^}]*\}/gi, "")
  .replace(/\{@\w+ ([^}|]+)[^}]*\}/g, "$1").replace(/\s+/g, " ").trim();

// Parse the tags first. Removing them before extracting rolls loses both the
// attack modifier and the distinction between damage dice and the average.
export function creatureAction(entry, cost = "action") {
  const raw = formatEntries(entry.entries ?? [entry]);
  const hit = /\{@hit ([+-]?\d+)\}/i.exec(raw);
  const range = /range (\d+)(?:\/(\d+))?/i.exec(raw);
  const reach = /(?:reach|within) (\d+)/i.exec(raw);
  const legacy = /\{@dc (\d+)\} (\w+) saving throw/i.exec(raw);
  const revised = /\{@actSave (\w+)\} \{@dc (\d+)\}/i.exec(raw);
  const ability = (legacy?.[2] ?? revised?.[1])?.toLowerCase();
  const save = ability ? { dc: Number(legacy?.[1] ?? revised[2]), ability: abilities.find(a => a.startsWith(ability)),
    half: /half (?:as much|the) damage|actSaveSuccess[^.]*half/i.test(raw) } : null;
  const saveAt = legacy?.index ?? revised?.index ?? Infinity;
  const damage = [];
  for (const match of raw.matchAll(/\{@damage ([\d+\-d ]+)\}\)?(?: extra)? (\w+) damage/gi)) {
    // A swarm or a bloodied creature can have two alternative formulas.
    damage.push({ expression: match[1].replace(/\s+/g, ""), type: match[2].toLowerCase(), onSave: match.index > saveAt });
  }
  if (!damage.length) {
    const fixed = /\{@h\}(\d+) (\w+) damage/i.exec(raw);
    if (fixed) damage.push({ fixed: Number(fixed[1]), type: fixed[2].toLowerCase() });
  }
  const conditions = [...new Set([...raw.matchAll(/\{@condition ([^}|]+)/gi)].map(m => m[1].toLowerCase()))];
  const restriction = /(?:a |is )(Tiny|Small|Medium|Large|Huge) or smaller/i.exec(raw);
  const recharge = /\{@recharge(?: (\d))?\}/.exec(entry.name ?? "");
  return {
    name: clean((entry.name || "Action").replace(/\{@recharge[^}]*\}/, "")), cost, text: clean(raw),
    melee: !!hit && (!range || /reach /i.test(raw)), hit: hit ? Number(hit[1]) : null, reach: Number(reach?.[1] ?? 5),
    range: range && Number(range[1]), longRange: range && Number(range[2] ?? range[1]),
    recharge: recharge && Number(recharge[1] ?? 6), maxSize: restriction?.[1][0],
    damage, save, conditions,
  };
}

export function creatureRecord(m) {
  const cr = m.cr?.cr ?? m.cr ?? "0";
  const [n, d = 1] = String(cr).split("/").map(Number);
  const trait = (m.trait || []).map(t => ({ name: t.name, text: clean(formatEntries(t.entries)) }));
  const actions = [["action", "action"], ["bonus", "bonus"], ["reaction", "reaction"]].flatMap(([key, cost]) =>
    (m[key] || []).map(entry => creatureAction(entry, cost)));
  const stats = Object.fromEntries(abilities.map(a => [a, m[a.slice(0, 3)]]));
  const defenses = Object.fromEntries(["immune", "conditionImmune", "resist", "vulnerable"].map(key =>
    [key, (m[key] || []).filter(v => typeof v === "string")]));
  const conditional = Object.fromEntries(["immune", "resist", "vulnerable"].map(key =>
    [key, (m[key] || []).filter(v => v && typeof v === "object")]));
  return { name: m.name, source: m.source, conditional, type: m.type.type || m.type, cr: String(cr), rating: n / d,
    size: m.size[0], ac: m.ac[0].ac ?? m.ac[0], hp: m.hp.average, hitDice: m.hp.formula,
    speed: Object.fromEntries(Object.entries(m.speed || {}).filter(([, value]) =>
      Number.isFinite(value?.number ?? value)).map(([key, value]) => [key, value.number ?? value])),
    senses: m.senses || [], passive: m.passive, ...stats, skills: m.skill || {}, saves: m.save || {},
    ...defenses, traits: trait, actions, description: [...trait, ...actions].map(t => t.name + " · " + t.text).join("\n"),
  };
}

const bestiaries = new Map();
export function creatures(revised, type = "beast") {
  const key = (revised ? "xmm" : "mm");
  if (!bestiaries.has(key)) {
    const file = new URL("../../data/bestiary/bestiary-" + key + ".json", import.meta.url);
    const data = JSON.parse(readFileSync(file, "utf8")).monster;
    // Keep only individual stat blocks with usable HP, AC and a challenge rating.
    const records = data.filter(m => !m._copy && !m.type?.swarmSize && m.type && m.size && m.hp?.average &&
      m.ac?.length && Number.isFinite(m.ac[0].ac ?? m.ac[0]) && m.cr != null);
    bestiaries.set(key, { records, cache: new Map() });
  }
  const { records, cache } = bestiaries.get(key);
  if (!cache.has(type)) cache.set(type, records.filter(m => type === "all" || (m.type.type ?? m.type) === type).map(creatureRecord));
  return cache.get(type);
}
