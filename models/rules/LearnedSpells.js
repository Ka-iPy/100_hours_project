import { completedBuild, versatilitySwaps } from "./AdvancementLimits.js";
import { classList } from "./SpellCatalog.js";

const secretsAt = level => 2 * [10, 14, 18].filter(n => n <= level).length;
const restricted = {
  "Arcane Trickster": { code: ["E","I"], label: "Enchantment and Illusion" },
  "Eldritch Knight": { code: ["A","V"], label: "Abjuration and Evocation" },
};

export function classSelections(resolver, data, sub, level, mod) {
  if (level < 1) return 0;
  const count = resolver.getNumSelectable(data, sub, level, mod);
  // Legacy Magical Secrets are chosen independently. Reserve the places
  // even in drafts so making the choice does not invalidate a full list.
  return data.name === "Bard" && data.source === "PHB" ? count - secretsAt(level) : count;
}

function replacements(data, sub) {
  const source = sub?.casterProgression ? sub.source : data.source;
  const className = data.name;
  const revised = source === "XPHB";
  const sidekick = className === "Spellcaster Sidekick";
  return {
    spells: !!sub?.casterProgression || sidekick || ["Bard","Warlock","Sorcerer"].includes(className) ||
      className === "Ranger" && !revised,
    cantrips: sidekick || revised && className !== "Wizard" || className === "Artificer" && source === "TCE",
    sidekick,
  };
}

function retainedChoices(char, row, previous, policy, limits) {
  const base = completedBuild(previous);
  if (!base) return;
  const index = base.classes.findIndex(c => c.name === row.name && c.source === row.source);
  const prior = base.books[index];
  if (!prior) return;
  const gained = Math.max(0, row.level - base.classes[index].level);
  const add = (key, label, count) => {
    const names = prior[key].map(s => s.name);
    if (names.length > count) limits.push({ label, count, retained: names, field: key });
  };
  let cantripSwaps = policy.cantrips ? gained : 0;
  // The optional versatility features activate at the class's actual ASI
  // levels, including the additional Fighter and Rogue advancements.
  const cls = char.classes.find(c => c.className === row.name);
  if (!cantripSwaps) cantripSwaps = versatilitySwaps(base, cls);
  add("selectedCantrips", "Cantrip replacements", cantripSwaps);
  if (row.name === "Wizard" || policy.spells) add("selectedSpells", "Spell replacements", policy.spells ? gained : 0);
  if (policy.sidekick) {
    const retained = [...prior.selectedCantrips, ...prior.selectedSpells].map(s => s.name);
    if (retained.length > gained) limits.push({ label: "Combined replacements", count: gained, retained, field: "all" });
  }
}

export function usedSelections(limit, row, spellByName) {
  if (limit.retained) {
    const selected = limit.field === "all" ? [...row.selectedCantrips, ...row.selectedSpells] : row[limit.field];
    return limit.retained.filter(name => !selected.some(s => s.name === name)).length;
  }
  return row.selectedSpells.filter(pick => {
    const spell = spellByName.get(pick.name);
    return spell && (limit.tier ? spell.level >= limit.tier : limit.names.includes(spell.name));
  }).length;
}

// Known casters and prepared casters who change only on level-up cannot
// fill their whole repertoire with spells of a newly unlocked tier. A
// replacement is possible even on levels with no net new spells.
export function learningPlan(char, row, data, sub, context, resolver, previous) {
  if (!context) return { limits: [], errors: [] };
  const policy = replacements(data, sub);
  const limits = [];
  const capacity = level => classSelections(resolver, data, sub, level, 0);
  if (policy.spells) {
    for (let tier = 2; tier <= context.maxSpellLevel; tier++) {
      let at = 1;
      while (at < row.level && resolver.getMaxSpellLevel(context.casterProgression, at) < tier) at++;
      const count = capacity(row.level) - capacity(at - 1) + row.level - at + 1;
      if (count < capacity(row.level)) limits.push({ label: "Level " + tier + " or higher", tier, count });
    }
  }
  const schools = sub?.source === "PHB" && restricted[sub.name];
  if (schools) {
    const count = [3, 8, 14, 20].filter(n => row.level >= n).length;
    const names = context.spells.filter(s => !schools.code.includes(s.school)).map(s => s.name);
    limits.push({ label: "Outside " + schools.label, count, names });
  }
  if (row.name === "Bard" && row.source === "XPHB" && row.level >= 10) {
    const base = new Set(classList(resolver.loader, "Bard", row.source).map(s => s.name));
    for (const spell of char.expandedSpells || []) if (!spell.book) base.add(spell.name);
    const names = context.spells.filter(s => !base.has(s.name)).map(s => s.name);
    const count = capacity(row.level) - capacity(9) + row.level - 9;
    limits.push({ label: "Magical Secrets", count, names });
  }
  retainedChoices(char, row, previous, policy, limits);
  const byName = new Map(context.spells.map(s => [s.name, s]));
  const errors = [];
  for (const limit of limits) {
    limit.used = usedSelections(limit, row, byName);
    if (limit.used > limit.count) errors.push(row.name + " · " + limit.label + " · " + limit.used + " selected, maximum " + limit.count + ".");
  }
  return { limits, errors };
}
