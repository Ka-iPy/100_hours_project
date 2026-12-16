const focus = { focusSpellcastingHoly: "holy", focusSpellcastingArcane: "arcane", focusSpellcastingDruidic: "druid" };
const categories = { toolArtisan: "AT", instrumentMusical: "INS", setGaming: "GS" };
const cache = new WeakMap();

function matches(item, key) {
  const kind = item.type?.split("|")[0];
  const weapon = /^weapon(Simple|Martial)(Melee)?$/.exec(key);
  if (weapon) return ["M", "R"].includes(kind) && (!weapon[2] || kind === "M") && item.weaponCategory === weapon[1].toLowerCase();
  if (Object.hasOwn(focus, key)) return item.scfType === focus[key];
  return Object.hasOwn(categories, key) && kind === categories[key];
}

export function gearPool(loader, types, revised) {
  const source = revised ? "XPHB" : "PHB";
  const keys = [types].flat();
  const key = source + "|" + keys.join("|");
  if (!cache.has(loader.items)) cache.set(loader.items, new Map());
  const pools = cache.get(loader.items);
  if (!pools.has(key)) {
    const items = loader.items.filter(item => item.source === source && keys.some(k => matches(item, k)));
    pools.set(key, [...new Map(items.map(i => [i.name, i])).values()].sort((a, b) => a.name.localeCompare(b.name)));
  }
  return pools.get(key);
}
