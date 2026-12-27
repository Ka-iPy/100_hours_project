import { abilities, challenge, challengeXP, find, integer, list, signed, uid } from "./domain.js";
import {
  $, area, button, check, choice, chip, empty, fieldGrid, group, h, input, label, number,
  options, row, safeName, select, stack, title, tool,
} from "./ui.js";

const kinds = { rule: "Rules", monster: "Monsters", spell: "Spells", item: "Items", npc: "NPCs", scene: "Scenes",
  world: "World", encounter: "Encounters", table: "Tables", session: "Sessions", actor: "Party", handout: "Handouts", map: "Maps" };
const aliases = {
  "typical dcs": "Typical Difficulty Classes", "death saves": "Death Saving Throws", "death save": "Death Saving Throw",
  "improvised damage": "Improvising Damage", "light and vision": "Vision and Light", "resting": "Long Rest",
  "vision": "Obscured Areas", "concentrating": "Concentration", "concentration save": "Concentration",
};
const lower = s => String(s || "").toLowerCase();
const regexEscape = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const shortRules = ["Cover", "Concentration", "Initiative", "Death Saving Throw",
  "Death Saving Throws", "Typical Difficulty Classes", "Travel Pace", "Improvising Damage", "Falling",
  "Vision and Light", "Obscured Areas", "Short Rest", "Long Rest"];
const sessionText = r => [r.recap, ...r.jots.map(n => n.text)].join(" ");
const sceneText = r => [r.read, r.goals, r.secrets, r.clues].join(" ");
export const pageSize = 24;

function searchText(r) {
  return lower([r.name, r.subtitle, r.type, r.text, r.source, r.edition, r.environment?.join(" "),
    r.actions?.map(a => a.name).join(" "), r.notes].filter(Boolean).join(" "));
}

function byName(rows) {
  return rows.map(r => ({ r, name: lower(r.name) })).sort((a, b) => a.r.name.localeCompare(b.r.name));
}

export class Library {
  constructor(catalog = { cards: [], monsters: [], wildMagic: [] }) {
    this.catalog = catalog;
    this.printed = [...catalog.cards, ...catalog.monsters.map(m => ({ ...m, kind: "monster" }))];
    this.filters = {};
    for (const field of ["type", "size", "environment", "cr"]) {
      const values = catalog.monsters.flatMap(m => field === "size" ? m.size.split(" or ") : m[field]);
      this.filters[field] = [...new Set(values)].sort(field === "cr" ? (a, b) => challenge(a) - challenge(b) : undefined);
    }
    this.texts = new WeakMap();
    this.books = byName(this.printed);
    this.printIndex = new Map(this.printed.map(r => [r.id, r]));
  }

  refresh(state) {
    if (this.edition !== state.edition) {
      this.edition = state.edition;
      this.matched = this.printed.filter(r => !r.edition || r.edition === state.edition);
      this.rules = new Map(this.matched.filter(r => r.kind === "rule").map(r => [lower(r.name), r]));
      const keywords = [...this.rules.keys()].filter(k => k.length > 3 &&
        !["object", "ally", "creature", "character sheet", "magic", "monster", "enemy", "campaign", "skill"].includes(k));
      this.keywords = keywords.length
        ? new RegExp(`\\b(${keywords.sort((a, b) => b.length - a.length).map(regexEscape).join("|")})\\b`, "gi")
        : null;
      this.names = new Map();
      for (const r of [...this.printed, ...this.matched]) this.names.set(lower(r.name), r);
      for (const r of this.matched.filter(r => r.edition && r.kind !== "rule")) this.names.set(lower(r.name), r);
    }
    this.local = [];
    const add = (rows, kind, subtitle, details) => {
      for (const r of rows) this.local.push({ ...r, kind, subtitle, text: details?.(r) || r.text });
    };
    add(state.monsters, "monster", "Homebrew");
    add(state.houseRules, "rule", "House rule");
    add(state.npcs, "npc", "NPC", r => [r.voice, r.goal, r.secret, r.location].join(" "));
    add(state.world.records, "world", "World", r => r.body);
    add(state.tables, "table", "Custom table");
    add(state.encounters, "encounter", "Encounter");
    add(state.maps, "map", "Map");
    add(state.party, "actor", "Party");
    add(state.handouts, "handout", "Handout", r => r.body);
    add(state.sessions, "session", "Session", sessionText);
    for (const s of state.sessions) add(s.scenes, "scene", s.name, sceneText);
    this.campaign = byName(this.local);
    this.localIndex = new Map(this.local.map(r => [r.id, r]));
    this.localNames = new Map(this.local.map(r => [lower(r.name), r]));
  }

  updateText(path, value) {
    const [kind, id, key] = path.split(":");
    const record = this.localIndex.get(id);
    if (!record || record.kind !== kind) return;
    record[key] = value;
    if (key !== "notes") record.text = kind === "session" ? sessionText(record) : sceneText(record);
    this.texts.delete(record);
  }

  updateParty(party) {
    // A turn can change conditions, but never renames a character or
    // changes searchable text. Keep the existing results and name index.
    for (const a of party) {
      const record = this.localIndex.get(a.id);
      if (record?.kind === "actor") Object.assign(record, a, { kind: "actor" });
    }
  }

  get(id) {
    return this.localIndex.get(id) || this.printIndex.get(id);
  }

  byName(name) {
    return this.localNames.get(lower(name)) || this.names.get(lower(name));
  }

  indexText(record) {
    if (!this.texts.has(record)) this.texts.set(record, searchText(record));
    return this.texts.get(record);
  }

  search(query, kind = "", edition = "current", filters = {}, limit = 80) {
    const target = lower(query).trim();
    const phrase = lower(aliases[target] || target);
    const words = target.split(/\s+/);
    // Preserve alphabetical order within a rank. Exact names, prefixes and
    // substrings outrank body text, so most queries never scan the books.
    const buckets = Array.from({ length: 3 }, () => [[], [], [], []]);
    const bodies = [[], [], [], []];
    let named = 0;
    for (const source of [this.campaign, this.books]) {
      const printed = source === this.books;
      const printing = edition === "current" ? printed && this.edition : edition;
      for (const entry of source) {
        const { r, name } = entry;
        if (kind && r.kind !== kind) continue;
        if (printing && r.edition && r.edition !== printing) continue;
        if (kind === "monster" && ((filters.cr && r.cr !== filters.cr) || (filters.type && r.type !== filters.type) ||
            (filters.size && !r.size.split(" or ").includes(filters.size)) ||
            (filters.environment && !r.environment.includes(filters.environment)))) continue;
        const priority = (r.edition && r.edition !== this.edition ? 2 : 0) + Number(printed);
        const rank = name === target || name === phrase ? 0 : name.startsWith(target) ? 1 : name.includes(target) ? 2 : 3;
        if (rank === 3) {
          if (named < limit) bodies[priority].push(r);
        } else {
          if (buckets[rank][priority].length < limit) buckets[rank][priority].push(r);
          named++;
        }
      }
    }
    const result = buckets.flat(2).slice(0, limit);
    if (result.length === limit) return result;
    for (const group of bodies) {
      for (const r of group) {
        const text = this.indexText(r);
        if (words.every(w => text.includes(w))) result.push(r);
        if (result.length === limit) return result;
      }
    }
    return result;
  }

  // Escape every text run separately. Notes and imported content are plain
  // text, including strings that resemble HTML or 5etools tags.
  rich(value) {
    const raw = String(value || "");
    const link = (r, text) => r ? button("reference", text, r.id, "rule-link") : h(text);
    const keywords = text => {
      if (!this.keywords) return h(text);
      let offset = 0, rendered = "";
      for (const match of text.matchAll(this.keywords)) {
        rendered += h(text.slice(offset, match.index)) + link(this.rules.get(lower(match[0])), match[0]);
        offset = match.index + match[0].length;
      }
      return rendered + h(text.slice(offset));
    };
    let html = "", end = 0;
    const token = /@\{([^}\n]+)\}|@([\p{L}\d][^@\n]{0,119})|\b(?:\d{0,3}d\d{1,4}(?:\s*[+-]\s*\d+(?:d\d+)?)*)\b/giu;
    for (const match of raw.matchAll(token)) {
      if (match.index < end) continue;
      html += keywords(raw.slice(end, match.index));
      end = match.index + match[0].length;
      if (match[1]) html += link(this.byName(match[1]), match[1]);
      else if (match[2]) {
        const fragment = match[2];
        const names = fragment.split(/(?=[\s.,;:!?()[\]])/);
        let found, name;
        while (names.length) {
          name = names.join("").trimEnd();
          found = this.byName(name);
          if (found) break;
          names.pop();
        }
        if (found) html += link(found, name) + keywords(fragment.slice(name.length));
        else html += h(match[0]);
      } else html += button("quick-roll", match[0], match[0], "rule-link");
    }
    return html + keywords(raw.slice(end));
  }
}

export function navigate(app, id) {
  const r = app.library.get(id);
  if (!r) throw new Error("This reference is no longer available.");
  if (r.kind === "scene") return app.actions["scene-go"](app, id);
  const reference = ["rule", "item", "spell", "monster"].includes(r.kind);
  if (reference) app.ui.recent = [id, ...(app.ui.recent || []).filter(key => key !== id)].slice(0, 3);
  app.panel(reference ? "reference" : r.kind, id);
}

function resultRow(app, r) {
  const monster = r.kind === "monster";
  const detail = monster ? `CR ${r.cr} · ${r.size} ${r.type}` : r.subtitle || kinds[r.kind];
  return choice("reference", r.id, r.name, detail, r.source || (monster ? "Homebrew" : ""));
}

export function results(app) {
  const { query, kind, editionFilter, filters, limit } = app.ui;
  const matches = app.library.search(query, kind, editionFilter, filters, limit + 1);
  if (!matches.length) return app.ui.catalogStatus === "ready"
    ? empty("No matches. Try a different name or printing.") + button("search", "Clear search and filters") : "";
  return matches.slice(0, limit).map(r => resultRow(app, r)).join("") +
    (matches.length > limit ? button("more-results", "Show more") : "");
}

export function renderLibrary(app) {
  const { kind, query, filters, editionFilter } = app.ui;
  const { library, s } = app;
  const home = !kind && !query;
  const search = `<div class="library-search"><input type="search" id="find" class="full" value="${h(query)}"
    placeholder="Find a rule, spell, NPC…" aria-label="Search library and campaign" aria-controls="library-results"
    autocomplete="off" spellcheck="false" enterkeyhint="search"></div>`;
  const notice = app.ui.catalogStatus === "error"
    ? `<div class="box stack" role="alert">Books unavailable. ${h(app.ui.catalogError)} ${button("load-catalog", "Retry library")}</div>`
    : app.ui.catalogStatus === "ready" ? "" : '<p class="hint" role="status">Loading books… Campaign search is ready.</p>';
  const category = `<div class="row"><select class="grow" aria-label="Search category" data-change="kind">
    ${options([["", "All categories"], ...Object.entries(kinds)], kind)}</select>
    <select class="grow" aria-label="Printing" data-change="printing">
    ${options([["current", `${s.edition} + extras`], ["", "All printings"], "2014", "2024"], editionFilter)}</select></div>`;
  const count = Object.values(filters).filter(Boolean).length;
  const monsterFilters = kind === "monster" ? stack(
    row(button("monster-edit", "+ Monster", "", "small"), button("monster-filters", count ? `Filters (${count})` : "Filters",
      "", app.ui.showFilters ? "selected small" : "small"), count ? button("clear-filters", "Reset", "", "small quiet-button") : ""),
    app.ui.showFilters ? `<div class="field-grid">${Object.entries(library.filters).map(([field, values]) =>
      select(field, field === "cr" ? "CR" : field, [["", "Any"], ...values], filters[field], 'data-change="filter"')).join("")}</div>` : "",
  ) : "";
  return stack(search, category, notice, monsterFilters,
    kind === "rule" ? button("house-edit", "+ House rule", "", "small") : "",
    `<div id="library-results" class="results">${home ? libraryHome(app) : results(app)}</div>`);
}

export function libraryHome(app) {
  const { library, s } = app;
  const pins = s.pins.map(id => library.get(id)).filter(Boolean);
  const recent = (app.ui.recent || []).filter(id => !s.pins.includes(id)).map(id => library.get(id)).filter(Boolean);
  const links = (name, entries, cls = "small") => entries.length ? title(name) +
    '<div class="reference-list">' + entries.map(r => button("reference", r.name, r.id, cls)).join("") + "</div>" : "";
  return stack(
    '<div class="book-shortcuts">' + [["rule", "Rules"], ["monster", "Bestiary"], ["spell", "Spells"], ["item", "Items"]]
      .map(([id, name]) => button("category", name, id, "small")).join("") + "</div>",
    links("Pinned", pins, "small selected"), links("Recent", recent),
    links("Quick reference", shortRules.map(key => library.rules.get(lower(key))).filter(Boolean)),
    links("Conditions", [...library.rules.values()].filter(r => r.subtitle === "Condition")),
    links("Actions", [...library.rules.values()].filter(r => r.subtitle === "Action")),
    title("House rules", tool("house-edit", "plus", "New house rule")),
    ...s.houseRules.map(r => choice("reference", r.id, r.name)),
  );
}

function prose(app, text) {
  const lines = String(text).split("\n");
  let html = "";
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes(" | ")) {
      html += `<p class="prose">${app.library.rich(lines[i])}</p>`;
      continue;
    }
    const rows = [];
    while (lines[i]?.includes(" | ")) rows.push(lines[i++].split(" | "));
    i--;
    html += `<div class="scroll-table"><table class="inline-table">${rows.map((cells, index) => {
      const tag = index ? "td" : "th";
      return `<tr>${cells.map(c => `<${tag}>${app.library.rich(c)}</${tag}>`).join("")}</tr>`;
    }).join("")}</table></div>`;
  }
  return html;
}

export function renderReference(app, id) {
  const r = app.library.get(id);
  if (!r) return empty("Reference unavailable.");
  const pinned = app.s.pins.includes(id);
  const house = find(app.s.houseRules, id);
  const adjacent = app.s.houseRules.filter(rule => rule.parent === id);
  const other = app.library.printed.find(row => r.edition && row.edition && row.name === r.name && row.kind === r.kind && row.edition !== r.edition);
  return stack(
    `<div class="section-head">${label([r.source || r.subtitle, r.page && `p. ${r.page}`, r.edition].filter(Boolean).join(" · "))}
      ${tool("pin-card", "star", pinned ? "Unpin card" : "Pin card", id, pinned ? "selected" : "")}</div>`,
    `<h2>${h(r.name)}</h2>`,
    other ? button("reference", `View ${other.edition} printing`, other.id, "text-link") : "",
    r.kind === "monster" ? monsterTools(app, r) + statBlock(app, r) :
      stack(label(r.subtitle), prose(app, r.text)),
    r.kind === "item" ? button("treasure-new", "Add to treasury", r.id) : "",
    r.kind === "rule" ? house ? row(button("house-edit", "Edit", id), button("house-delete", "Delete", id, "warn")) :
      button("house-edit", "Add house rule alongside", "", "", id) : "",
    ...adjacent.map(rule => `<section class="box stack">${label("House rule")}${title(rule.name, tool("house-edit", "edit", "Edit", rule.id))}
      ${prose(app, rule.text)}</section>`),
  );
}

function monsterTools(app, r) {
  const custom = find(app.s.monsters, r.id);
  return stack(
    row(button("to-encounter", "Add to encounter", r.id, "primary"),
      button("to-combat", app.s.combat ? "Join fight" : "Fight now", r.id),
      app.s.combat ? button("to-combat", "Hold back", r.id, "", "held") : ""),
    row(button("monster-edit", "Duplicate & edit", r.id, "small", "copy"),
      custom ? button("monster-edit", "Edit", r.id, "small") + button("monster-delete", "Delete", r.id, "small warn") : ""));
}

export function statBlock(app, block, combatant = null) {
  const a = combatant || block;
  const source = combatant ? a.id : block.id;
  const tags = [`CR ${block.cr}`, `${a.xp} XP`, block.size, block.type, block.source].filter(Boolean);
  const actions = [];
  let section = "";
  const entries = [...block.actions.entries()];
  if (combatant) {
    const order = ["Actions", "Bonus actions", "Reactions", "Legendary actions", "Mythic actions", "Spells", "Traits"];
    entries.sort(([, a], [, b]) => order.indexOf(a.section) - order.indexOf(b.section));
  }
  for (const [i, entry] of entries) {
    if (entry.section !== section) {
      section = entry.section;
      actions.push(label(section));
    }
    const recharge = combatant?.recharge.find(r => r.name === entry.name);
    const rolls = [
        entry.hit != null ? button("block-attack", `Attack ${signed(entry.hit)}`, source, "small positive", i) : "",
        ...entry.damage.map((d, j) => button("block-damage", `${d.formula} ${d.type}`, source, "small", `${i}:${j}`)),
        entry.save ? button("block-save", `${entry.save.ability?.toUpperCase() || "Save"} DC ${entry.save.dc}`, source, "small", i) : "",
        recharge ? button("recharge", `${recharge.ready ? "Ready" : "Spent"} · ${entry.recharge}+`, source,
          recharge.ready ? "small positive" : "small warn", combatant.recharge.indexOf(recharge)) :
          entry.recharge ? chip("Recharge " + entry.recharge + "+") : "",
    ].join("");
    actions.push(`<article class="block-action"><div class="row wrap"><h3>${h(entry.name)}</h3>${rolls}</div>
      <p class="prose">${app.library.rich(entry.text)}</p></article>`);
  }
  const details = [["Senses", `${a.senses || "—"} · Passive Perception ${a.passives.perception}`], ["Languages", a.languages],
      ["Skills", Object.entries(block.skills || {}).map(([k, n]) => `${k} ${signed(Number(n))}`).join(", ")],
      ["Resistances", a.resist.join(", ")], ["Immunities", a.immune.join(", ")], ["Vulnerabilities", a.vulnerable.join(", ")],
      ["Condition immunities", a.conditionImmune.join(", ")], ["Environment", block.environment.join(", ")]]
      .filter(([, v]) => v).map(([name, v]) => `<p><b>${h(name)}:</b> ${app.library.rich(v)}</p>`);
  if (a.notes) details.push(`<p class="prose">${app.library.rich(a.notes)}</p>`);
  const saves = `<div class="stat-grid">${abilities.map(k =>
    `<button data-act="block-ability" data-id="${h(source)}" data-value="${k}"><small>${k.toUpperCase()} ${h(block.scores?.[k])}</small><b>${h(signed(a.saves[k]))}</b></button>`).join("")}</div>`;
  if (combatant) return stack(
    `<small>${h([block.size, block.type, a.speed].filter(Boolean).join(" · "))}</small>`,
    ...actions, label("Saving throws · tap to roll"), saves, ...details);
  return stack(
    row(...tags.map(t => chip(t))),
    `<p>AC <b>${h(a.ac)}</b> · HP <b>${h(a.hp ?? a.maxHP)}/${h(a.maxHP)}</b> ${h(block.hitDice)} · ${h(a.speed)}</p>`,
    label("Saving throws · tap to roll"), saves, ...details, ...actions);
}

function actionEditor(a = {}) {
  return `<details class="fold action-editor" ${!a.name ? "open" : ""}><summary>${h(a.name || "New action")}</summary>
    <div class="stack">${fieldGrid(input("actionName", "Name", a.name),
      select("section", "Section", ["Traits", "Actions", "Bonus actions", "Reactions", "Legendary actions", "Spells", "Mythic actions"], a.section || "Actions"),
      number("hit", "Attack bonus", a.hit, -100, 100), number("recharge", "Recharge on d6", a.recharge, 2, 6))}
    ${input("actionDamage", "Damage, comma-separated", a.damage?.map(d => `${d.formula} ${d.type}`).join(", "), 'placeholder="1d6+2 slashing, 2d4 fire"')}
    ${fieldGrid(select("save", "Save", [["", "None"], ...abilities], a.save?.ability),
      number("dc", "Save DC", a.save?.dc, 1, 100), check("half", "Half on success", a.save?.half))}
    ${area("description", "Description", a.text)}
    ${button("remove-action", "Remove action", "", "warn small")}</div></details>`;
}

function readAction(el) {
  const get = name => $(`[name="${name}"]`, el).value.trim();
  const damage = get("actionDamage").split(",").filter(v => v.trim()).map(v => {
    const match = /^([\d\s+d-]+)\s+([a-z]+)$/i.exec(v.trim());
    if (!match) throw new Error("Use damage like 1d8+3 slashing, 1d4 fire.");
    return { formula: match[1].replaceAll(" ", ""), type: lower(match[2]) };
  });
  return { name: get("actionName") || "Action", section: get("section"), text: get("description"),
    hit: get("hit") === "" ? null : Number(get("hit")), recharge: +get("recharge") || null, damage,
    save: get("save") ? { ability: get("save"), dc: +get("dc") || 10, half: $('[name="half"]', el).checked } : null };
}

function editMonster(app, sourceId, copy) {
  const original = app.library.get(sourceId);
  const m = original || {};
  const fields = [
    fieldGrid(input("name", "Creature name", copy ? m.name + " copy" : m.name, "required autofocus"),
      select("cr", "CR", Object.keys(challengeXP).sort((a,b) => challenge(a) - challenge(b)), m.cr || "1"),
      number("xp", "XP override", m.xp, 0, 1000000, 'placeholder="Use CR"')),
    fieldGrid(input("type", "Type", m.type || "humanoid", "required"), input("size", "Size", m.size || "Medium", "required"),
      input("environment", "Environments", m.environment?.join(", "))),
    fieldGrid(number("maxHP", "HP", m.maxHP || 10, 1, 1000000, "required"), number("ac", "AC", m.ac ?? 10, 0, 100, "required"),
      number("initBonus", "Initiative bonus", m.initBonus ?? 0, -100, 100), input("speed", "Speed", m.speed || "30 ft.")),
    group("Abilities, saves & senses", stack(
      fieldGrid(...abilities.map(k => number("score-" + k, k.toUpperCase(), m.scores?.[k] ?? 10, 1, 50))),
      fieldGrid(...abilities.map(k => number("save-" + k, `${k.toUpperCase()} save`, m.saves?.[k], -100, 100, 'placeholder="From score"'))),
      fieldGrid(input("senses", "Senses", m.senses), input("languages", "Languages", m.languages),
        number("passive", "Passive Perception", m.passives?.perception ?? 10)))),
    group("Defenses & legendary resources", fieldGrid(...["resist", "immune", "vulnerable", "conditionImmune"].map(k =>
      input(k, k === "conditionImmune" ? "Condition immunities" : k, m[k]?.join(", "))),
      number("legendary", "Legendary actions", m.legendary ?? 0, 0, 100),
      number("resistance", "Legendary resistances", m.resistance ?? 0, 0, 100))),
    area("notes", "Notes", m.notes, 2),
    title("Traits & actions"), `<div class="stack" id="action-editors">${(m.actions || []).map(actionEditor).join("")}</div>`,
    button("add-action", "+ Add action or trait"),
  ];
  app.form(copy ? "Duplicate creature" : original ? "Edit creature" : "Build a creature", fields.join(""), (v, data, form) => {
    const scores = Object.fromEntries(abilities.map(k => [k, +v["score-" + k]]));
    const saves = Object.fromEntries(abilities.map(k => [k,
      v["save-" + k] === "" ? Math.floor((scores[k] - 10) / 2) : +v["save-" + k]]));
    const record = {
      ...m, id: !copy && sourceId || uid(), name: safeName(v.name), source: "Homebrew", edition: app.s.edition,
      original: m.original || m.source, page: null, cr: v.cr, xp: v.xp === "" ? challengeXP[v.cr] : +v.xp,
      type: v.type, size: v.size, environment: list(v.environment), maxHP: +v.maxHP, ac: +v.ac,
      initBonus: +v.initBonus, speed: v.speed, senses: v.senses, languages: v.languages, scores, saves,
      passives: { ...m.passives, perception: +v.passive }, legendary: +v.legendary, resistance: +v.resistance,
      immune: list(v.immune), resist: list(v.resist), vulnerable: list(v.vulnerable), conditionImmune: list(v.conditionImmune),
      notes: v.notes, actions: [...form.querySelectorAll(".action-editor")].map(readAction),
    };
    app.change("Saved " + record.name, s => {
      const old = find(s.monsters, record.id);
      if (old) Object.assign(old, record);
      else s.monsters.push(record);
    });
    app.panel("reference", record.id);
  }, { wide: true, submit: "Save creature" });
}

export const libraryActions = {
  reference: navigate,
  search(app) {
    Object.assign(app.ui, { query: "", kind: "", filters: {}, editionFilter: "current", limit: pageSize });
    app.panel("library");
    $("#find")?.focus({ preventScroll: true });
  },
  category(app, id) {
    app.ui.kind = app.ui.kind === id ? "" : id;
    app.ui.query = "";
    app.ui.limit = pageSize;
    app.renderDrawer(true);
  },
  "monster-filters"(app) {
    app.ui.showFilters = !app.ui.showFilters;
    app.renderDrawer();
  },
  "clear-filters"(app) {
    app.ui.filters = {};
    app.renderDrawer(true);
  },
  "more-results"(app) {
    app.ui.limit += pageSize;
    app.renderDrawer();
  },
  "pin-card"(app, id) {
    app.change("Updated pinned cards", s => {
      if (s.pins.includes(id)) s.pins = s.pins.filter(v => v !== id);
      else s.pins.push(id);
    });
  },
  "house-edit"(app, id, parent) {
    const rule = find(app.s.houseRules, id);
    const linkId = rule?.parent || parent;
    const linked = app.library.get(linkId);
    app.form("House rule", (linked ? `<p>Alongside ${h(linked.name)} · ${h(linked.source)}</p>` : "") +
      input("name", "Title", rule?.name, "required autofocus") + area("text", "Ruling", rule?.text, 6, "required"), v => {
      const record = { id: id || uid(), parent: linkId || "", name: safeName(v.name), text: v.text };
      app.change("Saved house rule", s => {
        if (id) Object.assign(find(s.houseRules, id), record);
        else s.houseRules.push(record);
      });
      app.panel("reference", linkId || record.id);
    });
  },
  "house-delete"(app, id) {
    app.confirm("Delete house rule", "Remove this house rule?", () => {
      app.change("Deleted house rule", s => { s.houseRules = s.houseRules.filter(r => r.id !== id); });
      app.go("library");
    });
  },
  "monster-edit": editMonster,
  "monster-delete"(app, id) {
    app.confirm("Delete creature", "Existing encounters retain their saved copies.", () => {
      app.change("Deleted homebrew creature", s => { s.monsters = s.monsters.filter(m => m.id !== id); });
      app.go("library");
    });
  },
  "add-action"() {
    $("#action-editors").insertAdjacentHTML("beforeend", actionEditor());
    $("#action-editors").lastElementChild.querySelector("input").focus();
  },
  "remove-action"(app, id, value, target) { target.closest(".action-editor").remove(); },
};
