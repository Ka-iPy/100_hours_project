const SELECTABLE_PATTERNS = [
  /\bchoose\s+one\s+(feature|option|benefit|maneuver|invocation|skill|language|tool|proficiency|spell|cantrip)/i,
  /\bselect\s+one\s+(feature|option|benefit|maneuver|invocation|skill|language|tool|proficiency|spell|cantrip)/i,
  /\bchoose\s+(a\s+)?(feature|option|benefit|maneuver|invocation|skill|language|tool|proficiency|spell|cantrip)\s+of\s+your\s+choice/i,
  /\bselect\s+(a\s+)?(feature|option|benefit|maneuver|invocation|skill|language|tool|proficiency|spell|cantrip)\s+of\s+your\s+choice/i,
  /\bof\s+your\s+choice.*(?:{@filter|feature|option|benefit|maneuver|invocation)/i,
  /{@filter[^}]*feature[^}]*}\s+of\s+your\s+choice/i,
  /choose\s+(one|a|your)\s+[^.]*\s+from\s+/i,
  /select\s+(one|a|your)\s+[^.]*\s+from\s+/i,
  /\byou\s+may\s+choose\b/i,
  /\byou\s+choose\b.*between\b/i,
  /\byou\s+gain\s+(?:proficiency|expertise)\s+in\s+(?:one|two|\d+)\s+(?:skill|tool|language)s?\s+of\s+your\s+choice/i,
  /\bgain\s+(?:proficiency|expertise)\s+in\s+(?:one|two|\d+)\s+(?:skill|tool|language)s?\s+of\s+your\s+choice/i,
];

const SUBOPTION_PATTERNS = [
  /{@filter[^}]*}\s+of\s+your\s+choice/i,
  /choose\s+one\s+of\s+the\s+following/i,
  /select\s+(?:one|an?)\s+from\s+(?:among\s+)?the\s+(?:list|options|following)/i,
  /choose\s+(?:one|an?)\s+(?:of|from)/i,
];

export function isFeatureSelectable(name, description) {
  if (!description) return false;
  
  if (typeof description !== "string") return !!extractAvailableOptions(description, name)?.length;
  
  for (const pattern of SELECTABLE_PATTERNS) {
    if (pattern.test(description)) {
      return true;
    }
  }
  
  for (const pattern of SUBOPTION_PATTERNS) {
    if (pattern.test(description)) {
      return true;
    }
  }
  
  const hasChoiceIndicators = /\b(choice|choose|select|pick)\b/i.test(description);
  const hasOptionList = /type:\s*["']?list/i.test(description) || 
                        /(?:^|\n)\s*[-*]\s+\w/i.test(description) ||
                        /{(?:type|item)}:\s*["']?\w/i.test(description);
  
  if (hasChoiceIndicators && hasOptionList) {
    return true;
  }
  
  if (/\byou\s+(?:must\s+)?choose\b/i.test(description) && /\bfrom\b/i.test(description)) {
    return true;
  }
  
  return false;
}

export function selectionId(source, featureName) {
  return [source.category, source.sourceId, source.level, featureName].join("|");
}

export function extractAvailableOptions(description, featureName, loader) {
  if (!description) return null;
  if (typeof description !== "string") {
    const entity = Array.isArray(description) ? { name: featureName, entries: description } : description;
    const options = featureGroups(entity, loader).flatMap(group => group.options);
    return options.length ? options : null;
  }
  const options = [];
  for (const [raw, filterType] of description.matchAll(/{@filter[^}]*feature\s+type\s*=\s*([^}|]+)[^}]*}/gi)) {
    options.push({ type: "filter", filterType, raw });
  }
  for (const [raw, name] of description.matchAll(/^\s*[-*]\s+(.+)$/gm)) {
    options.push({ type: "bullet", name: name.trim(), raw });
  }
  return options.length ? options : null;
}

export function needsSubOptionSelection(description) {
  if (!description) return false;
  
  if (typeof description !== "string") return !!extractAvailableOptions(description)?.length;
  const hasList = description.includes('type":"list') || 
                  description.includes('type":"item') ||
                  description.includes('"type":"list"') ||
                  description.includes('"type":"item"');
  
  const hasFilter = /{@filter/i.test(description);
  const hasChoicePhrase = /choose\s+one\s+of\s+/i.test(description) ||
                         /select\s+one\s+of\s+/i.test(description) ||
                         /of\s+your\s+choice/i.test(description);
  
  return (hasList && hasChoicePhrase) || hasFilter;
}

export default {
  isFeatureSelectable,
  extractAvailableOptions,
  needsSubOptionSelection
};

// Keep the tree intact until choices have been identified. In particular, an
// "options" block without a count can just describe powers granted together.
export function formatEntries(node) {
  if (node == null) return "";
  if (Array.isArray(node)) return node.map(formatEntries).filter(Boolean).join("\n");
  if (typeof node !== "object") return String(node);
  if (node.roll) return String(node.roll.exact ?? [node.roll.min, node.roll.max].join("–"));
  if (node.type === "abilityDc" || node.type === "abilityAttackMod") {
    const ability = node.attributes.map(key => key === "spellcasting" ? "spellcasting ability" : key.toUpperCase()).join(" or ");
    const formula = node.type === "abilityDc" ? "save DC = 8 + " : "attack modifier = ";
    return `${node.name} ${formula}proficiency bonus + ${ability} modifier`;
  }
  if (node.rows) {
    const table = [node.caption, node.colLabels, ...node.rows].filter(Boolean)
      .map(row => (row.row || row).map?.(formatEntries).join(" | ") ?? formatEntries(row)).join("\n");
    return [table, formatEntries(node.footnotes)].filter(Boolean).join("\n");
  }
  return [node.name, node.entries, node.entry, node.items, node.text, node.optionalfeature]
    .map(formatEntries).filter(Boolean).join("\n");
}

// The loader also indexes dereferenced alternatives as standalone features.
// Grant only the parent until the player has picked a branch.
export function grantedFeatures(records, variants = []) {
  const selected = new Set(variants);
  const replaces = new Map([
    ["Natural Explorer","Deft Explorer"], ["Natural Explorer improvement","Deft Explorer"],
    ["Favored Enemy","Favored Foe"], ["Favored Enemy improvement","Favored Foe"],
    ["Primeval Awareness","Primal Awareness"], ["Hide in Plain Sight","Nature's Veil"],
    ["Ranger's Companion","Primal Companion"], ["Divine Strike","Blessed Strikes"],
    ["Potent Spellcasting","Blessed Strikes"],
  ]);
  records = records.filter(f => {
    if (f.isClassFeatureVariant) return selected.has(f.name === "Deft Explorer Improvement" ? "Deft Explorer" : f.name);
    if (f.name === "Favored Enemy and Natural Explorer improvements")
      return !selected.has("Favored Foe") || !selected.has("Deft Explorer");
    return !selected.has(replaces.get(f.name));
  }).map(f => {
    if (f.name === "Deft Explorer Improvement" && f.source === "TCE") {
      const benefit = f.entries.find(e => e.name);
      if (benefit) return { ...f, name: benefit.name, entries: benefit.entries };
    }
    if (f.name === "Favored Enemy and Natural Explorer improvements") {
      if (selected.has("Favored Foe")) return { ...f, name: "Natural Explorer improvement", entries: ["Choose an additional favored terrain."] };
      if (selected.has("Deft Explorer")) return { ...f, name: "Favored Enemy improvement", entries: ["Choose an additional favored enemy and language."] };
    }
    return f;
  });
  const alternatives = new Set();
  function collect(node, level) {
    if (!node || typeof node !== "object") return;
    const entries = node.entries || [];
    if (!Array.isArray(entries)) return;
    if (node.type === "options" && node.count) {
      for (const option of entries) alternatives.add([level, option.name].join("|"));
    }
    for (const entry of entries) collect(entry, level);
  }
  for (const record of records) {
    collect(record, record.level);
    if (record.name === "Blessed Strikes" && record.source === "XPHB") {
      for (const opt of record.entries.flatMap(e => e.entries || [])) alternatives.add(record.level + "|" + opt.name);
    }
    if (record.name === "Storm Aura" && record.source === "XGE") {
      for (const level of [3, 6, 14]) {
        for (const name of ["Desert", "Sea", "Tundra"]) alternatives.add(level + "|" + name);
      }
    }
  }
  return records.filter(f => !alternatives.has(f.level + "|" + f.name));
}

export function featureGroups(entity, loader, level = entity.level || 1, owner) {
  const groups = [];
  const progression = owner?.optionalfeatureProgression || [];
  function add(name, entries, count, rule) {
    const step = rule?.progression;
    if (step) {
      count = Array.isArray(step) ? step[level - 1] :
        Object.entries(step).filter(([at]) => Number(at) <= level).at(-1)?.[1] ?? step["*"];
    }
    if (!Number.isInteger(count) || count < 1) return;
    const options = new Map();
    for (let item of entries) {
      if (item.optionalfeature) {
        const [title, book = "PHB"] = item.optionalfeature.split("|");
        item = loader?.getOptionalFeatures().find(o => o.name === title && o.source === book);
      }
      if (!item?.name || options.has(item.name)) continue;
      // The embedded copies omit mechanical fields from the source records.
      if (["Elemental Disciplines", "Runes"].includes(name) && loader) {
        const base = item.name.split(" (")[0];
        const record = loader.getOptionalFeatures(name === "Runes" ? "RN" : "ED").find(o => o.name === base && o.source === item.source);
        if (record) item = { ...record, name: item.name };
      }
      const required = item.prerequisite?.map(p => p.level?.level || p.level || 0);
      if (required?.length && required.every(min => min > level)) continue;
      options.set(item.name, {
        name: item.name, source: item.source,
        description: formatEntries(item.entries || item.entry), entity: item,
      });
    }
    if (options.size) groups.push({
      id: "feature_choice_" + name, name, type: "FEATURE", count, progression: step,
      options: [...options.values()], description: formatEntries(entity.entries),
    });
  }

  function walk(node, title) {
    const name = node.name || title;
    const entries = node.entries || [];
    if (!Array.isArray(entries)) return;
    const text = entries.filter(e => typeof e === "string").join(" ");
    const rule = progression.find(p => (name === "Infusions Known" && p.name === "Infusions") || (name === "Rune Carver" && p.name === "Runes") || p.name === name || p.name + " Options" === name ||
      p.name.replace(/s$/, "") + " Options" === name);
    if (/you gain one of the following (?:feature )?options of your choice/i.test(text)) {
      const named = entries.flatMap(e => e.type === "entries" ? e.entries || [] : []).filter(e => e.name);
      if (named.length >= 2) add(name, named, 1);
    }
    for (const child of entries) {
      if (!child || typeof child !== "object") continue;
      if (child.type === "options") {
        if (child.count) add(rule?.name || name, child.entries, child.count, rule);
        if (name === "Storm Aura" && entity.name === name) add(name, child.entries, 1);
      } else if (child.type === "table" && child.colLabels?.[0] === "Dragon" &&
          child.colLabels[1] === "Damage Type" && /choose/i.test(text)) {
        add(name, child.rows.map(([dragon, damage, breath]) => ({
          name: dragon, entry: [damage, breath].filter(Boolean).join(" · "), resist: [damage.toLowerCase()],
        })), 1);
      } else if (child.type === "list" && /(?:choose|select) one of the following/i.test(text)) {
        add(name, child.items, 1);
      } else if (child.entries) walk(child, name);
    }
    if (!loader || entries.some(e => e.type === "options")) return;
    if (/\|feats\|category=FS\b/i.test(text)) {
      const extra = { Paladin: "FS:P", Ranger: "FS:R" }[entity.className];
      add(name, loader.getFeats().filter(f => f.category === "FS" || (extra && f.category === extra)), 1);
    }
    // Dedicated option blocks on the same class take priority over links.
    if (rule && (name === "Infusions Known" || /\|optionalfeatures\|feature type=/i.test(text)) &&
        !/\|source=XPHB/i.test(text)) {
      add(name, rule.featureType.flatMap(type => loader.getOptionalFeatures(type))
        .filter(o => o.source !== "XPHB"), 1, rule);
    }
  }
  if (entity.name === "Weapon Mastery" && owner && loader) {
    const table = owner.classTableGroups?.find(t => t.colLabels?.includes("Weapon Mastery"));
    const count = Number(table?.rows[level - 1]?.[table.colLabels.indexOf("Weapon Mastery")] || 2);
    const options = loader.items.filter(item => {
      if (!item.weapon || item.source !== "XPHB" || !item.mastery?.every(m => typeof m === "string") || !item.weaponCategory) return false;
      if (owner.name === "Barbarian") return item.type === "M|XPHB";
      if (owner.name === "Rogue" && item.weaponCategory === "martial") {
        return item.property?.some(p => ["L|XPHB", "F|XPHB"].includes(p));
      }
      return true;
    });
    add(entity.name, options.map(item => ({
      name: item.name, entry: item.mastery.map(m => m.split("|")[0]).join(", "), source: item.source,
    })), count);
  }
  walk(entity, entity.name);
  if (loader) {
    // Feats and Superior Technique use a wildcard instead of an unlock
    // level. The legacy Champion points back to the Fighter's list in prose.
    const rules = (entity.optionalfeatureProgression || []).filter(p => p.progression?.["*"]);
    if (entity.name === "Additional Fighting Style" && entity.source === "PHB") {
      rules.push(...progression.filter(p => p.name === "Fighting Style"));
    }
    for (const rule of rules) {
      const entries = rule.featureType.flatMap(type => loader.getOptionalFeatures(type))
        .filter(o => o.source !== "XPHB");
      add(entity.name === "Additional Fighting Style" ? entity.name : rule.name, entries, 1, rule);
    }
  }
  return groups;
}
