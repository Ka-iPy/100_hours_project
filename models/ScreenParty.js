import { Character } from "./Character.js";
import { evaluate, movementSpeeds } from "./rules/ModifierEngine.js";
import { newActor, uid } from "../public/js/dm/domain.js";

const names = ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];

// The DM gets the numbers needed at the table, never a copy of the player's
// creation choices, inventory, notes, portrait or private sheet history.
export function sheetActor(char) {
  const { rows } = evaluate(char);
  const values = kind => [...new Set(rows.filter(r => r.active && r.kind === kind).map(r => r.value))];
  const books = Object.entries(char.spellbooks);
  const resources = [];
  let shared = false;
  for (const [name, book] of books) {
    if (book.sharedSlots && shared) continue;
    if (book.sharedSlots) shared = true;
    for (const [level, slots] of Object.entries(book.slots.slots)) {
      if (!slots.max) continue;
      resources.push({ name: `${book.sharedSlots ? "Shared" : name} · L${level} slot`,
        max: slots.max, left: slots.max - slots.used, reset: name.toLowerCase() === "warlock" ? "short" : "long" });
    }
  }
  for (const r of Object.values(char.resources)) {
    const max = r.calculateMax();
    if (max > 0) resources.push({ name: r.name, max, left: r.currentUses,
      reset: ({ shortRest: "short", longRest: "long", turn: "turn" })[r.rechargeType] || "manual" });
  }
  const a = newActor({
    name: char.name, level: char.getTotalLevel(), source: `Character Vault · ${char.revised ? "2024" : "2014"}`,
    hp: char.currentHitPoints, maxHP: char.maxHitPoints, temp: char.tempHitPoints,
    ac: char.calculateArmorClass(), initBonus: char.calculateInitiative(), inspiration: char.inspiration,
    exhaustion: char.exhaustion, concentration: char.encounter.effects.find(e => e.concentration)?.name,
    speed: movementSpeeds(char, rows).map(s => `${s.mode} ${s.feet} ft.`).join(", "),
    senses: [...values("sense"), ...values("darkvision").map(n => `Darkvision ${n} ft.`)].join(", "),
    languages: char.proficiencies.languages.join(", "),
    saves: Object.fromEntries(names.map(k => [k.slice(0, 3), char.abilityScores.getModifier(k) + char.saveBonus(k)])),
    passives: { perception: char.passivePerception, investigation: char.passiveInvestigation,
      insight: 10 + char.skillModifier("insight", "wisdom") },
    dc: Math.max(0, ...books.map(([, b]) => b.spellSaveDC || 0)),
    immune: values("immune"), resist: values("resist"), vulnerable: values("vulnerable"),
    conditionImmune: values("conditionImmune"), resources,
  });
  a.effects = char.conditions.filter(c => typeof c === "string").map(name => ({
    id: uid(), name, timing: "manual", sourceId: "", anchorId: a.id, linked: false,
  }));
  a.deathWins = char.encounter.life?.successes ?? 0;
  a.deathLosses = char.encounter.life?.failures ?? 0;
  a.dead = !!char.encounter.life?.dead;
  a.stable = !!char.encounter.life?.stable;
  return a;
}

export async function memberActor(member) {
  const char = await Character.load(member.characterId);
  if (!char || (char.playerID || char.player) !== member.id) return null;
  return { ...sheetActor(char), sheetId: member.characterId, playerName: member.username, sheetRevision: char.revision };
}
