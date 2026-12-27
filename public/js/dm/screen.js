import { Soundboard, audioActions, renderAudio } from "./audio.js";
import { actors, currentMap, find, modeNames } from "./domain.js";
import { encounterActions, renderEncounter, renderEncounters, renderReport, renderTracker } from "./encounters.js";
import { bindControls, showDialog } from "./controls.js";
import { journalActions, renderCast, renderJournal, renderStage } from "./journal.js";
import { Library, libraryActions, pageSize, renderLibrary, renderReference } from "./library.js";
import { bindMap, mapActions, prepareMap, renderMap, renderMaps } from "./maps.js";
import { actorCard, partyActions, renderActor, renderNotice, renderParty } from "./party.js";
import { renderHandout, renderInvites, renderSharing, sharingActions, updatePreview } from "./sharing.js";
import { request, ScreenStore } from "./store.js";
import { renderDice, renderDiceTools, renderLog, renderSettings, renderVersions, roll, toolActions } from "./tools.js";
import { $, $$, button, h, icon, options, tool } from "./ui.js";
import { renderTables, renderTreasury, renderWorld, worldActions } from "./world.js";

const panels = {
  library: ["Library", renderLibrary, "library"],
  encounters: ["Encounters", renderEncounters, "swords"],
  journal: ["Journal", renderJournal, "journal"],
  cast: ["NPCs", renderCast, "users"],
  maps: ["Maps", renderMaps, "map"],
  tables: ["Tables", renderTables, "tables"],
  world: ["World", renderWorld, "world"],
  audio: ["Audio", renderAudio, "audio"],
  display: ["Player display", renderSharing, "screen"],
  actor: ["Participant", renderActor], notice: ["Passive checks", renderNotice],
  encounter: ["Encounter", renderEncounter], report: ["Combat report", renderReport],
  npc: ["NPC", renderCast], session: ["Session", renderJournal], reference: ["Reference", renderReference],
  map: ["Map tools", renderMaps], table: ["Table", renderTables], treasury: ["Treasury", renderTreasury],
  invites: ["Invitations", renderInvites], handout: ["Handout", renderHandout],
  dice: ["Dice", renderDice], log: ["History", renderLog], versions: ["Versions", renderVersions],
  settings: ["Settings", renderSettings],
};
const wide = matchMedia("(min-width: 1121px)");
const desk = $("#desk"), workspace = $("#workspace"), stage = $("#stage");
const drawer = $("#drawer"), dialog = $("#desk-dialog");
const parents = {
  reference: "library", encounter: "encounters", report: "encounters", npc: "cast", session: "journal",
  map: "maps", table: "tables", treasury: "world", handout: "display", versions: "settings",
};
const phoneNames = {
  encounters: "Fights", encounter: "Fight", reference: "Card", actor: "Stats", notice: "Checks",
  display: "Players", handout: "Share", invites: "Invites", maps: "Map list", map: "Layers", treasury: "Loot",
  report: "Report", versions: "Saves", settings: "Setup",
};

function status(text, error = "") {
  const el = $("#save-state");
  if (el.textContent === text && error === app.ui.saveError) return;
  el.textContent = text;
  el.title = error || "Save status and version history";
  el.classList.toggle("attention", !!error);
  el.classList.toggle("saving", text === "Saving…");
  app.ui.saveError = error;
}

let toastTimer;
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2500);
}

// Avoid replacing an unchanged pane. Editing a live control can diverge
// from the last HTML until the next render (including undo).
const rendered = new WeakMap();
function invalidate(event) {
  if (["map-tool", "brush"].includes(event.target.dataset.change)) return;
  const pane = event.target.closest(".actor, .desk-pane");
  if (pane) rendered.delete(pane);
}

function replace(root, html, reset = false) {
  if (html === rendered.get(root)) {
    if (reset) root.scrollTop = 0;
    return;
  }
  const focus = document.activeElement;
  const restore = !reset && root.contains(focus);
  const pane = root.classList.contains("desk-pane");
  const scroll = reset || !pane ? 0 : root.scrollTop;
  const open = reset || !pane ? [] : $$("details", root).map(el => el.open);
  root.innerHTML = html;
  rendered.set(root, html);
  if (open.length) $$("details", root).forEach((el, i) => { if (i in open) el.open = open[i]; });
  if (restore) {
    const field = $$("input, textarea, select, button, summary", root).find(el =>
      el.nodeName === focus.nodeName && el.name === focus.name && el.id === focus.id &&
      ["write", "change", "act", "id", "value"].every(k => el.dataset[k] === focus.dataset[k]));
    if (field) {
      field.focus({ preventScroll: true });
      if (focus.selectionStart != null) {
        field.setSelectionRange(focus.selectionStart, focus.selectionEnd);
        field.scrollTop = focus.scrollTop;
      }
    }
  }
  if (scroll) root.scrollTop = scroll;
}

function toolLinks(includeDisplay = false) {
  return Object.entries(panels).filter(([id, panel]) => panel[2] && (id !== "display" || includeDisplay))
    .map(([id, [name, , symbol]]) =>
      '<button type="button" data-act="panel" data-id="' + id + '">' + icon(symbol) + name + "</button>").join("") +
    '<button type="button" data-act="panel" data-id="settings">' + icon("settings") + "Settings</button>";
}

function updateHistory() {
  const { undo, redo } = app.store;
  for (const [name, stack] of [["undo", undo], ["redo", redo]]) {
    const el = $('#edit-tools [data-act="' + name + '"]');
    if (el.disabled !== !stack.length) el.disabled = !stack.length;
    const text = (name === "undo" ? "Undo" : "Redo") + (stack.length ? " · " + stack.at(-1).label : "");
    if (el.title !== text) el.title = text;
  }
}

function updateRoll() {
  const last = app.s.log.find(entry => entry.roll);
  const el = $("#latest-roll");
  const detail = last ? last.text + (last.text === last.roll.formula ? "" : " · " + last.roll.formula) : "";
  replace(el, last ? '<b>' + h(last.roll.total) + '</b><span>' + h(detail) + '</span>' : icon("history") + "<span>Roll log</span>");
  el.title = last ? detail + " · " + last.roll.detail + " · Open history" : "Roll and event history";
}

function updateMapFocus() {
  const focused = !!app.ui.focusMap;
  desk.classList.toggle("map-focus", focused);
  const el = $('[data-act="map-focus"]', stage);
  if (!el) return;
  el.setAttribute("aria-pressed", focused);
  el.title = focused ? "Exit expanded map (F or Esc)" : "Expand map (F)";
  el.setAttribute("aria-label", el.title);
  replace(el, icon(focused ? "shrink" : "expand"));
}

function toolbar() {
  const { s, ui } = app;
  workspace.classList.toggle("open", ui.open);
  workspace.classList.toggle("pinned", ui.open && s.layout.pinned);
  updateMapFocus();
  for (const side of ["left", "right"]) {
    workspace.style.setProperty("--" + side, Number(s.layout[side]) + "px");
    $('[data-grip="' + side + '"]').setAttribute("aria-valuenow", s.layout[side]);
  }
  for (const el of $$("#modes button")) el.setAttribute("aria-pressed", el.dataset.id === s.mode);
  $("#phone-mode").value = s.mode;
  for (const el of $$("#phone-tabs [data-act=tab]")) {
    el.setAttribute("aria-pressed", el.dataset.id === desk.dataset.tab);
    const name = el.dataset.id === "tools" ? phoneNames[ui.panel] || panels[ui.panel][0] : el.dataset.id === "party"
      ? s.mode === "Combat" ? "Order" : "Party" : ui.showMap && currentMap(s) ? "Map" : s.mode === "Combat" ? "Fight" : "Scene";
    if (el.textContent !== name) el.textContent = name;
    if (el.dataset.id === "tools") el.title = panels[ui.panel][0];
  }
  const selected = ui.open && (parents[ui.panel] || ui.panel);
  for (const el of $$("#tool-links button")) el.setAttribute("aria-pressed", selected === el.dataset.id);
  const blank = s.display.blank;
  replace($("#display-controls"),
    '<button type="button" data-act="panel" data-id="display" class="display-state ' + (blank ? "" : "live") +
    '" aria-label="Player display · ' + (blank ? "blank" : "live") + '" title="Player display and preview">' +
    icon("screen") + '<span>' + (blank ? "Blank" : "Live") + "</span></button>" +
    tool("blank", blank ? "blank" : "eye", blank ? "Unblank player display (B)" : "Blank player display (B)",
      "", blank ? "" : "selected"));
  updateHistory();
  replace($("#dice-tools"), renderDiceTools(app));
  updateRoll();
}

function renderDrawer(reset = false) {
  const { panel, id, back } = app.ui;
  const [name, render] = panels[panel];
  const pin = app.s.layout.pinned ? "Unpin drawer" : "Pin drawer";
  replace(drawer, '<div class="pane-title">' +
    (back.length ? tool("back", "back", "Back") : "") + "<h2>" + name + "</h2>" +
    tool("pin", "pin", pin, "", app.s.layout.pinned ? "selected" : "") +
    tool("close-drawer", "close", "Close drawer") + '</div><div class="pane-body">' +
    render(app, id) + "</div>", reset);
  if (panel === "display") updatePreview(app);
}

function refreshLayer(id, layer) {
  const map = find(app.s.maps, id);
  const record = app.library.get(id);
  if (record?.kind === "map") record[layer] = map[layer];
  if (app.ui.showMap && currentMap(app.s)?.id === id) app.viewport?.refresh();
  if (!app.ui.open) return;
  const panel = app.ui.panel;
  if (panel === "map" && app.ui.id === id) {
    if (layer !== "grid") return renderDrawer();
    // A grid toggle changes only its own label in the tools drawer. A full
    // replacement here would lay out every token row on a crowded map.
    $('[data-act="grid"]', drawer).textContent = map.grid ? "Hide grid" : "Show grid";
    rendered.delete(drawer);
  } else if ((panel === "maps" && layer === "tokens") || ["log", "versions", "display"].includes(panel)) renderDrawer();
}

function renderCenter(reset = false) {
  if (!app.ui.showMap || !currentMap(app.s)) {
    app.ui.showMap = app.ui.focusMap = false;
    desk.classList.remove("map-focus");
  }
  replace(stage, renderStage(app), reset);
  if (app.ui.showMap) updateMapFocus();
  bindMap(app).catch(error => toast(error.message));
}

// Keep each participant's controls mounted across turns and reorder the same
// nodes when initiative changes. Most turns touch only two active markers.
function renderRoster(previous) {
  const { s } = app;
  const fight = s.mode === "Combat" && s.combat;
  const root = $("#roster");
  replace(root, fight ? renderTracker(app) : renderParty(app));
  const round = $("[data-round]", root);
  if (round && round.textContent !== String(fight.round)) round.textContent = fight.round;
  const list = $(".actor-list", root);
  const nodes = new Map([...list.children].map(el => [el.dataset.actor, el]));
  const unchanged = previous && new Set(actors(previous));
  const index = new Map(actors(s).map(a => [a.id, a]));
  const order = fight ? fight.order : s.party.map(a => a.id);
  let cursor = list.firstElementChild;
  for (const id of order) {
    const a = index.get(id);
    const el = nodes.get(id) || document.createElement("article");
    if (!nodes.has(id)) {
      el.className = "actor";
      el.dataset.actor = id;
      el.draggable = !!fight;
    }
    nodes.delete(id);
    const active = fight?.active === id;
    if (active) el.setAttribute("aria-current", "step");
    else el.removeAttribute("aria-current");
    el.classList.toggle("active", active);
    el.classList.toggle("hidden-actor", !!a.hidden);
    if (!unchanged?.has(a) || !rendered.has(el)) replace(el, actorCard(app, a, !!fight));
    if (el !== cursor) list.insertBefore(el, cursor);
    else cursor = cursor.nextElementSibling;
  }
  for (const el of nodes.values()) el.remove();
}

function revealTurn() {
  $("#roster .active")?.scrollIntoView({ block: "nearest" });
}

function refresh() {
  const current = $("#roster .active");
  app.library.refresh(app.s);
  toolbar();
  renderRoster();
  renderCenter();
  if (app.ui.open) renderDrawer();
  if (current !== $("#roster .active")) revealTurn();
  if (dialog.open) $("form", dialog)?.dispatchEvent(new Event("statechange"));
}

function tab(name) {
  desk.dataset.tab = name;
  if (name !== "stage") app.ui.focusMap = false;
  if (name === "tools") app.ui.dismissed = false;
  app.ui.open = name === "tools" || (wide.matches && app.s.layout.pinned && !app.ui.dismissed);
  toolbar();
}

function openPanel(panel, id = "", push = false) {
  if (!Object.hasOwn(panels, panel)) panel = "library";
  const ui = app.ui;
  if (!push) ui.back = [];
  else if (ui.panel !== panel || ui.id !== id) {
    ui.back.push([ui.panel, ui.id, drawer.scrollTop]);
    if (ui.back.length > 30) ui.back.shift();
  }
  Object.assign(ui, { panel, id });
  tab("tools");
  renderDrawer(true);
}

// Search already works during indexing. Keep each background task short so
// a tap, a keystroke or a map gesture doesn't wait for the whole library.
function indexBooks(library) {
  let i = 0;
  function batch() {
    const until = performance.now() + 4;
    while (i < library.printed.length && performance.now() < until) library.indexText(library.printed[i++]);
    if (i < library.printed.length) setTimeout(batch, 0);
  }
  setTimeout(batch, 0);
}

async function loadCatalog() {
  if (app.ui.catalogStatus === "loading") return;
  app.ui.catalogStatus = "loading";
  if (app.ui.open && app.ui.panel === "library") renderDrawer();
  try {
    const catalog = await request(app.base + "/catalog", { signal: AbortSignal.timeout(60000) });
    const library = new Library(catalog);
    library.refresh(app.s);
    app.library = library;
    indexBooks(library);
    app.ui.catalogStatus = "ready";
  } catch (error) {
    app.ui.catalogStatus = "error";
    app.ui.catalogError = error.message;
  }
  // The DM may already be editing a note, looking up a local reference,
  // running a fight or using a map when the books finish loading.
  if (app.s.mode !== "Prep" && !app.ui.showMap) renderCenter();
  if (app.ui.open) renderDrawer();
}

const app = {
  campaignId: desk.dataset.campaign, base: location.pathname.replace(/\/$/, ""),
  ui: { panel: "library", id: "", back: [], query: "", kind: "", editionFilter: "current",
    limit: pageSize, filters: {}, logLimit: 50, brush: 1, mapTool: "pan", public: false },
  sound: new Soundboard(), library: new Library(), dialog, toast, refresh, renderDrawer, renderStage: renderCenter,
  get s() { return this.store.state; },
  renderMap: map => renderMap(app, map),
  updatePreview: () => updatePreview(app),
  roll: (...args) => roll(app, ...args),
  close: () => dialog.close(),
  modal: (title, body) => showDialog(dialog, title, body),
  form: (...args) => showDialog(dialog, ...args),
  confirm: (title, text, run) => showDialog(dialog, title, "<p>" + h(text) + "</p>", run, { submit: "Confirm" }),
  panel: (name, id) => openPanel(name, id, true),
  go: (name, id) => openPanel(name, id),
  stage() {
    const opening = !this.ui.open;
    tab("stage");
    renderCenter(true);
    if (this.ui.open && (opening || this.ui.panel === "map")) renderDrawer();
  },
  change(label, edit, options) {
    const previous = this.s;
    this.store.change(label, edit, options);
    if (options?.turnOnly || options?.rollOnly || options?.mapOnly) {
      updateHistory();
      updateRoll();
    }
    if (options?.turnOnly) {
      this.library.updateParty(this.s.party);
      renderRoster(previous);
      renderCenter();
      if (this.ui.open && !["library", "map", "maps"].includes(this.ui.panel)) renderDrawer();
    } else if (options?.mapOnly) {
      refreshLayer(options.mapOnly, options.layer);
    } else if (options?.rollOnly) {
      if (this.ui.open && ["log", "display", "versions"].includes(this.ui.panel)) renderDrawer();
    } else refresh();
  },
  actions: {
    ...partyActions, ...journalActions, ...libraryActions, ...encounterActions, ...mapActions,
    ...worldActions, ...sharingActions, ...toolActions, ...audioActions,
    "load-catalog": loadCatalog,
    "map-focus"(app) {
      app.ui.focusMap = !app.ui.focusMap;
      updateMapFocus();
    },
    panel: (app, name) => app.go(name),
    tab(app, name) {
      const closed = !app.ui.open;
      tab(name);
      if (closed && app.ui.open) renderDrawer();
    },
    "all-tools"(app) {
      app.modal("Tools", '<div class="tool-menu">' + toolLinks(true) +
        button("undo", "Undo", "", "", "", "", !app.store.undo.length) +
        button("redo", "Redo", "", "", "", "", !app.store.redo.length) +
        button("history", "Versions") + button("log", "Roll log") + button("jot", "Quick note") +
        button("dice", "Dice & macros") + "</div>");
    },
    mode(app, mode) {
      app.ui.showMap = app.ui.focusMap = false;
      if (app.s.mode !== mode) app.change("Switched to " + mode, s => { s.mode = mode; }, { log: false });
      app.stage();
    },
    pin(app) {
      app.change("Changed drawer layout", s => { s.layout.pinned = !s.layout.pinned; }, { log: false });
    },
    back(app) {
      const [panel, id, top] = app.ui.back.pop();
      Object.assign(app.ui, { panel, id });
      toolbar();
      renderDrawer(true);
      drawer.scrollTop = top;
      if (panel === "library") $("#find", drawer)?.focus({ preventScroll: true });
    },
    "close-drawer"(app) {
      if (!app.ui.open) return;
      app.ui.dismissed = true;
      app.ui.open = false;
      desk.dataset.tab = "stage";
      toolbar();
    },
    undo(app) { app.store.step(true); refresh(); },
    redo(app) { app.store.step(false); refresh(); },
    cancel: () => dialog.close(),
  },
};

async function start() {
  app.store = new ScreenStore(app.base, status, refresh);
  app.store.prepare = state => prepareMap(app, state);
  await app.store.open();
  app.ui.open = wide.matches && app.s.layout.pinned;
  $("#modes").innerHTML = modeNames.map((name, i) => button("mode", name, name, "", "", name + " (" + (i + 1) + ")")).join("");
  $("#phone-mode").innerHTML = options(modeNames, app.s.mode);
  const compact = matchMedia("(max-width: 740px)");
  const rollModes = $("#roll-form").elements.mode.options;
  function resizeDice() {
    rollModes[1].label = compact.matches ? "Adv." : "Advantage";
    rollModes[2].label = compact.matches ? "Disadv." : "Disadvantage";
  }
  compact.addEventListener("change", resizeDice);
  resizeDice();
  $("#phone-tabs .segments").innerHTML = ["party", "stage", "tools"].map(id => button("tab", "", id)).join("");
  $("#tool-links").innerHTML = toolLinks();
  $("#edit-tools").innerHTML = tool("undo", "undo", "Undo") + tool("redo", "redo", "Redo") +
    tool("history", "history", "Version history");
  wide.addEventListener("change", () => app.actions.tab(app, desk.dataset.tab));
  desk.addEventListener("input", invalidate);
  desk.addEventListener("change", invalidate);
  document.addEventListener("click", () => { $("#toast").hidden = true; }, true);
  bindControls(app, updateHistory);
  // Turns can advance while the order is hidden on phones or behind a
  // full-screen map. Bring the active row into view on the way back.
  new ResizeObserver(revealTurn).observe($("#roster"));
  refresh();
  loadCatalog();
}

start().catch(error => {
  console.error(error);
  status("Unavailable", error.message);
  stage.innerHTML = '<div class="pane-body"><h2>Could not open this campaign</h2><p>' +
    h(error.message) + '</p><a class="btn" href="">Retry</a></div>';
});
