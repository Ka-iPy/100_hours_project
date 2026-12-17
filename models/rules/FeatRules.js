import { selectionId } from "../../utils/featureSelectability.js";
import { invalid } from "./ConditionEngine.js";
import { prerequisites } from "./PrerequisiteEngine.js";

const elements = ["acid", "cold", "fire", "lightning", "thunder"];
const family = f => f.name.split("; ")[0];

// Some books encode repeatability in the description, others expand a
// single feat into several catalog versions. A new source ID is not a new feat.
export function featLimit(char, feat) {
  const base = family(feat);
  const selected = char.feats.filter(f => f.active && family(f) === base);
  if (!selected.length) return "";
  if (base === "Elemental Adept") return selected.length < elements.length ? "" : "All damage types selected";
  if (base === "Magic Initiate" && feat.source === "XPHB" && feat.name !== base &&
      selected.every(f => f.name !== base && f.name !== feat.name)) return "";
  if (base === "Skilled" && feat.repeatable) return "";
  if (base === "Ability Score Improvement" && feat.repeatable) return "";
  return "Already selected";
}

export function featChoices(resolver, categories, level) {
  const char = resolver.character;
  const all = resolver.loader.getFeats();
  const list = [];
  for (const feat of all) {
    if (categories ? !categories.includes(feat.category) : !!feat.category) continue;
    // The creator exposes complete class-specific versions as separate
    // choices. Ability increases are already represented by allocations.
    if (["Ability Score Improvement", "Magic Initiate"].includes(feat.name) && feat.source === "XPHB") continue;
    if (feat.name === "Strike of the Giants" && feat._versions) continue;
    const duplicate = featLimit(char, feat);
    const test = prerequisites(char, feat.prerequisite, { ...resolver.context, level });
    if (duplicate || !test.ok && !test.manual) {
      char.lockedChoices.push({ name: feat.name, level, reason: duplicate || test.reason });
      continue;
    }
    list.push({ name: feat.name, feat, source: feat.source, description: resolver.builder.formatEntries(feat.entries) });
  }
  return list;
}

export function chooseElement(resolver, data, source) {
  if (data.name !== "Elemental Adept") return;
  const char = resolver.character;
  const seen = new Set(char.traitGrants.filter(t => t.key === "elementalAdept").map(t => t.value));
  resolver.choose(source, "Elemental Adept damage", 1, elements.filter(type => !seen.has(type)), value => {
    char.traitGrants.push({ key: "elementalAdept", value, source });
    const feat = char.feats.find(f => f.source === source);
    if (feat) feat.selectedOption = [value];
  });
}

// Normalize the original programmatic ASI input into the same slot choice
// used by the HTTP creator, before applying any of its benefits.
export function importAdvancements(resolver, classes) {
  const char = resolver.character;
  for (const row of classes) {
    if (row.asiSelections == null) continue;
    if (!Array.isArray(row.asiSelections)) invalid("Expected a list of advancement choices");
    const cls = char.classes.find(c => c.className === row.name);
    for (const choice of row.asiSelections) {
      const feature = cls?.features.find(f => ["Epic Boon","Ability Score Improvement"].includes(f.name) &&
        f.source.level === choice?.level);
      if (!feature) invalid("Choose an available advancement level");
      const id = selectionId(feature.source, feature.name + " or feat");
      if (Object.hasOwn(resolver.selections, id)) invalid("This level already has an advancement choice");
      const { increases = [], feats = [] } = choice;
      if (!Array.isArray(increases) || !Array.isArray(feats) || feats.length > 1 || !!increases.length === !!feats.length)
        invalid("Choose one feat or two points of ability increases");
      let name = feats[0];
      if (increases.length) {
        const scores = Object.keys(char.abilityScores.scores);
        const amounts = {};
        for (const entry of increases) {
          const key = scores.find(s => s === entry?.ability || s.slice(0, 3) === entry?.ability);
          const amount = entry?.amount ?? 2;
          if (!key || ![1,2].includes(amount)) invalid("Invalid ability increase");
          amounts[key] = (amounts[key] || 0) + amount;
        }
        name = scores.filter(key => amounts[key]).map(key => key.slice(0, 3).toUpperCase() + " +" + amounts[key]).join(", ");
      }
      resolver.selections[id] = [name];
      resolver.importedSlots.add(id);
    }
  }
}
