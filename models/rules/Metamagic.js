import { inCombat } from "./Budget.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";
import { featureActions, metamagicCost } from "./FeatureActions.js";
import { spend } from "./ResourceEngine.js";

const elements = ["acid", "cold", "fire", "lightning", "poison", "thunder"];
const exceptions = ["Seeking Spell", "Empowered Spell"];
const capstone = "Arcane Apotheosis";

export function metamagicTraining(char) {
  if (!char.resources["Sorcery Points"] && !char.resources["Sorcery Points (Metamagic Adept)"]) return;
  const learned = featureActions(char).filter(a => a.metamagic);
  if (!learned.length) return;
  const s = situation(char);
  const innate = s.active("Innate Sorcery");
  const free = !!(innate && char.resources[capstone]?.currentUses &&
    (!inCombat(char) || s.board.phase === "acting" && s.board.active === "self"));
  return {
    learned: learned.map(a => ({ name: a.name, source: char.features[a.index].selectedOption?.source,
      cost: a.min, origin: a.origin })),
    board: !!s.board, points: char.resources["Sorcery Points"]?.currentUses || 0,
    adept: learned[0].restricted, limit: innate && s.feature("Sorcery Incarnate") ? 2 : 1,
    maximum: Math.max(1, char.abilityScores.getModifier("charisma")), free,
  };
}

function canTwin(spell, rules, slot, revised) {
  if (revised) return slot < 9 && spell.miscTags?.includes("SCT");
  if (spell.range?.type !== "point" || spell.range.distance.type === "self" || rules?.area ||
      spell.miscTags?.includes("OBJ") || ["Ice Knife","Hex","Hunter's Mark","Warding Bond"].includes(spell.name)) return false;
  if (rules) return rules.count === 1 && ["benefit","attack","control","heal","restore","save","shape"].includes(rules.kind);
  return spell.areaTags?.length === 1 && spell.areaTags[0] === "ST" &&
    !(spell.miscTags?.includes("SCT") && slot > spell.level);
}

// The edition of the learned option governs its price and behavior, even
// for a spell acquired through a different class, feat or item.
export function metamagicOptions(training, spell, payment, profile, rules, forceSelf) {
  if (!training) return;
  const range = spell.range?.distance;
  const slot = payment.level ?? spell.level;
  const time = spell.time?.[0];
  const types = (spell.damageInflict || []).filter(t => elements.includes(t));
  const saves = training.board && spell.savingThrow?.length && ["save","blast","control","shape","attack","zone"].includes(rules?.kind);
  const options = [];
  for (const { name, source, cost, origin } of training.learned) {
    const revised = source === "XPHB";
    const row = { name, source, origin, cost };
    switch (name) {
      case "Twinned Spell":
        if (forceSelf || !revised && (!training.board || !rules) || !canTwin(spell, rules, slot, revised)) continue;
        if (!revised) row.cost = Math.max(1, slot);
        row.extraLevel = revised;
        break;
      case "Distant Spell":
        if (forceSelf || spell.range?.type !== "point") continue;
        if (range?.type === "touch") row.range = 30;
        else if (["feet","miles"].includes(range?.type) && (range.type === "miles" || range.amount >= 5))
          row.range = (rules?.range ?? range.amount * (range.type === "miles" ? 5280 : 1)) * 2;
        else continue;
        break;
      case "Extended Spell":
        if (!(profile.remaining >= 10 && profile.remaining < 14400)) continue;
        row.rounds = Math.min(14400, profile.remaining * 2);
        break;
      case "Quickened Spell":
        if (payment.ritual || time?.unit !== "action" || time.number !== 1 ||
            payment.time && payment.time !== "action") continue;
        break;
      case "Subtle Spell":
        if (payment.index != null || !spell.components) continue;
        break;
      case "Empowered Spell":
        if (!spell.damageInflict?.length ||
            !(training.board && rules ? ["attack","save","blast"].includes(rules.kind) : profile.damage || profile.cantripRolls.length)) continue;
        break;
      case "Seeking Spell":
        if (!training.board || rules?.kind !== "attack" || !spell.spellAttack?.length) continue;
        break;
      case "Careful Spell": case "Heightened Spell":
        if (!saves || rules.kind === "zone" && name === "Careful Spell" &&
            !(spell.name === "Insect Plague" || rules.revised && ["Moonbeam","Cloudkill"].includes(spell.name))) continue;
        break;
      case "Transmuted Spell":
        if (!types.length) continue;
        row.types = types;
        row.elements = elements;
        break;
      default: continue;
    }
    if (exceptions.includes(name)) row.conditional = true;
    options.push(row);
  }
  return options;
}

export function prepareMetamagic(char, action, choices, training) {
  const names = action.metamagic ?? [];
  if (!Array.isArray(names) || names.length > 4 || names.length !== new Set(names).size)
    invalid("Select distinct Metamagic options.");
  if (!names.length) {
    if (action.arcaneApotheosis) invalid("Choose a Metamagic option for Arcane Apotheosis.");
    return;
  }
  const options = names.map(name => {
    const row = choices?.find(o => o.name === name);
    if (!row) invalid("Metamagic option unavailable for this casting.");
    return { ...row };
  });
  if (options.filter(o => !o.conditional).length > training.limit)
    invalid("Too many Metamagic options for this casting.");
  const free = action.arcaneApotheosis;
  if (free != null && !(training.free && names.includes(free))) invalid("Arcane Apotheosis unavailable.");
  const cost = options.reduce((sum, o) => sum + (o.name === free ? 0 : o.cost), 0);
  // Validate the entire reservation before rolling. A conditional option
  // that never triggers releases its reservation when the cast settles.
  metamagicCost(char, cost, action.metamagicAdept);
  const meta = { options, maximum: training.maximum, free, restricted: action.metamagicAdept };
  for (const row of options) {
    const revised = row.source === "XPHB";
    switch (row.name) {
      case "Twinned Spell": meta.twin = revised ? "level" : "target"; break;
      case "Distant Spell": meta.range = row.range; break;
      case "Extended Spell": meta.rounds = row.rounds; meta.focus = revised; break;
      case "Subtle Spell": meta.subtle = row.source; break;
      case "Quickened Spell": meta.quickened = row.source; break;
      case "Heightened Spell": meta.heightened = action.heightened; meta.repeat = revised; break;
      case "Careful Spell": meta.careful = action.careful; meta.prevent = revised; break;
      case "Transmuted Spell": {
        const from = action.transmuteFrom ?? (row.types.length === 1 ? row.types[0] : null);
        if (!row.types.includes(from) || !elements.includes(action.transmute) || action.transmute === from)
          invalid("Choose a different eligible damage type for Transmuted Spell.");
        meta.transmute = { from, to: action.transmute };
        break;
      }
      case "Seeking Spell": meta.seek = true; break;
      case "Empowered Spell":
        meta.empower = bounded(action.empower ?? 0, 0, 100);
        meta.dice = bounded(action.empowerDice ?? training.maximum, 1, training.maximum);
        break;
    }
  }
  return meta;
}

export function checkMetamagicTargets(meta, plan, secondary) {
  if (!meta) return;
  const ids = new Set((secondary || plan?.targets || []).map(t => t.id));
  if (meta.twin === "target" && plan?.targets.length !== 2)
    invalid("Twinned Spell requires two distinct creatures in range.");
  if (meta.seek && !plan) invalid("Seeking Spell requires an attack against an encounter target.");
  if (meta.repeat !== undefined && !ids.has(meta.heightened))
    invalid("Choose one target of the spell for Heightened Spell.");
  if (meta.prevent !== undefined && (!Array.isArray(meta.careful) || !meta.careful.length ||
      meta.careful.length > meta.maximum || new Set(meta.careful).size !== meta.careful.length ||
      meta.careful.some(id => id === "self" || !ids.has(id) || id === meta.heightened)))
    invalid("Choose other affected creatures for Careful Spell, up to your Charisma limit.");
}

export function payMetamagic(char, meta) {
  if (!meta) return;
  let amount = 0;
  for (const row of meta.options) {
    row.applied = !row.conditional || (row.name === "Seeking Spell" ? !!meta.sought : !!meta.rerolled);
    if (!row.applied) continue;
    if (row.name === meta.free) spend(char, capstone);
    else amount += row.cost;
  }
  meta.payments = metamagicCost(char, amount, meta.restricted == null ? undefined : Math.min(amount, meta.restricted));
  for (const payment of meta.payments) spend(char, payment.pool, payment.amount);
}

export const spellType = (meta, type) => meta?.transmute?.from === type && type ? meta.transmute.to : type;

// A player sets a reroll policy before a cast, so clients never submit
// random outcomes. Compare lost expected damage across different die sizes.
export function empowerDamage(meta, parts, roll) {
  if (meta?.empower == null || meta.rerolled) return parts;
  const eligible = [];
  for (const [index, part] of parts.entries()) {
    const sides = Number(part.expression?.match(/d(\d+)/)?.[1]);
    if (!sides) continue;
    for (const key of ["dice", "criticalDice"]) {
      for (const [i, prior] of (part[key] || []).entries()) {
        const gain = (sides + 1) / 2 - prior;
        if (meta.empower ? prior <= meta.empower : gain > 0) eligible.push({ gain, prior, key, index, i, sides });
      }
    }
  }
  for (const die of eligible.sort((a, b) => b.gain - a.gain).slice(0, meta.dice)) {
    const { prior, key, index, i, sides } = die;
    const next = roll(sides);
    const part = parts[index];
    part[key][i] = next;
    if (key === "dice") part.total += next - prior;
    if (part.amount != null) part.amount = Math.max(0, part.total + part.bonus +
      (part.criticalDice || []).reduce((sum, n) => sum + n, 0));
    (meta.rerolled ??= []).push({ index, key, i, prior, next, sides });
  }
  return parts;
}

export function metamagicSave(meta, id, repeat = false) {
  if (id === meta?.heightened && (!repeat || meta.repeat)) return { disadvantage: true };
  if (!repeat && meta?.careful?.includes(id)) return { careful: true, prevent: meta.prevent };
  return {};
}
