import { invalid } from "./ConditionEngine.js";
import { classSelections, learningPlan } from "./LearnedSpells.js";
import { wizardFields, wizardPlan } from "./WizardSpells.js";

export const revisedClass = source => source === "XPHB" || source === "EFA";

export function subclassUnlock(data) {
  const ref = data.classFeatures?.find(f => f.gainSubclassFeature)?.classFeature;
  return Number(ref?.split("|")[3]) || null;
}

// Order is stored independently of the per-class totals, so interleaved levels
// use the character level at which the class feature was actually gained.
export function advancementOrder(classes, requested) {
  if (!Array.isArray(classes) || classes.length > 20) invalid("Invalid class list");
  const counts = new Map();
  let total = 0;
  for (const c of classes) {
    const level = c?.level ?? 1;
    if (!c?.name || !Number.isInteger(level) || level < 1 || level > 20 || counts.has(c.name))
      invalid("Choose a different class for each row and assign at least one level");
    counts.set(c.name, level);
    total += level;
  }
  if (total > 20) invalid("Total character level cannot exceed 20");
  if (requested == null) return classes.flatMap(c => Array(c.level ?? 1).fill(c.name));
  if (!Array.isArray(requested) || requested.length !== total || requested[0] !== classes[0]?.name)
    invalid("Check the advancement order and first class");
  for (const name of requested) {
    if (!counts.get(name)) invalid("The level order must match the selected classes");
    counts.set(name, counts.get(name) - 1);
  }
  return [...requested];
}

export function classChoices(primary, additional, loader) {
  if (!Array.isArray(additional) || additional.length > 19) invalid("Invalid additional classes");
  const classes = [primary, ...additional].map(c => {
    if (!c || typeof c.name !== "string" || typeof c.source !== "string" || !Number.isInteger(c.level))
      invalid("Choose a class, book and level");
    const data = loader.classes.find(d => d.name === c.name && d.source === c.source);
    if (!data || revisedClass(data.source) !== revisedClass(primary.source))
      invalid("Choose classes from the same rules edition");
    if (additional.length && (data.isSidekick || !data.primaryAbility && !data.multiclassing?.requirements))
      invalid(data.name + " has no multiclass progression");
    const subSource = c.subclassSource || c.source;
    if (c.subclass && (c.level < subclassUnlock(data) || !loader.subclasses.some(sub =>
      sub.name === c.subclass && sub.source === subSource && sub.className === c.name && sub.classSource === c.source)))
      invalid("Choose an available subclass for " + c.name + " at this level");
    const picks = key => {
      const rows = c[key] ?? [];
      if (!Array.isArray(rows) || rows.length > 200 ||
          rows.some(row => !row || typeof row.name !== "string" || row.source != null && typeof row.source !== "string"))
        invalid("Invalid " + c.name + " spell selections");
      const core = revisedClass(c.source) ? "XPHB" : "PHB";
      return rows.map(({ name, source }) => ({ name, source: source || loader.getSpell(name, core)?.source }));
    };
    return {
      name: c.name, level: c.level, source: c.source, subclass: c.subclass || null,
      subclassSource: c.subclass ? subSource : null, role: c.role, variants: c.variants,
      selectedCantrips: picks("selectedCantrips"), selectedSpells: picks("selectedSpells"),
      ...(c.name === "Wizard" && Object.fromEntries(wizardFields.filter(k => c[k] != null).map(k => [k, picks(k)]))),
    };
  });
  advancementOrder(classes);
  return classes;
}

function requirements(data) {
  if (data.primaryAbility?.length) return data.primaryAbility.map(set =>
    Object.keys(set).map(key => [key, 13]));
  const req = data.multiclassing?.requirements;
  if (!req) return [];
  if (req.or) return req.or.flatMap(values => Object.entries(values).map(pair => [pair]));
  return [Object.entries(req)];
}

// Called before first taking a new class. Later improvements and equipment
// must not make an earlier level legal.
export function checkTransition(character, data, level, preview, strict) {
  const alternatives = requirements(data);
  if (alternatives.some(set => set.every(([key, min]) => character.abilityScores.getTotal(key) >= min))) return;
  const scores = alternatives.map(set => set.map(([key, min]) => key.toUpperCase() + " " + min).join(" and ")).join(" or ");
  const reason = "Level " + level + " · " + data.name + (scores ? " requires " + scores : " cannot multiclass");
  if (strict && !preview) invalid(reason);
  character.ruleWarnings.push({ reason, manual: false, level });
}

export function spellSelections(character, classes, resolver, verify, previous) {
  return classes.map(c => {
    const data = resolver.loader.getClass(c.name, c.source);
    const sub = c.subclass && resolver.loader.getSubclass(c.name, c.subclass, c.subclassSource, c.source);
    const ability = c.name === "Spellcaster Sidekick" ? resolver.sidekickRole(c.role).ability :
      resolver.getSpellcastingAbility(data, sub);
    const mod = character.abilityScores.getModifier(ability);
    const context = resolver.getSpellSelectionContext(c.name, c.source, c.level, c.subclass,
      c.subclassSource, mod, c.role, character.classes.find(cls => cls.className === c.name)?.variants);
    const cantrips = context?.numCantrips || 0;
    const book = character.spellbooks[c.name];
    const granted = [...book?.known || [], ...book?.cantripsKnown || []].filter(s => s.grant || s.arcanum);
    const fixed = new Set(granted.map(s => s.name));
    const spells = context?.maxSpellLevel ? Math.max(0, classSelections(resolver, data, sub, c.level, mod)) : 0;
    const added = [];
    if (context) {
      for (const extra of character.expandedSpells || []) {
        if (extra.book && extra.book !== c.name || extra.level > context.maxSpellLevel || fixed.has(extra.name)) continue;
        const pool = extra.level ? context.spells : context.cantrips;
        if (pool.some(s => s.name === extra.name)) continue;
        const spell = resolver.loader.getSpell(extra.name, extra.source);
        if (spell) {
          const option = resolver._formatSpell(spell);
          pool.push(option);
          added.push(option);
        }
      }
    }
    const valid = (picks, options, max) => picks.length <= max &&
      new Set(picks.map(p => p.name)).size === picks.length &&
      picks.every(p => !fixed.has(p.name) && options?.some(s => s.name === p.name && (!p.source || p.source === s.source)));
    const wizard = wizardPlan(character, c, resolver, verify);
    const { limits, errors } = learningPlan(character, c, data, sub, context, resolver, previous);
    if (verify && errors.length) invalid(errors[0]);
    const ok = !errors.length && !wizard?.errors.length && valid(c.selectedCantrips, context?.cantrips, cantrips) && valid(c.selectedSpells, context?.spells, spells);
    if (!ok && verify) invalid("Review " + c.name + " spell selections for this class and level.");
    return { name: c.name, cantrips, spells, ability, mod, ok, added, wizard, limits, errors,
      granted: granted.map(s => ({ name: s.name, source: s.source, level: s.level, origin: s.origin?.sourceName })) };
  });
}
