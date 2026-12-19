import { randomInt } from "node:crypto";

import { TracedFeature } from "../Character.js";
import { invalid } from "./ConditionEngine.js";
import { abilities } from "./Creatures.js";
import { grantSpell } from "./GrantedSpells.js";
import { classList } from "./SpellCatalog.js";
import { purchase } from "./Trade.js";

function spellReference(loader, value) {
  const raw = value.entry || value;
  const match = raw.match(/\{@spell ([^}|]+)(?:\|([^}|]*))?/i);
  const source = match?.[2] || "PHB";
  const spell = match && loader.getSpell(match[1], source);
  if (!spell || spell.source !== source) invalid("Missing creature spell " + raw);
  return spell;
}

function randomWizardSpell(char, loader, options) {
  const prior = options.previous?.sidekick?.randomSpell;
  if (!prior && options.preview) return;
  const spells = classList(loader, "Wizard").filter(s => s.level === 1);
  const spell = prior ? spells.find(s => s.name === prior.name && s.source === prior.source) : spells[randomInt(spells.length)];
  if (!spell) invalid("The original Booyahg spell is no longer available.");
  char.sidekick.randomSpell = { name: spell.name, source: spell.source };
  return spell;
}

export function sidekickSpells(char, loader, block, options) {
  const origin = char.race;
  for (const row of block.spellcasting) {
    if (char.sidekick.role && /^Spellcasting\b/.test(row.name)) continue;
    const title = row.name.replace(/\s*\{@recharge.*?\}/, "").replace(/\s*\(\d+\/Day\)/, "");
    const book = block.name + " · " + title;
    const text = row.headerEntries.join(" ");
    const ability = abilities.find(a => a.startsWith(row.ability || "-"));
    char.addFeature(new TracedFeature({ name: "Creature · " + title, source: origin, description: text }));
    const base = { creature: true, slots: false };
    if (/requiring no (?:spell )?components/i.test(text)) base.noComponents = true;
    if (/requiring no material(?: or verbal)? components/i.test(text)) base.noMaterial = true;
    if (/requiring no material or verbal components/i.test(text)) base.noVerbal = true;
    if (text.includes("only its pixie dust")) {
      base.noComponents = true;
      base.intrinsicMaterial = "Pixie dust";
    }
    if (text.includes(" on itself")) base.self = true;
    if (block.name === "Skriss" && block.source === "OotA")
      base.requirement = "Destination is within 30 feet of another member of the Society of Brilliance";
    if (["action","bonus","reaction"].includes(row.displayAs)) base.time = row.displayAs;

    const add = (value, details) => {
      const spell = spellReference(loader, value);
      const grant = { ...base, ...details };
      if (/\(self only\)/i.test(value.entry || value)) grant.self = true;
      if (value.hidden) delete grant.time;
      grantSpell(char, origin, spell, ability, grant, book);
    };
    for (const [level, list] of Object.entries(row.spells || {})) {
      for (const value of list.spells) add(value, { slots: true });
      if (list.slots) char.spellbooks[book].slots.setMax(level, list.slots, origin);
    }
    for (const value of row.will || []) add(value, { atWill: true });
    for (const [key, list] of Object.entries(row.daily || {})) {
      for (const value of list) {
        // "1e" means once each, "1" means one shared casting.
        const pool = key.endsWith("e") ? book + " · " + spellReference(loader, value).name : book;
        add(value, { pool, uses: parseInt(key, 10) });
      }
    }
    for (const [threshold, list] of Object.entries(row.recharge || {})) {
      for (const value of list) add(value, { pool: book, uses: 1, recharge: "shortRest", rechargeDie: Number(threshold) });
    }
    for (const value of row.ritual || []) {
      const ritualGP = block.name === "Magewright" ? 20 * spellReference(loader, value).level : 0;
      add(value, { ritual: true, atWill: true, ritualGP });
    }
    if (block.name === "Booyahg Caster" && block.source === "VGM") {
      const spell = randomWizardSpell(char, loader, options);
      if (spell) grantSpell(char, origin, spell, ability, { ...base, pool: book, uses: 1 }, book);
    }
  }
}

export function payCreatureSpell(char, grant, action, result) {
  if (!grant?.creature) return;
  if (grant.requirement && action.requirementMet !== true) invalid("Confirm the spell's destination requirement.");
  if (grant.requirement) result.requirement = grant.requirement;
  if (grant.intrinsicMaterial) result.components.source = grant.intrinsicMaterial;
  if (!grant.ritualGP) return;
  if (action.materialAvailable !== true)
    purchase(char, { name: "Magewright ritual materials", value: grant.ritualGP * 100, source: char.sidekick.source }, 1);
  result.ritualMaterials = { gp: grant.ritualGP, paid: action.materialAvailable !== true };
}

export function rechargeSidekick(char, roll) {
  if (!char.sidekick) return [];
  const seen = new Set();
  const results = [];
  function recharge(pool, threshold) {
    if (!threshold || seen.has(pool)) return;
    seen.add(pool);
    const resource = char.resources[pool];
    if (resource?.currentUses !== 0) return;
    const die = roll(6);
    const ready = die >= threshold;
    if (ready) resource.currentUses = 1;
    results.push({ recharge: pool, die, ready });
  }
  for (const f of char.features) {
    const limit = f.effects.find(e => e.type === "creaturePower");
    if (limit) recharge(f.name, limit.die);
  }
  for (const book of Object.values(char.spellbooks)) {
    for (const { grant } of [...book.known, ...book.cantripsKnown]) {
      if (grant?.rechargeDie) recharge(grant.pool, grant.rechargeDie);
    }
  }
  char.encounter.lastRecharges = results;
  return results;
}
