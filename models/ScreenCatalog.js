import { readFileSync } from "node:fs";
import { setImmediate } from "node:timers/promises";

import loader from "../data/loader.js";
import { abilities, challenge, challengeXP, signed } from "../public/js/dm/domain.js";
import { formatEntries } from "../utils/featureSelectability.js";
import { itemDescription } from "../utils/item_description.js";
import { Parser, Tags } from "../utils/parser.js";
import { creatureAction } from "./rules/Creatures.js";

const read = file => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), "utf8"));
const printing = source => ["PHB", "MM", "DMG"].includes(source) ? "2014" :
  ["XPHB", "XMM", "XDMG", "XScreen"].includes(source) ? "2024" : "";
const key = (kind, r) => `${kind}:${r.source}:${r.name}`;
const sizes = { T: "Tiny", S: "Small", M: "Medium", L: "Large", H: "Huge", G: "Gargantuan" };

function plain(entry) {
  const text = formatEntries(entry)
    .replace(/\{@h\}/g, "Hit: ")
    .replace(/\{@(?:atk|atkr) ([^}]+)\}/g, (_, type) =>
      `${type.includes("m") ? type.includes("r") ? "Melee or ranged" : "Melee" : "Ranged"} attack:`)
    .replace(/\{@hit ([+-]?\d+)\}/g, (_, bonus) => signed(+bonus))
    .replace(/\{@actSave (\w+)\}/g, (_, ability) => ability.toUpperCase() + " save:")
    .replace(/\{@actSaveFail\}/g, "Failure:").replace(/\{@actSaveSuccess\}/g, "Success:")
    .replace(/\{@actSaveSuccessOrFail\}/g, "Either way:")
    .replace(/\{@recharge(?: (\d))?\}/g, (_, n) => n ? `(Recharge ${n}–6)` : "(Recharge 6)")
    .replace(/\{@scaledamage [^|}]+\|[^|}]+\|([^|}]+)[^}]*\}/g, "$1");
  return Tags.stripTags(text).replace(/\{@(\w+)\}/g, "$1").trim();
}

function spellList(entry) {
  const lines = [entry.headerEntries];
  if (entry.will) lines.push("At will: " + entry.will.join(", "));
  if (entry.ritual) lines.push("Rituals: " + entry.ritual.join(", "));
  for (const [n, spells] of Object.entries(entry.daily || {})) {
    lines.push(`${parseInt(n)}/day${n.endsWith("e") ? " each" : ""}: ${spells.join(", ")}`);
  }
  for (const [level, group] of Object.entries(entry.spells || {})) {
    lines.push(`${level === "0" ? "Cantrips" : `Level ${level} (${group.slots || "—"} slots)`}: ${group.spells?.join(", ")}`);
  }
  return [...lines, entry.footerEntries];
}

function actionBlock(entry, section) {
  const entries = section === "Spells" ? spellList(entry) : entry.entries || [entry];
  const a = creatureAction({ name: entry.name, entries });
  return {
    name: a.name, section, text: plain(entries), hit: a.hit, recharge: a.recharge,
    save: a.save && { ability: a.save.ability?.slice(0, 3), dc: a.save.dc, half: a.save.half },
    damage: a.damage.map(d => ({ formula: d.expression || String(d.fixed), type: d.type })),
  };
}

export function monsterBlock(m) {
  const cr = String(m.cr?.cr ?? m.cr ?? "0");
  const mod = k => Math.floor((m[k] - 10) / 2);
  const pb = Math.max(2, Math.ceil(challenge(cr) / 4) + 1);
  const lr = m.trait?.find(t => t.name?.startsWith("Legendary Resistance"))?.name.match(/(\d+)\/Day(?:, or (\d+)\/Day in Lair)?/i);
  const actions = [
    ["trait", "Traits"], ["action", "Actions"], ["spellcasting", "Spells"], ["bonus", "Bonus actions"],
    ["reaction", "Reactions"], ["legendary", "Legendary actions"], ["mythic", "Mythic actions"],
  ].flatMap(([field, section]) => (m[field] || []).map(entry => actionBlock(entry, section)));
  const defenses = {}, notes = [];
  for (const field of ["immune", "resist", "vulnerable", "conditionImmune"]) {
    const values = m[field] || [];
    defenses[field] = values.filter(v => typeof v === "string");
    for (const v of values.filter(v => typeof v === "object")) {
      notes.push(`${field}: ${v.special || [v.preNote, v[field]?.join(", "), v.note].filter(Boolean).join(" ")}`);
    }
  }
  const movement = Object.entries(m.speed || {}).filter(([, v]) => Number.isFinite(v?.number ?? v))
    .map(([mode, v]) => `${mode === "walk" ? "" : mode + " "}${v.number ?? v} ft.${v.condition ? " " + v.condition : ""}`);
  return {
    id: key("monster", m), name: m.name, source: m.source, page: m.page, edition: printing(m.source), cr,
    xp: m.cr?.xp ?? challengeXP[cr] ?? 0, lairXP: m.cr?.xpLair, type: m.type?.type || m.type,
    size: m.size.map(s => sizes[s]).join(" or "), environment: m.environment || [],
    ac: m.ac[0].ac ?? m.ac[0], maxHP: m.hp.average, hitDice: m.hp.formula,
    initBonus: mod("dex") + (m.initiative?.proficiency || 0) * pb, speed: plain(movement.join(", ")),
    senses: plain(m.senses?.join(", ")), languages: plain(m.languages?.join(", ")),
    scores: Object.fromEntries(abilities.map(k => [k, m[k]])),
    saves: Object.fromEntries(abilities.map(k => [k, Number(m.save?.[k] ?? mod(k))])),
    passives: { perception: m.passive ?? 10 + mod("wis"), insight: 10 + Number(m.skill?.insight ?? mod("wis")),
      investigation: 10 + Number(m.skill?.investigation ?? mod("int")) },
    skills: Object.fromEntries(Object.entries(m.skill || {}).filter(([, v]) => Number.isFinite(Number(v)))),
    ...defenses, notes: plain(notes), actions,
    legendary: m.legendaryActions ?? (m.legendary?.length ? 3 : 0), legendaryLair: m.legendaryActionsLair,
    resistance: Number(lr?.[1] || 0), resistanceLair: lr?.[2] ? Number(lr[2]) : undefined,
    dc: Number(actions.map(a => a.text).join(" ").match(/spell save DC (\d+)/i)?.[1] || 0),
  };
}

function card(kind, row, subtitle, text, extra = {}) {
  return {
    id: key(kind, row), kind, name: row.name, source: row.source, page: row.page,
    edition: printing(row.source), subtitle, text, ...extra,
  };
}

function ruleCards() {
  const rows = [];
  for (const [file, type, label] of [
    ["conditionsdiseases", "condition", "Condition"], ["conditionsdiseases", "status", "Status"],
    ["actions", "action", "Action"], ["skills", "skill", "Skill"], ["senses", "sense", "Sense"],
    ["variantrules", "variantrule", "Glossary"], ["trapshazards", "hazard", "Hazard"],
  ]) {
    for (const r of read(file)[type].filter(r => ["PHB", "XPHB"].includes(r.source))) {
      rows.push(card("rule", r, label, plain(r.entries)));
    }
  }
  // The 2014 PHB keeps many rules in chapters rather than glossary records.
  // Only selected entries and tables are sent to the screen.
  const sections = {
    PHB: ["Advantage and Disadvantage", "Typical Difficulty Classes", "Travel Pace", "Falling",
      "Vision and Light", "Short Rest", "Long Rest", "Surprise", "Cover", "Death Saving Throws",
      "Concentration", "Initiative", "Damage Resistance and Vulnerability", "Temporary Hit Points",
      "Critical Hits", "Passive Checks", "Difficult Terrain", "Saving Throws", "Darkvision", "Movement and Position"],
    DMG: ["Improvising Damage", "Damage Severity by Level", "Object Armor Class", "Object Hit Points"],
    XScreen: ["Typical Difficulty Classes", "Travel Pace", "Improvising Damage", "Light Sources", "Obscured Areas",
      "Travel Terrain", "Visibility Outdoors", "Audible Distance", "Damage Severity and Level", "Object Armor Class", "Object Hit Points"],
  };
  for (const [source, names] of Object.entries(sections)) {
    const seen = new Map();
    function visit(node, page) {
      if (!node || typeof node !== "object") return;
      page = node.page || page;
      const name = node.caption || node.name;
      if (names.includes(name) && (node.entries || node.rows)) {
        const copy = { ...node, colLabels: node.colLabels || node.colLabelRows?.at(-1) };
        const text = plain(node.rows ? copy : node.entries);
        const old = seen.get(name);
        if (!old || node.rows || (!old.table && old.text.length < text.length)) {
          seen.set(name, card("rule", { name, source, page }, node.rows ? "Table" : "Reference", text, { table: !!node.rows }));
        }
      }
      for (const part of Object.values(node)) visit(part, page);
    }
    visit(read("book/book-" + source.toLowerCase()));
    rows.push(...seen.values());
  }
  return [...new Map(rows.filter(r => r.text).map(r => [r.id, r])).values()];
}

function spellCard(s) {
  const detail = [
    Parser.spTimeListToFull(s.time, s.meta, { isStripTags: true }),
    Parser.spRangeToFull(s.range), Parser.spDurationToFull(s.duration),
    Parser.spComponentsToFull(s.components, s.level, { isPlainText: true }),
  ].filter(Boolean).join(" · ");
  const subtitle = `${s.level ? "Level " + s.level : "Cantrip"} · ${Parser.spSchoolAbvToFull(s.school)}`;
  return card("spell", s, subtitle, plain([detail, s.entries, s.entriesHigherLevel]));
}

function itemCard(item) {
  const detail = [item.wondrous && "Wondrous item", item.rarity !== "none" && item.rarity, item.reqAttune && "Attunement",
    item.weight && `${item.weight} lb.`, item.value && `${item.value / 100} gp`].filter(Boolean).join(" · ");
  const text = formatEntries([item.entries, item.additionalEntries]);
  return card("item", item, detail, plain(itemDescription(item, text)));
}

function wildMagic() {
  return read("class/class-sorcerer").subclassFeature
    .filter(f => f.name === "Wild Magic Surge" && ["PHB", "XPHB"].includes(f.source))
    .map(f => {
      const table = f.entries.find(e => e.type === "table");
      const rows = table.rows.map(([range, entry]) => {
        const [lo, hi] = range.split(/[-–]/).map(n => Number(n) || 100);
        return { weight: hi - lo + 1, text: plain(entry) };
      });
      return { id: `wild-${f.source}`, name: "Wild magic", edition: printing(f.source), rows };
    });
}

// Give table updates and autosaves a turn while the first DM opens the library.
async function appendCards(target, rows, format) {
  for (let i = 0; i < rows.length; i += 64) {
    await setImmediate();
    target.push(...rows.slice(i, i + 64).map(format));
  }
}

export async function screenCatalog() {
  if (!loader.spells.length) throw new Error("Load the data catalog first.");
  const monsters = [], cards = ruleCards();
  for (const source of ["mm", "xmm"]) {
    await appendCards(monsters, read("bestiary/bestiary-" + source).monster, monsterBlock);
  }
  await appendCards(cards, loader.spells.filter(s => s.time && s.range && s.duration && !s._copy), spellCard);
  await appendCards(cards, loader.items.filter(i => i.name), itemCard);
  return { monsters, cards, wildMagic: wildMagic() };
}
