import { invalid } from "./ConditionEngine.js";

export const wizardFields = ["preparedSpells", "masteredSpells", "signatureSpells"];
export const signatureName = name => "Signature Spell · " + name;
export const spellPick = ({ name, source }) => ({ name, source });
export const matchesSpell = (entry, ref) => entry.name === ref?.name && (!ref.source || ref.source === entry.source);
export const written = entry => !entry.grant || entry.grant.bookOnly;
export const alwaysPrepared = entry => !written(entry) || entry.signature || entry.mastered === "XPHB";

export function wizardInputs(book) {
  return {
    preparedSpells: book.prepared.filter(s => !alwaysPrepared(s)).map(spellPick),
    masteredSpells: book.known.filter(s => s.mastered).map(spellPick),
    signatureSpells: book.known.filter(s => s.signature).map(spellPick),
  };
}

function actionSpell(raw) {
  return raw?.time?.some(t => t.unit === "action" && t.number === 1);
}

// Only the spells learned for free on gaining levels consume these limits.
// Extra spells added by grants and transcriptions are tracked separately.
export function learningLimits(level, resolver) {
  const max = resolver.getMaxSpellLevel("full", level);
  return Array.from({ length: max - 1 }, (_, i) => {
    const tier = i + 2;
    const before = (tier - 1) * 2;
    return { tier, count: resolver.getSpellbookSize({ name: "Wizard" }, level) -
      resolver.getSpellbookSize({ name: "Wizard" }, before) };
  });
}

export function wizardPlan(char, row, resolver, verify = false) {
  const book = char.spellbooks.Wizard;
  if (row.name !== "Wizard" || !book) return;
  const { loader } = resolver;
  const data = loader.getClass("Wizard", row.source);
  const revised = row.source === "XPHB";
  const max = resolver.getNumSpells(data, null, row.level, char.abilityScores.getModifier("intelligence"));
  const writtenSpells = book.known.filter(written);
  const limits = learningLimits(row.level, resolver);
  const errors = [];
  const resolve = (field, pool, count) => {
    const picks = row[field] ?? [];
    const resolved = picks.map(p => pool.find(s => matchesSpell(s, p))).filter(Boolean);
    if (picks.length > count || resolved.length !== picks.length || new Set(resolved).size !== picks.length)
      errors.push("Check the " + field.replace("Spells", "") + " spells in the Wizard spellbook.");
    return [...new Set(resolved)].slice(0, count);
  };
  for (const { tier, count } of limits) {
    const amount = writtenSpells.filter(s => !s.grant && !s.transcribed && !s.manual && s.level >= tier).length;
    if (amount > count) errors.push("Wizard level " + row.level + " grants at most " + count + " spells of level " + tier + " or higher.");
  }
  const mastery = char.getFeature("Spell Mastery") ? 2 : 0;
  const signature = char.getFeature("Signature Spells") ? 2 : 0;
  const candidates = writtenSpells.filter(s => [1,2].includes(s.level) && (!revised || actionSpell(loader.getSpell(s.name, s.source))));
  const mastered = resolve("masteredSpells", candidates, mastery);
  if (new Set(mastered.map(s => s.level)).size !== mastered.length)
    errors.push("Spell Mastery needs one level 1 spell and one level 2 spell.");
  const signatures = resolve("signatureSpells", writtenSpells.filter(s => s.level === 3), signature);
  const fixed = new Set([...signatures, ...(revised ? mastered : [])]);
  const eligible = writtenSpells.filter(s => !fixed.has(s));
  const prepared = row.preparedSpells == null ? eligible.slice(0, max) : resolve("preparedSpells", eligible, max);
  if (verify && errors.length) invalid(errors[0]);
  return {
    max, mastery, signature, limits, errors,
    prepared: prepared.map(spellPick), mastered: mastered.map(spellPick), signatures: signatures.map(spellPick),
    extra: writtenSpells.filter(s => s.grant || s.transcribed || s.manual).map(s => ({
      ...spellPick(s), level: s.level, time: loader.getSpell(s.name, s.source)?.time,
    })),
  };
}

export function setWizardSpells(char, plan) {
  if (!plan) return;
  const book = char.spellbooks.Wizard;
  const mastery = char.getFeature("Spell Mastery");
  const signatures = char.getFeature("Signature Spells");
  const prepared = [];
  for (const spell of book.known) {
    if (!written(spell)) {
      if (book.prepared.some(s => matchesSpell(spell, s))) prepared.push(spell);
      continue;
    }
    delete spell.mastered;
    delete spell.signature;
    if (plan.mastered.some(s => matchesSpell(spell, s))) spell.mastered = char.revised ? "XPHB" : "PHB";
    if (plan.signatures.some(s => matchesSpell(spell, s))) spell.signature = true;
    if (alwaysPrepared(spell) || plan.prepared.some(p => matchesSpell(spell, p))) prepared.push(spell);
  }
  if (mastery) mastery.selectedOption = plan.mastered.map(s => s.name);
  if (signatures) signatures.selectedOption = plan.signatures.map(s => s.name);
  book.prepared = prepared;
}
