const abilities = ["str", "dex", "con", "int", "wis", "cha"];

export function raceAbility(race) {
  if (race.lineage !== "VRGR" || race.ability != null) return race.ability;
  return [[2, 1], [1, 1, 1]].map(weights => ({ choose: { weighted: { from: abilities, weights } } }));
}

// Agile Climber is described only in the Goblin heritage's text. The Vampire
// heritage has the same name and book, but no climbing speed.
export function heritageSpeed(child) {
  if (child.raceName === "Goblin" && child.name === "Ixalan" && child.source === "PSX")
    return { climb: 25, ...child.speed };
  return child.speed;
}

// Treat a subrace as a patch. A replacement removes both the original grant
// and its feature text. Never mutate a cached source used by later builds.
export function speciesFor(loader, options, revised) {
  const { race, raceSource = "PHB", subrace, subraceSource } = options;
  const original = race && loader.getRace(race, raceSource);
  if (!original) return {};
  if (options.charCreationOptions?.some(o => o.name === "Doppelganger" && o.source === "IDRotF")) {
    return { raceData: { name: original.name, source: original.source, speed: 30, size: original.size } };
  }
  const base = { ...original };
  const selected = loader.getSubrace(subrace || "Standard", subraceSource || raceSource, base.name, base.source);
  const child = selected && { ...selected };
  if (child) {
    child.speed = heritageSpeed(child);
    for (const [key, replace] of Object.entries(child.overwrite || {})) if (replace) delete base[key];
    const replaced = new Set((child.entries || []).map(e => e.data?.overwrite).filter(Boolean));
    if (replaced.size) base.entries = base.entries?.filter(entry => !replaced.has(entry.name));
    for (const key of ["darkvision", "blindsight", "tremorsense", "truesight"]) if (child[key]) delete base[key];
    if (replaced.has("Damage Resistance")) delete base.resist;
    if (replaced.has("Skill Versatility")) delete base.skillProficiencies;
    if (replaced.has("Menacing")) delete base.skillProficiencies;
    if (replaced.has("Infernal Legacy")) delete base.additionalSpells;
    // This variant repeats the inherited spell list without replacing it.
    if (child.name === "Variant; Infernal Legacy" && child.source === "SCAG") delete child.additionalSpells;
    if (replaced.has("Languages") && child.languageProficiencies) delete base.languageProficiencies;
  }
  if (revised) {
    delete base.ability;
    if (child) delete child.ability;
  } else if (base.lineage === "VRGR") {
    base.ability = raceAbility(base);
    base.languageProficiencies ??= [{ common: true, anyStandard: 1 }];
  }
  return { raceData: base, subraceData: child };
}

export function lineageOptions(resolver, race, source) {
  const char = resolver.character;
  const choose = (label, options, apply) => resolver.choose(source, label, 1, options, apply);
  const trait = (key, value) => char.traitGrants.push({ key, value, source });
  if (race.name === "Custom Lineage" && race.source === "TCE") {
    const { darkvision, skillProficiencies, ...base } = race;
    choose("Variable Trait", ["Darkvision", "Skill Proficiency"], option => {
      if (option === "Darkvision") trait("darkvision", darkvision);
      else resolver.proficiencies({ skillProficiencies }, source);
    });
    return base;
  }
  if (race.name === "Kobold" && race.source === "MPMM") {
    // The named Kobold Legacy group is already resolved from its list.
    const { skillProficiencies, additionalSpells, ...base } = race;
    return base;
  }
  const label = {
    "Aasimar|MPMM": "Celestial Revelation", "Shifter|MPMM": "Shifting", "Shifter|EFA": "Shifting",
    "Faerie|LFL": "Faerie Lineage", "Kithkin|LFL": "Kithkin Lineage",
  }[race.name + "|" + race.source];
  if (label && (race.name !== "Aasimar" || char.getTotalLevel() >= 3)) {
    const options = race._versions.map(version => {
      const entries = [version._mod.entries].flat().find(m => m.mode === "replaceArr")?.items?.entries;
      return { name: version.name.split("; ").at(-1), description: resolver.builder.formatEntries(entries || []) };
    });
    choose(label, options, option => {
      trait(label, option.name);
      const parent = char.features.find(f => f.source === source && f.name === label);
      if (parent) parent.selectedOption = [option.name];
    });
  }
  return race;
}

export function trainingOptions(data) {
  if (data.name === "Carouser" && data.source === "ABH") return { toolProficiencies: [{ anyGamingSet: 1 }] };
  if (data.name === "Custom Background" && data.source === "PHB")
    return { skillToolLanguageProficiencies: [{ anyLanguage: 2 }, { anyLanguage: 1, anyTool: 1 }, { anyTool: 2 }] };
  return {};
}

export function chooseTraining(resolver, data, source) {
  // A list of templates represents alternatives. Keys within a single
  // template are cumulative. Resolve the template before its nested choices.
  const result = { ...data, ...trainingOptions(data) };
  // The second template applies only to someone who knows the fixed language.
  const fallback = { "Clan Crafter|SCAG": "dwarvish", "Cult of the Dragon Initiate|FRHoF": "draconic" }[data.name + "|" + data.source];
  if (fallback) {
    const known = resolver.character.proficiencies.languages.includes(fallback);
    result.languageProficiencies = [data.languageProficiencies[known ? 1 : 0]];
  }
  const custom = data.name === "Custom Background" && data.source === "PHB";
  if (custom) result.languageProficiencies = [];
  for (const [key, label] of [
    ["toolProficiencies", "Tool training"], ["languageProficiencies", "Language training"],
    ["skillToolLanguageProficiencies", "Training package"],
  ]) {
    const entries = result[key];
    if (!entries || entries.length < 2) continue;
    const options = entries.map((entry, i) => {
      const fields = Object.entries(entry).map(([field, value]) => {
        if (field === "choose") return value.from.join(" or ");
        if (value === true) return field;
        const name = field.replace(/^any/, "").replace(/([A-Z])/g, " $1").trim().toLowerCase();
        return value + " " + name + (value > 1 ? "s" : "");
      });
      const name = (i + 1) + ". " + fields.join(" + ");
      if (key === "languageProficiencies" && data.name === "Human (Ixalan)" && data.source === "PSX")
        return { name, label: entry.other ? "Common, a native language and one other" : "Common and one other language", entry };
      // Retain the saved package key while correcting the two-tool option.
      if (custom && key === "skillToolLanguageProficiencies" && i === 2)
        return { name: "3. 1 tool", label: name, entry };
      return { name, entry };
    });
    result[key] = [];
    resolver.choose(source, label, 1, options, option => { result[key] = [option.entry]; });
  }
  return result;
}
