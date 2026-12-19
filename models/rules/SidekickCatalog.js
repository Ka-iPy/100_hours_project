import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";

import { applyCopyChanges, resolveCopies } from "../../utils/catalog_copies.js";
import { invalid, SKILL_ABILITIES } from "./ConditionEngine.js";
import { abilities, creatureRecord, sizes } from "./Creatures.js";

const url = file => new URL("../../data/bestiary/" + file, import.meta.url);
const read = file => JSON.parse(readFileSync(url(file), "utf8"));
const key = row => row.name + "|" + row.source;
const modifier = (stats, ability) => Math.floor((stats[ability.slice(0, 3)] - 10) / 2);
const fields = ["trait","action","bonus","reaction","legendary","variant","spellcasting"];
function transform(base, prop, change, keepNames = false) {
  if (!base[prop]) return;
  base[prop] = JSON.parse(JSON.stringify(base[prop]), (k, v) =>
    typeof v === "string" && !(keepNames && k === "name") ? change(v) : v);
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
      // Heading names are identifiers for later replaceArr/removeArr operations.
      for (const prop of key === "*" ? fields : [key]) transform(base, prop, s => s.replace(pattern, op.with), true);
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

function resolveMonsters(books) {
  const monsters = new Map();
  for (const book of books) for (const m of book.monster || []) monsters.set(key(m), m);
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
    const before = clause.replace(/\([^()]*\)/g, "").split(/\b(?:understands|can understand|telepathy)\b/i)[0];
    const words = before.split(/,\s*| (?:plus|and) /i);
    for (const word of words) {
      const name = word.split(" (")[0].trim().toLowerCase();
      if (!name) continue;
      if (/\blanguages?\b/.test(name)) extra += /\bfour\b/.test(name) ? 4 : /\btwo\b/.test(name) ? 2 : 1;
      else spoken.push(name);
    }
    const known = clause.match(/\b(?:understands|can understand) (.*?)(?: but |$)/i)?.[1];
    if (known && !/languages?/.test(known)) understood.push(...known.toLowerCase().split(/,\s*(?:and )?| and /));
    if (/speaks only through.*mimicry/i.test(clause) && known) spoken.push(...known.toLowerCase().split(/, | and /));
  }
  return { spoken: [...new Set(spoken)], understood: understood.filter(s => !spoken.includes(s)), extra,
    canSpeak: !!(spoken.length || extra) };
}

function spellSummary(row) {
  const values = [...(row.will || []), ...(row.ritual || []), ...Object.values(row.daily || {}).flat(),
    ...Object.values(row.recharge || {}).flat(), ...Object.values(row.spells || {}).flatMap(group => group.spells)];
  const names = values.map(value => (value.entry || value).match(/\{@spell ([^|}]+)/i)?.[1]).filter(Boolean);
  return { name: row.name.replace(/\{@recharge (\d)\}/, "(Recharge $1–6)"), names,
    replaced: /^Spellcasting\b/.test(row.name) };
}

function profile(m) {
  const dice = /(\d+)d(\d+)/i.exec(m.hp?.formula);
  if (!dice || !m.hp?.average || m.type?.swarmSize || !m.size?.length || !m.type ||
      !Number.isFinite(m.ac?.[0]?.ac ?? m.ac?.[0]) || !abilities.every(a => Number.isInteger(m[a.slice(0,3)]))) return;
  if (m._copy) for (const field of fields) transform(m, field, s => s
    .replace(/<\$(?:title_)?short_name\$>/g, m.shortName || m.name)
    .replace(/<\$spell_dc__(\w+)\$>/g, (_, a) => 10 + modifier(m, a)));
  const data = creatureRecord(m);
  const magic = (m.spellcasting || []).map(spellSummary);
  // An alternate attack description of a spell uses its spellbook payment.
  const listed = new Set(magic.flatMap(r => r.names.map(n => n.toLowerCase())));
  data.actions = data.actions.filter(a => !listed.has(a.name.replace(/ \((?:cantrip|[^)]*spell[^)]*)\)$/i, "").toLowerCase()));
  const armor = (m.ac[0].from || []).map(s => s.replace(/\{@item ([^|}]+).*/, "$1").toLowerCase());
  return { ...data, ...languages(m), languages: m.languages || [], armor, sizes: m.size, magic, spellcasting: m.spellcasting || [],
    dice: Number(dice[1]), faces: Number(dice[2]), gear: m.gear || [] };
}

let catalog, loading, options;
const files = () => [...new Set(Object.values(read("index.json")))];
function prepareCatalog(books) {
  const records = new Map();
  for (const m of resolveMonsters(books)) {
    const row = profile(m);
    if (row && row.rating <= 0.5) records.set(key(row), row);
  }
  return records;
}

export function sidekickCatalog() {
  return catalog ??= prepareCatalog(files().map(read));
}

// The normal creator pays no bestiary cost. Share one load between concurrent
// sidekick requests and keep file handles bounded on small servers.
export async function loadSidekicks() {
  if (catalog) return;
  loading ??= (async () => {
    const books = [];
    const paths = files();
    while (paths.length) {
      const group = paths.splice(0, 12);
      const batch = await Promise.all(group.map(file => readFile(url(file), "utf8")));
      books.push(...batch.map(text => JSON.parse(text)));
    }
    catalog ??= prepareCatalog(books);
  })().finally(() => { loading = null; });
  await loading;
}

export async function sidekickOptions() {
  await loadSidekicks();
  return options ??= [...catalog.values()].map(b => ({
    name: b.name, source: b.source, type: b.type, sizes: b.sizes, cr: b.cr, ac: b.ac, hp: b.hp, faces: b.faces,
    dice: b.dice, speed: b.speed, canSpeak: b.canSpeak, languages: b.languages, actions: b.actions.map(a => a.name),
    magic: b.magic.length ? b.magic : undefined,
    scores: Object.fromEntries(abilities.map(k => [k, b[k]])),
  })).sort((a, b) => a.name.localeCompare(b.name) || a.source.localeCompare(b.source));
}

export function sidekickBlock(input) {
  const block = input && sidekickCatalog().get(key(input));
  if (!block || block.name !== input.name || block.source !== input.source) invalid("Choose an eligible sidekick creature.");
  return block;
}
