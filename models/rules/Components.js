import { invalid, situation } from "./ConditionEngine.js";
import { handsUsed } from "./Hands.js";
import { hasContents } from "./Containers.js";

const normalize = name => String(name ?? "").toLowerCase().trim();
const focusKinds = {
  Wizard: "arcane", Sorcerer: "arcane", Warlock: "arcane", Cleric: "holy", Paladin: "holy",
  Druid: "druidic", Ranger: "druidic", Bard: "instrument", Artificer: "tool",
};

function focusType(char, item, book) {
  const name = normalize(item.name);
  if (book === "Artificer" && (item.infusion || item.artificerFocus)) return "tool";
  if (item.scfType) return item.scfType === "druid" ? "druidic" : item.scfType;
  if (item.type?.split("|")[0] === "INS" || name === "instrumentmusical") return "instrument";
  if (book === "Wizard" && char.revised && name === "spellbook") return "arcane";
  if (["focusspellcastingholy", "holy symbol"].includes(name)) return "holy";
  if (["focusspellcastingdruidic", "druidic focus"].includes(name)) return "druidic";
  if (["focusspellcastingarcane", "arcane focus"].includes(name)) return "arcane";
  if (book === "Artificer" && (["thieves' tools", "tinker's tools"].includes(name) ||
    item.type?.split("|")[0] === "AT" && char.proficiencies.tools.some(t => normalize(t) === name))) return "tool";
  if (Array.isArray(item.focus) && item.focus.some(f => normalize(f) === normalize(book))) return focusKinds[book];
}

export function materialFor(spell) {
  const m = spell.components?.m;
  if (!m) return null;
  const text = m.text ?? String(m);
  const cost = m.cost ?? null;
  return { text, cost, gpCost: cost == null ? null : cost / 100, consumed: m.consume === true,
    optional: m.consume === "optional", specific: cost != null || !!m.consume };
}

// Match only materials whose identity the inventory can establish. A price alone
// cannot prove that a rod is attuned to a plane or that a personal token is genuine.
function matches(char, item, material, book) {
  const text = normalize(material.text);
  const name = normalize(item.name);
  if (text.startsWith("a holy symbol worth") && name === "holy symbol" && material.cost <= 500) return true;
  if (material.cost != null && (!Number.isFinite(item.value) || item.value < material.cost)) return false;
  if (text === name) return true;
  if (/^(?:a |an )?(?:melee (?:or ranged )?)?weapon\b/.test(text)) {
    const type = item.type?.split("|")[0];
    if (!["M", "R"].includes(type) || /^a melee weapon/.test(text) && type !== "M") return false;
    if (!text.includes("proficiency")) return true;
    return char.proficiencies.weapons.some(w => [name, item.weaponCategory].includes(normalize(w).replace(/ weapons?$/, "")));
  }
  if (/^a holy symbol worth/.test(text)) return focusType(char, item, book) === "holy";
  if (/^a flask of holy water worth/.test(text)) return ["holy water", "holy water (flask)"].includes(name);
  if (/^a (gem|jewel) worth/.test(text)) return item.type?.split("|")[0] === "$G";
  if (/\band\b/.test(text) && !/and an owl feather$/.test(text)) return false;
  const singular = text.match(/^(?:an? |a pinch of )?([\w' -]+?) worth\b/)?.[1];
  return !!singular && (singular === name || singular === name + "s");
}

export function checkComponents(char, spell, options = {}) {
  const s = situation(char);
  const reasons = [];
  const book = options.book ?? char.classes[0]?.className;
  const required = spell.components || {};
  const original = materialFor(spell);
  const material = options.subtle === "XPHB" && !original?.specific ? null : original;
  const fromItem = options.fromItem === true;
  const ritual = options.ritual === true;
  const archdruid = !char.revised && book === "Druid" && s.feature("Archdruid");
  const waive = !!options.subtle || fromItem || !!archdruid || !!options.grant?.noComponents;
  const needMaterial = !fromItem && !options.grant?.noMaterial && !options.grant?.noComponents && material && (material.specific || !archdruid && !s.form);
  const verbal = !!required.v && !waive && !options.grant?.noVerbal;
  const somatic = !!required.s && !waive;
  const role = char.sidekick?.role ?? ({ intelligence: "Mage", wisdom: "Healer", charisma: "Prodigy" })[char.spellbooks[book]?.spellcastingAbility];
  const focus = book === "Spellcaster Sidekick" ? role === "Healer" ? "holy" : "arcane" : focusKinds[book];
  const suitable = item => {
    const kind = focusType(char, item, book);
    return kind === focus || book === "Spellcaster Sidekick" && role === "Prodigy" && kind === "instrument";
  };
  const available = char.equipment.flatMap((e, index) =>
    e.quantity > 0 && !hasContents(e) ? [{ index, name: e.item.name, item: e.item, entry: e }] : []);
  const tool = book === "Artificer" && !fromItem && options.subtle !== "XPHB";
  const hasFocus = !!focus && available.some(({ item, entry }) => entry.equipped &&
    (!item.reqAttune || entry.attuned) && suitable(item));
  const hasPouch = available.some(({ name }) => normalize(name) === "component pouch");
  const canSpeak = !s.silenced && options.canSpeak !== false;
  const heldFocus = available.some(({ item, entry }) => entry.equipped &&
    (!item.reqAttune || entry.attuned) && suitable(item) && !!focus &&
    (entry.wielded || item.type?.split("|")[0] === "S"));
  const freeHand = !s.handsBound && options.freeHand !== false &&
    (handsUsed(s.items) < 2 || needMaterial && !material.specific && heldFocus);
  if (s.incapable) reasons.push("Incapacitated creatures cannot cast spells.");
  if (s.active("Rage")) reasons.push("Cannot cast spells while raging.");
  if (s.polymorphed || s.active("Polymorph")) reasons.push("Cannot cast spells while polymorphed.");
  if (ritual && !spell.meta?.ritual && !fromItem && !options.grant?.ritual) reasons.push("This spell cannot be cast as a ritual.");
  if (verbal && !canSpeak) reasons.push("Verbal component requires speech.");
  if (somatic && !freeHand && !s.feature("War Caster")) reasons.push("Somatic component requires a free hand.");
  if (tool && !hasFocus) reasons.push("Artificer spells require an equipped tool focus.");
  const eligible = !needMaterial ? [] : available.filter(({ item }) => matches(char, item, material, book))
    .map(({ index, name, item }) => ({ index, name, value: item.value })).sort((a, b) => a.value - b.value);
  let source = fromItem ? "magic item" : !needMaterial ? "none" : null;
  let matched;
  if (needMaterial) {
    if (options.materialAvailable === true) source = "provided at the table";
    else if (options.materialItemIndex != null) {
      matched = eligible.find(e => e.index === options.materialItemIndex);
      if (!matched) reasons.push("Selected material is unavailable or does not meet the requirement.");
    } else if (material.optional && material.cost == null && !options.consumeOptional && (hasFocus || hasPouch)) {
      source = hasFocus ? "focus" : "pouch";
    } else if (!material.specific && hasFocus) source = "focus";
    else if (!material.specific && hasPouch) source = "pouch";
    else if (eligible.length) matched = eligible[0];
    else reasons.push(material.specific ? "Missing material · " + material.text : "Provide a suitable focus, component pouch or the named material.");
    if (matched) source = "inventory";
    if (!freeHand && !(source === "focus" && heldFocus && !s.handsBound)) reasons.push("A free hand is needed to access the material.");
  }
  const consume = material?.consumed || material?.optional && options.consumeOptional;
  return {
    ok: !reasons.length, reasons, components: { verbal, somatic, material },
    ritual: { requested: ritual, allowed: !!(spell.meta?.ritual || options.grant?.ritual) },
    material: { source, matched, eligible, focusType: focus, focus: hasFocus, pouch: hasPouch },
    consumes: consume && matched ? [matched] : [],
  };
}

export function consumeComponents(char, decision) {
  if (!decision?.ok) invalid("Cannot consume components for a failed spell check.");
  const consumed = [];
  for (const { index, name, value } of decision.consumes) {
    const entry = char.equipment[index];
    if (!entry?.quantity || entry.item.name !== name || entry.item.value !== value || hasContents(entry))
      invalid("Consumed component changed or is no longer available.");
    consumed.push({ name, quantity: 1, source: entry.item.source, value });
    if (--entry.quantity === 0) char.equipment.splice(index, 1);
  }
  return { consumed };
}
