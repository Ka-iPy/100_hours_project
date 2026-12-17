import { TracedFeature } from "../Character.js";
import { featureGroups, selectionId } from "../../utils/featureSelectability.js";
import { planOptions } from "./ArtificerPlans.js";
import { checkUnlocks } from "./AdvancementLimits.js";
import { featureCost } from "./FeatureActions.js";
import { invalid } from "./ConditionEngine.js";

const cantripChoices = new Set(["Agonizing Blast", "Eldritch Spear", "Repelling Blast"]);
const lessons = "Lessons of the First Ones";
const exclusive = new Set(["Fighting Style", "Maneuvers", "Metamagic", "Eldritch Invocations"]);
const extensions = {
  Maneuvers: ["Maneuver Options", "MV:B"],
  Metamagic: ["Metamagic Options", "MM"],
};

function optionsFor(resolver, group, feature, cls) {
  const { loader, character: char } = resolver;
  const kind = group.name === "Additional Fighting Style" ? "Fighting Style" : group.name;
  const options = [...group.options];
  const extension = extensions[kind];
  if (extension && cls?.variants.includes(extension[0])) {
    for (const entity of loader.getOptionalFeatures(extension[1])) {
      if (entity.source === "TCE" && !options.some(o => o.name === entity.name)) {
        options.push({ name: entity.name, source: entity.source, entity, description: resolver.builder.formatEntries(entity.entries) });
      }
    }
  }
  if (kind === "Infusions Known") {
    // Item prerequisites apply when imbuing equipment. Learning the
    // infusion itself only requires the indicated Artificer level.
    return options.map(o => {
      const prerequisite = o.entity.prerequisite?.map(({ item, ...rest }) => rest);
      return { ...o, entity: { ...o.entity, prerequisite }, repeatable: o.name === "Replicate Magic Item", group: kind };
    });
  }
  if (!exclusive.has(kind)) return options;
  const taken = new Set(char.features.filter(f => f.isActive() &&
    (f.selectedOption?.group === kind || kind === "Fighting Style" && f.featCategory?.startsWith("FS"))).map(f => f.name));
  const adept = feature.name === "Eldritch Adept";
  return options.filter(o => !taken.has(o.name) &&
      (!adept || !o.entity.prerequisite?.length || char.getClassLevel("Warlock") &&
        (!feature.source.characterLevel || char.levelOrder.slice(0, feature.source.characterLevel).includes("Warlock"))))
    .map(o => ({ ...o, group: kind, repeatable: kind === "Eldritch Invocations" && o.source === "XPHB" &&
      (o.name === lessons || cantripChoices.has(o.name)) }));
}

function numberLabel(label, number) {
  return label + (number > 1 ? " (" + number + ")" : "");
}

// A selected option keeps the granting class or feat as its source. Its
// catalog identity is separate, since it can belong to a different book.
export function applyGroup(resolver, group, feature, cls) {
  const { character: char, loader } = resolver;
  const { source } = feature;
  const options = optionsFor(resolver, group, feature, cls);
  let casting;
  if (feature.name === "Eldritch Adept") {
    casting = { choose: ["int", "wis", "cha"] };
    resolver.choose(source, "Spellcasting Ability", 1, casting.choose, value => { casting = value; });
  }
  const replicas = [];
  const grant = option => {
    const child = new TracedFeature({ name: option.name, description: option.description, source });
    const cost = featureCost(option.entity.consumes);
    if (cost) child.addEffect({ type: "consume", ...cost });
    child.selectedOption = { name: option.name, source: option.source, group: option.group };
    char.addFeature(child);
    resolver.selectedBenefit(group.name, option, source, casting);
    for (const value of option.entity.resist || []) {
      if (typeof value === "string") char.traitGrants.push({ key: "resist", value, source });
    }
    if (option.entity.optionalfeatureProgression) {
      for (const nested of featureGroups(option.entity, loader, char.getTotalLevel())) {
        applyGroup(resolver, nested, child, cls);
      }
    }
    if (option.repeatable && option.group === "Infusions Known") {
      replicas.push(child.selectedOption);
      const plans = planOptions(loader, false, cls.level)
        .filter(plan => !replicas.some(p => p.plan === plan.name));
      resolver.choose(source, numberLabel("Replicable item", replicas.length), 1, plans, plan => {
        Object.assign(child.selectedOption, { plan: plan.name, planSource: plan.source, min: plan.min });
      });
    } else if (option.repeatable) {
      const pending = resolver.invocations ??= [];
      pending.push(child);
    }
  };
  // At level 3 the initial discipline is fixed. From level 6 onward the
  // monk can replace it when learning another discipline.
  if (group.name === "Elemental Disciplines" && cls?.level < 6) {
    const fixed = options.find(o => o.name === "Elemental Attunement");
    if (fixed) {
      grant(fixed);
      return resolver.choose(source, group.name, group.count - 1, options.filter(o => o !== fixed), grant, feature);
    }
  }
  resolver.choose(source, group.name, group.count, options, grant, feature.selectedOption?.name ? undefined : feature);
  if (cls && group.progression) checkUnlocks(resolver, group, cls, source, replicas);
}

function eligibleCantrips(resolver) {
  const { loader, character: char, context } = resolver;
  const options = new Map();
  for (const entry of [...context.spells.filter(s => s.className === "Warlock"),
    ...(char.spellbooks.Warlock?.cantripsKnown || []), ...(char.spellbooks["Pact of the Tome"]?.cantripsKnown || [])]) {
    const spell = loader.getSpell(entry.name, entry.source);
    if (spell?.level === 0 && spell.damageInflict?.length) options.set(spell.name, spell);
  }
  return [...options.values()];
}

// Resolve these after the complete group. Pact of the Tome can supply an
// eligible cantrip later in the same selection, in either order.
export function finishInvocations(resolver) {
  if (!resolver.invocations?.length) return;
  const used = new Map();
  const cantrips = eligibleCantrips(resolver);
  for (const feature of resolver.invocations) {
    const { name, source, selectedOption } = feature;
    const prior = used.get(name) || [];
    const number = prior.length + 1;
    prior.push(selectedOption);
    used.set(name, prior);
    if (name === lessons) {
      const feats = resolver.featOptions(["O"], source.characterLevel || source.level)
        .filter(o => !prior.some(p => p.feat === o.name.split("; ")[0]));
      resolver.choose(source, numberLabel("Origin feat", number), 1, feats, option => {
        selectedOption.feat = option.name.split("; ")[0];
        resolver.addFeat(option.feat, source);
      });
      continue;
    }
    const eligible = cantrips.filter(s => {
      if (name === "Repelling Blast" && !s.spellAttack?.length) return false;
      if (name === "Eldritch Spear" && !(s.range?.distance?.type === "feet" && s.range.distance.amount >= 10)) return false;
      return !prior.some(p => p.cantrip === s.name);
    });
    if (!eligible.length) {
      const reason = name + " needs a different eligible Warlock cantrip.";
      if (!resolver.preview) invalid(reason);
      resolver.character.ruleWarnings.push({ reason, manual: false });
    }
    const label = numberLabel(name + " cantrip", number);
    const grant = spell => {
      selectedOption.cantrip = spell.name;
      selectedOption.cantripSource = spell.source;
    };
    const id = selectionId(source, label);
    if (eligible.length === 1 && !Object.hasOwn(resolver.selections, id)) resolver.selections[id] = [eligible[0].name];
    resolver.choose(source, label, 1, eligible, grant);
  }
}
