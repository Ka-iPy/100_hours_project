const normalize = value => String(value?.name ?? value).split(/[|#]/)[0].toLowerCase();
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

function itemMatches(item, description) {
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
    case "A gem or crystal worth at least 100 gp": return (type === "GEM" || /gem|crystal/.test(name)) && item.value >= 10000;
    case "A simple or martial weapon": return ["simple","martial"].includes(item.weaponCategory);
    case "A simple or martial weapon with the ammunition property": return properties.includes("A");
    case "A simple or martial weapon with the thrown property": return properties.includes("T");
    default: return name === normalize(description);
  }
}

export function prerequisites(char, requirement, context = {}) {
  const { level = char.getTotalLevel(), selected = [], spells = [], loader, campaigns = char.encounter.campaigns || [], renown = char.encounter.renown } = context;
  if (!requirement || !requirement.length && Array.isArray(requirement)) return result(true);
  const features = char.features.filter(f => f.active && (!f.source?.level || f.source.level <= level));
  const known = [...spells, ...Object.values(char.spellbooks).flatMap(b => [...b.known, ...b.cantripsKnown, ...b.prepared])];
  const categories = () => char.feats.filter(f => f !== context.subject).map(f => loader?.getFeat(f.name, f.source.sourceId.split("|").at(-1))?.category);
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
        return result(includes(actual, value), "Requires " + key + " " + value, !actual.length);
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
        return result((cls ? Math.min(level, char.getClassLevel(cls)) : level) >= min, (cls || "Character") + " level " + min);
      }
      case "ability": return combine(values.map(set => combine(Object.entries(set).map(([a,n]) =>
        result(char.abilityScores.getTotal(a) >= n, a.toUpperCase() + " " + n)), false)), true);
      case "proficiency": return combine(values.map(set => combine(Object.entries(set).map(([kind, name]) => {
        const p = char.proficiencies;
        const items = { armor: p.armor, weapon: p.weapons, tool: p.tools, language: p.languages }[kind];
        if (kind === "skill") return result(!!p.skills[normalize(name)]?.proficient, name + " proficiency");
        return result(!!items && includes(items, name), name + " " + kind + " proficiency", !items);
      }), false)), true);
      case "race": return result(values.some(r => {
        const [base, variant] = normalize(r).split(" (");
        const sub = r.subrace || variant?.replace(/\)$/, "");
        return includes([char.race?.sourceName, char.subrace?.sourceName], base) &&
          (!sub || normalize(char.subrace?.sourceName).includes(normalize(sub)));
      }), labels);
      case "background": return result(values.some(v => includes(char.backgrounds.map(b => b.sourceName), v)), labels);
      case "featCategory": return result(values.some(v => categories().includes(v)), "Feat category " + labels);
      case "exclusiveFeatCategory": return result(!values.some(v => categories().includes(v)), "Already has " + labels);
      case "campaign": return result(values.some(v => includes(campaigns, v)), "Campaign " + labels, !campaigns.length);
      case "feat": case "feature": case "optionalfeature":
        return result(values.every(v => includes(key === "feat" ? char.feats : [...features, ...selected], v)), "Requires " + values.map(normalize).join(" and "));
      case "pact": return result(includes([...features,...selected], "Pact of the " + value), "Pact of the " + value);
      case "spellcasting": case "spellcastingFeature": case "spellcasting2020":
        return result(includes(features, "Spellcasting") || includes(features, "Pact Magic") ||
          key === "spellcasting" && known.length > 0, "Requires spellcasting");
      case "spell": return combine(values.map(v => {
        if (!v.choose) return result(includes(known, v), "Requires " + normalize(v));
        if (v.choose !== "level=0|class=Warlock" || !loader) return result(false, v.entry, true);
        const valid = known.some(s => {
          const data = loader.getSpell(s.name, s.source);
          return data?.level === 0 && (!/damage/i.test(v.entry) || data.damageInflict?.length) && (!/attack roll/i.test(v.entry) || data.spellAttack?.length) &&
            context.warlockCantrips?.has(data.name);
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
  return visit(requirement);
}
