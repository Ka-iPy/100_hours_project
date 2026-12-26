// Read-only catalog audit. Exercise the same preview controller used by steps 5 and 8.
// Run with --levels for every playable class/subclass level. The default checks
// level 1, subclass unlock and level 20, plus each origin, feat and campaign option.
import controller from "../controllers/characterController.js";
import loader from "../data/loader.js";
import { CharacterBuilder } from "../models/CharacterBuilder.js";
import { creationTables, setTableSelections, tableText } from "../models/rules/CreationTables.js";
import { revisedClass, subclassUnlock } from "../models/rules/Progression.js";
import { revisedPublication } from "../models/rules/Publications.js";
import { sidekickOptions } from "../models/rules/SidekickCatalog.js";
import { gearDisplay, gearPlan } from "../models/rules/StartingGear.js";

await loader.loadAll();
const counts = {};
const findings = new Map();
const storyTables = new Map();
const key = row => row.name + "|" + row.source;
const pick = ({ name, source }) => ({ name, source });
function report(issue, context) {
  if (!findings.has(issue)) findings.set(issue, new Set());
  findings.get(issue).add(context);
}
const base = revised => ({
  name: "Audit", ruleset: revised ? "2024" : "2014",
  race: revised ? "Dwarf" : "Human", raceSource: revised ? "XPHB" : "PHB",
  className: "Fighter", classSource: revised ? "XPHB" : "PHB", level: 1,
  background: "Soldier", backgroundSource: revised ? "XPHB" : "PHB",
});
async function preview(body) {
  let result;
  await controller.previewCharacter({ body, session: { user: { id: "audit" } } }, {
    status() { return this; },
    json(value) { result = value; },
  });
  return result;
}
async function check(kind, context, body) {
  counts[kind] = (counts[kind] || 0) + 1;
  const result = await preview(body);
  if (result.error) return report("Preview failed · " + result.error, context);
  for (const table of result.creationTables) storyTables.set(table.id, table);
  const pending = result.completion.pending;
  const total = pending.reduce((sum, row) => sum + row.count, 0);
  if (total !== result.completion.remaining || (total > 0) !== (result.completion.status === "draft"))
    report("Inconsistent completion", context);
  for (const group of result.choices) {
    const names = new Set();
    for (const option of group.availableOptions) {
      if (names.has(option.name)) report("Duplicate option · " + group.featureName + " · " + option.name, context);
      names.add(option.name);
    }
    if (names.size < group.count && !group.availableOptions.some(o => o.repeatable)) {
      // Scholar needs trained skills before it can offer Expertise.
      const skills = result.choices.find(g => g.featureName === "Skills" && g.source === body.className);
      if (skills && group.featureName === "Expertise") {
        // Fighter/Wizard can qualify for Scholar through History, but not
        // necessarily through the first two skills in the Fighter list.
        const selections = skills.availableOptions.map(o => o.name);
        if (group.source.includes("Scholar")) selections.sort((a, b) => Number(b === "history") - Number(a === "history"));
        selections.length = Math.min(skills.count, selections.length);
        const retry = await preview({ ...body, featureSelections: { [skills.id]: selections } });
        const next = retry.choices?.find(g => g.id === group.id);
        if (next && next.availableOptions.length >= next.count) {
          counts.resolvedAfterSkills = (counts.resolvedAfterSkills || 0) + 1;
          continue;
        }
      }
      report("Check dependencies · " + group.featureName, context);
    }
  }
  for (const row of result.classSpells)
    if (!row.ok) report("Invalid empty spell list · " + row.name, context);
  for (const [name, value] of Object.entries({ ...result.scores, hp: result.hp, ac: result.ac,
    speed: result.speed, passive: result.passive, initiative: result.initiative })) {
    if (!Number.isFinite(value)) report("Invalid " + name, context);
  }
  return result;
}

function gear(cls, backgrounds = []) {
  const plan = gearDisplay(loader, gearPlan(loader, cls, backgrounds));
  for (const group of plan.choices) for (const option of group.options) {
    const context = key({ name: group.owner, source: group.source }) + " " + group.groupIndex + option.key;
    for (const slot of option.slots) if (!slot.items.length) report("Empty gear pool · " + slot.name, context);
  }
}

for (const cls of loader.classes.filter(c => !c.isSidekick)) {
  gear(cls);
  const subclasses = loader.subclasses.filter(s => s.className === cls.name && s.classSource === cls.source);
  for (const sub of [null, ...subclasses]) {
    const min = sub ? subclassUnlock(cls) || 1 : 1;
    const levels = process.argv.includes("--levels") ? Array.from({ length: 21 - min }, (_, i) => i + min) :
      new Set([min, 20]);
    for (const level of levels) {
      const context = [key(cls), sub && key(sub), level].filter(Boolean).join(" ");
      const body = { ...base(revisedClass(cls.source)), className: cls.name, classSource: cls.source,
        subclass: sub?.name, subclassSource: sub?.source, level };
      const result = await check(sub ? "subclasses" : "classes", context, body);
      if (!result) continue;
      if (level === 20 && result.variantOptions.length) {
        const variants = result.variantOptions.map(o => o.name);
        const enabled = await check("variants", context, { ...body, variants });
        if (enabled && variants.some(v => !enabled.variants.includes(v))) report("Missing variant", context);
      }
      const needsSubclass = subclasses.length > 0 && !sub && level >= subclassUnlock(cls);
      if (needsSubclass !== result.completion.pending.some(row => row.step === 3))
        report("Subclass reminder mismatch", context);
    }
  }
}
const multiclass = loader.classes.filter(c => c.primaryAbility || c.multiclassing?.requirements);
for (const first of multiclass) for (const next of multiclass) {
  if (first === next || first.edition !== next.edition) continue;
  const context = key(first) + " then " + key(next);
  const stats = Object.fromEntries(["strength", "dexterity", "constitution", "intelligence", "wisdom",
    "charisma"].map(name => [name, 14]));
  const result = await check("multiclass", context, { ...base(revisedClass(first.source)), stats,
    className: first.name, classSource: first.source, level: 2,
    additionalClasses: [{ ...pick(next), level: 2 }], levelOrder: [first.name, next.name, first.name, next.name] });
  if (result && (result.classSpells.length !== 2 || result.warnings.some(w => !w.manual)))
    report("Check multiclass", context);
}
if (process.argv.includes("--levels")) {
  for (const creature of await sidekickOptions()) for (const cls of loader.classes.filter(c => c.isSidekick)) {
    if (!creature.canSpeak && cls.name !== "Warrior Sidekick") continue;
    const roles = cls.name === "Spellcaster Sidekick" ? ["Mage", "Healer", "Prodigy"] : [undefined];
    for (const role of roles) {
      const context = [key(creature), cls.name, role].filter(Boolean).join(" ");
      await check("sidekicks", context, { name: "Audit", sidekick: pick(creature), level: 1, role,
        className: cls.name, classSource: cls.source, ruleset: "2014" });
    }
  }
}
for (const revised of [false, true]) {
  const include = row => revised || !revisedPublication(row);
  const pc = base(revised);
  for (const race of loader.races.filter(r => include(r) && !r.traitTags?.includes("NPC Race"))) {
    await check("species", pc.ruleset + " " + key(race), { ...pc, race: race.name, raceSource: race.source });
  }
  for (const sub of loader.subraces.filter(include)) {
    const context = [pc.ruleset, sub.raceName, sub.raceSource, sub.name || "Standard", sub.source].join(" ");
    const result = await check("heritages", context, { ...pc, race: sub.raceName, raceSource: sub.raceSource,
      subrace: sub.name || "Standard", subraceSource: sub.source });
    if (result?.completion.pending.some(row => row.step === 2)) report("Unresolved heritage", context);
  }
  for (const bg of loader.backgrounds.filter(include)) {
    if (revised) gear(null, [bg]);
    await check("backgrounds", pc.ruleset + " " + key(bg), { ...pc, background: bg.name, backgroundSource: bg.source });
  }
  for (const option of loader.getCharCreationOptions())
    await check("options", pc.ruleset + " " + key(option), { ...pc, charCreationOptions: [pick(option)] });
}
for (const feat of loader.feats)
  await check("mixedFeats", key(feat), { ...base(false), ruleset: "5e", level: 1, feats: [pick(feat)] });

// Independent checks against the bundled descriptions. Counting generated
// choices alone cannot catch a required group the resolver never created.
const unarmored = new Map([
  ["Autognome|AAG", 13], ["Goblin|PSZ", 11], ["Lizardfolk|MPMM", 13], ["Lizardfolk|VGM", 13],
  ["Locathah|LR", 12], ["Loxodon|GGR", 13], ["Thri-kreen|AAG", 13], ["Tortle|MPMM", 17],
  ["Tortle|TTP", 17], ["Warforged|EFA", 11], ["Warforged|ERLW", 11],
]);
for (const [identity, expected] of unarmored) {
  const [race, raceSource] = identity.split("|");
  // Default 10s, before flexible ASIs. Loxodon has a fixed Constitution increase.
  const result = await preview({ ...base(false), ruleset: "5e", className: "Wizard", race, raceSource });
  if (result.ac !== expected) report("Unarmored AC", identity + " got " + result.ac + ", expected " + expected);
}
for (const raceSource of ["MPMM", "WBtW"]) {
  const result = await preview({ ...base(false), className: "Wizard", race: "Harengon", raceSource, level: 5 });
  if (result.initiative !== 3) report("Hare-Trigger", raceSource + " got " + result.initiative + ", expected 3");
}
// The "other" marker sometimes stands for a specific language in the
// description. Check those printings separately from genuine free choices.
for (const [race, raceSource, language = race] of [
  ["Aarakocra", "EEPC"], ["Aven", "PSA"], ["Aven", "PSD"], ["Gith", "MTF"], ["Grung", "OGA"],
  ["Kalashtar", "ERLW", "Quori"], ["Khenra", "PSA"], ["Kor", "PSZ", "Kor silent speech"],
  ["Leonin", "MOT"], ["Loxodon", "GGR"], ["Merfolk", "PSZ"], ["Minotaur", "GGR"], ["Minotaur", "MOT"],
  ["Minotaur (Amonkhet)", "PSA", "Minotaur"], ["Naga", "PSA"], ["Siren", "PSX"], ["Vampire", "PSZ"],
  ["Vedalken", "GGR"], ["Vedalken", "PSK"],
]) {
  const result = await preview({ ...base(false), race, raceSource });
  const missing = !result.languages.some(l => l.toLowerCase() === language.toLowerCase());
  const replacement = result.choices.some(g => g.source === race && g.featureName === "Replacement languages");
  if (missing || replacement) report("Named language", race + "|" + raceSource + " · " + language +
    (missing ? " missing" : "") + (replacement ? " · free replacement" : ""));
}
const groupsFor = (result, source) => result.choices.filter(c => c.source === source);
for (const [background, backgroundSource, label] of [
  ["Haunted One", "VRGR", "Languages"], ["Mulmaster Aristocrat", "ALElementalEvil", "Tools"],
  ["Vizier", "PSA", "Tools"], ["Vizier (Dissenter)", "PSA", "Tools"],
]) {
  const result = await preview({ ...base(false), background, backgroundSource });
  const count = groupsFor(result, background).filter(g => g.featureName.startsWith(label) ||
    (label === "Languages" && g.featureName === "Additional language"))
    .reduce((sum, group) => sum + group.count, 0);
  if (count !== 2) report("Training slots", background + " " + label + " got " + count + ", expected 2");
}
// Match every gaming set to its training, including the renamed XPHB deck.
for (const bg of loader.backgrounds) {
  const pc = base(revisedPublication(bg));
  const cls = loader.getClass(pc.className, pc.classSource);
  const plan = gearDisplay(loader, gearPlan(loader, cls, [bg]));
  for (const group of plan.choices) for (const option of group.options) for (const slot of option.slots) {
    if (!slot.matching) continue;
    const body = { ...pc, background: bg.name, backgroundSource: bg.source };
    const initial = await preview(body);
    const tools = groupsFor(initial, bg.name).find(c => c.featureName === "Tools");
    for (const item of slot.items) {
      const name = item.name === "Playing Cards" ? "playing card set" : item.name.toLowerCase();
      const picks = option.slots.map(s => key(s === slot ? item : s.items[0]));
      const result = await preview({ ...body, featureSelections: tools ? { [tools.id]: [name] } : {},
        equipmentChoices: [{ groupIndex: group.groupIndex, choiceKey: option.key, picks }] });
      if (result.error) report("Gaming set mismatch", key(bg) + " · " + item.name + " · " + result.error);
    }
  }
}
for (const level of [3, 10]) {
  const result = await preview({ ...base(false), className: "Barbarian", level, variants: ["Primal Knowledge"] });
  const skills = result.choices.filter(c => c.featureName === "Skills").reduce((n, c) => n + c.count, 0);
  if (skills !== (level === 3 ? 3 : 4)) report("Primal Knowledge", "Level " + level + " got " + skills + " skills");
}
// Squat Nimbleness accepts a Dwarf or any Small race. Include a Medium
// non-Dwarf to check that testing size does not unlock the feat for everyone.
for (const [race, subrace, expected] of [
  ["Halfling", "Lightfoot", true], ["Gnome", "Forest", true], ["Dwarf", "Hill", true], ["Human", null, false],
]) {
  const result = await preview({ ...base(false), level: 4, race, subrace, subraceSource: "PHB" });
  const group = result.choices.find(g => g.featureName === "Ability Score Improvement or feat");
  const offered = group?.availableOptions.some(o => o.name === "Squat Nimbleness");
  if (offered !== expected) report("Squat Nimbleness", race + " offered " + offered + ", expected " + expected);
}
for (const [lineage, name] of [["Drow", "Drow High Magic"], ["High Elf", "Fey Teleportation"],
  ["Wood Elf", "Wood Elf Magic"]]) {
  const classic = await preview({ ...base(false), level: 4, ruleset: "5e", feats: [{ name, source: "XGE" }],
    race: "Elf", subrace: lineage.split(" ")[0], subraceSource: "PHB" });
  const revised = await preview({ ...base(false), level: 4, ruleset: "5e", feats: [{ name, source: "XGE" }],
    race: "Elf", raceSource: "XPHB", featureSelections: { "race|Elf|XPHB||Spell list": [lineage] } });
  if (classic.error || revised.error || !revised.selections["race|Elf|XPHB||Spell list"]?.includes(lineage))
    report("Lineage setup failed", lineage);
  else if (!classic.warnings.length && revised.warnings.some(w => w.reason.startsWith(name + " · ")))
    report("Check mixed lineage eligibility", lineage + " · " + name);
}
// Spellbooks and skill origins are not fully exposed by the preview response.
// Inspect the in-memory build before the sheet chooses which book to display.
const builder = new CharacterBuilder(loader);
for (const sub of loader.subraces.filter(r => ["Tiefling", "Half-Orc", "Vampire", "Goblin", "Merfolk"].includes(r.raceName))) {
  const hero = builder.build({
    name: "Audit", ruleset: "2014", preview: true,
    race: sub.raceName, raceSource: sub.raceSource, subrace: sub.name || "Standard", subraceSource: sub.source,
    backgrounds: [{ name: "Acolyte", source: "PHB" }], classes: [{ name: "Fighter", source: "PHB", level: 5 }],
  });
  const replaced = name => sub.entries?.some(entry => entry.data?.overwrite === name);
  if (sub.raceName === "Tiefling" && hero.spellbooks.Tiefling) {
    if (replaced("Infernal Legacy")) report("Retained Infernal Legacy", key(sub));
    if (sub.name === "Variant; Infernal Legacy" && hero.spellbooks[sub.name])
      report("Duplicate Infernal Legacy", key(sub));
  }
  if (replaced("Menacing") && hero.proficiencies.skillSources.intimidation?.some(s => s.sourceName === sub.raceName))
    report("Retained Menacing", key(sub));
  if (sub.raceName === "Half-Orc" && replaced("Languages") && hero.proficiencies.languages.includes("orc"))
    report("Retained Orc language", key(sub));
  if (sub.name === "Ixalan" && sub.source === "PSX") {
    const climbs = hero.traitGrants.some(t => t.key === "climb" && t.value === 25);
    if (climbs !== (sub.raceName === "Goblin")) report("Ixalan climb speed", sub.raceName + " granted " + climbs);
  }
  if (sub.raceName === "Merfolk" && replaced("Languages")) {
    const slots = hero.featureChoices.filter(c => ["race", "subrace"].includes(c.source.category) &&
      /languages/i.test(c.featureName)).reduce((n, c) => n + c.count, 0);
    if (slots !== 1) report("Merfolk language choices", key(sub) + " got " + slots + ", expected 1");
  }
}
const hybrid = await preview({ ...base(false), race: "Simic Hybrid", raceSource: "GGR", level: 5 });
const enhancement = hybrid.choices.find(g => g.featureName === "Animal Enhancement");
if (enhancement) {
  const result = await preview({ ...base(false), race: "Simic Hybrid", raceSource: "GGR", level: 5,
    featureSelections: { [enhancement.id]: ["Nimble Climber"] } });
  if (!result.choices.some(g => g.availableOptions.some(o => o.name === "Carapace")))
    report("Animal Enhancement", "No Carapace at level 5");
  if (!result.traits.some(t => t.startsWith("climb "))) report("Animal Enhancement", "No climb speed");
} else report("Animal Enhancement", "No enhancement group");

// Include background tables that were held on the default campaign path.
for (const bg of loader.backgrounds) {
  for (const table of creationTables({ backgrounds: [{ sourceId: key(bg) }] }, loader)) storyTables.set(table.id, table);
}
const tableCounts = {};
let rolls = 0;
for (const table of storyTables.values()) {
  const kind = table.id.split("|")[0];
  tableCounts[kind] = (tableCounts[kind] || 0) + 1;
  for (let roll = table.offset + table.count; roll <= table.offset + table.count * table.sides; roll++) {
    rolls++;
    const context = table.id + " " + roll;
    if (table.outcomes.filter(o => o.low <= roll && roll <= o.high).length !== 1) {
      report("Ambiguous or missing table outcome", context);
      continue;
    }
    const draft = { traits: {}, tableSelections: {} };
    setTableSelections(draft, [table], { [table.id]: [roll] });
    const text = tableText(table, draft.tableSelections);
    if (!text || (table.trait && draft.traits[table.trait] !== text)) report("Missing story text", context);
  }
}
const { resolvedAfterSkills = 0, ...cases } = counts;
console.log("Preview counts", cases);
console.log({ cases: Object.values(cases).reduce((n, v) => n + v, 0), resolvedAfterSkills });
console.log("Story tables", { ...tableCounts, tables: storyTables.size, rolls });
for (const [issue, rows] of findings)
  console.log(issue, rows.size, [...rows].slice(0, process.argv.includes("--all") ? undefined : 3));
console.log("Dependency and prerequisite flags need manual follow-up. Empty drafts do not prove rule completeness.");
