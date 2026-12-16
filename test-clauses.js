import assert from "node:assert/strict";
import { existsSync } from "node:fs";

import loader from "./data/loader.js";
import { ruleIndex } from "./models/rules/CatalogEngine.js";
import { buildClauseAudit, sentences } from "./scripts/audit_clauses.js";

assert.deepEqual(sentences("Range 30 ft. from you. Use {@spell Example|ABC|Test. Name} once!"), [
  "Range 30 ft. from you.", "Use {@spell Example|ABC|Test. Name} once!",
]);
const { clauses, counts, summary, files, namedRowsWithNoClauses, gaps } = await buildClauseAudit();
const index = ruleIndex(loader);
const byId = new Map(clauses.map(c => [c.id, c]));
assert.equal(clauses.length, byId.size);
assert.equal(index.size, summary.namedRows);
assert.deepEqual(namedRowsWithNoClauses, []);
assert.deepEqual(gaps, []);
for (const field of ["text", "option", "list", "scaling", "table", "heading", "structured", "inline-ref"])
  assert.ok(counts.byKind[field] > 0, field);
for (const file of [...files.loaded, ...files.lookups, ...files.forms]) {
  assert.ok(existsSync("data/" + file), file);
  assert.ok(!files.excluded.includes(file), file);
}
for (const clause of clauses) {
  const row = index.get(clause.namedRowId).row;
  assert.ok(clause.path.startsWith(row.collection + "/" + row.path + "/"), clause.path);
  if (clause.duplicateOf) {
    assert.notEqual(clause.id, clause.duplicateOf);
    assert.equal(byId.get(clause.duplicateOf).text, clause.text);
  }
  if (clause.kind === "inline-ref") {
    assert.ok(byId.has(clause.parentClauseId));
    if (clause.matches) {
      assert.equal(clause.matches.length, 1, clause.refValue);
      assert.ok(index.has(clause.matches[0]));
    }
  }
}
assert.equal(summary.unresolved, 0);
assert.equal(summary.ambiguous, 0);
assert.ok(summary.duplicateInstances > 0);
assert.ok(clauses.some(c => c.kind === "structured" && c.text === "0"));
console.log(summary.namedRows, "catalog entries linked to", clauses.length, "distinct paths and passages.");
