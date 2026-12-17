// The publication and class books are independent. A supplement can add
// the same spell to different lists in each edition.
const classKey = (name, source) => name.toLowerCase() + "|" + source;
const spellKey = ({ name, source }) => name.toLowerCase() + "|" + source;
export const extendedList = name => "Additional " + name + " Spells";

export function indexSpells(spells, records) {
  const lists = new Map();
  const classes = new Map();
  const raw = new Map(spells.map(spell => [spellKey(spell), spell]));
  const unresolved = [];
  for (const [source, rows] of Object.entries(records)) {
    for (const [name, entry] of Object.entries(rows)) {
      const id = spellKey({ name, source });
      const spell = raw.get(id);
      if (!spell) {
        unresolved.push(id);
        continue;
      }
      const names = new Set();
      for (const field of ["class","classVariant"]) {
        for (const member of entry[field] || []) {
          const key = classKey(member.name, member.source);
          if (!lists.has(key)) lists.set(key, { base: [], optional: [] });
          const list = lists.get(key);
          // A new spell introduced in a supplemental publication is a
          // regular member. Tasha's also expands existing PHB lists.
          const optional = field === "classVariant" && source === "PHB" && member.definedInSource === "TCE";
          list[optional ? "optional" : "base"].push(spell);
          names.add(member.name.toLowerCase());
        }
      }
      classes.set(id, [...names]);
    }
  }
  return { lists, classes, unresolved, other: spells.filter(s => !classes.has(spellKey(s))) };
}

export function spellClasses(loader, spell) {
  return loader.spellCatalog?.classes.get(spellKey(spell)) || [];
}

export function preferSpell(current, next, revised) {
  if (!current || next.source === (revised ? "XPHB" : "PHB")) return true;
  if (!revised || current.source === "XPHB") return false;
  return !!current.reprintedAs?.some(ref => (ref.uid || ref) === next.name + "|" + next.source);
}

export function classList(loader, name, source = "PHB", variants = []) {
  const revised = source === "XPHB" || source === "EFA";
  const book = name.toLowerCase() === "artificer" ? revised ? "EFA" : "TCE" : revised ? "XPHB" : "PHB";
  const lists = loader.spellCatalog?.lists.get(classKey(name, book));
  if (!lists) return [];
  const pool = variants.includes(extendedList(name)) ? [...lists.base, ...lists.optional] : lists.base;
  const byName = new Map();
  for (const spell of pool) {
    if (preferSpell(byName.get(spell.name), spell, revised)) byName.set(spell.name, spell);
  }
  return [...byName.values()];
}

export function extraSpellOption(loader, data, level) {
  const available = loader.spellCatalog?.lists.get(classKey(data.name, data.source))?.optional;
  const at = ["Paladin","Ranger"].includes(data.name) ? 2 : 1;
  if (!available?.length || level < at) return [];
  return [{ name: extendedList(data.name), level: at, source: "TCE",
    description: "Add " + available.length + " spells to the " + data.name + " spell list. The usual level and selection limits still apply." }];
}
