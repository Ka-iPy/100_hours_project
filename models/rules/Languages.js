// Selections and saves use lower-case names. Prefer the current edition's
// printing for display when the same language occurs in multiple books.
const cache = new WeakMap();

export function languageCatalog(loader, revised) {
  const book = revised ? "XPHB" : "PHB";
  const rows = loader.languages;
  if (!cache.has(rows)) cache.set(rows, new Map());
  const editions = cache.get(rows);
  if (editions.has(book)) return editions.get(book);

  const index = new Map();
  const core = source => source === book ? 2 : ["PHB", "XPHB"].includes(source) ? 1 : 0;
  function record(label, source, type, parent) {
    const name = label.toLowerCase();
    if (index.has(name) && core(index.get(name).source) >= core(source)) return;
    const standard = source === book && type === "standard";
    const hint = parent ? parent + " dialect" : type;
    index.set(name, { name, label, source, standard, hint });
  }
  for (const row of rows) {
    record(row.name, row.source, row.type);
    for (const dialect of row.dialects || []) record(dialect, row.source, null, row.name);
  }
  const catalog = [...index.values()].sort((a, b) =>
    Number(b.standard) - Number(a.standard) || a.name.localeCompare(b.name));
  editions.set(book, catalog);
  return catalog;
}

// Some records encode specific languages as "other". Resolve the named
// language from that printing, without modifying the shared catalog.
const named = {
  "Kalashtar|ERLW": "quori", "Kor|PSZ": "kor silent speech",
  "Shade Fanatic|ALRageOfDemons": "netherese",
  "Simic Hybrid|GGR": "vedalken", "Boros Legionnaire|GGR": "minotaur",
  "Golgari Agent|GGR": "kraul", "Izzet Engineer|GGR": "vedalken",
  "Selesnya Initiate|GGR": "loxodon",
  "Ixalan; Blue|PSX": "merfolk", "Ixalan; Green|PSX": "merfolk",
};

export function languageRows(data) {
  return (data.languageProficiencies || []).map(row => {
    if (!row.other && !row.choose?.from?.includes("other")) return row;
    const name = named[data.name + "|" + data.source] || data.name.split(" (")[0].toLowerCase();
    if (row.choose) return { ...row, choose: { ...row.choose,
      from: row.choose.from.map(value => value === "other" ? name : value) } };
    const { other, ...fixed } = row;
    if (data.name === "Human (Ixalan)") return fixed;
    return { ...fixed, [name]: true };
  });
}

export function grantKnownLanguages(prof, rows, source) {
  for (const row of rows) {
    for (const [name, fixed] of Object.entries(row)) {
      if (fixed === true) prof.addLanguage(name, source);
    }
  }
}

// Reserve fixed languages before building any elective lists. Otherwise an
// early choice can spend a slot on a language a later feature always grants.
export function startingLanguages(char, loader, race, subrace) {
  const fixed = [[race, char.race], [subrace, char.subrace]];
  for (const bg of char.backgrounds) {
    if (!char.encounter.blockedOrigins?.includes(bg.sourceId))
      fixed.push([loader.getBackground(...bg.sourceId.split("|")), bg]);
  }
  for (const [data, source] of fixed) {
    if (data?.languageProficiencies?.length === 1)
      grantKnownLanguages(char.proficiencies, languageRows(data), source);
  }
  const grants = new Map([
    ["Thieves' Cant", "thieves' cant"], ["Druidic", "druidic"],
    ["Speech of the Woods", "sylvan"], ["Dragon Ancestor", "draconic"], ["Wind Speaker", "primordial"],
  ]);
  for (const feature of char.features) {
    if (!feature.active || !["class", "subclass"].includes(feature.source?.category)) continue;
    const language = grants.get(feature.name);
    if (language) char.proficiencies.addLanguage(language, feature.source);
  }
}
