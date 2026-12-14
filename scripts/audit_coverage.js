import { readFileSync, writeFileSync } from "node:fs";

import loader from "../data/loader.js";
import { ruleIndex, rollExpressions } from "../models/rules/CatalogEngine.js";
import { rollTables } from "../models/rules/Tables.js";
import { featureCost } from "../models/rules/FeatureActions.js";
import { spellProfile } from "../models/rules/SpellEngine.js";
import { formatEntries } from "../utils/featureSelectability.js";

await loader.loadAll();
const rows = [];
const totals = {};
const overall = {};
const roots = {};
const children = {};
for (const { id, row, entity } of ruleIndex(loader).values()) {
  const { collection, status } = row;
  const nested = row.path.includes("/");
  const scope = nested ? children : roots;
  scope[status] = (scope[status] || 0) + 1;
  const group = totals[collection] ??= {};
  group[status] = (group[status] || 0) + 1;
  overall[status] = (overall[status] || 0) + 1;
  const spell = collection === "spells" && !nested ? spellProfile(entity, entity.level, 1) : undefined;
  const cost = featureCost(entity.consumes);
  if (entity.consumes && !cost) throw new Error("Unmapped cost " + row.name);
  const rolls = rollExpressions(formatEntries([entity.entries, entity.entry, entity.items, entity.entriesHigherLevel, entity.text]));
  const tables = rollTables(entity).map(({ name, expression }) => ({ name, expression }));
  rows.push({ id, ...row, nested, cost, spell, rolls, tables, prerequisite: entity.prerequisite, inherited: !!entity._copy });
}
console.table({ ...totals, "Top level": roots, Nested: children, Total: overall });
console.log(rows.length, "named catalog entries,", loader.resolvedCopies, "copy references resolved");
console.log(rows.filter(r => r.rolls.length).length, "with rolls,",
  rows.filter(r => r.cost).length, "with cost metadata,", rows.filter(r => r.spell).length, "spell profiles");
if (process.argv.includes("--json")) writeFileSync("rules-coverage.json", JSON.stringify(rows, null, 2));

if (process.argv.includes("--markdown")) {
  const file = new URL("../AUTOMATION_BACKLOG.md", import.meta.url);
  const marker = "<!-- generated-catalog -->";
  const original = readFileSync(file, "utf8");
  if (original.split(marker).length !== 2) throw new Error("Expected one catalog marker");
  const statuses = {
    unsupported: "Find a handler or implement the missing effects. Check the parent before duplicating work.",
    partial: "Compare all clauses with the working grant, counter, payment or other structured behavior.",
    situational: "Verify the trigger, target, timing, stacking, expiry and inactive case.",
    choice: "Test every branch, selection limit, dependency, replacement and resulting grant.",
  };
  const pending = rows.filter(row => Object.hasOwn(statuses, row.status));
  const lines = [original.split(marker)[0] + marker, "", "## Catalog inventory", "",
    `**${pending.length.toLocaleString("en-US")} records to review** across ${rows.length.toLocaleString("en-US")} named entries. The audit excludes ${overall.automated || 0} verified grants and ${overall.descriptive || 0} reference entries from this list.`,
    "", "| Status | Top level | Nested | Total | Next step |", "| --- | ---: | ---: | ---: | --- |"];
  for (const [status, next] of Object.entries(statuses)) {
    lines.push(`| ${status} | ${roots[status] || 0} | ${children[status] || 0} | ${overall[status] || 0} | ${next} |`);
  }
  lines.push("", "Each line gives the catalog ID, book, status and name. Class and subclass names and levels appear where available. Indented lines belong to the preceding parent. Use the ID to look up the exact row in the JSON audit, including repeated names. Search the sheet’s rule library by name and book to read the text.", "",
    "| Collection | Unsupported | Partial | Situational | Choice |", "| --- | ---: | ---: | ---: | ---: |");
  const sections = new Map();
  for (const row of pending) {
    if (!sections.has(row.collection)) sections.set(row.collection, []);
    sections.get(row.collection).push(row);
  }
  for (const key of sections.keys()) {
    lines.push(`| [${key}](#${key.toLowerCase()}) | ${Object.keys(statuses).map(s => totals[key][s] || 0).join(" | ")} |`);
  }
  const clean = value => value.replace(/\s+/g, " ").trim();
  const index = ruleIndex(loader);
  const written = new Set();
  for (const [key, group] of sections) {
    lines.push("", "### " + key, "", "~~~~text");
    let lastParent;
    for (const row of group) {
      const { parent } = index.get(row.id);
      const owner = [row.owner, parent.subclassShortName, row.level && "L" + row.level].filter(Boolean).join(" ");
      if (row.nested && lastParent !== parent) lines.push("Parent " + clean(row.parent));
      const prefix = row.nested ? "  " : "";
      const label = !row.nested && owner ? owner + " / " : "";
      lines.push(prefix + [row.id, row.source, row.status, label + clean(row.name)].join(" "));
      lastParent = parent;
      written.add(row.id);
    }
    lines.push("~~~~");
  }
  if (written.size !== pending.length) throw new Error("Duplicate or missing inventory rows");
  writeFileSync(file, lines.join("\n") + "\n");
}
