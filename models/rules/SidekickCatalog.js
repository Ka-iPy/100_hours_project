import { readFileSync } from "node:fs";

import { applyCopyChanges, resolveCopies } from "../../utils/catalog_copies.js";
import { invalid, SKILL_ABILITIES } from "./ConditionEngine.js";
import { abilities, creatureRecord, sizes } from "./Creatures.js";

const read = file => JSON.parse(readFileSync(new URL("../../data/bestiary/" + file, import.meta.url), "utf8"));
const key = row => row.name + "|" + row.source;
const modifier = (stats, ability) => Math.floor((stats[ability.slice(0, 3)] - 10) / 2);
const fields = ["trait","action","bonus","reaction","legendary","variant","spellcasting"];
function transform(base, prop, change) {
  if (!base[prop]) return;
  base[prop] = JSON.parse(JSON.stringify(base[prop]), (_, v) => typeof v === "string" ? change(v) : v);
}

// Only the catalog supplies these operations. No client-provided regular
// expressions, property paths or stat block changes reach this interpreter.
function modify(base, key, op) {
  switch (op.mode) {
    case "setProp": {
      const path = op.prop.split(".");
      const prop = path.pop();
      const owner = path.reduce((obj, field) => obj[field], base);
      if (op.value == null) delete owner[prop];
      else owner[prop] = op.value;
      break;
    }
    case "replaceTxt": {
      const pattern = new RegExp(op.replace, "g" + (op.flags || "").replace("g",""));
      for (const prop of key === "*" ? fields : [key]) transform(base, prop, s => s.replace(pattern, op.with));
      break;
    }
    case "addSenses":
      for (const { type, range } of [op.senses].flat()) {
        const senses = base.senses ??= [];
        const prior = senses.find(s => s.startsWith(type + " "));
        if (!prior || Number(prior.match(/\d+/)?.[0]) < range) {
          if (prior) senses.splice(senses.indexOf(prior), 1);
          senses.push(type + " " + range + " ft.");
        }
      }
      break;
    case "addSkills":
      for (const [skill, multiple] of Object.entries(op.skills)) {
        const bonus = modifier(base, SKILL_ABILITIES[skill]) + multiple * 2;
        const skills = base.skill ??= {};
        if (!(Number(skills[skill]) >= bonus)) skills[skill] = String(bonus);
        if (skill === "perception") base.passive = 10 + Number(skills[skill]);
      }
      break;
    case "maxSize": base.size = base.size.map(size => sizes.indexOf(size) > sizes.indexOf(op.max) ? op.max : size); break;
    case "scalarMultXp": break; // Sidekicks advance with the party.
    case "scalarMultProp": {
      const value = base[key][op.prop] * op.scalar;
      base[key][op.prop] = op.floor ? Math.floor(value) : value;
      break;
    }
    case "prefixSuffixStringProp": base[key][op.prop] = op.prefix + base[key][op.prop] + op.suffix; break;
    case "scalarAddProp":
      for (const prop of Object.keys(base[key] || {}))
        if (op.prop === "*" || op.prop === prop) base[key][prop] = String(Number(base[key][prop]) + op.scalar);
      break;
    case "scalarAddHit": case "scalarAddDc": {
      const tag = op.mode === "scalarAddHit" ? "hit" : "dc";
      transform(base, key, s => s.replace(/\{@(hit|dc) ([+-]?\d+)\}/g, (all, name, n) =>
        name === tag ? "{@" + tag + " " + (Number(n) + op.scalar) + "}" : all));
      break;
    }
    default: return false;
  }
  return true;
}

function resolveMonsters() {
  const index = read("index.json");
  const monsters = new Map();
  for (const file of new Set(Object.values(index)))
    for (const m of read(file).monster || []) monsters.set(key(m), m);
  const templates = read("template.json").monsterTemplate;
  const included = new Set();
  function include(rows, m) {
    if (!m || included.has(m)) return;
    included.add(m);
    if (m._copy) include(rows, rows.get(key(m._copy)));
  }
  const lookup = new Map(templates.map(t => [key(t), t]));
  const eligible = (m, seen = new Set()) => {
    if (!m || seen.has(m)) return false;
    seen.add(m);
    if (m.cr != null) return ["0","1/8","1/4","1/2"].includes(String(m.cr.cr ?? m.cr));
    return !!m._copy && eligible(monsters.get(key(m._copy)), seen);
  };
  const records = [...monsters.values()].filter(m => eligible(m));
  for (const m of records) include(monsters, m);
  const parents = [...included];
  included.clear();
  for (const m of parents) for (const t of m._copy?._templates || []) include(lookup, lookup.get(key(t)));
  resolveCopies([...included], { modify });
  resolveCopies(parents, {
    modify,
    prepare(base, record) {
      for (const ref of record._copy._templates || []) {
        const { _root, _mod } = structuredClone(lookup.get(key(ref)).apply);
        Object.assign(base, _root);
        applyCopyChanges(base, _mod, record.name, modify);
      }
    },
  });
  return records;
}

function languages(m) {
  const spoken = [];
  const understood = [];
  let extra = 0;
  // A single "understands A, B and C" list is sometimes split at commas.
  const clauses = (m.languages || []).join(", ").split(/;\s*/);
  for (const clause of clauses) {
    const before = clause.split(/\bunderstands\b/i)[0].replace(/telepathy.*/i, "");
    const words = before.split(/,\s*| (?:plus|and) /i);
    for (const word of words) {
      const name = word.split(" (")[0].trim().toLowerCase();
      if (!name) continue;
      if (/\blanguages?\b/.test(name)) extra += /\bfour\b/.test(name) ? 4 : /\btwo\b/.test(name) ? 2 : 1;
      else spoken.push(name);
    }
    const known = clause.match(/\bunderstands (.*?)(?: but |$)/i)?.[1];
    if (known && !/languages?/.test(known)) understood.push(...known.toLowerCase().split(/,\s*(?:and )?| and /));
    if (/speaks only through.*mimicry/i.test(clause)) spoken.push("mimicry");
  }
  return { spoken, understood, extra, canSpeak: !!(spoken.length || extra) };
}

function profile(m) {
  const dice = /(\d+)d(\d+)/i.exec(m.hp?.formula);
  if (!dice || !m.hp?.average || m.type?.swarmSize || !m.size?.length || !m.type ||
      !Number.isFinite(m.ac?.[0]?.ac ?? m.ac?.[0]) || !abilities.every(a => Number.isInteger(m[a.slice(0,3)]))) return;
  if (m._copy) for (const field of fields) transform(m, field, s => s
    .replace(/<\$(?:title_)?short_name\$>/g, m.shortName || m.name)
    .replace(/<\$spell_dc__(\w+)\$>/g, (_, a) => 10 + modifier(m, a)));
  const data = creatureRecord(m);
  const armor = (m.ac[0].from || []).map(s => s.replace(/\{@item ([^|}]+).*/, "$1").toLowerCase());
  return { ...data, ...languages(m), languages: m.languages || [], armor, sizes: m.size, spellcasting: m.spellcasting || [],
    dice: Number(dice[1]), faces: Number(dice[2]), gear: m.gear || [] };
}

let catalog;
export function sidekickCatalog() {
  if (catalog) return catalog;
  const records = new Map();
  for (const m of resolveMonsters()) {
    const row = profile(m);
    if (row && row.rating <= 0.5) records.set(key(row), row);
  }
  catalog = records;
  return catalog;
}

export function sidekickBlock(input) {
  const block = input && sidekickCatalog().get(key(input));
  if (!block || block.name !== input.name || block.source !== input.source) invalid("Choose an eligible sidekick creature.");
  return block;
}
