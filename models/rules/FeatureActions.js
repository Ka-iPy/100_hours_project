import { bounded, invalid, situation } from "./ConditionEngine.js";
import { spend } from "./ResourceEngine.js";

const aliases = new Map([
  ["Ki", "Ki Points"], ["Focus Point","Focus Points"], ["Sorcery Point","Sorcery Points"],
  ["Psionic Energy Die","Psionic Energy Dice"], ["Superiority Die","Superiority Dice"],
  ["Arcane Shot","Arcane Shot"], ["Channel Divinity","Channel Divinity"], ["Wild Shape","Wild Shape"],
]);

export function featureCost(consumes) {
  if (!consumes || !aliases.has(consumes.name)) return null;
  return { pool: aliases.get(consumes.name), min: consumes.amountMin ?? consumes.amount ?? 1,
    max: consumes.amountMax ?? consumes.amount ?? 1 };
}

const durations = new Map([
  ["Superior Defense", 10], ["Elemental Attunement",100], ["Cloak of Shadows",10], ["Empty Body",10],
  ["Starry Form",100], ["Symbiotic Entity",100], ["Trance of Order",10],
  ["Psychic Veil",600], ["Awakened Astral Self",100], ["Sacred Weapon",100],
  ["Peerless Athlete",600], ["Vow of Enmity",10], ["Dragon Wings",600],
]);

const adept = "Sorcery Points (Metamagic Adept)";

export function metamagicCost(char, amount, restricted) {
  const available = char.resources[adept]?.currentUses ?? 0;
  const used = restricted == null ? Math.min(available, amount) : bounded(restricted, 0, Math.min(available, amount));
  if (amount - used > (char.resources["Sorcery Points"]?.currentUses ?? 0)) invalid("Insufficient sorcery points");
  const payment = [];
  if (used) payment.push({ pool: adept, amount: used });
  if (amount > used) payment.push({ pool: "Sorcery Points", amount: amount - used });
  return payment;
}

export function featureActions(char) {
  const actions = [];
  for (const [index, feature] of char.features.entries()) {
    if (!feature.isActive()) continue;
    const cost = feature.effects.find(e => e?.type === "consume");
    if (!cost) continue;
    const cls = feature.source.sourceId.split("|")[1];
    const alternate = cost.pool + " (" + cls + ")";
    const pool = char.resources[alternate] ? alternate : cost.pool;
    const metamagic = pool === "Sorcery Points" && (feature.selectedOption?.group === "Metamagic" ||
      feature.selectedOption?.name === feature.name && feature.name.endsWith(" Spell"));
    const dice = pool === "Superiority Dice" && Object.keys(char.resources).filter(k =>
      k === pool || k === "Superiority Dice (Martial Adept)" || k === "Superiority Dice (Superior Technique)");
    const pools = dice?.length ? dice : [pool];
    const restricted = metamagic ? char.resources[adept]?.currentUses || 0 : 0;
    const remaining = pools.reduce((n, k) => n + (char.resources[k]?.currentUses ?? (char.resources[k] ? Infinity : 0)), restricted);
    const reason = remaining >= cost.min ? "" : pools.some(k => char.resources[k]) || metamagic && char.resources[adept]
      ? "Insufficient uses" : "Missing resource";
    actions.push({ index, name: feature.name, origin: feature.source.sourceName, min: cost.min, max: cost.max,
      pool: pools.find(k => char.resources[k]?.currentUses) || pools[0], pools, metamagic, restricted, reason });
  }
  return actions;
}

export function useFeature(char, action) {
  const entry = featureActions(char).find(a => a.index === action.index);
  if (!entry || entry.reason) invalid(entry?.reason || "Unknown feature");
  const { name, pool, min, max } = entry;
  const cost = bounded(action.amount ?? min, min, max);
  const s = situation(char);
  if (s.polymorphed) invalid("Class actions unavailable in Polymorph");
  if (s.incapable) invalid("Incapacitated");
  const duration = durations.get(name);
  if (duration && s.active(name)) invalid("Already active");
  const selected = action.pool ?? pool;
  if (!entry.pools.includes(selected)) invalid("Invalid resource for this feature");
  const payments = entry.metamagic ? metamagicCost(char, cost, action.restricted) : [{ pool: selected, amount: cost }];
  for (const payment of payments) spend(char, payment.pool, payment.amount);
  char.encounter.lastFeature = { name, pool: payments.map(p => p.pool).join(" + "), cost, payments };
  if (duration) char.encounter.effects.push({ name, key: name, remaining: duration, pool });
  if (name === "Symbiotic Entity") char.tempHitPoints = Math.max(char.tempHitPoints, 4 * char.getClassLevel("Druid"));
}

// Old sheets do not contain structured costs. Restrict backfills to an
// exact feature identity, since different editions change the same costs.
const costIndexes = new WeakMap();
export function restoreFeatureCosts(char, loader) {
  if (!costIndexes.has(loader)) {
    const index = new Map();
    for (const item of [...loader.classFeatures, ...loader.subclassFeatures, ...loader.optionalFeatures]) {
      const cost = featureCost(item.consumes);
      if (!cost) continue;
      const key = [item.name, item.source, item.className, item.subclassShortName, item.level].join("|");
      index.set(key, cost);
    }
    costIndexes.set(loader, index);
  }
  const index = costIndexes.get(loader);
  for (const feature of char.features) {
    if (!feature.source || feature.effects.some(e => e?.type === "consume")) continue;
    const parts = feature.source.sourceId.split("|");
    let key;
    if (feature.selectedOption?.name === feature.name && feature.selectedOption.source) {
      key = [feature.name, feature.selectedOption.source, "", "", ""];
    } else if (["class","subclass"].includes(feature.source.category) && parts[0] === feature.name) {
      const sub = parts.length === 4 ? loader.getSubclass(parts[1], parts[2], parts[3])?.shortName : "";
      key = [feature.name, parts.at(-1), parts[1], sub, feature.source.level];
    }
    const cost = key && index.get(key.join("|"));
    if (cost) feature.addEffect({ type: "consume", ...cost });
  }
}
