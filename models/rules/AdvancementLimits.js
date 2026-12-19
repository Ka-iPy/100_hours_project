import { selectionId } from "../../utils/featureSelectability.js";
import { invalid } from "./ConditionEngine.js";

// A draft created by levelling a finished character still has the same
// original training. Keep only its validated inputs until it is complete.
export function completedBuild(previous) {
  if (previous?.creation?.status !== "ready") return previous?.creation?.lastComplete;
  return {
    classes: previous.classes.map(c => ({
      name: c.className, source: c.classSource, level: c.level, subclass: c.subclassName, subclassSource: c.subclassSource,
    })),
    levelOrder: previous.levelOrder,
    books: previous.creation.books,
    picks: previous.featureSelections,
  };
}

const asi = f => f.name === "Ability Score Improvement";
const indexOfClass = (base, cls) => base.classes.findIndex(c => c.name === cls.className && c.source === cls.classSource);
const newAsi = (base, cls) => {
  const old = base.classes[indexOfClass(base, cls)]?.level ?? 0;
  return cls.features.filter(f => asi(f) && f.source.level > old);
};

export function versatilitySwaps(base, cls) {
  if (!cls?.variants.some(v => ["Bardic Versatility","Sorcerous Versatility","Eldritch Versatility","Cantrip Versatility"].includes(v))) return 0;
  return newAsi(base, cls).length;
}

// An invocation learned twice for two different cantrips is two distinct
// choices. Reordering the dropdowns does not spend a replacement.
function identities(choice, picks) {
  const names = picks[choice.id] || [];
  if (!["Eldritch Invocations","Infusions Known"].includes(choice.featureName)) return names;
  const occurrences = new Map();
  return names.map(name => {
    const label = name === "Lessons of the First Ones" ? "Origin feat" :
      name === "Replicate Magic Item" ? "Replicable item" : name + " cantrip";
    const index = (occurrences.get(name) || 0) + 1;
    occurrences.set(name, index);
    const id = selectionId(choice.source, label + (index > 1 ? " (" + index + ")" : ""));
    return name + "|" + (picks[id]?.[0] || "");
  });
}

function removed(prior, selected) {
  const remaining = [...prior];
  for (const value of selected) {
    const index = remaining.indexOf(value);
    if (index !== -1) remaining.splice(index, 1);
  }
  return remaining;
}

function policy(char, base, choice) {
  const { source, featureName: group } = choice;
  const [parent, name] = source.sourceId.split("|");
  const total = char.getTotalLevel() - base.levelOrder.length;
  const fixed = { count: 0 };
  if (source.category === "feat") {
    if (parent === "Eldritch Adept") return group === "Eldritch Invocations" ? { count: total } : fixed;
    if (parent === "Fighting Initiate" || parent === "Metamagic Adept") {
      const count = char.classes.reduce((n, c) => n + newAsi(base, c).length, 0);
      return { count };
    }
    if (parent === "Martial Adept") return fixed;
    return;
  }
  if (!["class","subclass"].includes(source.category)) return;
  const cls = char.classes.find(c => c.className === name);
  if (!cls) return;
  const prior = base.classes[indexOfClass(base, cls)];
  if (!prior) return;
  const gain = cls.level - prior.level;
  const revised = cls.classSource === "XPHB";
  const variant = name => cls.variants.includes(name);
  const unlocks = levels => levels.filter(n => n > prior.level && n <= cls.level).length;
  const versatile = (feature, extra = 0, min = 1) => ({
    pool: name + " · " + feature,
    count: variant(feature) ? newAsi(base, cls).length : 0,
    limit: variant(feature) ? newAsi(base, cls).filter(f => f.source.level >= min).length : 0,
    extra, cls,
  });
  if (name.endsWith(" Sidekick")) return fixed;
  if (group === "Ability Score Improvement" || group.endsWith(" or feat")) return fixed;
  if (group === "Eldritch Invocations" || group === "Infusions Known" || group === "Magic Item Plans" || group === "Runes") return { count: gain };
  if (group === "Arcane Shots") return fixed;
  if (group === "Elemental Disciplines") return { count: unlocks([6, 11, 17]) };
  if (group === "Maneuvers") {
    const extra = unlocks([7, 10, 15]);
    return revised ? { count: extra } : versatile("Martial Versatility", extra);
  }
  if (group === "Fighting Style" || group === "Additional Fighting Style") {
    if (revised) return name === "Fighter" && group === "Fighting Style" ? { count: gain } : fixed;
    return versatile("Martial Versatility");
  }
  if (/^(Blessed|Druidic) Warrior Cantrip Selection$/.test(group)) return { count: gain };
  if (group === "Expertise") return name === "Bard" ? versatile("Bardic Versatility") : fixed;
  if (group === "Metamagic") return revised ? { count: gain } : versatile("Sorcerous Versatility");
  if (group === "Pact Boon") return versatile("Eldritch Versatility");
  if (group.startsWith("Mystic Arcanum ·")) return revised
    ? { count: gain, pool: "Mystic Arcanum" } : versatile("Eldritch Versatility", 0, 12);
}

export function checkReplacements(resolver, rows) {
  const { character: char, previous, preview } = resolver;
  const base = completedBuild(previous);
  if (!base?.picks) return;
  const pools = new Map();
  for (const choice of char.featureChoices) {
    const prior = base.picks[choice.id];
    if (!prior?.length) continue;
    const rule = policy(char, base, choice);
    if (!rule) continue;
    const { count, extra = 0, pool, cls, limit = count } = rule;
    let used = 0;
    if (pool && !pools.has(pool)) {
      const index = cls && indexOfClass(base, cls);
      const row = cls && rows.find(c => c.name === cls.className);
      // An optional versatility choice may be spent on a cantrip OR
      // another benefit at this ASI, never both.
      const cantrips = base.books?.[index]?.selectedCantrips;
      const spent = row && cantrips && versatilitySwaps(base, cls) && cls.classSource === "PHB"
        ? removed(cantrips.map(s => s.name), (row.selectedCantrips || []).map(s => s.name)).length : 0;
      pools.set(pool, spent);
    }
    const allowed = Math.max(0, Math.min(limit, count - (pools.get(pool) || 0))) + extra;
    choice.replacements = { allowed: Math.min(allowed, prior.length), prior };
    // Incomplete groups are stored only as pending inputs. Their limits
    // are checked when complete, even if a draft was saved in between.
    if (!char.featureSelections[choice.id]) continue;
    const old = identities(choice, base.picks);
    const selected = identities(choice, char.featureSelections);
    used = removed(old, selected).length;
    if (used > allowed) {
      const label = pool || choice.featureName;
      const reason = label + " allows " + allowed + " replacement" + (allowed === 1 ? "" : "s") +
        " at this advancement. Keep at least " + (prior.length - allowed) + " earlier choice(s).";
      if (!preview) invalid(reason);
      choice.warning = reason;
      char.ruleWarnings.push({ reason, manual: false });
    }
    if (pool) pools.set(pool, pools.get(pool) + Math.max(0, used - extra));
  }
}

// A high-level build must be attainable from the intermediate levels.
// Count new slots plus the replacements available since each unlock.
export function checkUnlocks(resolver, group, cls, source, replicas = []) {
  const { character: char } = resolver;
  const id = selectionId(source, group.name);
  const choice = char.featureChoices.find(c => c.id === id);
  if (!choice) return;
  const step = group.progression;
  const before = level => Array.isArray(step) ? step[level - 2] || 0 :
    Object.entries(step).filter(([n]) => Number(n) < level).at(-1)?.[1] || 0;
  const minimum = option => {
    if (option.min) return option.min;
    const requirements = option.entity?.prerequisite;
    return requirements?.length ? Math.min(...requirements.map(p => p.level?.level || p.level || 1)) : 1;
  };
  const levels = [...new Set([...group.options.map(minimum), ...replicas.map(r => r.min)])];
  const selected = char.featureSelections[id] || char.pendingFeatureSelections.find(c => c.id === id)?.selected || [];
  for (const level of levels) {
    if (!(level > 1)) continue;
    const gain = group.count - before(level);
    const swaps = group.name === "Elemental Disciplines" ? [6, 11, 17].filter(n => n >= level && n <= cls.level).length :
      group.name === "Arcane Shots" ? 0 : cls.level - level + 1;
    const count = gain + swaps;
    if (count >= group.count) continue;
    const names = group.options.filter(o => minimum(o) >= level).map(o => o.name);
    const used = selected.filter(n => names.includes(n)).length + replicas.filter(r => r.min >= level).length;
    (choice.limits ??= []).push({ level, count, used, names });
    if (used > count) {
      const reason = group.name + " · at most " + count + " choices unlocked at level " + level + " or later.";
      if (!resolver.preview) invalid(reason);
      choice.warning = reason;
      char.ruleWarnings.push({ reason, manual: false });
    }
  }
}
