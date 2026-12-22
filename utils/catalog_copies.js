// Resolve references in memory, before link dereferencing. Siblings must not
// share mutable entry arrays with a parent or a different edition.
export function resolveCopies(records, { prepare, modify, keyField = "name" } = {}) {
  const visiting = new Set();
  const resolved = new Set();
  const byKey = new Map();
  for (const row of records) {
    if (!byKey.has(row[keyField])) byKey.set(row[keyField], []);
    byKey.get(row[keyField]).push(row);
  }
  function visit(record) {
    const ref = record._copy;
    if (!ref || resolved.has(record)) return;
    if (visiting.has(record)) throw new Error("Circular copy " + record.name);
    visiting.add(record);
    const parent = byKey.get(ref[keyField])?.find(row => row !== record &&
      Object.entries(ref).every(([key, value]) => key.startsWith("_") || row[key] === value));
    if (!parent) throw new Error("Missing copy source " + ref[keyField] + " for " + record.name);
    visit(parent);
    const base = structuredClone(parent);
    for (const key of ["page","otherSources","referenceSources","reprintedAs","srd","srd52","basicRules","basicRules2024"]) {
      if (!ref._preserve?.[key]) delete base[key];
    }
    prepare?.(base, record);
    applyCopyChanges(base, ref._mod, record.name, modify);
    for (const [key, value] of Object.entries(base)) if (!Object.hasOwn(record, key)) record[key] = value;
    for (const key of Object.keys(record)) if (record[key] === null) delete record[key];
    visiting.delete(record);
    resolved.add(record);
  }
  for (const record of records) visit(record);
  return resolved.size;
}

export function applyCopyChanges(base, mods, name, modify) {
  for (const [key, modifications] of Object.entries(mods || {})) {
    for (const change of [modifications].flat()) {
      if (modify?.(base, key, change)) continue;
      if (change === "remove") {
        delete base[key];
        continue;
      }
      const list = base[key] ??= [];
      const items = [change.items].flat();
      switch (change.mode) {
        case "appendArr": list.push(...items); break;
        case "prependArr": list.unshift(...items); break;
        case "appendIfNotExistsArr": list.push(...items.filter(item => !list.includes(item))); break;
        case "removeArr": {
          const names = [change.names].flat();
          base[key] = list.filter(item => typeof item === "string" ? !items.includes(item) : !names.includes(item.name));
          break;
        }
        case "insertArr": list.splice(change.index, 0, ...items); break;
        case "replaceArr": {
          const index = change.replace.index ?? list.findIndex(item => item.name === change.replace);
          if (index < 0 || index >= list.length) throw new Error("Missing replacement in " + name);
          list.splice(index, 1, ...items);
          break;
        }
        case "replaceTxt": {
          const pattern = new RegExp(change.replace, change.flags || "");
          base[key] = JSON.parse(JSON.stringify(list), (field, value) =>
            typeof value === "string" ? value.replace(pattern, change.with) : value);
          break;
        }
        default: throw new Error("Unknown copy instruction " + change.mode);
      }
    }
  }
}
