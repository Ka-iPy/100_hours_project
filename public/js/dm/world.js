import { actors, advanceClock, clockText, find, newEncounter, note, rest, scene, uid } from "./domain.js";
import { die } from "./dice.js";
import { parseTable } from "./imports.js";
import { area, button, check, choice, chip, empty, fieldGrid, h, input, label, number, row, safeName, select, stack, title, tool } from "./ui.js";

const builtins = Object.entries({
  Names: ["Kestrel", "Orin", "Sella", "Brann", "Harrow", "Thistle", "Mira", "Fen", "Adair", "Ilya", "Linnet", "Rook"],
  Taverns: ["The Copper Hart", "The Three Keys", "The Last Candle", "Lark & Lantern", "The Ship in the Tree",
    "The Broken Bell", "The Golden Anchor", "The Waking Giant", "The Painted Fox", "The Second Chance"],
  Loot: ["A silver locket with an unfamiliar portrait", "A potion of healing", "A purse holding 2d6 gp",
    "A black pearl worth 100 gp", "A ring of mismatched keys", "A map drawn on an old sail",
    "A small brass compass pointing underground", "A scroll of Detect Magic"],
  Weather: ["Dense fog, fading by noon", "Sharp cold and clear skies", "Warm sun with a brisk wind",
    "Driving rain", "Hot and still", "Fresh snow", "Thunder in the distance", "A sudden hailstorm"],
  Complications: ["The guide recognizes a rival in the crowd.", "A bell rings from a sealed tomb.",
    "The only bridge is being dismantled.", "The employer’s seal has been forged.", "An animal bolts with the supplies.",
    "A witness changes their story.", "The road is flooded and the water is rising.", "A messenger asks for sanctuary."],
}).map(([name, texts]) => ({ id: "default-" + name, name, rows: texts.map(text => ({ text, weight: 1 })) }));

export function pickResult(table, random = die) {
  const total = table.rows.reduce((sum, r) => sum + r.weight, 0);
  if (!Number.isSafeInteger(total) || total < 1 || total > 20000000) throw new Error("The table needs valid positive weights.");
  const roll = random(total);
  let cumulative = 0;
  const selected = table.rows.find(r => (cumulative += r.weight) >= roll);
  const surname = ["Reed", "Voss", "Thorn", "Willow", "Dawn", "Marsh", "Bell", "Wren", "North", "Flint"];
  const text = table.id === "default-Names" ? `${selected.text} ${surname[random(surname.length) - 1]}` : selected.text;
  return { text, roll, total, name: table.name };
}

function tables(app) {
  return [...app.s.tables, ...builtins, ...app.library.catalog.wildMagic.filter(t => t.edition === app.s.edition)];
}

function resultBox(app) {
  const r = app.ui.tableResult;
  if (!r) return "";
  return `<article class="box stack">${label(`${r.name} · ${r.roll} / ${r.total}`)}
    <p class="prose">${app.library.rich(r.text)}</p>
    ${row(button("table-note", "Save to notes", "", "primary"), r.encounter ? button("table-build", "Build encounter") : "")}</article>`;
}

export function renderTables(app, id) {
  const table = find(tables(app), id);
  const custom = find(app.s.tables, id);
  if (table) return stack(
    title(table.name, custom ? tool("table-edit", "edit", "Edit table", id) : ""),
    row(button("table-roll", "Roll", id, "primary"), table.encounter ? button("random-encounter", "Generate encounter", id) : ""),
    resultBox(app), ...table.rows.map(r => `<div class="box stack"><small>Weight ${r.weight}</small><p class="prose">${app.library.rich(r.text)}</p></div>`),
    custom ? button("table-delete", "Delete table", id, "warn") : "");
  return stack(button("table-edit", "+ Import or paste table"), resultBox(app),
    ...tables(app).map(t => `<div class="section-head box">
      ${button("table-open", t.name, t.id, "text-link")}${button("table-roll", "Roll", t.id)}
    </div>`));
}

function editTable(app, id, type) {
  const table = find(app.s.tables, id);
  const csv = table?.rows.map(r => `${r.weight},"${r.text.replaceAll('"', '""')}"`).join("\n");
  app.form(table ? "Edit table" : "New rollable table", stack(
    input("name", "Table name", table?.name, "required autofocus"),
    `<label>Load a file instead of pasted text<input type="file" name="file" accept=".csv,.txt,text/csv,text/plain"></label>`,
    area("rows", "One result per line or CSV: weight, result", csv, 7, 'placeholder="1, Wolf&#10;2, 2x Goblin + Goblin Boss"'),
    check("encounter", "Use as a random encounter table", table?.encounter || type === "encounter"),
    `<small>Use an exact creature name or groups like “2x Wolf + 1x Bear”. A d100 range such as 01–05 is also a valid weight.</small>`),
  async v => {
    if (v.file?.size > 1048576) throw new Error("Choose a table under 1 MB.");
    const rows = parseTable(v.file?.size ? await v.file.text() : v.rows);
    const record = { id: id || uid(), name: safeName(v.name), rows, encounter: !!v.encounter };
    app.change("Saved table", s => {
      if (table) Object.assign(find(s.tables, id), record);
      else s.tables.push(record);
    });
    app.ui.tableResult = null;
    app.go("table", record.id);
  }, { submit: "Save table" });
}

function rollTable(app, id) {
  const table = find(tables(app), id);
  const result = pickResult(table);
  app.ui.tableResult = { ...result, encounter: !!table.encounter };
  app.change(`${table.name} · ${result.roll} / ${result.total}: ${result.text}`, () => {});
}

export function encounterGroups(library, text) {
  return text.split(/\s*\+\s*/).map(term => {
    const parts = term.trim().match(/^(?:(\d+)\s*[x×]\s*)?(.+)$/i);
    const count = Number(parts?.[1] || 1);
    const name = parts?.[2]?.trim();
    const block = name && library.search(name, "monster", "current", {}, 10)
      .find(r => r.name.toLowerCase() === name.toLowerCase());
    if (!block) throw new Error(`No match for “${name || term}” in this edition. Check the spelling or printing.`);
    if (!(count >= 1 && count <= 150)) throw new Error("Choose 1–150 monsters in a group.");
    return { count, creature: structuredClone(block), held: false };
  });
}

function buildRandom(app) {
  const r = app.ui.tableResult;
  app.form("Generated encounter", stack(
    label(`${r.name} · ${r.roll} / ${r.total}`), input("name", "Name", r.name + " · " + r.roll, "required"),
    input("groups", "Creature groups", r.text, "required"), check("attach", "Attach to the current scene", true)),
  v => {
    const enc = newEncounter(safeName(v.name));
    enc.groups = encounterGroups(app.library, v.groups);
    app.change("Generated encounter", s => {
      s.encounters.push(enc);
      if (v.attach) scene(s).encounterIds.push(enc.id);
    });
    app.go("encounter", enc.id);
  }, { submit: "Create encounter" });
}

const recordTypes = ["Quest", "Faction", "Location", "Thread"];

export function renderWorld(app, id) {
  const { world, clock } = app.s;
  const record = find(world.records, id);
  if (record) return stack(title(record.name, tool("record-edit", "edit", "Edit", id)),
    row(chip(record.type), chip(record.status), record.type === "Faction" ? chip(`Reputation ${record.reputation}`) : ""),
    `<p class="prose">${app.library.rich(record.body)}</p>`,
    row(button("record-done", record.status === "Open" ? "Resolve" : "Reopen", id), button("record-delete", "Delete", id, "warn")));
  const timers = actors(app.s).flatMap(a => a.effects.filter(e => e.timing === "minutes")
    .map(e => `${a.name} · ${e.name} · ${Math.ceil((e.until - clock) / 60)} min left`));
  return stack(title("Calendar", tool("set-clock", "edit", "Set date and time")), `<h2>${clockText(clock)}</h2>`,
    row(...[[1, "+1 min"], [10, "+10 min"], [60, "+1 hour"], [1440, "+1 day"]].map(([n, t]) =>
      button("advance", t, n, "small"))), row(button("rest", "Rest"), button("advance-custom", "Advance time")),
    timers.length ? label("Timers") + timers.map(t => `<p>${h(t)}</p>`).join("") : "",
    choice("panel", "treasury", "Shared treasury", `${world.gold} gp · ${world.items.length} items`),
    ...recordTypes.map(type => stack(
      title(type === "Thread" ? "Loose threads" : type + "s", tool("record-edit", "plus", "New " + type, "", "", type)),
      ...world.records.filter(r => r.type === type).sort((a,b) => a.status.localeCompare(b.status)).map(r =>
        choice("reference", r.id, r.name, r.status, r.type === "Faction" ? `Rep ${r.reputation}` : "")))));
}

function editRecord(app, id, type) {
  const record = find(app.s.world.records, id);
  app.form(record ? "Edit world entry" : `New ${type.toLowerCase()}`, stack(
    input("name", "Name", record?.name, "required autofocus"), select("type", "Kind", recordTypes, record?.type || type),
    fieldGrid(select("status", "Status", ["Open", "Resolved"], record?.status), number("reputation", "Faction reputation", record?.reputation ?? 0, -1000, 1000)),
    area("body", "Notes & @links", record?.body, 6, "data-mention")),
  v => {
    const item = { id: id || uid(), name: safeName(v.name), type: v.type, status: v.status, reputation: +v.reputation, body: v.body };
    app.change("Updated " + item.name, s => {
      if (record) Object.assign(find(s.world.records, id), item);
      else s.world.records.push(item);
    });
    app.panel("world", item.id);
  });
}

export function renderTreasury(app) {
  const { world, party } = app.s;
  return stack(title(`${world.gold.toLocaleString()} gp`, tool("gold", "edit", "Update gold")),
    button("treasure-new", "+ Add treasure", "", "primary"),
    `<p class="hint">Granted items appear on the recipient’s campaign page. The table display can show unassigned items. Secret identities stay private until revealed.</p>`,
    ...world.items.map(item => `<article class="box stack">
      ${title(`${item.quantity} × ${item.name}`, tool("treasure-edit", "edit", "Edit or grant", item.id))}
      ${label(find(party, item.owner)?.name || "Party treasury")}
      ${item.secret ? `<p>${h(item.secret)}</p>` + chip(item.revealed ? "Identity revealed" : "Unidentified", "gold") : ""}
      ${row(button("treasure-edit", "Grant / edit", item.id, "small"),
        item.secret ? button("treasure-reveal", item.revealed ? "Conceal" : "Reveal", item.id, "small") : "",
        button("treasure-remove", "Remove", item.id, "warn small"))}</article>`));
}

function editItem(app, id, reference) {
  const item = find(app.s.world.items, id);
  const source = app.library.get(reference);
  app.form(item ? "Edit or grant treasure" : "Add treasure", stack(
    input("name", "Public name", item?.name || (source ? "Unidentified item" : ""), "required autofocus"),
    number("quantity", "Quantity", item?.quantity ?? 1, 1, 1000000, "required"),
    input("secret", "Secret identity", item?.secret || source?.name), check("revealed", "Reveal identity", item?.revealed),
    select("owner", "Grant to", [["", "Party treasury"], ...app.s.party.map(a => [a.id, a.name])], item?.owner)),
  v => {
    const record = { id: id || uid(), name: safeName(v.name), secret: v.secret, quantity: +v.quantity,
      owner: v.owner, revealed: !!v.revealed };
    app.change("Updated treasure", s => {
      if (item) Object.assign(find(s.world.items, id), record);
      else s.world.items.push(record);
    });
    app.go("treasury");
  });
}

export const worldActions = {
  "table-open": (app, id) => app.panel("table", id),
  "table-edit": editTable,
  "table-delete"(app, id) {
    app.confirm("Delete table", "Remove this rollable table?", () => {
      app.change("Deleted table", s => { s.tables = s.tables.filter(t => t.id !== id); });
      app.go("tables");
    });
  },
  "table-roll": rollTable,
  "table-note"(app) {
    const result = app.ui.tableResult;
    app.change("Saved table result", s => note(s, `${result.name}: ${result.text}`));
    app.toast("Saved to session notes");
  },
  "table-build": buildRandom,
  "random-encounter"(app, id) {
    if (id) { rollTable(app, id); return buildRandom(app); }
    const choices = app.s.tables.filter(t => t.encounter);
    if (!choices.length) return editTable(app, "", "encounter");
    app.modal("Encounter tables", stack(...choices.map(t => choice("random-encounter", t.id, t.name, "Roll & review")),
      button("table-edit", "+ New table", "", "", "encounter")));
  },
  clock: app => app.panel("world"),
  advance(app, minutes) {
    app.change(`Advanced ${minutes} minutes`, s => advanceClock(s, +minutes * 60));
  },
  "advance-custom"(app) {
    app.form("Advance time", fieldGrid(number("hours", "Hours", 0, 0, 10000), number("minutes", "Minutes", 10, 0, 10000)),
      v => worldActions.advance(app, +v.hours * 60 + +v.minutes));
  },
  "set-clock"(app) {
    const seconds = app.s.clock;
    const days = Math.floor(seconds / 86400);
    app.form("Calendar & clock", stack(
      `<p>12 months of 30 days each. Moving forward expires elapsed timers.</p>`,
      fieldGrid(number("year", "Year", Math.floor(days / 360) + 1, 1, 100000),
        number("month", "Month", Math.floor(days / 30) % 12 + 1, 1, 12), number("day", "Day", days % 30 + 1, 1, 30)),
      fieldGrid(number("hour", "Hour", Math.floor(seconds / 3600) % 24, 0, 23),
        number("minute", "Minute", Math.floor(seconds / 60) % 60, 0, 59))),
    v => {
      const date = ((+v.year - 1) * 12 + +v.month - 1) * 30 + +v.day - 1;
      app.change("Set calendar", s => advanceClock(s, date * 86400 + +v.hour * 3600 + +v.minute * 60 - s.clock));
    });
  },
  rest(app) {
    app.form("Party rest", stack(
      select("kind", "Rest type", [["short", "Short rest · 1 hour"], ["long", "Long rest · 8 hours"]]),
      `<p>Restores resources marked for this rest. After a short rest, enter Hit Die healing manually. A long rest restores HP, clears temporary HP, ends concentration and reduces exhaustion by one.</p>`),
    v => app.change(`${v.kind} rest`, s => rest(s, v.kind === "long")), { submit: "Complete rest" });
  },
  "record-edit": editRecord,
  "record-done"(app, id) {
    app.change("Updated status", s => {
      const item = find(s.world.records, id);
      item.status = item.status === "Open" ? "Resolved" : "Open";
    });
  },
  "record-delete"(app, id) {
    app.confirm("Delete entry", "Remove this world entry?", () => {
      app.change("Deleted world entry", s => { s.world.records = s.world.records.filter(r => r.id !== id); });
      app.go("world");
    });
  },
  gold(app) {
    app.form("Party treasury", number("gold", "Gold pieces", app.s.world.gold, 0, 100000000, "required autofocus"),
      v => app.change("Updated gold", s => { s.world.gold = +v.gold; }));
  },
  "treasure-new": (app, sourceId) => editItem(app, "", sourceId),
  "treasure-edit": (app, id) => editItem(app, id),
  "treasure-reveal"(app, id) {
    app.change("Updated item visibility", s => {
      const item = find(s.world.items, id);
      item.revealed = !item.revealed;
    });
  },
  "treasure-remove"(app, id) {
    app.change("Removed treasure", s => { s.world.items = s.world.items.filter(item => item.id !== id); });
  },
};
