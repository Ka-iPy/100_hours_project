// Read-only diagnostics. Run in a fresh Node process, separately from the server.
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";

import { getCollection, getSpellbook } from "../controllers/apiController.js";
import loader from "../data/loader.js";
import { Character } from "../models/Character.js";
import { CharacterBuilder } from "../models/CharacterBuilder.js";
import SpellListResolver from "../models/SpellListResolver.js";

// Instrument the application implementation directly.
const inspectLinks = loader._inspectLinks.bind(loader);
let linkMs;
loader._inspectLinks = () => {
  const start = performance.now();
  inspectLinks();
  linkMs = performance.now() - start;
};

const start = performance.now();
await loader.loadAll();
const loadMs = performance.now() - start;
const resolver = new SpellListResolver(loader);
const digest = createHash("sha256");
let links = 0;
for (const collection of Object.values(loader._PAGE_TO_COLLECTION)) {
  for (const entity of loader[collection]) {
    for (const [tag, targets] of Object.entries(loader.getEntityLinks(entity) || {})) {
      digest.update(tag + JSON.stringify(targets));
      links += targets.length;
    }
  }
}

const samples = [];
for (let i = 0; i < 30; i++) {
  const before = performance.now();
  const context = resolver.getSpellSelectionContext("Wizard", "PHB", 20);
  samples.push(performance.now() - before);
  digest.update(JSON.stringify(context));
}
samples.sort((a, b) => a - b);
console.log({
  loadMs: Math.round(loadMs),
  linkMs: Math.round(linkMs),
  wizardContextMs: Number(samples[Math.floor(samples.length / 2)].toFixed(2)),
  links,
  digest: digest.digest("hex"),
});

function featuresFor(subclass, name) {
  return loader.getSubclassFeaturesUpToLevel(
    subclass.className, subclass.classSource, name, subclass.source, 20,
  );
}

const declared = loader.getSubclasses().filter((s) => s.subclassFeatures?.length);
const missing = declared.filter((s) => !featuresFor(s, s.name).length);
const subraceMismatches = loader.getSubraces().filter((s) =>
  s.name && loader.getSubrace(s.name, s.source, s.raceName, s.raceSource) !== s,
);
console.log({
  subclassesWithFeatureLists: declared.length,
  emptyByDisplayName: missing.length,
  recoveredByShortName: missing.filter((s) => s.shortName && featuresFor(s, s.shortName).length).length,
  subraceMismatches: subraceMismatches.map((s) => [s.name, s.source]),
  unmatchedSpellNames: loader.filteredSpells.filter((s) => !loader.getSpell(s.name)).length,
});

const builder = new CharacterBuilder(loader);
const fighter = builder.build({
  race: "Elf",
  classes: [{ name: "Fighter", level: 5, subclass: "Champion", subclassSource: "PHB" }],
  backgrounds: [{ name: "Soldier" }],
  abilityScores: { dexterity: 14, constitution: 16 },
});
const saved = Character.fromJSON(JSON.parse(JSON.stringify(fighter)));
console.log("PHB Elf Fighter 5, Champion, Soldier", {
  dexterity: saved.abilityScores.getTotal("dexterity"),
  hp: saved.maxHitPoints,
  hitDice: saved.hitDice,
  savingThrows: saved.proficiencies.savingThrows,
  equipmentCount: saved.equipment.length,
  classReports: fighter.cerberusReport.classReports.length,
  secondWindCopies: saved.getAllFeatures().filter((f) => f.name === "Second Wind").length,
});
if (saved.hasPendingSelections()) {
  const selection = saved.getPendingSelections()[0];
  saved.completeFeatureSelection(selection.id, { description: "Example" });
  try {
    JSON.stringify(saved);
    console.log("Completed selection serialized");
  } catch (error) {
    console.log("Completed selection failed to serialize", error.message);
  }
}

const wizard = builder.build({
  race: "Tiefling",
  classes: [{ name: "Wizard", level: 1 }],
  abilityScores: { intelligence: 16 },
  selectedSpells: [{ name: "Shield", source: "PHB" }],
});
console.log("PHB Tiefling Wizard 1", {
  dc: wizard.spellbooks.Wizard?.spellSaveDC,
  prepared: wizard.spellbooks.Wizard?.prepared.map((s) => s.name),
});

getCollection(
  { params: { collection: "subclasses" }, query: { className: "Fighter", q: "war" } },
  { json: (rows) => console.log("Non-Fighter results", rows.filter((s) => s.className !== "Fighter").length) },
);
getSpellbook({ query: { source: "XPHB" } }, {
  json: (result) => console.log("XPHB spell counts", {
    catalog: loader.getSpells().filter((s) => s.source === "XPHB").length,
    spellbook: result.spells.length,
  }),
});

if (process.argv.includes("--sweep")) {
  let attempts = 0;
  const errors = [];
  const emptyLists = new Set();
  for (const entry of [...loader.getClasses(), ...loader.getSubclasses()]) {
    const parent = entry.className || entry.name;
    const source = entry.classSource || entry.source;
    const subclass = entry.className ? entry.name : null;
    for (let level = 1; level <= 20; level++) {
      attempts++;
      try {
        const ctx = resolver.getSpellSelectionContext(parent, source, level, subclass, entry.source);
        if (ctx?.numSelectable > 0 && !ctx.spells.length && ctx.maxSpellLevel > 0) {
          emptyLists.add([parent, source, subclass, entry.source].join("|"));
        }
      } catch (error) {
        errors.push([parent, source, subclass, entry.source, level, error.message]);
      }
    }
  }
  console.log({ attempts, errors, emptyLists: [...emptyLists] });
}
