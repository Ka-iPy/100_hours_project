import { Equipment } from "../Character.js";
import { selectionId } from "../../utils/featureSelectability.js";
import { artificerLimits, planCatalog, planItem } from "./ArtificerPlans.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";
import { craftedItems } from "./EquipmentLocations.js";
import { handsUsed } from "./Hands.js";
import { armorResistances, canInfuse, enhanceItem, imbue } from "./Infusions.js";
import { checkAttunement } from "./ItemEngine.js";
import { spend } from "./ResourceEngine.js";

const day = 14400;
const revisedLabel = "Magic Item Plans";
const legacyLabel = "Infusions Known";
const spellSlots = char => char.spellbooks[char.spellbooks.Artificer?.sharedSlots || "Artificer"]?.slots;
function training(char, loader) {
  const cls = char.classes.find(c => c.className === "Artificer");
  if (!cls || cls.level < 2) return;
  const revised = cls.classSource === "EFA";
  const feature = cls.features.find(f => f.name === (revised ? "Replicate Magic Item" : "Infuse Item"));
  if (!feature?.isActive()) return;
  const id = selectionId(feature.source, revised ? revisedLabel : legacyLabel);
  const { maximum } = artificerLimits(loader.getClass("Artificer", cls.classSource), cls.level);
  const catalog = planCatalog(loader, revised);
  const lookup = name => catalog.find(p => p.name === name && p.min <= cls.level);
  const known = revised ? (char.featureSelections[id] || []).map(lookup) :
    char.features.filter(f => f.isActive() && f.selectedOption?.group === legacyLabel)
      .map(({ selectedOption: o }) => {
        if (o.plan) return lookup(o.plan);
        const infusion = loader.getOptionalFeatures("AI").find(f => f.source === o.source && f.name === o.name);
        if (!infusion || o.name === "Replicate Magic Item") return;
        return { name: o.name, source: o.source, infusion };
      });
  const pending = char.pendingFeatureSelections.some(c => c.id === id || c.featureName.startsWith("Replicable item"));
  return { revised, maximum, level: cls.level, source: feature.source, known: known.filter(Boolean), pending };
}

function release(char, items, entry, ground = false) {
  const index = items.indexOf(entry);
  if (index < 0) return;
  for (const section of entry.storage || []) {
    if (ground) char.encounter.ground.push(...section.items);
    else char.equipment.push(...section.items);
    for (const [coin, value] of Object.entries(section.coins || {})) char.currency[coin] = (char.currency[coin] || 0) + value;
  }
  if (entry.artifice.original) {
    const original = Equipment.fromJSON(entry.artifice.original);
    original.equipped = entry.equipped;
    original.wielded = entry.wielded;
    items.splice(index, 1, ground ? original.toJSON() : original);
  } else items.splice(index, 1);
}

export function reconcileArtifice(char, loader, roll) {
  if (!char.encounter.artificeSerial) return;
  const active = craftedItems(char);
  if (!active.length) return;
  const info = training(char, loader);
  const retained = new Set(info?.known.map(p => p.name));
  const gone = [];
  const dead = char.encounter.life?.dead;
  let days;
  for (const { entry, items, ground } of active.reverse()) {
    const data = entry.artifice;
    if (!info || data.revised !== info.revised || data.remaining === 0 || !info.pending && !retained.has(data.plan)) {
      gone.push(entry.item.name);
      release(char, items, entry, ground);
      continue;
    }
    if (dead && data.remaining == null && roll) {
      days ??= info.revised ? roll(4) : Math.max(1, char.abilityScores.getModifier("intelligence"));
      data.remaining = days * day;
    }
    if (entry.item.infusion) entry.item = enhanceItem(entry.item, info.level);
  }
  if (gone.length) char.encounter.lastArtifice = { message: "Magic ended for " + gone.join(", ") };
}

export function advanceArtifice(char, rounds) {
  if (char.encounter.restChoices) delete char.encounter.restChoices.artifice;
  if (!char.encounter.artificeSerial) return;
  for (const { entry } of craftedItems(char)) {
    if (entry.artifice.remaining != null) entry.artifice.remaining = Math.max(0, entry.artifice.remaining - rounds);
  }
}

function toolReady(char) {
  return handsUsed(char.equipment) < 2 && char.equipment.some(e => e.quantity && e.equipped &&
    e.item.name.toLowerCase() === "tinker's tools");
}

export function artificeOptions(char, loader) {
  const info = training(char, loader);
  if (!info) return;
  const { known, maximum, revised } = info;
  const window = char.encounter.restChoices?.artifice;
  const remaining = !window ? 0 : Math.max(0, maximum - window.used.length);
  const active = craftedItems(char).map(({ entry, items, index }) => ({
    ...entry.artifice, original: undefined, name: entry.item.name, index: items === char.equipment ? index : null,
    max: entry.item.charges, charges: entry.charges ?? entry.item.charges, rarity: entry.item.rarity,
  })).sort((a, b) => a.order - b.order);
  const plans = known.map(p => ({
    name: p.name, source: p.source, used: window?.used.includes(p.name),
    resistance: p.name === "Resistant Armor", attune: !!(p.item?.reqAttune || p.variants?.[0]?.template.reqAttune ||
      p.infusion?.prerequisite?.[0].item[0].includes("requires attunement")),
    bases: revised ? p.variants.map(v => ({ name: v.name, value: v.id })) :
      char.equipment.flatMap((e, i) => canInfuse(e, p) ? [{ name: e.item.name + " #" + (i + 1), value: i }] : []),
  }));
  const slots = [];
  for (const name of ["Artificer","Warlock"]) {
    const pool = name === "Artificer" ? spellSlots(char) : char.spellbooks.Warlock?.slots;
    for (const [level, row] of Object.entries(pool?.slots || {})) {
      if (row.max) slots.push({ name, level: Number(level), available: row.max - row.used, used: row.used });
    }
  }
  return { revised, plans, active, maximum, pending: info.pending, remaining, slots,
    tinker: revised && info.level >= 6, tools: !revised || toolReady(char), armorResistances };
}

function make(char, info, action, previous) {
  const plan = info.known.find(p => p.name === action.name);
  if (!plan || info.pending) invalid("Finish choosing eligible Artificer plans first.");
  const state = char.encounter;
  const window = state.restChoices?.artifice;
  const current = craftedItems(char).sort((a,b) => a.entry.artifice.order - b.entry.artifice.order);
  const expired = [];
  const same = current.find(row => row.entry.artifice.plan === plan.name);
  if (previous) {
    if (same) invalid("Transmute into a different available plan.");
    spend(char, "Transmute Magic Item");
  } else {
    if (!window || window.used.length >= info.maximum) invalid("Create items when you finish a long rest.");
    if (window.used.includes(plan.name)) invalid("Choose a different plan for each creation.");
    if (info.revised && !toolReady(char)) invalid("Equip Tinker's Tools and keep a hand available.");
  }
  const base = !info.revised && char.equipment[bounded(action.base, 0, char.equipment.length - 1)];
  const item = info.revised ? planItem(plan, action.base) : imbue(base, plan, info.level, action.resistance);
  if (!item) invalid("Choose a compatible base for this plan.");
  const metadata = { plan: plan.name, source: plan.source, revised: info.revised,
    order: previous?.artifice.order ?? ((state.artificeSerial || 0) + 1) };
  if (base) metadata.original = base.toJSON();
  if (previous) release(char, char.equipment, previous);
  else {
    window.used.push(plan.name);
    state.artificeSerial = metadata.order;
    const remove = !info.revised && same ? same : current.length >= info.maximum ? current[0] : null;
    if (remove) {
      expired.push(remove.entry.item.name);
      release(char, remove.items, remove.entry, remove.ground);
    }
  }
  const focus = !info.revised || item.weapon || item.weaponCategory || ["WD","R","M"].includes(item.type?.split("|")[0]);
  const entry = new Equipment({ item: focus ? { ...item, artificerFocus: true } : item, source: info.source, artifice: metadata,
    equipped: !!base?.equipped, wielded: !!base?.wielded, volume: base?.volume });
  if (action.attune) {
    if (previous) invalid("Use normal attunement after transmuting an item.");
    checkAttunement(char, entry);
    entry.attuned = true;
  }
  if (base) char.equipment.splice(char.equipment.indexOf(base), 1, entry);
  else char.equipment.push(entry);
  return { message: (previous ? "Transmuted into " : base ? "Infused " : "Created ") + item.name, expired };
}

function tinker(char, info, action) {
  const entry = char.equipment[bounded(action.index, 0, char.equipment.length - 1)];
  if (!entry.artifice || entry.quantity !== 1) invalid("Choose an item made with this feature.");
  if (!info.revised) invalid("Choose a legacy infusion to create.");
  if (action.book != null && !["Artificer", "Warlock"].includes(action.book)) invalid("Choose a spell slot pool.");
  if (info.level < 6 || !char.getFeature("Magic Item Tinker")?.isActive()) invalid("Magic Item Tinker is required.");
  if (action.op === "transmute") return make(char, info, action, entry);
  const { name, charges, rarity } = entry.item;
  if (action.op === "charge") {
    if (!Number.isInteger(charges) || !(entry.charges < charges)) invalid("Choose an item with spent charges.");
    const level = bounded(action.level, 1, 9);
    const book = action.book === "Warlock" ? char.spellbooks.Warlock?.slots : spellSlots(char);
    if (!book?.use(level)) invalid("Choose an available spell slot.");
    const gain = Math.min(charges - entry.charges, level);
    entry.charges += gain;
    return { message: "Restored " + gain + " charges to " + name };
  }
  if (action.op !== "drain") invalid("Choose a Magic Item Tinker action.");
  const level = rarity === "common" ? 1 : ["uncommon","rare"].includes(rarity) ? 2 : 0;
  if (!level) invalid("This rarity has no Drain Magic Item slot level.");
  const slot = spellSlots(char)?.slots[level];
  if (!slot) invalid("Missing Artificer spell slot pool.");
  spend(char, "Drain Magic Item");
  release(char, char.equipment, entry);
  slot.max++;
  slot.temporary = (slot.temporary || 0) + 1;
  return { message: "Drained " + name + " for a temporary level " + level + " slot" };
}

export function artificeAction(char, action, loader) {
  const info = training(char, loader);
  const s = situation(char);
  if (!info || s.incapable || s.handsBound || s.polymorphed) invalid("Artifice unavailable.");
  const result = action.op === "make" ? make(char, info, action) : tinker(char, info, action);
  char.encounter.lastArtifice = { ...result, source: info.source.sourceId };
}
