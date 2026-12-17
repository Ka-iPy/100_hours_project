// Read-only probes. Counts describe data shapes and pipeline outputs, not rules accuracy.
import loader from "../data/loader.js";
import { CharacterBuilder } from "../models/CharacterBuilder.js";
import { Character } from "../models/Character.js";
import { Cerberus } from "../models/Cerberus.js";
import { featureGroups } from "../utils/featureSelectability.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);

function hasOptions(node, counted = false) {
  if (Array.isArray(node)) return node.some(child => hasOptions(child, counted));
  if (!node || typeof node !== "object") return false;
  return (node.type === "options" && (!counted || node.count > 0)) ||
    Object.values(node).some(child => hasOptions(child, counted));
}

function inspect(features) {
  const rows = features.map((feature) => {
    const text = builder.formatEntries(feature.entries);
    const extracted = featureGroups(feature, loader).flatMap(g => g.options);
    const detected = extracted.length > 0;
    return {
      structured: hasOptions(feature.entries),
      counted: hasOptions(feature.entries, true),
      detected,
      named: !!extracted?.length && extracted.some((o) => o.name),
      opaque: text.includes("[object Object]"),
    };
  });
  return {
    records: rows.length,
    structured: rows.filter((r) => r.structured).length,
    uncountedOnly: rows.filter(r => r.structured && !r.counted).length,
    countedMissed: rows.filter(r => r.counted && !r.detected).length,
    detected: rows.filter((r) => r.detected).length,
    detectedWithoutNamedOptions: rows.filter((r) => r.detected && !r.named).length,
    opaqueText: rows.filter((r) => r.opaque).length,
  };
}

console.table({
  classFeatures: inspect(loader.classFeatures),
  subclassFeatures: inspect(loader.subclassFeatures),
});

const selections = [
  ["Fighter", 3, "Battle Master"],
  ["Rogue", 1],
  ["Warlock", 2],
  ["Druid", 2],
  ["Barbarian", 1],
];
for (const [name, level, subclass] of selections) {
  const hero = builder.build({
    race: "Goliath", raceSource: "XPHB",
    classes: [{ name, source: "PHB", level, subclass, subclassSource: "PHB" }],
    backgrounds: [{ name: "Acolyte", source: "XPHB" }],
    abilityScores: { dexterity: 14, constitution: 16 },
  });
  const saved = Character.fromJSON(JSON.parse(JSON.stringify(hero)));
  const choices = hero.cerberusReport.aggregatedSelectableChoices;
  const pending = saved.getPendingSelections();
  const counts = new Map();
  for (const choice of choices) counts.set(choice.id, (counts.get(choice.id) || 0) + 1);
  console.log(name, {
    reported: [...new Set(choices.map((c) => [c.name, c.count, c.options.length].join(" / ")))],
    repeatedIds: [...counts].filter(([, count]) => count > 1),
    pending: pending.map((p) => [p.featureName, p.availableOptions?.length ?? 0]),
    categories: saved.classes[0].features.map((f) => [f.name, f.category]),
    armorClass: saved.calculateArmorClass(),
    grantedFeats: saved.feats.map((f) => f.name),
  });
}

console.log("Structured inputs", {
  fighterSkills: loader.getClass("Fighter").startingProficiencies.skills[0].choose.count,
  invocationsAtLevel2: loader.getClass("Warlock").optionalfeatureProgression
    .find((p) => p.name === "Eldritch Invocations").progression[1],
  acolyteFeats: loader.getBackground("Acolyte", "XPHB").feats,
  subclassFeaturesClassifiedAsSubclass: loader.subclassFeatures
    .filter((f) => Cerberus.determineEntityType(f) === "Subclass").length,
});

const dwarf = builder.build({
  race: "Dwarf", subrace: "Hill", classes: [{ name: "Fighter", level: 1 }],
  feats: [{ name: "Alert", source: "PHB" }],
  abilityScores: { dexterity: 14, constitution: 14 },
});
console.log("PHB Hill Dwarf Fighter 1 with Alert", {
  constitution: dwarf.abilityScores.getTotal("constitution"),
  hp: dwarf.maxHitPoints,
  initiative: dwarf.calculateInitiative(),
  initiativeSources: dwarf.initiative.getAllSources(),
  resistancesInRace: loader.getRace("Dwarf").resist,
  resistancesInSave: dwarf.toJSON().traitGrants,
});

if (process.argv.includes("--sweep")) {
  const cases = [
    ...loader.races.map(r => ({ race: r.name, raceSource: r.source })),
    ...loader.backgrounds.map(bg => ({ backgrounds: [bg] })),
    ...loader.feats.map(feat => ({ feats: [feat] })),
    ...[...loader.classes, ...loader.subclasses].map(c => ({
      classes: [{ name: c.className || c.name, source: c.classSource || c.source, level: 20,
        subclass: c.className ? c.name : null, subclassSource: c.source }],
    })),
  ];
  const insufficient = new Set();
  for (const row of cases) {
    const input = { race: "Human", backgrounds: [{ name: "Soldier", source: "PHB" }], classes: [{ name: "Fighter", level: 1 }], preview: true, ...row };
    let hero = builder.build(input);
    // A second pass makes dependent choices like Expertise available.
    for (let pass = 0; pass < 2; pass++) {
      input.featureSelections = Object.fromEntries(hero.featureChoices.map(c =>
        [c.id, c.availableOptions.slice(0, c.count).map(o => o.name)]));
      hero = builder.build(input);
    }
    for (const choice of hero.featureChoices) {
      if (choice.availableOptions.length < choice.count) insufficient.add(choice.id);
    }
    if (hero.features.some(f => f.description.includes("[object Object]"))) {
      throw new Error("Unreadable feature in " + hero.getPrimaryClass().className);
    }
  }
  if (insufficient.size) throw new Error("Too few eligible choices in sample builds · " + [...insufficient].join(", "));
  console.log(cases.length, "preview builds have enough choices after dependent grants.");
}
