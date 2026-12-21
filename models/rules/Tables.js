import { formatEntries } from "../../utils/featureSelectability.js";

function range(cell, sides) {
  if (cell?.roll) {
    const { exact, min, max } = cell.roll;
    return [exact ?? min, exact ?? max];
  }
  const result = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(String(cell).trim());
  if (!result) return [];
  const number = value => value === "00" && sides === 100 ? 100 : Number(value);
  return [number(result[1]), number(result[2] ?? result[1])];
}

export function rollTables(entity, { dice = false } = {}) {
  const tables = [];
  function walk(node, parent) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(child => walk(child, parent));
    const label = node.name || parent;
    if (node.type === "table" && node.rows?.length) {
      const column = String(node.colLabels?.[0]).replace(/^\{@dice ([^}|]+).*\}$/, "$1");
      const match = /^(\d{0,2})d(\d{1,3})([+-]\d{1,3})?$/i.exec(column);
      if (!match) return;
      const count = Number(match[1] || 1), sides = Number(match[2]), offset = Number(match[3] || 0);
      if (!count || !sides) return;
      const outcomes = [];
      for (const row of node.rows) {
        const cells = row.row || row;
        if (!Array.isArray(cells)) return;
        const [low, high] = range(cells[0], sides);
        if (!Number.isSafeInteger(low) || !Number.isSafeInteger(high) || low > high) return;
        outcomes.push({ low, high, text: cells.slice(1).map(formatEntries).join(" · ") });
      }
      // Require unambiguous outcomes for every possible roll.
      const sorted = outcomes.sort((a,b) => a.low - b.low);
      if (sorted[0].low !== count + offset || sorted.at(-1).high !== count * sides + offset ||
          sorted.some((o, i) => i && sorted[i-1].high + 1 !== o.low)) return;
      tables.push({ name: node.caption || node.colLabels[1] || label, expression: column.toLowerCase(), outcomes, ...(dice && { count, sides, offset }) });
    }
    for (const key of ["entries","items","entry","entriesHigherLevel"]) walk(node[key],label);
  }
  walk(entity, entity.name);
  return tables;
}
