import { abilityName, listName, selectionLabel, spellQuery, spellReference, spellRows } from "./AdditionalSpells.js";
import { grantSpell } from "./GrantedSpells.js";
import { selectionId } from "../../utils/featureSelectability.js";

const paidInvocations = new Set(["Bewitching Whispers", "Dreadful Word", "Minions of Chaos", "Mire the Mind",
  "Sculptor of Flesh", "Sign of Ill Omen", "Thief of Five Fates"]);
const noMaterial = new Set(["Armor of Shadows", "Ascendant Step", "Fiendish Vigor", "Misty Visions",
  "Otherworldly Leap", "Visions of Distant Realms", "Way of Shadow", "Warrior of Shadow", "Path of the Ancestral Guardian"]);
const abilityByClass = { Barbarian: "wisdom", Fighter: "intelligence", Monk: "wisdom", Rogue: "intelligence" };
const ritualOnly = new Set(["Book of Ancient Secrets", "Ritual Caster"]);
const grantKey = (data, spell) => data.name + " · " + spell.name;

function costFor(char, data, list, row, spell, cls) {
  const { kind, gate, mode, uses } = row;
  const invocation = data.featureType?.some(k => k === "EI");
  const cost = { kind, gate, slots: kind !== "innate", noMaterial: noMaterial.has(data.name) };
  if (!spell.level) return cost;
  if (row.ref?.includes("#")) cost.castLevel = Number(row.ref.split("#")[1]) || undefined;
  if (mode === "resource") {
    cost.resource = list.resourceName === "Ki" ? "Ki Points" : "Focus Points";
    cost.amount = Number(uses);
    cost.slots = false;
    return cost;
  }
  if (mode === "ritual" || ritualOnly.has(data.name) && data.source === "PHB") {
    return { ...cost, ritual: true, atWill: true, slots: false };
  }
  if (mode === "will" || kind === "innate" && !mode && invocation ||
    data.name === "Circle of the Moon" && data.source === "PHB" && spell.name === "Alter Self") {
    return { ...cost, atWill: true, slots: false };
  }
  if (["Yuan-Ti", "Yuan-ti Pureblood"].includes(data.name) && spell.name === "Animal Friendship")
    return { ...cost, atWill: true, slots: false, restriction: "Snakes only" };
  if (kind === "innate" && !mode && data.name === "College of Glamour") return { ...cost, requires: "Mantle of Majesty" };
  if (kind === "innate" && !mode && data.name === "Great Old One Patron") return { ...cost, slots: true };
  if (kind === "innate" && !mode && data.name === "Diviner") return { ...cost, requires: "The Third Eye" };
  if (mode === "daily" || mode === "rest" || kind === "innate") {
    cost.pool = grantKey(data, spell);
    cost.uses = Number.parseInt(uses, 10) || 1;
    cost.usesAbility = abilityName(uses);
    cost.recharge = mode === "rest" ? "shortRest" : "longRest";
    if (data.name.startsWith("Magic Initiate")) cost.pool = data.name;
    if (data.name === "Archfey Patron") cost.pool = "Steps of the Fey";
    if (data.name === "Psi Warrior") cost.pool = "Telekinetic Master";
    if (data.name === "Gift of the Depths") cost.pool = data.name;
    if (data.name === "Path of the Ancestral Guardian") {
      cost.pool = "Consult the Spirits";
      cost.recharge = "shortRest";
    }
    if (data.name === "Mark of Detection" && data.source === "EFA" && gate === "1") cost.pool = "Mark of Detection";
    if (data.name === "Forest Gnome") cost.uses = "pb";
    if (invocation && paidInvocations.has(data.name)) cost.pactSlot = true;
    cost.slots = !cost.pactSlot && (kind === "prepared" ||
      kind === "known" && !!cls || ["MPMM", "XPHB", "TCE", "EFA", "AAG", "DSotDQ", "SatO", "BGG", "FRHoF"].includes(data.source) && !invocation);
    if (data.name === "Magic Initiate" && data.source === "PHB")
      cost.slots = char.classes.some(c => list.name === c.className + " Spells");
  }
  return cost;
}

export function selectList(resolver, data, source, label = "Spell list") {
  const lists = data.additionalSpells || [];
  if (lists.length <= 1) return lists[0];
  const options = lists.map((list, i) => ({ ...list, name: listName(list, resolver.loader, i) }));
  let selected;
  resolver.choose(source, label, 1, options, choice => { selected = choice; });
  return selected;
}

function inheritAbility(char, source) {
  const selected = char.featureSelections[selectionId(source, "Ability Score Improvement")]?.[0];
  return abilityName(selected?.slice(0, 3).toLowerCase());
}

export function applySpellList(resolver, data, source, list, cls) {
  if (!list) return;
  const char = resolver.character;
  const loader = resolver.loader;
  const catalog = resolver.builder.resolver;
  const base = cls && loader.getClass(cls.className, cls.classSource);
  const level = cls?.level ?? char.getTotalLevel();
  const maxLevel = cls ? catalog.getMaxSpellLevel(catalog.getCasterProgression(base, data), level) : 9;
  const rows = spellRows(list, level, maxLevel);
  let casting = list.ability === "inherit" ? inheritAbility(char, source) : abilityName(typeof list.ability === "string" && list.ability);
  if (list.ability?.choose) resolver.choose(source, "Spellcasting Ability", 1, list.ability.choose, key => { casting = abilityName(key); });
  const waiting = (list.ability?.choose || list.ability === "inherit") && !casting;
  if (cls) casting ??= abilityName(catalog.getSpellcastingAbility(base, data)) || abilityByClass[cls.className];
  if (list.resourceName === "Ki") casting ??= "wisdom";
  const book = cls?.className || data.name;
  const seenLabels = new Map();
  const expand = spell => {
    if (!spell || spell.level > maxLevel) return;
    (char.expandedSpells ??= []).push({ book: cls?.className, name: spell.name, source: spell.source, level: spell.level });
  };
  const revised = ["XPHB", "EFA", "FRHoF"].includes(data.source) || char.revised;
  for (const row of rows) {
    const { kind, ref, query, gate } = row;
    const automatic = ref && spellReference(loader, ref, revised).spell;
    if (kind === "expanded") {
      if (ref) expand(automatic);
      else for (const spell of spellQuery(loader, query, revised)) expand(spell);
      continue;
    }
    const add = spell => {
      if (!spell) return;
      const grants = costFor(char, data, list, row, spell, cls);
      if (waiting) grants.pendingAbility = true;
      if (book === "Wizard" && kind === "known" && spell.level) grants.bookOnly = true;
      if (data.name === "Bard" && data.source === "PHB") grants.countsAsKnown = true;
      grantSpell(char, source, spell, casting, grants, book);
    };
    if (ref) {
      if (automatic) add(automatic);
      else char.ruleWarnings.push({ reason: data.name + " · missing spell " + ref, manual: true });
      continue;
    }
    const bonus = cls && data.name === "Bard" ? "Magical Secrets" : data.name;
    let label = selectionLabel(bonus, row, cls && gate !== "_" && !gate.startsWith("s") || data.name === "Ritual Caster");
    const suffix = (seenLabels.get(label) || 0) + 1;
    seenLabels.set(label, suffix);
    if (suffix > 1) label += " (" + suffix + ")";
    const previous = char.spellbooks[book];
    const known = new Set([...(previous?.known || []), ...(previous?.cantripsKnown || [])].map(s => s.name));
    if (data.name === "Pact of the Tome") {
      for (const spell of resolver.context.spells) if (spell.name) known.add(spell.name);
      for (const list of Object.values(char.spellbooks))
        for (const spell of [...list.cantripsKnown, ...list.prepared]) known.add(spell.name);
    }
    const choices = spellQuery(loader, query, revised).filter(s => !known.has(s.name) &&
      !(cls?.className === "Wizard" && !s.level));
    if (!choices.length) {
      char.ruleWarnings.push({ reason: label + " · no matching catalog spells", manual: true });
      continue;
    }
    resolver.choose(source, label, row.count, choices, add);
  }
}

export function classSpellGrants(resolver) {
  const { character: char, loader } = resolver;
  for (const cls of char.classes) {
    const base = loader.getClass(cls.className, cls.classSource);
    applySpellList(resolver, base, cls.source, selectList(resolver, base, cls.source), cls);
    const sub = cls.features.find(f => f.source.category === "subclass");
    if (!sub) continue;
    const data = loader.getSubclass(cls.className, cls.subclassName, cls.subclassSource || cls.classSource, cls.classSource);
    if (!data?.additionalSpells) continue;
    let list = data.additionalSpells[0];
    if (data.additionalSpells.length > 1) {
      if (!data.additionalSpells.every(l => l.name)) list = selectList(resolver, data, sub.source, data.name + " spell");
      else {
        const selected = data.name === "The Genie" ? cls.features.find(f => f.name === "The Genie")?.selectedOption?.[0]
          : char.featureSelections[selectionId(cls.source, "Subclass spell list")]?.[0];
        list = data.additionalSpells.find(l => l.name === selected);
      }
    }
    applySpellList(resolver, data, sub.source, list, cls);
  }
}
