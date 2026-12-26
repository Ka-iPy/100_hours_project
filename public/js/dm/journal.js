import { clockText, currentMap, find, newScene, newSession, note, scene, session, uid } from "./domain.js";
import { reorder } from "./combat.js";
import { renderBattle } from "./encounters.js";
import {
  area, assetInput, button, check, choice, chip, empty, fieldGrid, group, h, input, insertAsset,
  label, number, options, row, safeName, select, stack, time, title, tool,
} from "./ui.js";

const sceneFields = [
  ["read", "Read aloud", "What the players see, hear or smell…"],
  ["notes", "Scene notes", "Use @ to link characters, places, creatures or items."],
  ["goals", "Goals", "What changes here?"],
  ["clues", "Clues", "What can they discover?"],
  ["secrets", "Secrets · DM only", "What is really happening?"],
];

function editable(record, type, key, title, placeholder = "", rows = 3) {
  return area(key, title, record[key], rows,
    `data-write="${type}:${h(record.id || "")}:${key}" data-mention placeholder="${h(placeholder)}" maxlength="100000"`);
}

function writeText(s, path, value) {
  const [kind, id, field] = path.split(":");
  if (kind === "campaign" && field === "journal") { s.journal = value; return; }
  // Copy only the edited branch. Prior snapshots, including the one being
  // saved, must stay untouched while the DM types.
  if (kind === "session" && ["notes", "recap"].includes(field)) {
    s.sessions = s.sessions.map(entry => entry.id === id ? { ...entry, [field]: value } : entry);
  } else if (kind === "scene" && sceneFields.some(([k]) => k === field)) {
    s.sessions = s.sessions.map(entry => !find(entry.scenes, id) ? entry : {
      ...entry, scenes: entry.scenes.map(r => r.id === id ? { ...r, [field]: value } : r),
    });
  }
}

export function editNote(app, path, value) {
  app.store.change("Edited notes", s => writeText(s, path, value), {
    group: path, log: false, copy: s => ({ ...s, display: { ...s.display } }),
  });
  app.library.updateText(path, value);
}

function sceneBar(s) {
  const entry = session(s);
  const current = scene(s), index = entry.scenes.indexOf(current);
  const jump = entry.scenes.length > 1 ? `
    <div class="row scene-jump">
      <select data-change="scene" aria-label="Jump to scene">
        ${options(entry.scenes.map((r, i) => [r.id, i === index ? `Scene ${i + 1}/${entry.scenes.length}` :
          `${i + 1} · ${r.name}${r.skipped ? " (skipped)" : ""}`]), current.id)}
      </select>
      ${tool("scene-next", "next", "Next scene", "", "", "", !entry.scenes.slice(index + 1).some(r => !r.skipped))}
    </div>` : "";
  return `<div class="session-bar">
    <div class="row session-select"><select data-change="session" aria-label="Current session">
      ${options(s.sessions.map(row => [row.id, row.name]), entry.id)}</select>
      ${tool("session-new", "plus", "Create session")}</div>
    ${jump}
    <button data-act="clock" class="small quiet-button" title="Calendar, clock and rests">
      <span>Day ${Math.floor(s.clock / 86400) + 1} ·</span> ${clockText(s.clock, false)}
    </button>
  </div>`;
}

function sceneLinks(app, current) {
  const { s } = app;
  const npcs = s.npcs.filter(r => current.npcIds.includes(r.id));
  const encounters = s.encounters.filter(e => current.encounterIds.includes(e.id));
  const map = find(s.maps, current.mapId);
  if (!map && !npcs.length && !encounters.length) return "";
  return stack(
    map || npcs.length ? row(...npcs.map(r => button("npc", r.name, r.id, "selected small")),
      map ? button("toggle-map", `Map · ${map.name}`, "", "small") : "") : "",
    ...encounters.map(e => `<article class="box section-head">
      <div>${label("Encounter")}${button("reference", e.name, e.id, "text-link")}</div>
      ${button("launch", "Launch →", e.id, "primary", "", "", !!s.combat)}
    </article>`));
}

function renderScene(app) {
  const { s } = app;
  const entry = session(s), current = scene(s);
  const index = entry.scenes.indexOf(current);
  const previous = s.sessions.slice(0, s.sessions.indexOf(entry)).reverse().find(r => r.recap);
  const prep = s.mode === "Prep";
  const links = sceneLinks(app, current);
  const hasText = sceneFields.some(([k]) => current[k]);
  const content = prep ? `<div class="scene-fields">${sceneFields.map(([key, name, placeholder]) =>
    editable(current, "scene", key, name, placeholder, key === "notes" ? 4 : 2)).join("")}</div>` : stack(
    current.read ? `<article class="read-aloud stack">
      <div class="section-head">${label("Read aloud")}${button("share-read", "Show to players", "", "small")}</div>
      <p class="prose">${app.library.rich(current.read)}</p></article>` : "",
    ...sceneFields.slice(1).filter(([key]) => current[key]).map(([key, name]) =>
      `<article class="stack ${key === "secrets" ? "box secret" : ""}">${label(name)}
      <p class="prose">${app.library.rich(current[key])}</p></article>`),
    !hasText ? `<div class="box stack">${title("Improvise or prepare")}
      <p class="muted">Write scene notes in Prep or use the quick note below to record what happens.</p>
      ${row(button("mode", "Edit scene", "Prep"), button("panel", "Roll a table", "tables"))}</div>` : "",
  );
  return stack(
    `<div class="scene-head">
      <div class="row"><h1>${h(current.name)}</h1>
        ${tool("scene-edit", "edit", "Rename, reorder or skip scene", current.id)}
        ${current.skipped ? chip("Skipped", "gold") : ""}</div>
      <div class="row">${button("scene-attach", "Attach", current.id, "small", "", "Attach NPCs, encounters and a map")}
        ${button("scene-new", "+ Scene", "", "small")}</div>
    </div>`,
    previous && !index ? group(`Last time · ${previous.name}`, `<p class="prose">${app.library.rich(previous.recap)}</p>`, true) : "",
    entry.closed ? `<p class="hint">This session has a recap. You can continue playing or create the next session.</p>` : "",
    links, content,
    `<div class="scene-foot">${button("session", "Session journal", entry.id, "small quiet-button")}
      ${button("wrap", "Wrap up", entry.id, "small quiet-button")}</div>`,
  );
}

export function renderStage(app) {
  const { s } = app;
  const map = currentMap(s);
  const showingMap = app.ui.showMap && map;
  if (showingMap) return app.renderMap(map);
  const combat = s.mode === "Combat";
  return (combat ? "" : sceneBar(s)) + `<div class="stage-main stack">
    ${combat ? renderBattle(app) : renderScene(app)}
  </div>`;
}

function sessionBody(app, entry) {
  const current = entry.id === app.s.sessionId;
  return stack(
    title(entry.name, tool("session-edit", "edit", "Rename session", entry.id)),
    `<small>${h(entry.date)} · ${entry.closed ? "Wrapped" : "Open"}</small>`,
    current ? button("scene-new", "+ Add scene") : button("session-go", "Open this session", entry.id),
    ...entry.scenes.map((r, i) => choice("scene-go", r.id, `${i + 1}. ${r.name}`,
      [r.skipped && "Skipped", r.npcIds.length && `${r.npcIds.length} NPCs`,
        r.encounterIds.length && `${r.encounterIds.length} encounters`].filter(Boolean).join(" · "),
      current && r.id === entry.sceneId ? "Here" : "")),
    editable(entry, "session", "notes", "Session notes", "Plans, reminders and @links", 5),
    title("Quick notes", current ? tool("jot", "plus", "Quick note") : ""),
    ...entry.jots.slice().reverse().map(n => `<div class="box stack"><div class="section-head">
      <small>${time(n.at)} · ${clockText(n.clock, false)} in game</small>${tool("jot-edit", "edit", "Edit note", n.id, "", entry.id)}</div>
      <p class="prose">${app.library.rich(n.text)}</p></div>`),
    !entry.jots.length ? `<p class="hint">Press J to jot a timestamped note.</p>` : "",
    editable(entry, "session", "recap", "Recap", "What happened?", 4),
    button("wrap", "Wrap up & collect notes", entry.id, "primary"),
  );
}

export function renderJournal(app, id) {
  const entry = find(app.s.sessions, id);
  if (entry) return sessionBody(app, entry);
  const { campaign } = app.store;
  return stack(title("Sessions", tool("session-new", "plus", "Create session")),
    ...app.s.sessions.slice().reverse().map(r => choice("session", r.id, r.name, `${r.date} · ${r.scenes.length} scenes`,
      r.id === app.s.sessionId ? "Current" : r.closed ? "Wrapped" : "")),
    button("jot", "Quick note"),
    title("Campaign"),
    campaign.description ? `<p class="prose">${app.library.rich(campaign.description)}</p>` : "",
    campaign.notes ? group("Private campaign brief", `<p class="prose">${app.library.rich(campaign.notes)}</p>`, true) : "",
    editable(app.s, "campaign", "journal", "Campaign journal", "Keep long-running plans and @links here.", 8),
    button("invites", "Party & invites"));
}

export function renderCast(app, id) {
  const npc = find(app.s.npcs, id);
  if (!npc) return stack(button("npc-edit", "+ New NPC", "", "primary"),
    ...app.s.npcs.map(n => choice("npc", n.id, n.name, `${n.attitude} · ${n.location || "Location unknown"}`,
      scene(app.s).npcIds.includes(n.id) ? "Here" : "")),
    !app.s.npcs.length ? empty("Save voices, goals and secrets here. Attach an NPC to a scene or mention them with @.") : "");
  const linked = scene(app.s).npcIds.includes(npc.id);
  return stack(title(npc.name, tool("npc-edit", "edit", "Edit NPC", id)), label(npc.attitude),
    npc.portrait ? `<img alt="" class="portrait" src="${h(app.store.asset(npc.portrait))}">` : "",
    row(button("npc-attach", linked ? "Detach from scene" : "Attach to scene", id),
      npc.portrait ? button("share-npc", "Show portrait", id) : ""),
    ...[["Voice", npc.voice], ["Goal", npc.goal], ["Last seen", npc.location], ["Notes", npc.notes], ["Secret", npc.secret]]
      .filter(([, text]) => text).map(([name, text]) => `<section class="stack ${name === "Secret" ? "box secret" : ""}">
        ${label(name)}<p class="prose">${app.library.rich(text)}</p></section>`),
    button("npc-delete", "Delete NPC", id, "warn small"));
}

function editNpc(app, id) {
  const npc = find(app.s.npcs, id) || {};
  app.form(id ? "Edit NPC" : "New NPC", stack(
    input("name", "Name", npc.name, "required autofocus"), assetInput("portrait", "Portrait"),
    fieldGrid(input("voice", "Voice", npc.voice), select("attitude", "Attitude", ["Friendly", "Indifferent", "Hostile"], npc.attitude || "Indifferent")),
    input("location", "Last seen", npc.location, "data-mention"), area("goal", "Goal", npc.goal, 2, "data-mention"),
    area("secret", "Secret", npc.secret, 2, "data-mention"), area("notes", "Notes", npc.notes, 3, "data-mention"),
    check("attach", "Attach to current scene", !id || scene(app.s).npcIds.includes(id))),
  v => {
    const record = { id: id || uid(), name: safeName(v.name), voice: v.voice, attitude: v.attitude,
      location: v.location, goal: v.goal, secret: v.secret, notes: v.notes,
      portrait: insertAsset(app.store, v.portrait) || npc.portrait || "" };
    app.change("Saved " + record.name, s => {
      if (id) Object.assign(find(s.npcs, id), record);
      else s.npcs.push(record);
      const current = scene(s);
      current.npcIds = current.npcIds.filter(k => k !== record.id);
      if (v.attach) current.npcIds.push(record.id);
    });
    app.panel("npc", record.id);
  }, { submit: "Save NPC" });
}

function openScene(app, id) {
  app.ui.showMap = false;
  app.change("Opened scene", s => {
    const target = s.sessions.find(entry => find(entry.scenes, id));
    if (!target) throw new Error("This scene is no longer available.");
    s.sessionId = target.id;
    target.sceneId = id;
    if (s.mode === "Combat") s.mode = "Explore";
  }, { log: false });
  app.stage();
}

function editScene(app, id) {
  const entry = session(app.s);
  const target = find(entry.scenes, id);
  app.form(id ? "Scene details" : "New scene", stack(
    input("name", "Scene name", target?.name, "required autofocus"),
    target ? number("position", "Position", entry.scenes.indexOf(target) + 1, 1, entry.scenes.length) +
      check("skip", "Skip when advancing scenes", target.skipped) : "",
    select("mapId", "Map", [["", "No map"], ...app.s.maps.map(m => [m.id, m.name])], target?.mapId)),
  v => {
    app.ui.showMap = false;
    app.change(id ? "Edited scene" : "Created scene", s => {
      const current = session(s);
      const record = find(current.scenes, id) || newScene();
      Object.assign(record, { name: safeName(v.name), skipped: !!v.skip, mapId: v.mapId });
      if (!id) {
        current.scenes.push(record);
        current.sceneId = record.id;
        s.mode = "Prep";
      } else {
        reorder(current.scenes, id, +v.position - 1);
        if (v.skip && current.sceneId === id) {
          const next = current.scenes.slice(+v.position).find(r => !r.skipped);
          if (next) current.sceneId = next.id;
        }
      }
    });
    app.stage();
  });
}

function editSession(app, id) {
  const target = find(app.s.sessions, id);
  app.form(target ? "Session details" : "New session", stack(
    input("name", "Session name", target?.name || `Session ${app.s.sessions.length + 1}`, "required autofocus"),
    `<label>Session date<input type="date" name="date" value="${h(target?.date || new Date().toISOString().slice(0, 10))}" required></label>`,
    !target ? input("first", "First scene", "Opening scene", "required") : ""),
  v => {
    app.ui.showMap = false;
    app.change(id ? "Renamed session" : "Created session", s => {
      const record = find(s.sessions, id) || newSession(safeName(v.name));
      record.name = safeName(v.name);
      record.date = v.date;
      if (!id) {
        record.scenes[0].name = safeName(v.first);
        s.sessions.push(record);
        s.sessionId = record.id;
        s.mode = "Prep";
      }
    });
    if (!id) app.stage();
  });
}

export const journalActions = {
  session: (app, id) => app.panel("session", id),
  "session-new": app => editSession(app, ""),
  "session-edit": editSession,
  "session-go"(app, id) { openScene(app, find(app.s.sessions, id).sceneId); },
  "scene-go": openScene,
  "scene-next"(app) {
    const list = session(app.s).scenes;
    const next = list.slice(list.indexOf(scene(app.s)) + 1).find(r => !r.skipped);
    if (next) openScene(app, next.id);
  },
  "scene-new": app => editScene(app, ""),
  "scene-edit": editScene,
  "scene-attach"(app, id) {
    const current = scene(app.s);
    app.form("Attach to " + current.name, stack(
      select("mapId", "Map", [["", "No map"], ...app.s.maps.map(m => [m.id, m.name])], current.mapId),
      title("NPCs", button("npc-edit", "+ New NPC", "", "small")),
      ...app.s.npcs.map(n => check("npcs", n.name, current.npcIds.includes(n.id), n.id)),
      title("Encounters", button("encounter-new", "+ New encounter", "", "small")),
      ...app.s.encounters.map(e => check("encounters", e.name, current.encounterIds.includes(e.id), e.id))),
    (v, data) => app.change("Updated scene links", s => Object.assign(find(session(s).scenes, id),
      { mapId: v.mapId, npcIds: data.getAll("npcs"), encounterIds: data.getAll("encounters") })));
  },
  npc: (app, id) => app.panel("npc", id),
  "npc-edit": editNpc,
  "npc-attach"(app, id) {
    app.change("Updated NPC links", s => {
      const target = scene(s);
      target.npcIds = target.npcIds.includes(id) ? target.npcIds.filter(k => k !== id) : [...target.npcIds, id];
    });
  },
  "npc-delete"(app, id) {
    app.confirm("Delete NPC", "Remove this NPC from the campaign and all scenes?", () => {
      app.change("Deleted NPC", s => {
        s.npcs = s.npcs.filter(n => n.id !== id);
        for (const sc of s.sessions.flatMap(r => r.scenes)) sc.npcIds = sc.npcIds.filter(k => k !== id);
      });
      app.go("cast");
    });
  },
  jot(app) {
    app.form("Quick note", area("text", "Add to " + session(app.s).name, "", 4, "required autofocus data-mention"),
      v => app.change("Added quick note", s => note(s, v.text.trim())), { submit: "Add note" });
  },
  "jot-edit"(app, id, sessionId) {
    const target = find(find(app.s.sessions, sessionId).jots, id);
    app.form("Edit quick note", area("text", "Note", target.text, 4, "data-mention") + check("remove", "Delete note"), v => {
      app.change("Edited note", s => {
        const entry = find(s.sessions, sessionId);
        if (v.remove) entry.jots = entry.jots.filter(n => n.id !== id);
        else find(entry.jots, id).text = v.text;
      });
    });
  },
  wrap(app, id) {
    const entry = find(app.s.sessions, id) || session(app.s);
    const notes = entry.jots.map(n => `• ${n.text}`).join("\n");
    app.form("Wrap up · " + entry.name, stack(
      `<p class="muted">The scene, running combat and clock stay exactly where you left them. This recap is private.</p>`,
      area("recap", "Session recap", entry.recap || notes, 8, "data-mention"),
      entry.recap && notes ? button("append-notes", "Append quick notes", entry.id) : "",
      area("threads", "New loose threads · one per line", "", 3)),
    v => {
      app.change("Wrapped " + entry.name, s => {
        Object.assign(find(s.sessions, entry.id), { closed: true, recap: v.recap });
        for (const name of v.threads.split("\n").map(t => t.trim()).filter(Boolean)) {
          s.world.records.push({ id: uid(), name, type: "Thread", status: "Open", body: "", reputation: 0 });
        }
      }, { immediate: true });
      app.go("journal");
    }, { wide: true, submit: "Save recap" });
  },
  "append-notes"(app, id) {
    app.dialog.querySelector('[name="recap"]').value += "\n" + find(app.s.sessions, id).jots.map(n => "• " + n.text).join("\n");
  },
};
