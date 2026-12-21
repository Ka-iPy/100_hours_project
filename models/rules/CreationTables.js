import { Tags } from "../../utils/parser.js";
import { invalid } from "./ConditionEngine.js";
import { rollTables } from "./Tables.js";

// Only narrative tables belong in the creator. Other tables include combat
// effects, spell lists and Genie Kind (already a mechanical choice).
const subclassTables = new Set([
  "Origin of the Beast", "Star Map", "Ascendant Dragon Origin", "Merciful Mask",
  "Drakewarden Origin", "Feywild Gifts", "Swarm Appearance", "Aberrant Origins",
  "Manifestations of Order", "Shadow Sorcerer Quirks", "Genie's Vessel",
]);
const traits = { "personality trait": "personalityTrait", ideal: "ideal", bond: "bond", flaw: "flaw" };

export function creationTables(character, loader, catalog) {
  const tables = new Map();
  function add(entity, kind, origin = entity?.name) {
    if (!entity) return;
    for (const table of rollTables(entity, { dice: true })) {
      const name = Tags.stripTags(table.name);
      if (kind === "subclass" && !subclassTables.has(name)) continue;
      if (kind === "feat" && name !== "Aberrant Dragonmark Flaws") continue;
      if (kind === "option" && ["Intrusive Echoes", "Voices from Beyond"].includes(name)) continue;
      const id = [kind, origin, entity.source, name].join("|");
      // Subclass introductions can repeat the same table in a child feature.
      if (tables.has(id)) continue;
      const trait = kind === "background" && traits[name.toLowerCase().match(/(personality trait|ideal|bond|flaw)s?$/)?.[1]];
      const contacts = / Contacts$/.test(name) && !/^(Non-|Dimir )/.test(name);
      const limit = name === "Routines" ? 3 : contacts || trait === "personalityTrait" ? 2 : 1;
      tables.set(id, {
        ...table, id, name, origin, source: entity.source, limit, ...(trait && { trait }),
        ...(contacts && { roles: ["Ally", "Rival"] }),
        outcomes: table.outcomes.map(o => ({ ...o, text: Tags.stripTags(o.text) })),
      });
    }
  }
  for (const ref of character.backgrounds || []) {
    if (character.encounter?.blockedOrigins?.includes(ref.sourceId)) continue;
    const [name, source = "PHB"] = ref.sourceId.split("|");
    const background = loader.getBackground(name, source);
    if (background?.source.toLowerCase() === source.toLowerCase()) add(background, "background");
  }
  for (const ref of character.charCreationOptions || [])
    add(loader.getCharCreationOption(ref.sourceName, ref.sourceId.split("|")[1]), "option");
  for (const feat of character.feats || []) {
    if (feat.active !== false && feat.name === "Aberrant Dragonmark")
      add(catalog?.get(feat) || loader.getFeat(feat.name, feat.source.sourceId.split("|").at(-1)), "feat");
  }
  for (const row of character.classes || []) {
    if (!row.subclassName) continue;
    const features = row.features.filter(f => f.source.category === "subclass" && f.active !== false);
    const records = catalog ? features.map(f => catalog.get(f)) :
      loader.getSubclassFeaturesUpToLevel(row.className, row.classSource, row.subclassName,
        row.subclassSource || row.classSource, row.level)
        .filter(record => features.some(f => f.name === record.name && f.source.level === record.level));
    for (const record of records) add(record, "subclass", row.subclassName);
  }
  return [...tables.values()];
}

function outcome(table, roll) {
  return table.outcomes.find(o => roll >= o.low && roll <= o.high);
}

export function tableText(table, selections) {
  return (selections?.[table.id] || []).map((roll, i) => {
    const text = outcome(table, roll)?.text;
    return text && (table.roles ? table.roles[i] + " — " + text : text);
  }).filter(Boolean).join("\n");
}

// Persist only roll values. Derive labels and prose from the active source book.
export function setTableSelections(character, tables, input, prune = false) {
  if (!input || typeof input !== "object" || Array.isArray(input)) invalid("Invalid story choices");
  const selections = {};
  const available = new Map(tables.map(t => [t.id, t]));
  for (const [id, rolls] of Object.entries(input)) {
    const table = available.get(id);
    if (!table && prune) continue;
    if (!table || !Array.isArray(rolls) || rolls.length > table.limit) invalid("Invalid story choice");
    const rows = rolls.map(roll => Number.isSafeInteger(roll) && outcome(table, roll));
    if (rows.some(row => !row) || new Set(rows).size !== rows.length) invalid("Invalid roll for " + table.name);
    if (rolls.length) selections[id] = rolls;
  }
  syncTableTraits(character, tables, character.tableSelections, selections);
  character.tableSelections = selections;
}

export function syncTableTraits(character, tables, previous, selections) {
  for (const table of tables) {
    if (!table.trait) continue;
    const current = character.traits[table.trait];
    const before = tableText(table, previous);
    const after = tableText(table, selections);
    if (before !== after && (!current || current === before)) character.traits[table.trait] = after;
  }
}
