import { integer, newActor, uid } from "./domain.js";

// Read the saved totals without instantiating a player character or accepting
// any owner, actor or resource identifiers from an imported file.
function traced(value, fallback) {
  if (typeof value === "number") return value;
  if (!Number.isFinite(value?.baseValue)) return fallback;
  let base = value.baseValue, stack = 0, cap = Infinity, floor = -Infinity;
  for (const mod of value.modifiers || []) {
    if (!Number.isFinite(mod?.value)) continue;
    if (mod.stacking === "replace") base = mod.value;
    if (mod.stacking === "stack") stack += mod.value;
    if (mod.stacking === "max") cap = Math.min(cap, mod.value);
    if (mod.stacking === "min") floor = Math.max(floor, mod.value);
  }
  return Math.max(floor, Math.min(cap, base + stack));
}

function vaultInput(data) {
  const names = ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];
  const bonus = traced(data.proficiencyBonus, 2);
  const mod = k => Math.floor((traced(data.abilityScores?.tracedScores?.[k], data.abilityScores?.scores?.[k] ?? 10) - 10) / 2);
  const saves = Object.fromEntries(names.map(k => [k.slice(0, 3),
    mod(k) + (data.proficiencies?.savingThrows?.[k] ? bonus : 0)]));
  const insight = data.proficiencies?.skills?.insight;
  const books = Object.values(data.spellbooks || {});
  const resources = Object.values(data.resources || {}).map(r => ({
    name: r.name, max: traced(r.maxUses, 0), left: r.currentUses, reset: r.rechargeType === "shortRest" ? "short" : "long",
  })).filter(r => r.max > 0);
  let shared = false;
  for (const [key, book] of Object.entries(data.spellbooks || {})) {
    if (book.sharedSlots && shared) continue;
    if (book.sharedSlots) shared = true;
    for (const [level, slot] of Object.entries(book.slots?.slots || {})) {
      if (slot.max) resources.push({ name: `${key} · L${level} slot`, max: slot.max,
        left: slot.max - slot.used, reset: key.toLowerCase() === "warlock" ? "short" : "long" });
    }
  }
  const traits = kind => (data.traitGrants || []).filter(t => t.key === kind).map(t => t.value);
  return {
    name: data.name, level: (data.classes || []).reduce((sum, c) => sum + integer(c.level, 1, 20), 0),
    ac: traced(data.armorClass, 10), initBonus: traced(data.initiative, mod("dexterity")),
    hp: data.currentHitPoints, maxHP: data.maxHitPoints, temp: data.tempHitPoints,
    speed: traced(data.speed, 30) + " ft.", inspiration: data.inspiration, exhaustion: data.exhaustion,
    resources, saves, passives: { perception: data.passivePerception, investigation: data.passiveInvestigation,
      insight: 10 + mod("wisdom") + (insight?.proficient ? bonus * (insight.expertise ? 2 : 1) : 0) },
    dc: Math.max(0, ...books.map(b => b.spellSaveDC || 0)), languages: data.proficiencies?.languages?.join(", "),
    resist: traits("resist"), immune: traits("immune"), vulnerable: traits("vulnerable"), conditionImmune: traits("conditionImmune"),
  };
}

export function importParty(input) {
  const rows = Array.isArray(input) ? input : input?.party ?? [input];
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) throw new Error("Choose a file with 1–100 characters.");
  return rows.map(row => {
    if (!row || typeof row.name !== "string" || !row.name.trim()) throw new Error("Each character needs a name.");
    const a = newActor({ ...(row.maxHitPoints != null ? vaultInput(row) : row), source: "JSON import" });
    for (const effect of row.conditions || row.effects || []) {
      const name = typeof effect === "string" ? effect : effect?.name;
      if (typeof name === "string") a.effects.push({ id: uid(), name, timing: "manual", anchorId: a.id });
    }
    return a;
  });
}

// One line per result or CSV with an optional numeric weight / inclusive range
// as its first column. Quoted commas, newlines and escaped quotes are preserved.
export function parseTable(text) {
  const rows = [];
  let cell = "", fields = [], quoted = false;
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"' && quoted && source[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"' && (quoted || cell.trim() === "")) quoted = !quoted;
    else if (!quoted && (ch === "\n" || ch === "," || ch === "\t")) {
      fields.push(cell.trim());
      cell = "";
      if (ch !== "\n") continue;
      const first = fields[0];
      if (!rows.length && /^(weight|range|roll|d\d+)$/i.test(first) && fields.length > 1) { fields = []; continue; }
      const match = fields.length > 1 && first.match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
      let weight = 1;
      if (match) {
        fields.shift();
        weight = match[2] ? (+match[2] || 100) - Number(match[1]) + 1 : Number(match[1]);
      }
      const result = fields.join(", ").trim();
      if (result) rows.push({ weight, text: result });
      fields = [];
    } else cell += ch;
  }
  if (quoted) throw new Error("An opening quote is missing its closing quote.");
  if (!rows.length || rows.length > 2000 || rows.some(r => !(r.weight > 0 && r.weight <= 10000))) {
    throw new Error("Use 1–2,000 rows with weights of 1–10,000.");
  }
  return rows;
}
