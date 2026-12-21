import { syncTableTraits } from "./CreationTables.js";
import { completedBuild } from "./AdvancementLimits.js";
import { carrySlots, restoreSheetEdits } from "./SheetEdits.js";
import { hitPointLimit } from "./HitPoints.js";
import { wizardInputs } from "./WizardSpells.js";
import { pendingGear } from "./StartingGear.js";
import { subclassUnlock } from "./Progression.js";
import { invalid } from "./ConditionEngine.js";

const sourceBook = ref => ref?.sourceId?.split("|").at(-1);
const pick = ({ name, source }) => ({ name, source });
const known = rows => (rows || []).filter(s => !s.origin).map(pick);

// Keep only choices that cannot be recovered from the calculated sheet. Never
// serialize the request, credentials, arbitrary HTML, or the entire catalog.
export function creationRecord(char, inputs, classes, books, loader, previous) {
  const pending = [];
  if (!char.sidekick && !char.subrace && !char.getFeature("Doppelganger") && loader.subraces.some(sr => sr.raceName === char.race?.sourceName && sr.raceSource === sourceBook(char.race))) {
    pending.push({ label: char.race.sourceName + " subrace", count: 1, step: 2 });
  }
  for (const [i, c] of classes.entries()) {
    const data = loader.getClass(c.name, c.source);
    const wizard = books[i].wizard;
    if (wizard) {
      for (const [label, max, choices] of [["Prepared Wizard spells", wizard.max, wizard.prepared],
        ["Spell Mastery", wizard.mastery, wizard.mastered], ["Signature Spells", wizard.signature, wizard.signatures]]) {
        if (choices.length < max) pending.push({ label, count: max - choices.length, step: 7 });
      }
    }
    const at = subclassUnlock(data);
    if (at && c.level >= at && !c.subclass && loader.subclasses.some(s => s.className === c.name && s.classSource === c.source))
      pending.push({ label: c.name + " subclass", count: 1, step: 3 });
    for (const [key, limit, label] of [["selectedSpells", books[i].spells, "spells"],
      ["selectedCantrips", books[i].cantrips, "cantrips"]]) {
      const count = limit - c[key].length;
      if (count > 0) pending.push({ label: c.name + " " + label, count, step: 7 });
    }
  }
  const gear = char.gear;
  for (const slot of gear?.pending || []) {
    const label = slot.owner + " · " + slot.name;
    const prior = pending.find(c => c.step === 6 && c.label === label);
    if (prior) prior.count++;
    else pending.push({ label, count: 1, step: 6 });
  }
  for (const c of char.pendingFeatureSelections) pending.push({ id: c.id, label: c.featureName, count: c.count, step: 5 });
  const remaining = pending.reduce((n, c) => n + c.count, 0);
  const status = remaining ? "draft" : char.ruleWarnings.length || books.some(b => !b.ok) ? "review" : "ready";
  return {
    version: 1, pending, remaining,
    status, lastComplete: status === "ready" ? undefined : completedBuild(previous),
    ruleset: inputs.ruleset || "5e",
    abilityMode: char.sidekick ? "manual" : ["pointbuy", "array"].includes(inputs.abilityMode) ? inputs.abilityMode : "manual",
    role: ["Healer", "Prodigy"].includes(inputs.role) ? inputs.role : "Mage",
    feats: inputs.feats.map(pick),
    books: classes.map(c => ({ selectedCantrips: c.selectedCantrips.map(pick), selectedSpells: c.selectedSpells.map(pick),
      ...(c.name === "Wizard" && wizardInputs(char.spellbooks.Wizard)) })),
    equipmentChoices: gear?.choices || [], pendingGear: gear?.pending || [], startingGold: gear?.gold,
  };
}

// A partial group is saved as input only. No benefit applies until the
// player fills all of its slots and the complete combination is legal.
export function creatorSelections(char) {
  return { ...char.creation?.heldSelections,
    ...Object.fromEntries(char.pendingFeatureSelections.filter(c => c.selected?.length).map(c => [c.id, c.selected])),
    ...char.featureSelections };
}

export function creatorInput(char, loader) {
  const record = char.creation;
  const notes = [];
  if (!record) notes.push("This sheet predates saved creator choices. Check the reconstructed class order, spells and feats.");
  const rows = char.classes.map((c, i) => {
    const book = char.spellbooks[c.className];
    const data = loader.getClass(c.className, c.classSource);
    const picks = record?.books[i] || { selectedCantrips: known(book?.cantripsKnown), selectedSpells: known(book?.known) };
    function spells(list) {
      const out = [];
      for (const p of list) {
        const spell = loader.getSpell(p.name, p.source);
        if (!spell || p.source && spell.source !== p.source) {
          notes.push("Check a missing spell in " + c.className);
          continue;
        }
        out.push({ ...pick(spell), level: spell.level });
      }
      return out;
    }
    if (!data || data.source !== c.classSource) invalid("The class book is no longer available");
    return {
      name: c.className, source: c.classSource, level: c.level, variants: c.variants || [],
      subclass: c.subclassName || undefined, subclassSource: c.subclassSource || undefined,
      selectedSpells: spells(picks.selectedSpells), selectedCantrips: spells(picks.selectedCantrips),
      ...(c.className === "Wizard" && book && wizardInputs(book)),
    };
  });
  const [first, ...additionalClasses] = rows;
  const bg = char.backgrounds[0];
  if (!first || !char.race || !bg && !char.sidekick) invalid("This sheet is missing its original class, species or background");
  const stats = { ...char.abilityScores.scores };
  const abilityMode = record?.abilityMode || "manual";
  const allocated = Object.values(stats);
  const valid = abilityMode === "pointbuy" ? allocated.every(n => n >= 8 && n <= 15) &&
    allocated.reduce((n, v) => n + [0, 1, 2, 3, 4, 5, 7, 9][v - 8], 0) <= 27 :
    abilityMode !== "array" || allocated.sort((a, b) => b - a).join() === "15,14,13,12,10,8";
  if (!valid) notes.push("Edited base scores have been restored in Manual mode.");
  return {
    pendingGear: pendingGear(loader, record), revision: char.revision, notes, status: record?.status || "review",
    inputs: {
      ...first, className: first.name, classSource: first.source,
      name: char.name, alignment: char.alignment, ruleset: record?.ruleset || (char.revised ? "2024" : "5e"),
      race: char.race.sourceName, raceSource: sourceBook(char.race), subrace: char.subrace?.sourceName,
      subraceSource: sourceBook(char.subrace), background: bg?.sourceName, backgroundSource: sourceBook(bg),
      ...(char.sidekick && { sidekick: pick(char.sidekick) }),
      additionalClasses, levelOrder: char.levelOrder, role: record?.role || "Mage",
      piety: char.encounter.piety, campaign: char.encounter.campaigns?.[0] || "", renown: char.encounter.renown ?? null,
      stats, abilityMode: valid ? abilityMode : "manual", featureSelections: creatorSelections(char),
      tableSelections: char.tableSelections,
      saveDraft: record?.status === "draft",
      feats: record?.feats || [], equipmentChoices: record?.equipmentChoices || [],
      charCreationOptions: char.charCreationOptions.map(c => ({ name: c.sourceName, source: sourceBook(c) })),
    },
  };
}

// Rebuild grants from their inputs. Carry play state forward separately so an
// advancement cannot mint starting gear, clear spent resources or heal damage.
export function carryProgress(next, previous) {
  if (next.sidekick || previous.sidekick) {
    const prior = previous.sidekick;
    const now = next.sidekick;
    if (!prior || !now || prior.name !== now.name || prior.source !== now.source || prior.role !== now.role ||
        next.classes[0].className !== previous.classes[0].className || prior.rolls.some((v, i) => now.rolls[i] !== v))
      invalid("Keep the original sidekick and its previous hit point rolls.");
  }
  const before = previous.getTotalLevel();
  const after = next.getTotalLevel();
  if (after < before) invalid("Advancement cannot remove levels");
  const base = completedBuild(previous);
  if (base?.levelOrder.some((name, index) => next.levelOrder[index] !== name))
    invalid("Add new levels after the existing class progression");
  const identity = ["id", "revision", "player", "playerID", "experience", "portrait", "moniker",
    "theme", "customSections", "stickers", "inspiration", "currency", "equipment", "customProficiencies",
    "otherProficiencies", "exhaustion", "conditions", "tempHitPoints", "usedHitDice", "resources"];
  for (const key of identity) next[key] = previous[key];
  next.traits = { ...previous.traits };
  syncTableTraits(next, next.creationTables || [], previous.tableSelections, next.tableSelections);
  if (next.gear?.additions?.length) next.equipment = [...next.equipment, ...next.gear.additions];
  for (const key of Object.keys(previous).filter(k => k.startsWith("deathSave"))) next[key] = previous[key];
  next.encounter = { ...previous.encounter, restChoices: { ...previous.encounter.restChoices, ...next.encounter.restChoices },
    ancestralLegacy: next.encounter.ancestralLegacy, training: next.encounter.training,
    passiveBonus: next.encounter.passiveBonus, forms: next.encounter.forms ?? previous.encounter.forms, piety: next.encounter.piety, blockedOrigins: next.encounter.blockedOrigins || [], campaigns: next.encounter.campaigns, renown: next.encounter.renown };
  for (const f of previous.features) if (!f.source || f.category === "CUSTOM") next.features.push(f);
  if (previous.spellbooks.Custom) next.spellbooks.Custom = previous.spellbooks.Custom;
  restoreSheetEdits(next);
  carrySlots(next, previous);
  // Both limits must include the actual gear and active spells before
  // transferring wounds. Re-equipping an amulet after this step loses HP.
  next.refreshEquipmentModifiers();
  const wounds = Math.max(0, hitPointLimit(previous) - previous.currentHitPoints);
  next.currentHitPoints = previous.currentHitPoints > 0 ? Math.max(0, hitPointLimit(next) - wounds) : 0;
  next.advancements = [...(previous.advancements || []), {
    from: before, to: after, revision: previous.revision, order: [...next.levelOrder],
    changed: Object.keys({ ...previous.featureSelections, ...next.featureSelections }).filter(k =>
      JSON.stringify(previous.featureSelections[k]) !== JSON.stringify(next.featureSelections[k])),
  }].slice(-50);
}
