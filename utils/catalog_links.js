import loader from "../data/loader.js";

// These names alone don't identify a printing. Carry the parent and level
// through the lookup request using the same hash as the loader.
const pages = new Map([
  ["classfeature", "classFeature"], ["subclassfeature", "subclassFeature"],
  ["subclass", "subclass"], ["subrace", "subrace"],
]);

export function linkedPrinting(type, source, hash) {
  const page = pages.get(type);
  return page && source && hash ? loader.getFromCache(page, source, hash) : null;
}

export function catalogLinks(row) {
  const groups = new Map();
  function add(tag, target) {
    if (!target?.name) return;
    const type = tag.toLowerCase();
    const page = pages.get(type);
    const hash = page && loader._PAGE_TO_HASH_BUILDER[page](target);
    const { name, source } = target;
    if (!groups.has(type)) groups.set(type, new Map());
    const ref = { name, source };
    if (hash) ref.hash = hash;
    if (target.level != null && page) ref.level = target.level;
    groups.get(type).set([hash || name, source].join("|"), ref);
  }
  for (const [tag, targets] of Object.entries(loader.getEntityLinks(row) || {})) {
    for (const target of targets) add(tag, target);
  }
  for (const grant of loader.featGrants.get(row) || []) add(grant.type, grant.row);
  if (row.raceName) add("race", loader.getRace(row.raceName, row.raceSource));
  if (typeof row.type === "string" && row.rarity) {
    const [code, book = "PHB"] = row.type.split("|");
    const itemType = loader.getReference("itemtype", code, book);
    if (itemType?.entries?.length) add("itemtype", itemType);
  }
  for (const { type, rule } of weaponRules(row)) add(type, rule);
  return Array.from(groups, ([type, refs]) => ({ type, refs: [...refs.values()] }));
}

export function* weaponRules(row) {
  for (const [type, values] of [["itemproperty", row.property], ["itemmastery", row.mastery]]) {
    if (!Array.isArray(values)) continue;
    for (const value of values) {
      const [name, source = "PHB"] = (value.uid || value).split("|");
      const rule = loader.getReference(type, name, source);
      if (rule) yield { type, rule, note: value.note };
    }
  }
}
