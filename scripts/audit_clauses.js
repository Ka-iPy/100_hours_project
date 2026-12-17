import { createHash } from "node:crypto";
import { createWriteStream, existsSync, readdirSync } from "node:fs";
import { once } from "node:events";
import { pathToFileURL } from "node:url";

import loader from "../data/loader.js";
import { ruleIndex } from "../models/rules/CatalogEngine.js";
import { clauseDecision } from "../models/rules/RuleEvidence.js";
import { collections } from "../models/rules/Coverage.js";

// Keep the exact catalog path and branch even when two passages are identical.
// A text match is a review lead. It is never proof that a grant was applied.
const digest = value => createHash("sha256").update(value).digest("hex").slice(0, 24);
const metadata = new Set([
  "source", "page", "otherSources", "reprintedAs", "srd", "srd52", "basicRules", "basicRules2024",
  "additionalSources", "hasFluff", "hasFluffImages", "referenceSources", "fluff", "images", "image",
  "style", "colStyles", "soundClip", "className", "classSource", "subclassName", "subclassSource",
  "subclassShortName", "shortName", "icon", "color", "edition", "raceSource", "raceName", "alias",
  "name", "isReprinted", "isNameGenerator", "_copy", "__prop", "foundryImg", "foundrySystem", "foundryFlags",
]);
const content = new Set(["entries", "entry", "items", "entriesHigherLevel", "headerEntries", "footerEntries",
  "rows", "rowLabels", "colLabels", "colLabelGroups", "caption", "label", "text", "description", "footnotes"]);
const targets = new Map(Object.entries({
  spell: "spells", feat: "feats", race: "races", background: "backgrounds", item: "items", class: "classes",
  classfeature: "classFeatures", subclassfeature: "subclassFeatures", optfeature: "optionalFeatures",
  optionalfeature: "optionalFeatures", skill: "skills", language: "languages",
}));

function inlineRefs(text) {
  const refs = [];
  for (const [, tag, value = ""] of text.matchAll(/\{@([a-z0-9]+)(?:\s+([^{}]*?))?\}/gi)) {
    refs.push({ tag: tag.toLowerCase(), value: value.trim() });
  }
  return refs;
}

function files() {
  const loaded = ["races", "feats", "optionalfeatures", "backgrounds", "items", "items-base", "languages",
    "skills", "charcreationoptions", "magicvariants"].map(n => n + ".json");
  const excluded = [];
  const lookups = ["spells/sources.json", "spells/Filtered_spells.json", "generated/gendata-spell-source-lookup.json"].filter(file => existsSync(new URL("../data/" + file, import.meta.url)));
  function scan(folder = "") {
    for (const item of readdirSync(new URL("../data/" + folder, import.meta.url), { withFileTypes: true })) {
      const path = folder + item.name;
      if (item.isDirectory() && !["generated","users","sessions"].includes(item.name)) scan(path + "/");
      if (!item.isFile() || !item.name.endsWith(".json") || item.name === "users.json" || loaded.includes(path) || lookups.includes(path)) continue;
      if (/^(class\/class-|spells\/spells-)/.test(path)) loaded.push(path);
      else if (!/^bestiary\/bestiary-(x?mm)\.json$/.test(path)) excluded.push(path);
    }
  }
  scan();
  return { loaded: loaded.sort(), excluded: excluded.sort(), lookups, forms: ["bestiary/bestiary-mm.json", "bestiary/bestiary-xmm.json"] };
}

// Split prose only at sentence boundaries outside inline tags. Keep its full
// source location and ordinal so a later sentence can retain the same owner.
export function sentences(text) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") depth = Math.max(0, depth - 1);
    else if (!depth && /[.?!]/.test(text[i]) && /\s/.test(text[i + 1] || "") &&
        !/(?:ft|e\.g|i\.e|gp|lb|Mr|Dr)\.$/i.test(text.slice(Math.max(0, i - 4), i + 1))) {
      parts.push(text.slice(start, i + 1));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
}

export async function buildClauseAudit({ includeInlineRefs = true } = {}) {
  await loader.loadAll();
  const index = ruleIndex(loader);
  const locations = new Map();
  const references = new Map();
  const missing = new Set(index.keys());
  for (const { id, row } of index.values()) {
    locations.set(row.collection + "/" + row.path, id);
    if (row.path.includes("/")) continue;
    const parent = index.get(id).parent;
    const register = (type, name) => {
      const key = type + "|" + name.toLowerCase();
      const list = references.get(key) || [];
      list.push({ id, source: row.source.toLowerCase(), parent });
      references.set(key, list);
    };
    register(row.collection, row.name);
    if (row.collection === "itemGroups") register("items", row.name);
    if (row.collection === "magicVariants") {
      for (const name of new Set([row.name, ...loader.variantIndex.variants.get(parent).map(b => b.name)]))
        register("items", name);
    }
    if (row.collection === "subraces") register("races", parent.raceName + " (" + row.name + ")");
  }
  const clauses = [], gaps = [];
  const decisions = {};
  const evidence = {};
  for (const [id, { row }] of index) if (row.evidence) {
    evidence[id] = { ...row.evidence, collection: row.collection, name: row.name, parent: row.parent, source: row.source,
      owner: row.owner, level: row.level };
  }
  const byKind = {}, byCollection = {}, ignored = {};
  const duplicates = new Map();
  const increment = (object, key) => { object[key] = (object[key] || 0) + 1; };
  let unresolved = 0, ambiguous = 0, duplicateGroups = 0, duplicateInstances = 0;
  const inventory = createHash("sha256");
  for (const collection of collections) {
    for (const [position, root] of loader[collection].entries()) {
      const base = collection + "/" + position;
      function record(path, namedRowId, kind, value, part = 0, detail) {
        const text = typeof value === "string" ? value : JSON.stringify(value);
        if (text === "" || text == null) return;
        const textHash = digest(text);
        const id = digest([namedRowId, path.slice(base.length), kind, part, textHash].join("|"));
        inventory.update(id);
        const first = duplicates.get(textHash);
        if (first) {
          if (++first.copies === 2) duplicateGroups++;
          duplicateInstances++;
        } else duplicates.set(textHash, { id, copies: 1 });
        const clause = { id, collection, source: root.source, namedRowId, path, part, kind, text, textHash,
          duplicateOf: first?.id, ...detail };
        const owner = index.get(namedRowId)?.row;
        const relative = owner && path.slice(collection.length + owner.path.length + 2);
        clause.decision = owner ? clauseDecision(owner, relative, kind) : "unlinked";
        if (["verified","partial","changed"].includes(clause.decision)) clause.evidenceId = namedRowId;
        increment(decisions, clause.decision);
        clauses.push(clause);
        if (!namedRowId) gaps.push({ path, reason: "No named owner" });
        missing.delete(namedRowId);
        increment(byKind, kind);
        increment(byCollection, collection);
        if (!includeInlineRefs || kind === "inline-ref" || !text.includes("{@")) return;
        for (const [i, { tag, value: ref }] of inlineRefs(text).entries()) {
          const target = targets.get(tag);
          const parts = ref.toLowerCase().split("|");
          const [name, book] = parts;
          let matches = target ? references.get(target + "|" + name) || [] : [];
          if (tag === "classfeature" || tag === "subclassfeature") {
            const sub = tag === "subclassfeature";
            const level = parts[sub ? 5 : 3];
            const source = parts[sub ? 6 : 4];
            matches = matches.filter(({ parent: p, source: actual }) => p.className?.toLowerCase() === book &&
              p.classSource?.toLowerCase() === (parts[2] || "phb") && (!source || actual === source) &&
              Number(level) === p.level && (!sub || p.subclassShortName?.toLowerCase() === parts[3]));
          } else if (book) matches = matches.filter(r => r.source === book);
          else if (matches.length > 1) {
            const defaultBook = tag === "item" ? "dmg" : "phb";
            const preferred = matches.filter(r => r.source === defaultBook);
            if (preferred.length) matches = preferred;
          }
          if (target && !matches.length) unresolved++;
          if (matches.length > 1) ambiguous++;
          record(path + "/@" + part, namedRowId, "inline-ref", tag + " " + ref, i, {
            parentClauseId: id, refTag: tag, refValue: ref, matches: target ? matches.map(r => r.id) : undefined,
          });
        }
      }
      function visit(value, path, owner, kind) {
        const named = locations.get(path) || owner;
        if (value == null) return;
        if (typeof value === "string") {
          sentences(value).forEach((part, i) => record(path, named, kind, part, i));
        } else if (Array.isArray(value)) {
          value.forEach((v, i) => visit(v, path + "/" + i, named, kind));
        } else if (typeof value === "object") {
          if (value.name && path !== base) record(path + "/name", named, "heading", value.name);
          for (const [key, field] of Object.entries(value)) {
            if (metadata.has(key)) { increment(ignored, key); continue; }
            const next = path + "/" + key;
            if (content.has(key)) {
              const nextKind = key === "rows" || kind === "table" ? "table" :
                key === "entriesHigherLevel" || kind === "scaling" ? "scaling" :
                value.type === "options" || kind === "option" ? "option" :
                key === "items" || kind === "list" ? "list" : "text";
              visit(field, next, named, nextKind);
            } else if (key !== "type" || path === base) {
              record(next, named, key === "scalingLevelDice" ? "scaling" : "structured", field);
            }
          }
        } else record(path, named, kind, value);
      }
      visit(root, base, null, "text");
      const rootId = locations.get(base);
      if (missing.has(rootId)) record(base + "/name", rootId, "heading", index.get(rootId).row.name);
    }
  }
  const namedRowsWithNoClauses = [...missing];
  const summary = { namedRows: index.size, clauses: clauses.length, duplicateGroups, duplicateInstances, unresolved,
    ambiguous, unlinkedClauses: gaps.length, namedRowsWithNoClauses: missing.size, fingerprint: inventory.digest("hex") };
  return { summary, evidence, counts: { byKind, byCollection, ignored, decisions }, files: files(), gaps, namedRowsWithNoClauses, clauses };
}

async function writeAudit(audit) {
  const { clauses, ...meta } = audit;
  const sink = createWriteStream("rules-clauses.json");
  const finished = once(sink, "finish");
  sink.write(JSON.stringify(meta).slice(0, -1) + ',"clauses":[\n');
  for (const [i, clause] of clauses.entries()) {
    if (!sink.write((i ? ",\n" : "") + JSON.stringify(clause))) await once(sink, "drain");
  }
  sink.end("\n]}\n");
  await finished;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const audit = await buildClauseAudit();
  console.table(audit.counts.byKind);
  console.table(audit.counts.decisions);
  console.log(audit.summary);
  if (process.argv.includes("--json")) await writeAudit(audit);
}
