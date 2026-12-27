// Shared by the browser, the LAN host and the tests. No DOM or Node dependencies.
export const abilities = ["str", "dex", "con", "int", "wis", "cha"];
export const passives = ["perception", "insight", "investigation"];
export const damageTypes = ["acid", "bludgeoning", "cold", "fire", "force", "lightning",
  "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];
export const conditions = ["Blinded", "Charmed", "Deafened", "Frightened", "Grappled",
  "Incapacitated", "Invisible", "Paralyzed", "Petrified", "Poisoned", "Prone", "Restrained",
  "Stunned", "Unconscious"];
export const modeNames = ["Prep", "Explore", "Combat"];

// randomUUID is unavailable on HTTP LAN origins. getRandomValues works there too.
export function uid() {
  return [...crypto.getRandomValues(new Uint8Array(12))].map(n => n.toString(16).padStart(2, "0")).join("");
}

export function integer(value, min = 0, max = 1000000, fallback = min) {
  if (value === "" || value == null || !Number.isFinite(Number(value))) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(Number(value))));
}

export const signed = n => n >= 0 ? `+${n}` : String(n);
export const list = value => (Array.isArray(value) ? value : String(value || "").split(","))
  .filter(s => typeof s === "string").map(s => s.trim().toLowerCase()).filter(Boolean);
export const find = (rows, id) => rows.find(row => row.id === id);
export const session = state => find(state.sessions, state.sessionId);
export const scene = state => find(session(state).scenes, session(state).sceneId);
export const actors = state => [...state.party, ...(state.combat?.enemies || [])];
export const actor = (state, id) => find(actors(state), id);
export const active = state => actor(state, state.combat?.active);
export const fullyCovered = map => map.fog.length === map.cols * map.rows;
export const currentMap = state => find(state.maps, (state.mode === "Combat" && state.combat?.mapId) || scene(state).mapId);

export function newScene(name = "Opening scene") {
  return {
    id: uid(), name, notes: "", read: "", goals: "", secrets: "", clues: "",
    npcIds: [], encounterIds: [], mapId: "", skipped: false,
  };
}

export function newSession(name) {
  const first = newScene();
  return {
    id: uid(), name, date: new Date().toISOString().slice(0, 10), recap: "", closed: false,
    notes: "", jots: [], scenes: [first], sceneId: first.id,
  };
}

export function newEncounter(name = "New encounter") {
  return { id: uid(), name, notes: "", treasure: "", mapId: "", lair: "", groups: [] };
}

export function newScreen(edition = "2014") {
  const first = newSession("Session 1");
  return {
    schema: 1, edition, mode: "Prep", clock: 8 * 3600, sessionId: first.id, sessions: [first],
    party: [], monsters: [], npcs: [], encounters: [], combat: null, reports: [],
    journal: "", houseRules: [], pins: [], macros: [], tables: [], maps: [], sounds: [], handouts: [],
    world: { records: [], gold: 0, items: [] }, log: [],
    display: { blank: true, track: false, names: false, health: false, conditions: false,
      treasury: false, card: null, mapId: "", rolls: [] },
    layout: { left: 300, right: 370, pinned: true, panel: "library" }, layouts: [],
  };
}

export function note(state, text) {
  const row = { id: uid(), text, at: Date.now(), clock: state.clock };
  session(state).jots.push(row);
  return row;
}

export function event(state, text, roll = null) {
  const row = { id: uid(), text, at: Date.now(), sessionId: state.sessionId, clock: state.clock, roll };
  state.log.unshift(row);
  state.log.length = Math.min(state.log.length, 1000);
  return row;
}

export function clockText(seconds, withDate = true) {
  const day = Math.floor(seconds / 86400);
  const pad = n => String(Math.floor(n)).padStart(2, "0");
  const date = `Y${Math.floor(day / 360) + 1} · M${Math.floor(day % 360 / 30) + 1} · D${day % 30 + 1}`;
  return (withDate ? `${date} · ` : "") + `${pad(seconds % 86400 / 3600)}:${pad(seconds % 3600 / 60)}`;
}

export function health(a, maxHP = a.maxHP) {
  if (a.dead || a.exhaustion >= 6 || (!a.hp && a.kind === "monster")) return "Dead";
  if (!a.hp) return a.stable ? "Stable" : "Down";
  if (a.hp <= maxHP / 2) return "Bloodied";
  return a.hp === maxHP ? "Unhurt" : "Hurt";
}

// 2024 DMG ch. 4: sum each character's row, with no monster count multiplier.
export const budgets = [
  [0, 0, 0], [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500],
  [500, 750, 1100], [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100],
  [1300, 2000, 2600], [1600, 2300, 3100], [1900, 2900, 4100], [2200, 3700, 4700],
  [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800], [3800, 6100, 9800],
  [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000],
];

// 2014 DMG pp. 82–83. These are lower bounds; the revised budgets are upper bounds.
export const thresholds2014 = [
  [0, 0, 0, 0], [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400],
  [125, 250, 375, 500], [250, 500, 750, 1100], [300, 600, 900, 1400],
  [350, 750, 1100, 1700], [450, 900, 1400, 2100], [550, 1100, 1600, 2400],
  [600, 1200, 1900, 2800], [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500],
  [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400],
  [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500],
  [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700],
];

export function multiplier2014(count, size) {
  if (!count || !size) return 1;
  const band = [1, 2, 6, 10, 14, Infinity].findIndex(top => count <= top);
  return [0.5, 1, 1.5, 2, 2.5, 3, 4, 5][band + (size < 3 ? 2 : size >= 6 ? 0 : 1)];
}

export const challengeXP = Object.fromEntries([
  ...[10, 200, 450, 700, 1100, 1800, 2300, 2900, 3900, 5000, 5900, 7200, 8400, 10000,
    11500, 13000, 15000, 18000, 20000, 22000, 25000, 33000, 41000, 50000, 62000,
    75000, 90000, 105000, 120000, 135000, 155000].map((xp, i) => [String(i), xp]),
  ["1/8", 25], ["1/4", 50], ["1/2", 100],
]);

export function challenge(value) {
  const [n, d = 1] = String(value).split("/").map(Number);
  return Number.isFinite(n / d) ? n / d : 0;
}

export function difficulty(party, groups, edition = "2014", lair = false) {
  const legacy = edition === "2014";
  const levels = party.filter(p => !p.absent).map(p => integer(p.level, 1, 20));
  const matrix = legacy ? thresholds2014 : budgets;
  const labels = legacy ? ["Easy", "Medium", "Hard", "Deadly"] : ["Low", "Moderate", "High"];
  const thresholds = labels.map((_, i) => levels.reduce((sum, level) => sum + matrix[level][i], 0));
  const count = groups.reduce((sum, g) => sum + g.count, 0);
  const xp = groups.reduce((sum, g) => sum + g.count * (lair && g.creature.lairXP != null
    ? g.creature.lairXP : g.creature.xp), 0);
  const significant = groups.reduce((sum, g) => sum + (g.minion ? 0 : g.count), 0);
  const multiplier = legacy ? multiplier2014(significant, levels.length) : 1;
  const adjusted = xp * multiplier;
  const tier = legacy ? thresholds.findLastIndex(n => adjusted >= n) : thresholds.findIndex(n => xp <= n);
  const rating = !levels.length ? "No party" : !count ? "Empty" : labels[tier] || (legacy ? "Trivial" : "Above High");
  const warnings = [];
  if (!levels.length) warnings.push("Add a character or set planning levels to calculate a budget.");
  else {
    if (groups.some(g => challenge(g.creature.cr) > Math.max(...levels))) {
      warnings.push("A creature’s CR exceeds the highest party level. Check its burst damage.");
    }
    if (count > levels.length * 2) warnings.push("More than two enemies per hero. Consider smaller waves.");
    if (count === 1 && levels.length >= 4) warnings.push("A lone foe may be outnumbered. Consider allies or legendary actions.");
    if (adjusted > thresholds.at(-1)) warnings.push(`Above ${labels.at(-1)}. Consider an escape route.`);
  }
  return { labels, thresholds, xp, adjusted, multiplier, count, rating, warnings };
}

export function exhaustion(state, a, roll = "check") {
  const n = a.exhaustion;
  const legacy = state.edition === "2014";
  return {
    penalty: legacy ? 0 : 2 * n,
    disadvantage: legacy && n >= (roll === "check" ? 1 : 3),
    halfHP: legacy && n >= 4,
    speed: legacy ? n >= 5 ? "Speed 0" : n >= 2 ? "Half speed" : "" : n ? `−${n * 5} ft. speed` : "",
  };
}

export function maxHealth(state, a) {
  return exhaustion(state, a).halfHP ? Math.max(1, Math.floor(a.maxHP / 2)) : a.maxHP;
}

export function newActor(data = {}, kind = "pc") {
  const maxHP = integer(data.maxHP ?? data.hp, 1, 1000000, 10);
  const record = {
    id: uid(), kind, name: String(data.name || (kind === "pc" ? "Adventurer" : "Creature")).slice(0, 120),
    source: String(data.source || "Manual"), level: integer(data.level, 1, 20), ac: integer(data.ac, 0, 100, 10),
    maxHP, hp: integer(data.hp, 0, maxHP, maxHP), temp: integer(data.temp), speed: String(data.speed ?? "30 ft."),
    senses: String(data.senses || ""), languages: String(data.languages || ""), dc: integer(data.dc, 0, 100),
    initiative: null, initBonus: integer(data.initBonus, -100, 100, 0), hidden: false, absent: false,
    inspiration: !!data.inspiration, exhaustion: integer(data.exhaustion, 0, 6),
    concentration: String(data.concentration || ""), checks: [], effects: [], reaction: true,
    deathWins: 0, deathLosses: 0, dead: false, stable: false,
    saves: Object.fromEntries(abilities.map(k => [k, integer(data.saves?.[k], -100, 100, 0)])),
    passives: Object.fromEntries(passives.map(k => [k, integer(data.passives?.[k], -100, 100, 10)])),
    immune: list(data.immune), resist: list(data.resist), vulnerable: list(data.vulnerable),
    conditionImmune: list(data.conditionImmune), resources: [], xp: integer(data.xp, 0, 100000000),
    notes: String(data.notes || ""), recharge: [], legendary: 0, legendaryMax: 0, resistance: 0, resistanceMax: 0,
  };
  if (Array.isArray(data.resources)) {
    record.resources = data.resources.filter(r => r?.name).map(r => ({
      id: uid(), name: String(r.name), max: integer(r.max), left: integer(r.left, 0, integer(r.max), integer(r.max)),
      reset: ["short", "long", "turn", "manual"].includes(r.reset) ? r.reset : "long",
    }));
  }
  return record;
}

export function fromMonster(creature, lair = false) {
  const a = newActor({ ...creature, hp: creature.maxHP, xp: lair ? creature.lairXP ?? creature.xp : creature.xp }, "monster");
  a.block = structuredClone(creature);
  a.legendary = a.legendaryMax = integer(lair ? creature.legendaryLair ?? creature.legendary : creature.legendary);
  a.resistance = a.resistanceMax = integer(lair ? creature.resistanceLair ?? creature.resistance : creature.resistance);
  a.recharge = creature.actions.filter(action => action.recharge).map(action => ({
    name: action.name, threshold: action.recharge, ready: true,
  }));
  return a;
}

export function addEffect(state, target, { name, sourceId = "", anchorId = target.id,
  timing = "manual", turns = 1, minutes = 1, linked = false }) {
  const effect = {
    id: uid(), name, sourceId, anchorId, timing, linked,
    remaining: integer(turns, 1, 9999),
    until: timing === "minutes" ? state.clock + 60 * integer(minutes, 1, 1000000) : 0,
  };
  target.effects.push(effect);
  if (["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"].includes(name.toLowerCase())) {
    endConcentration(state, target);
  }
  return effect;
}

export function endConcentration(state, source) {
  source.concentration = "";
  source.checks = [];
  for (const a of actors(state)) a.effects = a.effects.filter(e => !e.linked || e.sourceId !== source.id);
}

export function advanceClock(state, seconds) {
  state.clock = Math.max(0, state.clock + seconds);
  for (const a of actors(state)) {
    if (!a.effects.length) continue;
    a.effects = a.effects.filter(e => {
      if (e.timing !== "minutes" || e.until > state.clock) return true;
      event(state, `${a.name}: ${e.name} expired`);
      return false;
    });
  }
}

export function restoreHP(a, hp) {
  a.hp = integer(hp, 0, a.maxHP);
  if (a.hp > 0) {
    a.deathLosses = a.deathWins = 0;
    a.dead = a.stable = false;
  }
}

export function rest(state, long) {
  advanceClock(state, long ? 28800 : 3600);
  for (const a of state.party) {
    if (a.absent || a.dead) continue;
    if (long) {
      restoreHP(a, a.maxHP);
      a.temp = 0;
      a.exhaustion = Math.max(0, a.exhaustion - 1);
      endConcentration(state, a);
    }
    a.reaction = true;
    for (const r of a.resources) if (r.reset === "short" || (long && r.reset === "long")) r.left = r.max;
  }
}
