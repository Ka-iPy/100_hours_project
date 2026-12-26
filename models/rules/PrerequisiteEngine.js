import { TracedValue } from "../TracedModifier.js";
import { selectionId } from "../../utils/featureSelectability.js";

const normalize = value => String(value?.name ?? value ?? "").split(/[|#]/)[0].trim().toLowerCase();
const list = value => Array.isArray(value) ? value : [value];
const includes = (items, value) => items.some(item => normalize(item) === normalize(value));
const result = (ok, reason, manual = false) => ({ ok, reason: ok ? "" : reason, manual });
function combine(parts, any) {
  const satisfied = parts.filter(p => p.ok);
  const failed = parts.filter(p => !p.ok);
  if (any ? satisfied.length : !failed.length) return result(true);
  return result(false, failed.map(p => p.reason).join(any ? " or " : " and "),
    any ? failed.some(p => p.manual) : failed.every(p => p.manual));
}

export const campaignNames = ["Eberron", "Dragonlance", "Planescape"];

export function setStory(char, campaign, renown) {
  if (campaign && !campaignNames.includes(campaign) || renown != null && (!Number.isSafeInteger(renown) || renown < 0))
    throw Object.assign(new Error("Invalid campaign or renown"), { status: 400 });
  char.encounter.campaigns = campaign ? [campaign] : [];
  char.encounter.renown = renown ?? null;
}

export function campaignEligible(char, entity, source) {
  const paths = entity.prerequisite;
  if (!paths?.length || !paths.every(p => p.campaign)) return true;
  if (paths.some(p => p.campaign.some(name => char.encounter.campaigns?.includes(name)))) return true;
  const held = char.encounter.blockedOrigins ??= [];
  if (!held.includes(source.sourceId)) held.push(source.sourceId);
  return false;
}

export function itemMatches(item, description) {
  const type = item.type?.split("|")[0];
  const name = item.name.toLowerCase();
  const armor = ["HA","MA","LA"].includes(type);
  const properties = (item.property || []).map(p => p.split("|")[0]);
  switch (description.replace(" (requires attunement)", "")) {
    case "A suit of armor": return armor;
    case "A suit of armor or a shield": return armor || type === "S";
    case "A suit of armor or robes": return armor || name.includes("robe");
    case "A shield": return type === "S";
    case "A ring": return type === "RG" || name === "ring";
    case "A helmet": return name.includes("helm");
    case "A pair of boots": return name.includes("boots");
    case "A rod, staff, or wand": return ["RD","WD"].includes(type) || !!item.staff || /rod|staff|wand/.test(name);
    case "A gem or crystal worth at least 100 gp": return (["$G","GEM"].includes(type) || /gem|crystal/.test(name)) && item.value >= 10000;
    case "A simple or martial weapon": return ["simple","martial"].includes(item.weaponCategory);
    case "A simple or martial weapon with the ammunition property": return ["simple","martial"].includes(item.weaponCategory) && properties.includes("A");
    case "A simple or martial weapon with the thrown property": return ["simple","martial"].includes(item.weaponCategory) && properties.includes("T");
    default: return name === normalize(description);
  }
}

export function prerequisites(char, requirement, context = {}) {
  const { level = char.getTotalLevel(), selected = [], spells = [], loader, campaigns = char.encounter.campaigns || [], renown = char.encounter.renown } = context;
  if (!requirement || !requirement.length && Array.isArray(requirement)) return result(true);
  const subject = context.subject?.source;
  const hasSource = source => {
    if (!source) return true;
    if (subject && subject.sourceId === source.sourceId && subject.category === source.category &&
        subject.level === source.level) return false;
    // A class source also records the FINAL class level. For training it
    // represents the first level in that class.
    const at = source.characterLevel ?? (source.category === "class" && source.sourceId?.split("|").length === 2 ? 1 : source.level);
    return !at || at <= level;
  };
  const classLevel = name => char.levelOrder?.length ? char.levelOrder.slice(0, level)
    .filter(c => normalize(c) === normalize(name)).length : Math.min(level, char.getClassLevel(name));
  const features = char.features.filter(f => f.active && f !== context.subject && hasSource(f.source));
  const feats = char.feats.filter(f => f.active !== false && f !== context.subject && hasSource(f.source));
  const known = [...spells, ...Object.entries(char.spellbooks).flatMap(([name,b]) =>
    char.getClassLevel(name) && !classLevel(name) ? [] : [...b.known, ...b.cantripsKnown, ...b.prepared])]
    .filter(spell => hasSource(spell.origin) && (!spell.className || classLevel(spell.className)));
  const categories = () => feats.map(f => f.featCategory ?? loader?.getFeat(f.name, f.source.sourceId.split("|").at(-1))?.category);
  const score = key => {
    const name = Object.keys(char.abilityScores.scores).find(a => a === key || a.slice(0, 3) === key);
    const traced = char.abilityScores.tracedScores[name];
    if (!traced) return -Infinity;
    const eligible = new TracedValue(traced.baseValue);
    eligible.modifiers = traced.modifiers.filter(m => m.sources.every(hasSource));
    return eligible.calculate();
  };
  const matchFeat = value => {
    const [name, book, label] = String(value.name || value).toLowerCase().split("|");
    const variant = label?.match(/\((.+)\)$/)?.[1];
    return feats.some(f => {
      const [base, branch] = normalize(f.name).split("; ");
      if (base !== name || book && normalize(f.source.sourceId.split("|").at(-1)) !== book) return false;
      if (!variant) return true;
      if (branch && [branch, branch + " strike"].includes(variant)) return true;
      const prefix = "feat|" + f.source.sourceId + "|";
      return Object.entries(char.featureSelections).some(([id, choices]) => id.startsWith(prefix) && includes(choices, variant));
    });
  };
  const check = (key, value) => {
    const values = list(value);
    const labels = values.map(v => v?.entry || v?.name || v).join(" or ");
    switch (key) {
      case "alignment": {
        const parts = char.alignment.toLowerCase().split(" ");
        const code = parts[0] === "true" || parts.length === 1 && parts[0] === "neutral" ? "N" : parts.map(word => word[0]).join("").toUpperCase();
        const match = values.includes("NX") ? (values.includes("L") || !code.startsWith("L")) && (values.includes("E") || !code.endsWith("E"))
          : values.length === 1 && values[0] !== "N" ? code.includes(values[0]) : code === values.join("");
        return result(match, "Alignment " + values.join(" "));
      }
      case "creatureType": case "size": {
        const traits = char.traitGrants.filter(t => t.key === key);
        const form = char.encounter.effects.find(e => e.form)?.form;
        const actual = form ? [key === "size" ? form.size : "beast"] :
          key === "size" && char.encounter.effects.some(e => e.key === "Large Form") ? ["L"] : traits.map(t => t.value);
        return result(values.some(v => includes(actual, v)), "Requires " + key + " " + labels, !actual.length);
      }
      case "psionics": return result(char.getClassLevel("Mystic") > 0 ||
        features.some(f => /psionic|psychic blades/i.test(f.name)), "Requires psionics");
      case "note": return result(true);
      case "item": {
        const match = values.some(v => char.equipment.some(e => e.quantity > 0 && itemMatches(e.item, v)));
        // Infusions can be learned before the character acquires the target item.
        return result(match, "Infusion target · " + labels, !match);
      }
      case "other":
        if (value === "No other dragonmark") return result(!categories().includes("D") &&
          !char.feats.some(f => f !== context.subject && /dragonmark|^Mark of /i.test(f.name)), value);
        return result(false, String(value), true);
      case "otherSummary": {
        const rank = /^Renown (\d+)\+/.exec(value.entry);
        if (rank) return result(renown != null && renown >= Number(rank[1]), value.entrySummary, renown == null);
        const style = /^When Gaining the Level (\d+) (Paladin|Ranger) "Fighting Style" Feature/.exec(value.entry);
        if (style) return result(features.some(f => f.name === "Fighting Style" && f.source.level === Number(style[1]) &&
          f.source.sourceId.split("|")[1] === style[2]), value.entry);
        return result(false, value.entry, true);
      }
      case "or": case "and": return combine(values.map(visit), key === "or");
      case "not": {
        const part = visit(value);
        return part.manual ? part : result(!part.ok, "Excluded by " + JSON.stringify(value));
      }
      case "level": {
        const cls = value.class?.name || value.class;
        const min = value.level || value;
        return result((cls ? classLevel(cls) : level) >= min, (cls || "Character") + " level " + min);
      }
      case "ability": return combine(values.map(set => combine(Object.entries(set).map(([a,n]) =>
        result(score(a) >= n, a.toUpperCase() + " " + n)), false)), true);
      case "proficiency": return combine(values.map(set => combine(Object.entries(set).map(([kind, name]) => {
        const p = char.proficiencies;
        const group = kind === "weaponGroup" ? "weapon" : kind;
        const items = { armor: p.armor, weapon: p.weapons, tool: p.tools, language: p.languages }[group];
        if (group === "skill") {
          const skill = normalize(name);
          const sources = p.skillSources[skill] || [];
          return result(!!p.skills[skill]?.proficient && (!sources.length || sources.some(hasSource)), name + " proficiency");
        }
        if (group === "save" || group === "savingThrow") {
          const key = Object.keys(p.savingThrows).find(k => k === name || k.slice(0,3) === name);
          return result(!!p.savingThrows[key] && hasSource(p.saveSources[key]), name + " save proficiency");
        }
        const match = items?.some((item, index) => {
          if (!hasSource(p[group + "Sources"]?.[index])) return false;
          const actual = normalize(item).replace(/ (armor|weapons?)$/, "");
          if (actual === normalize(name).replace(/ (armor|weapons?)$/, "")) return true;
          return kind === "weapon" && loader?.getItem(actual)?.weaponCategory === name;
        });
        return result(!!match, name + " " + group + " proficiency", !items);
      }), false)), true);
      case "race": return result(values.some(r => {
        const [base, variant] = normalize(r).split(" (");
        if (base === "small race") return char.traitGrants.some(t => t.key === "size" && t.value === "S");
        const sub = r.subrace || variant?.replace(/\)$/, "");
        if (base === "elf" && sub && char.race?.sourceId === "Elf|XPHB") {
          const lineage = char.featureSelections[selectionId(char.race, "Spell list")] || [];
          return includes(lineage, sub) || includes(lineage, sub + " Elf");
        }
        return includes([char.race?.sourceName, char.subrace?.sourceName], base) &&
          (!sub || normalize(char.subrace?.sourceName).includes(normalize(sub)));
      }), labels);
      case "background": return result(values.some(v => includes(char.backgrounds.map(b => b.sourceName), v)), labels);
      case "featCategory": return result(values.some(v => categories().includes(v)), "Feat category " + labels);
      case "exclusiveFeatCategory": return result(!values.some(v => categories().includes(v)), "Already has " + labels);
      case "campaign": return result(values.some(v => includes(campaigns, v)), "Campaign " + labels, !campaigns.length);
      case "feat": return result(values.some(matchFeat), "Requires " + values.map(v => v.split("|")[2] || normalize(v)).join(" or "));
      case "feature": case "optionalfeature":
        return result(values.some(v => includes([...features, ...selected], v)), "Requires " + values.map(normalize).join(" or "));
      case "pact": return result(includes([...features,...selected], "Pact of the " + value), "Pact of the " + value);
      case "spellcasting": case "spellcastingFeature": case "spellcasting2020":
        return result(includes(features, "Spellcasting") || includes(features, "Pact Magic") ||
          key === "spellcasting" && known.length > 0, "Requires spellcasting");
      case "spell": return combine(values.map(v => {
        if (!v.choose) return result(includes(known, v), "Requires " + normalize(v));
        if (v.choose !== "level=0|class=Warlock" || !loader) return result(false, v.entry, true);
        const valid = known.some(s => {
          const data = loader.getSpell(s.name, s.source);
          const warlock = s.className === "Warlock" && context.warlockCantrips?.has(data?.name) ||
            char.spellbooks.Warlock?.cantripsKnown.includes(s) || char.spellbooks["Pact of the Tome"]?.cantripsKnown.includes(s);
          return warlock && data?.level === 0 && (!/damage/i.test(v.entry) || data.damageInflict?.length) &&
            (!/attack roll/i.test(v.entry) || data.spellAttack?.length);
        });
        return result(valid, v.entry);
      }), true);
      default: return result(false, "Review " + key + " " + (value.entry || labels), true);
    }
  };
  function visit(node) {
    if (Array.isArray(node)) return combine(node.map(visit), true);
    return combine(Object.entries(node || {}).map(([key,value]) => check(key,value)), false);
  }
  // In these two catalog records the second field qualifies the same feat
  // path. Other top-level alternatives (e.g. Giant Foundling) remain OR.
  if (Array.isArray(requirement) && requirement.length === 2 && requirement[0]?.level === 4 &&
      ["purple dragon rook|frhof","spellfire spark|frhof"].includes(requirement[0].feat?.[0])) {
    return combine(requirement.map(visit), false);
  }
  return visit(requirement);
}
