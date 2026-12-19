import { readFileSync } from "node:fs";

import { creatureArea } from "./Areas.js";
import { creatureLimit } from "./CreaturePowers.js";
import { formatEntries } from "../../utils/featureSelectability.js";

export const abilities = ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];
export const sizes = ["T", "S", "M", "L", "H", "G"];
const clean = text => text.replace(/\{@(?:atk|atkr|h|actSaveFail|actSaveSuccess)\b[^}]*\}/gi, "")
  .replace(/\{@\w+ ([^}|]+)[^}]*\}/g, "$1").replace(/\s+/g, " ").trim();

// Parse the tags first. Removing them before extracting rolls loses both the
// attack modifier and the distinction between damage dice and the average.
export function creatureAction(entry, cost = "action") {
  const raw = formatEntries(entry.entries ?? [entry])
    .replace(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) \{@variantrule Saving Throw[^}]*\}/gi,
      (_,ability) => "{@actSave " + ability + "}");
  const hit = /\{@hit ([+-]?\d+)\}/i.exec(raw);
  const range = /ranged? (\d+)(?:\/(\d+))?/i.exec(raw);
  const reach = /(?:reach|within) (\d+)/i.exec(raw);
  const legacy = /\{@dc (\d+)\} (\w+) saving throw/i.exec(raw);
  const revised = /\{@actSave (\w+)\} \{@dc (\d+)\}/i.exec(raw);
  const ability = (legacy?.[2] ?? revised?.[1])?.toLowerCase();
  const save = ability ? { dc: Number(legacy?.[1] ?? revised[2]), ability: abilities.find(a => a.startsWith(ability)),
    half: /half (?:as much|the) damage|actSaveSuccess[^.]*half/i.test(raw) } : null;
  const saveAt = legacy?.index ?? revised?.index ?? Infinity;
  const damage = [];
  for (const match of raw.matchAll(/\{@damage ([\d+\-d ]+)\}\)?(?: extra)? (\w+) damage/gi)) {
    // A swarm or a bloodied creature can have two alternative formulas.
    damage.push({ expression: match[1].replace(/\s+/g, ""), type: match[2].toLowerCase(), onSave: match.index > saveAt });
  }
  let damageChoices;
  if (!damage.length) {
    const alt = /\{@damage ([\d+\-d ]+)\}\)? (\w+) or (\w+) damage/i.exec(raw);
    const chromatic = /\{@damage ([\d+\-d ]+)\}\)? damage of a type chosen by [^:]+: ([^.]+)/i.exec(raw);
    if (alt || chromatic) {
      damageChoices = alt ? alt.slice(2).map(t => t.toLowerCase()) : chromatic[2].toLowerCase().split(/, (?:or )?| or /);
      damage.push({ expression:(alt || chromatic)[1].replace(/\s+/g,""), type:damageChoices[0] });
    }
  }
  const fixed = /\{@(?:h|actSaveFail)\}\s*(\d+) (\w+) damage/i.exec(raw);
  if (fixed) damage.unshift({ fixed: Number(fixed[1]), type: fixed[2].toLowerCase(), onSave: fixed.index > saveAt });
  const conditions = [...new Set([...raw.matchAll(/\{@condition ([^}|]+)/gi)].map(m => m[1].toLowerCase()))];
  const restriction = /(?:a |is |one |each )(Tiny|Small|Medium|Large|Huge) or smaller/i.exec(raw);
  const text = clean(raw);
  const area = !hit && save ? creatureArea(text) : undefined;
  const ongoing = /(\d+)(?: \(([^)]+)\))? (\w+) damage at the start of each of /i.exec(text);
  const attached = /attaches to the target/i.test(text);
  const drain = /loses \d+ \(([^)]+)\) hit points due to blood loss/i.exec(text);
  const recurring = ongoing ? { damage: ongoing[2] ? damage.pop() :
    { fixed: Number(ongoing[1]), type: ongoing[3].toLowerCase() } } :
    drain ? { drain: drain[1].replace(/\s+/g,"") } : undefined;
  if (recurring && attached) recurring.detach = /bonus action/i.test(text) ? "bonus" : "move";
  const exclusive = attached || /\b(?:can grapple only one|can't (?:bite|constrict|grab|use .*? on) another|can.t make .*? attacks)\b/i.test(text);
  const recharge = /\{@recharge(?: (\d))?\}/.exec(entry.name ?? "");
  return {
    name: clean((entry.name || "Action").replace(/\{@recharge[^}]*\}/, "")), cost, text, area,
    melee: !!hit && (!range || /reach /i.test(raw)), hit: hit ? Number(hit[1]) : null, reach: Number(reach?.[1] ?? 5),
    range: range && Number(range[1]), longRange: range && Number(range[2] ?? range[1]),
    recharge: recharge && Number(recharge[1] ?? 6), maxSize: restriction?.[1][0].toUpperCase() ?? (/one Small or Tiny creature/i.test(text) ? "S" : undefined),
    limit: creatureLimit(entry.name || "", recharge && Number(recharge[1] ?? 6)),
    damage, damageChoices, save, conditions, recurring, exclusive, failBy: Number(/\{@actSaveFailBy (\d+)\}/i.exec(raw)?.[1]) || undefined,
  };
}

// Older stat blocks list held weapons in their attacks instead of gear.
// Keep natural attacks (claws, jaws, etc.) out of the disarm picker.
const weapon = /^(?:club|dagger|greatclub|handaxe|javelin|light hammer|mace|quarterstaff|sickle|spear|light crossbow|dart|shortbow|sling|battleaxe|flail|glaive|greataxe|greatsword|halberd|lance|longsword|maul|morningstar|pike|rapier|scimitar|shortsword|trident|war pick|warhammer|whip|blowgun|hand crossbow|heavy crossbow|longbow|net|musket|pistol)$/i;

export function creatureRecord(m) {
  const cr = m.cr?.cr ?? m.cr ?? "0";
  const [n, d = 1] = String(cr).split("/").map(Number);
  const trait = (m.trait || []).map(t => ["Death Burst","Stench","Charge","Pounce","Trampling Charge","Dive Attack"].includes(t.name) ?
    creatureAction(t,"trait") : { name:t.name, text:clean(formatEntries(t.entries)) });
  const actions = [["action", "action"], ["bonus", "bonus"], ["reaction", "reaction"]].flatMap(([key, cost]) =>
    (m[key] || []).map(entry => creatureAction(entry, cost)));
  const gear = new Set((m.gear || []).map(g => String(g.item || g).split("|")[0].toLowerCase()));
  const armorItems = [...gear, ...(m.ac[0].from || []).flatMap(s =>
    [...s.matchAll(/\{@item ([^}|]+)/gi)].map(match => match[1]))].filter(name =>
      /shield|mail|plate|breastplate|splint|scale|chain shirt/i.test(name));
  const held = [...new Set(actions.filter(a => a.hit != null &&
    (gear.has(a.name.toLowerCase()) || weapon.test(a.name))).map(a => a.name))];
  const stats = Object.fromEntries(abilities.map(a => [a, m[a.slice(0, 3)]]));
  const defenses = Object.fromEntries(["immune", "conditionImmune", "resist", "vulnerable"].map(key =>
    [key, (m[key] || []).filter(v => typeof v === "string")]));
  const conditional = Object.fromEntries(["immune", "resist", "vulnerable"].map(key =>
    [key, (m[key] || []).filter(v => v && typeof v === "object")]));
  return { name: m.name, source: m.source, conditional, type: m.type.type || m.type, cr: String(cr), rating: n / d,
    size: m.size[0], ac: m.ac[0].ac ?? m.ac[0], hp: m.hp.average, hitDice: m.hp.formula,
    speed: Object.fromEntries(Object.entries(m.speed || {}).filter(([, value]) =>
      Number.isFinite(value?.number ?? value)).map(([key, value]) => [key, value.number ?? value])),
    senses: m.senses || [], passive: m.passive, ...stats, skills: m.skill || {}, saves: m.save || {},
    ...defenses, traits: trait, held, armorItems, actions, description: [...trait, ...actions].map(t => t.name + " · " + t.text).join("\n"),
  };
}

const bestiaries = new Map();
export function creatures(revised, type = "beast") {
  const key = (revised ? "xmm" : "mm");
  if (!bestiaries.has(key)) {
    const file = new URL("../../data/bestiary/bestiary-" + key + ".json", import.meta.url);
    const data = JSON.parse(readFileSync(file, "utf8")).monster;
    // Keep only individual stat blocks with usable HP, AC and a challenge rating.
    const records = data.filter(m => !m._copy && !m.type?.swarmSize && m.type && m.size && m.hp?.average &&
      m.ac?.length && Number.isFinite(m.ac[0].ac ?? m.ac[0]) && m.cr != null);
    bestiaries.set(key, { records, cache: new Map() });
  }
  const { records, cache } = bestiaries.get(key);
  if (!cache.has(type)) cache.set(type, records.filter(m => type === "all" || (m.type.type ?? m.type) === type).map(creatureRecord));
  return cache.get(type);
}
