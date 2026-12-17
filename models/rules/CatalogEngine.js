import { createHash, randomInt } from "node:crypto";

import { ruleDecision } from "./Story.js";
import { materialize } from "../../utils/item_variants.js";
import { Equipment } from "../Character.js";
import { SourceReference } from "../TracedModifier.js";
import { rollTables } from "./Tables.js";
import { purchase } from "./Trade.js";
import { ruleEvidence } from "./RuleEvidence.js";
import { catalog } from "./Coverage.js";
import { prerequisites } from "./PrerequisiteEngine.js";
import { bounded, invalid } from "./ConditionEngine.js";
import { formatEntries } from "../../utils/featureSelectability.js";

const cache = new WeakMap();

export function ruleIndex(loader) {
  if (cache.has(loader)) return cache.get(loader);
  const entries = new Map();
  for (const row of catalog(loader)) {
    const [position, ...nested] = row.path.split("/");
    const parent = loader[row.collection][position];
    const entity = nested.reduce((item, key) => item[key], parent);
    const identity = [row.collection, row.source, row.owner, parent.classSource, parent.subclassShortName,
      parent.raceName, row.parent, row.level, row.name, ...nested];
    const hash = createHash("sha256").update(JSON.stringify(identity)).digest("hex").slice(0, 24);
    let id = hash;
    for (let i = 2; entries.has(id); i++) id = hash + "-" + i;
    const evidence = ruleEvidence(id, entity);
    if (evidence) {
      row.evidence = evidence;
      row.status = evidence.status === "verified" ? "automated" : "partial";
      row.reason = evidence.summary ?? "Catalog entry changed. Review the previous evidence.";
    }
    const title = [row.name, row.parent === row.name ? null : row.parent, parent.subclassShortName,
      row.owner, row.level && "L" + row.level, row.source, row.collection].filter(Boolean).join(" · ");
    entries.set(id, { id, title, row, parent, entity, search: title.toLowerCase() });
  }
  cache.set(loader, entries);
  return entries;
}

export function rollExpressions(text) {
  const rolls = new Set();
  for (const match of text.matchAll(/\{@(?:dice|damage|d20|hit|scaledice|scaledamage)\s+([^}|]+)/gi)) {
    const expression = match[1].replaceAll(" ", "");
    if (/^\d{0,2}d\d{1,3}(?:[+-]\d{1,3})?$/i.test(expression)) rolls.add(expression.toLowerCase());
    else if (/^[+-]?\d{1,3}$/.test(expression) && /^\{@(?:hit|d20) /.test(match[0]))
      rolls.add("1d20" + (Number(expression) >= 0 ? "+" : "") + Number(expression));
  }
  return [...rolls];
}

export const randomDie = sides => randomInt(1, sides + 1);

export function rollDice(expression, roll = randomDie) {
  const match = /^(\d{0,2})d(\d{1,3})([+-]\d{1,3})?$/.exec(expression);
  if (!match) invalid("Invalid dice expression");
  const count = bounded(Number(match[1] || 1), 1, 99);
  const sides = bounded(Number(match[2]), 1, 999);
  const dice = Array.from({ length: count }, () => roll(sides));
  return { expression, dice, total: dice.reduce((sum, n) => sum + n, Number(match[3] || 0)) };
}

export function describeRule(record, char, loader) {
  if (!record) invalid("Unknown catalog entry");
  const { id, title, entity, parent, row } = record;
  const raw = formatEntries([entity.entries, entity.entry, entity.items, entity.entriesHigherLevel, entity.text]);
  const attributes = Object.entries(entity).filter(([key]) => !["name","source","entries","entry","items","entriesHigherLevel","text","fluff"].includes(key));
  const summary = attributes.map(([key,value]) => key + " · " + JSON.stringify(value)).join("\n");
  const text = (raw || summary || "See " + row.parent + " in " + row.source).replace(/\{@\w+ ([^{}]+)\}/g, (_, tag) => tag.split("|")[2] || tag.split("|")[0]);
  const requirement = entity.prerequisite || parent.prerequisite;
  const test = prerequisites(char, requirement, { loader, campaigns: char.encounter.campaigns,
    renown: char.encounter.renown, warlockCantrips: new Set(char.spellbooks.Warlock?.cantripsKnown.map(s => s.name)) });
  const options = (entity.entries || []).filter(e => e?.type === "options").map(e => ({
    count: e.count, names: (e.entries || []).map(v => v.name || v.optionalfeature || formatEntries(v)).filter(Boolean),
  }));
  const bases = loader.variantIndex?.variants.get(entity)?.map(({ name, base, id }) => ({ name, source: base.source, id }));
  const inventory = (row.collection === "items" || bases?.length) && entity === parent ? {
    bases,
    weight: entity.weight, value: entity.value, rarity: entity.rarity, attunement: entity.reqAttune,
  } : null;
  return { id, title, row, text, inventory, tables: rollTables(entity), rolls: rollExpressions(raw), options, test };
}

export function searchRules(loader, char, query = {}) {
  const index = ruleIndex(loader);
  if (query.id) return { ...describeRule(index.get(query.id), char, loader),
    saved: char.encounter.rulings?.find(r => r.id === query.id) };
  const terms = String(query.q || "").slice(0, 150).toLowerCase().split(/\s+/).filter(Boolean);
  const offset = Math.max(0, Number.parseInt(query.offset, 10) || 0);
  const phrase = terms.join(" ");
  const exact = [];
  const preferred = [];
  const other = [];
  for (const record of index.values()) {
    if (query.collection && record.row.collection !== query.collection ||
        query.status && record.row.status !== query.status || !terms.every(t => record.search.includes(t))) continue;
    const name = record.row.name.toLowerCase();
    const match = phrase === name || phrase === name + " " + String(record.row.source).toLowerCase();
    const bucket = match ? exact : terms.length && record.search.startsWith(terms[0]) ? preferred : other;
    bucket.push(record);
  }
  const results = exact.concat(preferred, other).slice(offset, offset + 30).map(({ id, title }) => ({ id, title }));
  return { total: exact.length + preferred.length + other.length, offset, results };
}

export function ruleAction(char, action, loader) {
  const state = char.encounter;
  const record = ruleIndex(loader).get(action.id);
  if (!record) invalid("Unknown rule");
  const { id, title } = record;
  if (action.type === "addItem") {
    if (!["items","magicVariants"].includes(record.row.collection) || record.entity !== record.parent) invalid("Choose an item record");
    const bases = loader.variantIndex?.variants.get(record.entity);
    const item = bases ? materialize(record.entity, bases.find(b => b.id === action.base)?.base) : record.entity;
    const quantity = bounded(action.quantity ?? 1, 1, 1000);
    if (action.buy === true) purchase(char, item, quantity);
    const single = item.reqAttune || item.charges || item.attachedSpells || item.containerCapacity || item.name === "Portable Hole";
    for (let n = 0; n < (single ? quantity : 1); n++) {
      char.equipment.push(new Equipment({ item, quantity: single ? 1 : quantity, source: SourceReference.item(item.name, item.source) }));
    }
    return;
  }
  const rulings = state.rulings ??= [];
  const index = rulings.findIndex(r => r.id === id);
  if (action.type === "forgetRule") {
    if (index < 0) invalid("Rule is not pinned");
    rulings.splice(index, 1);
    state.overrides = state.overrides.filter(m => m.ruleId !== id);
    state.effects = state.effects.filter(m => m.ruleId !== id);
    return;
  }
  const detail = describeRule(record, char, loader);
  if (action.type === "rollRule") {
    if (action.table != null) {
      const table = detail.tables[bounded(action.table, 0, detail.tables.length - 1)];
      const rolled = rollDice(table.expression);
      const outcome = table.outcomes.find(row => row.low <= rolled.total && row.high >= rolled.total);
      state.lastRoll = { title: title + " · " + table.name, ...rolled, outcome: outcome.text, id };
      return;
    }
    if (!detail.rolls.includes(action.expression)) invalid("Choose a listed roll");
    state.lastRoll = { title, ...rollDice(action.expression) };
    return;
  }
  if (typeof action.note !== "string" || action.note.length > 2000) invalid("Enter a ruling up to 2000 characters");
  if (index < 0 && rulings.length >= 250) invalid("Remove a pinned rule first");
  const choices = detail.options.map((group, i) => {
    const picks = action.choices?.[i] ?? [];
    if (!Array.isArray(picks) || new Set(picks).size !== picks.length ||
        picks.some(v => !group.names.includes(v)) || (group.count && picks.length && picks.length !== group.count))
      invalid("Check the option count for " + title);
    return picks;
  });
  const rule = { id, title, note: action.note.trim(), choices };
  if (action.maximum) {
    rule.maximum = bounded(action.maximum, 1, 1000);
    if (!["manual","turn","round","shortRest","longRest","dawn","dusk","midnight"].includes(action.recharge)) invalid("Invalid recharge");
    rule.recharge = action.recharge;
  }
  ruleDecision(char, rule, rulings[index], action.approval);
  if (rulings[index]?.spent) rule.spent = rulings[index].spent;
  if (index < 0) rulings.push(rule);
  else rulings[index] = rule;
}
