import { event, signed, uid } from "./domain.js";

export function die(sides) {
  const values = new Uint32Array(1);
  const limit = 4294967296 - 4294967296 % sides;
  do crypto.getRandomValues(values); while (values[0] >= limit);
  return 1 + values[0] % sides;
}

// Deliberately a dice grammar, never an expression evaluator. Supports mixed
// damage dice, flat modifiers, and keep-high/low, e.g. 4d6kh3 + 1d4 - 2.
export function rollFormula(formula, mode = "normal", random = die) {
  let text = String(formula).trim().toLowerCase().replace(/−/g, "-").replace(/\s+/g, "");
  if (!text || text.length > 160) throw new Error("Enter a formula such as 1d20+4 or 2d6+1d4.");
  if (!/^[+-]/.test(text)) text = "+" + text;
  const terms = [];
  const pattern = /([+-])(?:(\d*)d(\d+)(?:(kh|kl)(\d+))?|(\d+))/y;
  let total = 0, natural = null, count = 0, offset = 0;
  while (offset < text.length) {
    const match = pattern.exec(text);
    if (!match) throw new Error("Use dice, + or −, and optional kh/kl (keep highest/lowest).");
    offset = pattern.lastIndex;
    const [, sign, number, faces, choose, kept, flat] = match;
    const factor = sign === "-" ? -1 : 1;
    if (flat != null) {
      if (+flat > 1000000) throw new Error("Modifier is too large.");
      total += factor * Number(flat);
      terms.push({ sign, value: Number(flat) });
      continue;
    }
    let n = Number(number || 1);
    const sides = Number(faces);
    let keep = choose, k = Number(kept || n);
    if (sides === 20 && n === 1 && !keep && ["adv", "dis"].includes(mode)) {
      n = 2;
      keep = mode === "adv" ? "kh" : "kl";
    }
    count += n;
    if (sides < 2 || sides > 10000 || n < 1 || count > 200 || k < 1 || k > n) {
      throw new Error("Use up to 200 dice with 2–10,000 faces and a valid keep count.");
    }
    const dice = Array.from({ length: n }, () => random(sides));
    const used = keep ? [...dice].sort((a, b) => keep === "kh" ? b - a : a - b).slice(0, k) : dice;
    const value = used.reduce((sum, v) => sum + v, 0);
    total += factor * value;
    terms.push({ sign, sides, dice, used, value });
    if (sides === 20 && used.length === 1 && natural == null) natural = value;
  }
  const detail = terms.map(({ sign, value, dice, used }, i) => {
    const prefix = !i && sign === "+" ? "" : ` ${sign} `;
    if (!dice) return prefix + value;
    return prefix + `[${dice.join(", ")}]` + (used.length < dice.length ? ` → ${used.join(", ")}` : "");
  }).join("");
  return { formula: String(formula).trim(), total, natural, detail, mode };
}

export function d20(bonus, mode = "normal", random = die) {
  return rollFormula(`1d20${signed(bonus)}`, mode, random);
}

export function logRoll(state, label, result, visible = false) {
  const roll = { ...result, visible };
  const row = event(state, label || "Roll", roll);
  if (visible) {
    state.display.rolls.unshift({ id: uid(), label: row.text, total: roll.total, formula: roll.formula, detail: roll.detail });
    state.display.rolls.length = Math.min(6, state.display.rolls.length);
  }
  return row;
}
