import { invalid, situation } from "./ConditionEngine.js";
import { canWield, property } from "./Hands.js";
import { TracedFeature } from "../Character.js";
import { selectionId } from "../../utils/featureSelectability.js";

const label = "Weapon Mastery";
export const baseName = item => (item.baseItem || item.name).split("|")[0].toLowerCase();
export function trained(char, item) {
  const name = baseName(item);
  return char.proficiencies.weapons.some(value => {
    const proficiency = value.toLowerCase().replace(/^\{@item /, "").split("|")[0];
    return proficiency === item.weaponCategory || proficiency === name ||
      item.weaponCategory === "martial" && /finesse or light/i.test(value) && (property(item, "L") || property(item, "F"));
  });
}

const catalog = new WeakMap();
function weapons(loader) {
  if (!catalog.has(loader)) catalog.set(loader, loader.items.filter(item => item.source === "XPHB" &&
    canWield(item) && item.weapon && item.mastery?.length && ["simple", "martial"].includes(item.weaponCategory)));
  return catalog.get(loader);
}

function grants(char) {
  return [...char.features.filter(f => f.name === "Weapon Mastery" && f.source?.sourceId.endsWith("|XPHB")),
    ...char.feats.filter(f => f.source?.sourceId === "Weapon Master|XPHB")].filter(f => f.isActive());
}

function group(char, feature, loader, exclude) {
  const { source } = feature;
  const id = selectionId(source, label);
  const cls = source.category === "class" ? source.sourceId.split("|")[1] : null;
  const level = cls && char.getClassLevel(cls);
  const table = cls && loader.getClass(cls, "XPHB")?.classTableGroups?.find(t => t.colLabels.some(c => /Weapon Mastery/i.test(c)));
  const column = table && table.colLabels.findIndex(c => /Weapon Mastery/i.test(c));
  const count = cls ? Number(table?.rows?.[level - 1]?.[column] ?? 2) : 1;
  const options = weapons(loader).filter(i => !exclude.has(i.name) &&
    (cls === "Barbarian" ? i.type.split("|")[0] === "M" : cls === "Fighter" || trained(char, i)))
    .map(i => ({ name: i.name, source: i.source, description: i.mastery.map(m => m.split("|")[0]).join(", ") }));
  const known = char.featureSelections[id] || [];
  return { id, name: source.sourceName, known, count, options,
    changes: ["Fighter","Barbarian"].includes(cls) ? 1 : count, allowed: !!char.encounter.restChoices?.mastery?.includes(id) };
}

export function chooseMasteries(resolver) {
  const { character: char, loader } = resolver;
  const selected = new Set();
  for (const feature of grants(char)) {
    const g = group(char, feature, loader, selected);
    resolver.choose(feature.source, label, g.count, g.options, option => {
      selected.add(option.name);
      const child = new TracedFeature({ name: option.name, description: option.description, source: feature.source });
      child.selectedOption = { name: option.name, source: option.source };
      char.addFeature(child);
    }, feature);
  }
}

export function masteryOptions(char, loader) {
  if (!loader) return [];
  const features = grants(char);
  const selected = features.map(f => char.featureSelections[selectionId(f.source, label)] || []);
  return features.map((feature, i) => group(char, feature, loader, new Set(selected.filter((_, j) => i !== j).flat())));
}

export function masteryFor(char, item, loader) {
  if (!loader || !char.revised || situation(char).polymorphed) return;
  const name = baseName(item);
  if (!grants(char).some(f => char.featureSelections[selectionId(f.source, label)]?.some(n => n.toLowerCase() === name))) return;
  return weapons(loader).find(i => i.name.toLowerCase() === name)?.mastery[0].split("|")[0];
}

export function allowMasteryChanges(char) {
  const ids = grants(char).map(f => selectionId(f.source, label));
  if (ids.length) (char.encounter.restChoices ??= {}).mastery = ids;
}

export function changeMastery(char, loader, action) {
  const { id, choices } = action;
  const g = masteryOptions(char, loader).find(g => g.id === id);
  if (!g?.allowed || !Array.isArray(choices) || choices.length !== g.count || new Set(choices).size !== g.count ||
      choices.some(name => !g.options.some(o => o.name === name)) || g.known.filter(n => !choices.includes(n)).length > g.changes)
    invalid("Choose eligible replacements after a long rest.");
  char.featureSelections[id] = [...choices];
  const feature = grants(char).find(f => selectionId(f.source, label) === id);
  feature.selectedOption = [...choices];
  const replacements = choices.filter(n => !g.known.includes(n));
  for (const name of g.known.filter(n => !choices.includes(n))) {
    const old = char.features.find(f => f.source?.sourceId === feature.source.sourceId && f.name === name);
    const selected = replacements.shift();
    if (!old) continue;
    old.name = selected;
    old.description = g.options.find(o => o.name === selected).description;
    old.selectedOption = { name: selected, source: "XPHB" };
  }
  const rest = char.encounter.restChoices;
  rest.mastery = rest.mastery.filter(key => key !== id);
  char.pendingFeatureSelections = char.pendingFeatureSelections.filter(c => c.id !== id);
  if (char.creation) {
    const record = char.creation;
    record.pending = record.pending.filter(c => c.id !== id);
    record.remaining = record.pending.reduce((sum, c) => sum + c.count, 0);
    if (record.status === "draft" && !record.remaining) record.status = char.ruleWarnings.length ? "review" : "ready";
  }
}
