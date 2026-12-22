import loader from "../data/loader.js";
import { catalogLinks, linkedPrinting, weaponRules } from "../utils/catalog_links.js";
import { sidekickOptions } from "../models/rules/SidekickCatalog.js";
import { spellQuery } from "../models/rules/AdditionalSpells.js";
import { classList, spellClasses } from "../models/rules/SpellCatalog.js";
import SpellListResolver from "../models/SpellListResolver.js";
import { gearDisplay, gearPlan } from "../models/rules/StartingGear.js";
import { revisedPublication } from "../models/rules/Publications.js";
import { formatEntries, grantedFeatures } from "../utils/featureSelectability.js";
import { Parser, Tags } from "../utils/parser.js";

const validCollections = [
  "races",
  "subraces",
  "backgrounds",
  "feats",
  "classes",
  "subclasses",
  "spells",
  "items",
  "optionalFeatures",
];

// Resolve one printing on demand. The full catalog is too large to embed in every wizard.
export function getClassFeatures(req, res) {
  const { name, source, className, classSource, variant } = req.query;
  const subclass = className !== undefined || classSource !== undefined;
  const catalog = subclass ? loader.getSubclasses() : loader.getClasses();
  const entity = catalog.find(row => row.name === name && row.source === source &&
    (!subclass || (row.className === className && row.classSource === classSource)));
  if (!entity) return res.status(404).json({ error: "Class or subclass not found." });

  const records = subclass
    ? loader.getSubclassFeaturesUpToLevel(className, classSource, name, source, 20)
    : loader.getClassFeaturesUpToLevel(name, source, 20);
  const features = grantedFeatures(records, [variant].flat().filter(Boolean));
  const result = [];
  for (const feature of features) {
    // Some introductions also include the complete text of sibling features.
    const entries = feature.entries.filter(entry => !entry?.className ||
      !features.some(other => other !== feature && other.name === entry.name && other.level === entry.level));
    const description = Tags.stripTags(formatEntries(entries)).trim();
    if (description) result.push({
      name: feature.name, level: feature.level, source: feature.source, description,
      references: catalogLinks(feature),
    });
  }
  return res.json(result);
}

export function getCollection(req, res) {
  const { collection } = req.params;
  const { q } = req.query;
  if ([q, req.query.type, req.query.className].some(Array.isArray)) {
    return res.status(400).json({ error: "Supply each filter once" });
  }

  if (!validCollections.includes(collection)) {
    return res.status(404).json({ error: "Collection not found" });
  }

  let data;
  if (collection === "subclasses") {
    data = loader.getSubclasses(req.query.className);
  } else if (collection === "optionalFeatures") {
    data = loader.getOptionalFeatures(req.query.type);
  } else {
    data = loader[collection];
  }

  if (q) {
    data = loader.search(collection, q, data);
  }

  res.json(data);
}

// Never merge a spell with a name-only compendium row. The two editions
// can have different mechanics, casting times and scaling for the same name.
let spellCatalog;

function formatSpellCatalog() {
  // Keep distinct publications, preferring complete records within each one.
  const spellMap = new Map();
  for (const s of loader.spells) {
    const key = s.name.toLowerCase() + "|" + s.source;
    const existing = spellMap.get(key);
    if (!existing || (!existing.entries && s.entries)) {
      spellMap.set(key, s);
    }
  }

  // Class membership is edition-specific even for shared supplement spells.
  const byEdition = new Map();
  for (const [edition, book] of [["2014", "PHB"], ["2024", "XPHB"]]) {
    for (const spell of spellQuery(loader, "", edition === "2024")) {
      if (!byEdition.has(spell)) byEdition.set(spell, {});
      byEdition.get(spell)[edition] = [];
    }
    for (const name of new Set(loader.classes.map(c => c.name))) {
      for (const spell of classList(loader, name, book)) {
        byEdition.get(spell)?.[edition]?.push(name.toLowerCase());
      }
    }
  }
  const spells = [];
  for (const raw of spellMap.values()) {
    const style = { styleHint: revisedPublication(raw) ? "one" : "classic" };
    const schoolName = Parser.spSchoolAbvToFull(raw.school) || raw.school;
    const classes = spellClasses(loader, raw);
    const description = formatEntries(raw.entries);
    const higherLevels = formatEntries(raw.entriesHigherLevel?.map(row => row.entries || row));
    const castingTime = Parser.spTimeListToFull(raw.time, raw.meta, style);
    const range = Parser.spRangeToFull(raw.range);
    const duration = Parser.spDurationToFull(raw.duration, { isPlainText: true, ...style });
    const components = Parser.spComponentsToFull(raw.components, 0);

    spells.push({
      name: raw.name,
      source: raw.source || "Unknown",
      sourceFull: Parser.sourceJsonToFull(raw.source || "Unknown"),
      level: raw.level,
      school: schoolName,
      classes,
      editions: byEdition.get(raw) || {},
      castingTime,
      range,
      duration,
      components,
      description,
      higherLevels,
      ritual: !!raw.meta?.ritual,
      concentration: raw.duration.some(d => d.concentration),
      type: Parser.spLevelSchoolMetaToFull(raw.level, raw.school, raw.meta, undefined, style),
    });
  }

  return spells.sort((a, b) => a.name.localeCompare(b.name));
}

export function getSpellbook(req, res) {
  const { name, source, school, class: className, level } = req.query;
  const { ruleset } = req.query;
  if ([name, source, school, className, level].some(Array.isArray) ||
      ruleset !== undefined && !["2014", "2024"].includes(ruleset))
    return res.status(400).json({ error: "Choose one edition and one value per filter." });
  spellCatalog ??= formatSpellCatalog();
  let spells = ruleset ? spellCatalog.filter(s => s.editions[ruleset])
    .map(s => ({ ...s, classes: s.editions[ruleset] })) : spellCatalog;

  // Apply filters
  if (name) {
    const q = name.toLowerCase();
    spells = spells.filter((s) => s.name.toLowerCase().includes(q));
  }
  if (source) {
    spells = spells.filter((s) => s.source === source);
  }
  if (school) {
    const q = school.toLowerCase();
    spells = spells.filter((s) => s.school.toLowerCase() === q);
  }
  if (className) {
    const q = className.toLowerCase();
    spells = spells.filter((s) => s.classes.includes(q));
  }
  if (level !== undefined && level !== "") {
    const lvlNum = level === "cantrip" ? 0 : parseInt(level);
    if (!isNaN(lvlNum)) {
      spells = spells.filter((s) => s.level === lvlNum);
    }
  }


  // Collect unique filter values for dropdowns
  const allSources = [...new Set(spells.map((s) => s.source))].sort();
  const allSchools = [...new Set(spells.map((s) => s.school))].sort();
  const allClasses = [...new Set(spells.flatMap((s) => s.classes))].sort();
  const allLevels = [...new Set(spells.map((s) => s.level))].sort((a, b) => a - b);

  res.json({
    spells,
    meta: { sources: allSources, schools: allSchools, classes: allClasses, levels: allLevels },
  });
}

export function getFeatOrigin(req, res) {
  const origin = loader.getFeatOrigin(req.params.name);
  if (!origin) return res.status(404).json({ error: "Origin not found" });
  res.json(origin);
}

export function getSubclassFeatureParent(req, res) {
  const { name, className, subclassShortName } = req.query;
  const parent = loader.getSubclassFeatureParent(
    name,
    className,
    subclassShortName,
  );
  if (!parent) return res.status(404).json({ error: "Parent not found" });
  res.json(parent);
}

export function getSubraceParent(req, res) {
  const { name, raceName, raceSource } = req.query;
  const parent = loader.getSubraceParent(name, raceName, raceSource);
  if (!parent) return res.status(404).json({ error: "Parent not found" });
  res.json(parent);
}

/**
 * GET /api/spells/context/:className/:level
 * Query params: classSource, subclassName, subclassSource
 * Returns the full spell selection context for character creation.
 */
export function getSpellContext(req, res) {
  const { className, level } = req.params;
  const {
    classSource = "PHB",
    subclassName,
    subclassSource,
    abilityMod: abilityModStr,
  } = req.query;
  const charLevel = parseInt(level);
  const abilityMod = parseInt(abilityModStr) || 0;

  if (!className || isNaN(charLevel) || charLevel < 1 || charLevel > 20) {
    return res.status(400).json({ error: "Invalid class name or level" });
  }

  const resolver = new SpellListResolver(loader);
  const context = resolver.getSpellSelectionContext(
    className,
    classSource,
    charLevel,
    subclassName || null,
    subclassSource || null,
    abilityMod,
    req.query.role,
    [req.query.variants].flat().filter(v => typeof v === "string"),
  );

  if (!context) {
    return res.json({ isCaster: false });
  }

  // Build spellList grouped by level (UI expects { "1": [...], "2": [...], ... })
  const spellList = {};
  if (context.spells && context.spells.length > 0) {
    for (const spell of context.spells) {
      const lvl = spell.level || 1;
      if (!spellList[lvl]) spellList[lvl] = [];
      spellList[lvl].push(spell);
    }
  }

  // Build slot map for UI
  const slots = {};
  if (context.spellSlots) {
    for (let i = 0; i < context.spellSlots.length; i++) {
      if (context.spellSlots[i] > 0) {
        slots[i + 1] = { max: context.spellSlots[i], used: 0 };
      }
    }
  }

  // Calculate DC and attack bonus using the actual ability modifier
  const abilityAbbr = (context.spellcastingAbility || "int").toUpperCase();
  const totalLevel = Number(req.query.totalLevel ?? charLevel);
  if (!Number.isInteger(totalLevel) || totalLevel < charLevel || totalLevel > 20)
    return res.status(400).json({ error: "Invalid total level" });
  const profBonus = Math.ceil(totalLevel / 4) + 1;

  res.json({
    isCaster: true,
    casterProgression: context.casterProgression,
    ability: abilityAbbr,
    rawAbility: context.spellcastingAbility,
    acquisitionType: context.acquisitionType,
    maxSpellLevel: context.maxSpellLevel,
    slots,
    maxCantrips: context.numCantrips,
    maxSpells: context.maxSpellLevel ? context.numSelectable : 0,
    numSelectable: context.maxSpellLevel ? context.numSelectable : 0,
    numPrepared: context.numPrepared,
    spellbookSize: context.spellbookSize,
    preparedFormula: context.preparedFormula,
    cantripList: context.cantrips,
    spellList,
    dc: 8 + profBonus + abilityMod,
    attackBonus: profBonus + abilityMod,
    alwaysPrepared: context.alwaysPrepared,
    subclassAlwaysPrepared: context.subclassAlwaysPrepared || [],
    subclassExpandedList: context.subclassExpandedList || [],
  });
}

export async function getSidekicks(req, res) {
  try {
    return res.json(await sidekickOptions());
  } catch (error) {
    console.error("Error listing sidekicks", error);
    return res.status(500).json({ error: "Unable to read creature stat blocks." });
  }
}

export function getStartingEquipment(req, res) {
  const { classSource = "PHB", background, backgroundSource = "PHB" } = req.query;
  const cls = loader.getClass(req.params.className, classSource);
  if (!cls || cls.source !== classSource) return res.status(404).json({ error: "Class not found" });
  const bg = background && loader.getBackground(background, backgroundSource);
  if (background && (!bg || bg.source !== backgroundSource)) return res.status(404).json({ error: "Background not found" });
  return res.json(gearDisplay(loader, gearPlan(loader, cls, bg ? [bg] : [])));
}

// Most mundane weapons store their rules in fields and shared property
// records. Keep unique item text alongside those rules for magic weapons.
function weaponDescription(item, text) {
  const kind = item.type?.split("|")[0];
  if (kind !== "M" && kind !== "R") return text;
  const category = item.weaponCategory ? item.weaponCategory + " " : "";
  const label = category + (kind === "M" ? "melee weapon" : "ranged weapon");
  const stats = [label[0].toUpperCase() + label.slice(1)];
  if (item.dmg1) {
    const damage = Parser.dmgTypeToFull(item.dmgType)?.toLowerCase();
    const dice = item.dmg2 ? item.dmg1 + " (" + item.dmg2 + " with two hands)" : item.dmg1;
    stats.push([dice, damage, "damage"].filter(Boolean).join(" "));
  }
  if (item.range) stats.push("Range " + item.range + " ft.");
  if (item.reload) stats.push("Reload after " + item.reload + " shots");

  const paragraphs = [stats.join(" · "), text || item.detail];
  for (const { type, rule, note } of weaponRules(item)) {
    const body = formatEntries(rule.entries);
    if (!body) continue;
    const title = (type === "itemmastery" ? "Mastery · " : "") + rule.name;
    const prefix = rule.name + "\n";
    const description = body.startsWith(prefix) ? body.slice(prefix.length) : body;
    paragraphs.push(title + (note ? " (" + note + ")" : "") + "\n" + description);
  }
  return paragraphs.filter(Boolean).join("\n\n");
}

export function lookupEntity(req, res) {
  const { type, name, source, hash } = req.query;
  if (typeof type !== "string" || typeof name !== "string" || !name.trim() ||
      source != null && typeof source !== "string" || hash != null && typeof hash !== "string") {
    return res.status(400).json({ error: "Missing type or name" });
  }

  const cleanName = name.trim();
  const cleanSource = source ? source.trim() : null;

  const preferred = cleanSource || (req.query.ruleset === "2024" ? "XPHB" : "PHB");
  let data = null;

  switch (type.toLowerCase()) {
    case "spell":
      data = loader.getSpell(cleanName, preferred);
      break;
    case "item":
      data = loader.getItem(cleanName, preferred);
      if (!cleanSource && data?.source !== preferred) {
        const book = req.query.ruleset === "2024" ? "XDMG" : "DMG";
        const item = loader.getItem(cleanName, book);
        if (item?.source === book) data = item;
      }
      break;
    case "feat":
      data = loader.getFeat(cleanName, preferred);
      break;
    case "race":
      data = loader.getRace(cleanName, preferred);
      break;
    case "background":
      data = loader.getBackground(cleanName, preferred);
      break;
    case "class":
      data = loader.getClass(cleanName, preferred);
      break;
    case "subclass":
    case "subrace":
    case "classfeature":
    case "subclassfeature":
      data = linkedPrinting(type.toLowerCase(), cleanSource, hash);
      if (data?.name !== cleanName) data = null;
      break;
    case "optfeature":
    case "optionalfeature":
    case "language": {
      const page = type.toLowerCase() === "language" ? "language" : "optionalfeature";
      data = loader.getFromCache(page, preferred, cleanName + "|" + preferred);
      if (!data && !cleanSource) data = loader.pCacheAndGetAll(page).find(row =>
        row.name.toLowerCase() === cleanName.toLowerCase());
      break;
    }
    case "itemproperty":
    case "itemmastery":
    case "itemtype":
    case "variantrule":
    case "status":
    case "disease":
    case "skill":
    case "condition":
    case "action":
    case "sense":
      data = loader.getReference(type.toLowerCase(), cleanName, preferred);
      break;
  }

  if (!data || cleanSource && data.source?.toLowerCase() !== cleanSource.toLowerCase()) {
    return res.status(404).json({ error: `${type} not found` });
  }

  const response = {
    ...data,
    revised: revisedPublication(data),
    sourceFull: data.source ? Parser.sourceJsonToFull(data.source) : "",
  };

  response.description = formatEntries([data.entries, data.entriesHigherLevel]);
  if (type.toLowerCase() === "item") response.description = weaponDescription(data, response.description);
  const links = catalogLinks(data);
  if (links.length) response.links = links;

  res.json(response);
}
