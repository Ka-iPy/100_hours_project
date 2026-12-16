// Decode 5etools additionalSpells once for both the choice UI and the builder.
// A number gates character or class level. An s-prefix gates spell level.
const abilityNames = ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];
export const abilityName = code => code && abilityNames.find(name => name.startsWith(code));

export function spellReference(loader, text) {
  const [ref, flag] = text.split("#");
  const [name, source = "PHB"] = ref.split("|");
  const spell = loader?.getSpell(name.trim(), source.toUpperCase());
  return { spell, name: spell?.name ?? name, source: spell?.source ?? source, level: spell?.level ?? 0,
    school: spell?.school, castLevel: /^\d+$/.test(flag) ? Number(flag) : undefined };
}

function parts(query) {
  const fields = new Map();
  for (const term of query.toLowerCase().split("|")) {
    const [key, value] = term.split("=");
    if (!key || !value) continue;
    fields.set(key, [...(fields.get(key) || []), ...value.split(";")]);
  }
  return fields;
}

const queryCache = new WeakMap();
export function spellQuery(loader, filter, revised = false) {
  if (!loader) return [];
  if (filter?.from) return filter.from.map(ref => spellReference(loader, ref).spell).filter(Boolean);
  if (typeof filter !== "string") return [];
  if (!queryCache.has(loader)) queryCache.set(loader, new Map());
  const cache = queryCache.get(loader);
  const key = (revised ? "X" : "") + filter;
  if (cache.has(key)) return cache.get(key);
  const params = parts(filter);
  const levels = params.get("level")?.map(Number);
  const schools = params.get("school");
  const sources = params.get("source");
  const classes = params.get("class");
  const ritual = params.get("components & miscellaneous")?.includes("ritual");
  const allowed = classes && new Set((loader.filteredSpells || []).filter(s =>
    s.classes?.some(c => classes.includes(c.toLowerCase()))).map(s => s.name.toLowerCase()));
  const byName = new Map();
  for (const s of loader.getSpells()) {
    if (levels && !levels.includes(s.level) || schools && !schools.includes(s.school.toLowerCase()) ||
        ritual && !s.meta?.ritual) continue;
    if (classes && !allowed.has(s.name.toLowerCase()) &&
      !s.classes?.fromClassList?.some(c => classes.includes(c.name.toLowerCase()))) continue;
    if (sources && !sources.includes(s.source.toLowerCase())) continue;
    if (!revised && s.source === "XPHB") continue;
    if (!byName.has(s.name) || s.source === (revised ? "XPHB" : "PHB")) byName.set(s.name, s);
  }
  const options = [...byName.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  cache.set(key, options);
  return options;
}

export function listName(list, loader, i) {
  if (list.name) return list.name;
  const first = Object.values(list.known || list.innate || list.prepared || {})[0]?.[0];
  if (typeof first === "string") return spellReference(loader, first).name;
  if (typeof first?.choose === "string") return first.choose.replace("level=0|class=", "") + " cantrip";
  return "Option " + (i + 1);
}

export function spellRows(list, level, slotLevel = 9) {
  const rows = [];
  for (const kind of ["known", "prepared", "innate", "expanded"]) {
    for (const [gate, entries] of Object.entries(list[kind] || {})) {
      if (gate.startsWith("s") ? Number(gate.slice(1)) > slotLevel : Number(gate) > level) continue;
      const counts = new Map();
      function visit(node, mode, uses) {
        if (typeof node === "string") {
          rows.push({ kind, gate, ref: node, mode, uses });
        } else if (Array.isArray(node)) {
          for (const child of node) visit(child, mode, uses);
        } else if (node && typeof node === "object") {
          if (Object.hasOwn(node, "choose") || node.all != null) {
            const query = node.choose ?? node.all;
            const id = JSON.stringify([mode, uses, query]);
            const count = node.count ?? query.count ?? 1;
            if (counts.has(id)) counts.get(id).count += count;
            else {
              const row = { kind, gate, query, count, mode, uses };
              counts.set(id, row);
              rows.push(row);
            }
          } else for (const [key, value] of Object.entries(node)) {
            if (key === "_") visit(value, mode, uses);
            else if (["daily", "will", "rest", "ritual", "resource"].includes(key)) visit(value, key);
            else visit(value, mode, key);
          }
        }
      }
      visit(entries);
    }
  }
  return rows;
}

export function selectionLabel(name, row, numbered = false) {
  const levels = typeof row.query === "string" ? parts(row.query).get("level") : null;
  const label = levels?.length === 1 ? levels[0] === "0" ? "Cantrip" : "Level " + levels[0] + " Spell" : "Spell";
  return name + " " + label + " Selection" + (numbered ? " · Level " + row.gate : "");
}
