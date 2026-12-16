import { Spellbook } from "../Character.js";
import { SourceReference } from "../TracedModifier.js";

// A grant belongs to the feature that supplied it. Two sources of the same
// spell can use different abilities, level floors and independent allowances.
export function grantSpell(char, origin, spell, ability, grant = {}, bookName = origin.sourceName) {
  if (!spell?.name) return;
  const book = char.spellbooks[bookName] ??= new Spellbook();
  if (ability) book.spellcastingAbility = ability;
  const { name, level, source, school } = spell;
  const entry = { name, level, source, school, origin, grant, ability };
  if (!level) {
    if (!book.cantripsKnown.some(s => s.name === name)) book.cantripsKnown.push(entry);
  } else {
    const prior = book.known.find(s => s.name === name);
    if (prior) {
      // Some subclasses both prepare a spell and grant free casts of it.
      prior.grant = { ...prior.grant, ...grant, slots: !!(prior.grant?.slots || grant.slots) };
      const prepared = book.prepared.find(s => s.name === name);
      if (prepared) prepared.grant = prior.grant;
    } else book.addKnown(entry, origin);
    if (!grant.bookOnly) book.prepare(prior || entry);
  }
}

export function grantPools(char, register) {
  const seen = new Set();
  for (const book of Object.values(char.spellbooks)) {
    for (const entry of [...book.known, ...book.cantripsKnown]) {
      const { grant, origin } = entry;
      if (!grant?.pool || grant.pendingAbility || seen.has(grant.pool) || !origin) continue;
      seen.add(grant.pool);
      const maximum = grant.uses === "pb" ? char.calculateProficiencyBonus() :
        grant.usesAbility ? Math.max(1, char.abilityScores.getModifier(grant.usesAbility)) : grant.uses ?? 1;
      register(grant.pool, maximum, grant.recharge || "longRest",
        { source: SourceReference.fromJSON(origin), isActive: () => true }, 0, entry.name);
    }
  }
}

export function grantPayment(char, grant, spell, payments) {
  const { atWill, pool, ritual, castLevel } = grant;
  if (grant.resource && char.resources[grant.resource]?.currentUses >= grant.amount) {
    payments.push({ pool: grant.resource, amount: grant.amount, level: castLevel ?? spell.level, label: grant.amount + " " + grant.resource });
  }
  if (pool && !char.resources[pool]?.currentUses) return;
  if (grant.pactSlot) {
    const slots = char.spellbooks.Warlock?.slots;
    const level = slots && Object.keys(slots.slots).map(Number).find(n => n >= spell.level && slots.getAvailable(n));
    if (level) payments.push({ pool, book: "Warlock", level, label: pool + " + Pact slot " + level });
    return;
  }
  if (grant.requires && char.encounter.effects.some(e => e.key === grant.requires))
    payments.push({ label: grant.requires });
  if (pool || atWill) payments.push({
    pool, ritual, level: castLevel ?? spell.level,
    label: (pool || "At will") + (ritual ? " · ritual" : "") + (grant.restriction ? " · " + grant.restriction : "") +
      (castLevel && castLevel !== spell.level ? " · level " + castLevel : ""),
  });
}
