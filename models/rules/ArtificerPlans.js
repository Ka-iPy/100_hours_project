import { materialize } from "../../utils/item_variants.js";

const catalogs = new WeakMap();

function tables(node, out = []) {
  if (node.type === "table" && /^(Magic Item Plans|Replicable Items) /.test(node.caption)) out.push(node);
  for (const child of node.entries || []) if (typeof child === "object") tables(child, out);
  return out;
}

// A plan is a catalog identity, not an instance of equipment. A plan such
// as +1 Weapon is learned once and accepts a compatible base at creation.
function buildCatalog(loader, revised) {
  const source = revised ? "EFA" : "TCE";
  const rule = (revised ? loader.classFeatures : loader.optionalFeatures)
    .find(e => e.name === "Replicate Magic Item" && e.source === source);
  const plans = new Map();
  const add = (name, book, min, variants, item, listed = false) => {
    const key = name.toLowerCase();
    const prior = plans.get(key);
    if (prior && (prior.listed || prior.min <= min && book !== (revised ? "XDMG" : "DMG"))) return;
    const example = item || variants[0].template;
    const info = [example.rarity, example.reqAttune && "attunement", variants.length && "choose a base when creating"].filter(Boolean);
    plans.set(key, { name, source: book, min, item, variants, listed, description: info.join(" · ") });
  };
  const bases = templates => templates.flatMap(template => loader.variantIndex.variants.get(template)
    .map(v => ({ ...v, template, id: template.name + "|" + v.id })));
  for (const table of tables(rule)) {
    const min = Number(table.caption.match(/\d+/)[0]);
    for (const [ref] of table.rows) {
      const tag = ref.match(/^\{@item ([^}]+)\}/);
      if (!tag) continue;
      const [name, book = "DMG"] = tag[1].split("|");
      const item = loader.getItem(name, book);
      const variants = bases(loader.magicVariants.filter(t => t.source === book &&
        (t.name === name || name === "Armor of Resistance" && /^Armor of \w+ Resistance$/.test(t.name))));
      if (item?.source === book) add(item.name, book, min, [], item, true);
      else if (variants.length) add(name, book, min, variants, null, true);
      else throw new Error("Missing Artificer plan " + name + "|" + book);
    }
  }
  for (const item of [...loader.items, ...loader.magicVariants]) {
    if (["P", "SC"].includes(item.type?.split("|")[0]) || revised && item.curse) continue;
    if (!revised && ["XDMG","XPHB","EFA"].includes(item.source)) continue;
    const min = item.rarity === "common" ? 2 : revised && item.wondrous &&
      ({ uncommon: 10, rare: 14 })[item.rarity];
    if (!min) continue;
    if (loader.variantIndex.variants.has(item)) {
      const variants = bases([item]);
      if (variants.length) add(item.name, item.source, min, variants);
    } else add(item.name, item.source, min, [], item);
  }
  return [...plans.values()].sort((a, b) => a.min - b.min || a.name.localeCompare(b.name));
}

export function planCatalog(loader, revised) {
  if (!catalogs.has(loader)) catalogs.set(loader, {});
  const cache = catalogs.get(loader);
  return cache[revised] ??= buildCatalog(loader, revised);
}

export function planOptions(loader, revised, level) {
  return planCatalog(loader, revised).filter(p => p.min <= level).map(({ name, source, min, description }) =>
    ({ name, source, min, description: "Artificer " + min + "+ · " + description }));
}

export function planItem(plan, base) {
  if (plan.item) return plan.item;
  const variant = plan.variants.find(v => v.id === base);
  if (variant) return materialize(variant.template, variant.base);
}

export function artificerLimits(data, level) {
  const group = data.classTableGroups[0];
  const value = label => Number(group.rows[level - 1][group.colLabels.indexOf(label)]) || 0;
  return { count: value("Plans Known"), maximum: value(data.source === "EFA" ? "Magic Items" : "Infused Items") };
}

export function choosePlans(resolver, cls, feature) {
  const { loader } = resolver;
  const data = loader.getClass("Artificer", "EFA");
  const { count } = artificerLimits(data, cls.level);
  const options = planOptions(loader, true, cls.level);
  const id = "Magic Item Plans";
  resolver.choose(feature.source, id, count, options, () => {}, feature);
  return { name: id, count, options, progression: data.classTableGroups[0].rows.map((_, i) => artificerLimits(data, i + 1).count) };
}
