import { find, maxHealth, modeNames, uid } from "./domain.js";
import { logRoll, rollFormula } from "./dice.js";
import { download, request } from "./store.js";
import {
  $, button, check, choice, chip, empty, fieldGrid, group, h, icon, input, label, number, readableDate, row,
  safeName, select, stack, time, title, tool,
} from "./ui.js";

export function renderDiceTools(app) {
  const name = app.ui.public ? "Public" : "Private";
  return [
    `<button type="button" data-act="visibility" class="visibility ${app.ui.public ? "selected" : "quiet-button"}"
      aria-pressed="${app.ui.public}" aria-label="${name} rolls" title="${name} rolls · make ${app.ui.public ? "private" : "public"}">
      ${icon(app.ui.public ? "eye" : "lock")}<span>${name}</span></button>`,
    ...[6, 20].map(n => button("quick-roll", "d" + n, "1d" + n, "optional")),
    tool("dice", "dice", "Dice, physical rolls and macros"), tool("jot", "note", "Quick note (J)"),
  ].join("");
}

export function renderDice(app) {
  return stack(
    label("Quick roll"), row(...[4, 6, 8, 10, 12, 20, 100].map(n => button("quick-roll", "d" + n, "1d" + n))),
    row(button("physical", "Physical roll"), button("visibility", app.ui.public ? "Public" : "Private", "", "selected")),
    `<p class="hint">Use the bottom bar for a custom formula. Examples: 1d20+5, 2d6+1d4−1, 4d6kh3. Advantage and disadvantage apply to single d20s.</p>`,
    title("Macros", tool("macro", "plus", "Save macro")),
    ...app.s.macros.map(m => row(button("macro-roll", m.name + " · " + m.formula, m.id, "grow"),
      tool("macro", "edit", "Edit macro", m.id))),
    button("log", "Open roll history"));
}

export function renderLog(app) {
  const entries = app.s.log.filter(r => !app.ui.onlyRolls || r.roll);
  return stack(
    row(button("log-filter", app.ui.onlyRolls ? "Show all actions" : "Rolls only", "", "small"),
      button("physical", "Physical roll", "", "small"), button("dice", "Macros", "", "small")),
    !entries.length ? empty("Rolls and table actions appear here.") : "",
    ...entries.slice(0, app.ui.logLimit).map(r => `<article class="box stack">
      <div class="section-head"><small>${time(r.at)}</small>${r.roll ? chip(r.roll.visible ? "Public" : "Private", r.roll.visible ? "gold" : "") : ""}</div>
      <p>${h(r.text)}</p>
      ${r.roll ? `<div class="section-head"><strong>${h(r.roll.formula)}</strong><h2>${h(r.roll.total)}</h2></div>
        <small>${h(r.roll.detail)}</small>` : ""}
    </article>`), entries.length > app.ui.logLimit ? button("log-more", "Show older events") : "");
}

export function renderSettings(app) {
  const { s, ui } = app;
  const chosen = s.layout;
  return stack(
    title("Campaign rules"),
    select("edition", "Edition", [["2014", "5e · 2014"], ["2024", "5.5e · 2024"]], s.edition, 'data-change="edition"'),
    `<small>Updates references, encounter math and combat rules. Prepared creatures keep their original stat blocks.</small>`,
    title("Workspace"),
    row(button("pin", chosen.pinned ? "Unpin drawer" : "Pin drawer"), button("layout-new", "Save layout")),
    ...s.layouts.map(layout => row(button("layout-load", `${layout.name} · ${layout.mode}`, layout.id, "grow"),
      tool("layout-delete", "close", "Remove layout", layout.id))),
    button("layout-reset", "Reset panel sizes"),
    title("Backups"),
    button("history", "Version history"), button("export", "Export campaign & media", "", "primary"),
    `<small>Exports private notes, table state, history and referenced images and audio as JSON. Keep the file private.</small>`,
    title("Keyboard"),
    `<div class="stack">${[["/ or Ctrl/⌘ K", "Search library"], ["↑ ↓ Enter", "Choose search result"], ["N", "Next turn"], ["J", "Quick note"], ["R", "Dice formula"],
      ["B", "Toggle player display"], ["F", "Expand map"], ["+ / − / 0", "Zoom in, out or fit"], ["Space + drag", "Pan with any map tool"],
      ["Arrow keys", "Pan a focused map"], ["1 / 2 / 3", "Prep / Explore / Combat"], ["Ctrl/⌘ Z", "Undo"],
      ["Ctrl/⌘ Shift Z", "Redo"], ["Esc", "Exit expanded map, go back or close"]]
      .map(([key, desc]) => `<div class="section-head"><kbd>${key}</kbd><span>${desc}</span></div>`).join("")}</div>`,
    button("invites", "Campaign & invites", "", "quiet-button"));
}

export function renderVersions(app) {
  return stack(
    row(button("undo", "Undo", "", "", "", "", !app.store.undo.length),
      button("redo", "Redo", "", "", "", "", !app.store.redo.length), button("export", "Export")),
    `<p class="hint">Version ${app.store.revision} · up to 40 earlier saves on the host. Restoring creates a new version.</p>`,
    ...(app.ui.versions || []).map(r => choice("version", r.revision, r.label, readableDate(r.at), `v${r.revision}`)),
    !app.ui.versions?.length ? empty("No earlier saves yet.") : "");
}

export function roll(app, formula, name = "Roll", disadvantage = false) {
  const selected = $("#roll-form").elements.mode.value;
  const mode = disadvantage ? selected === "adv" ? "normal" : "dis" : selected;
  const result = rollFormula(formula, mode);
  app.change(`Rolled ${formula}`, s => logRoll(s, name, result, app.ui.public), {
    rollOnly: true,
    copy: s => ({ ...s, log: s.log.slice(), display: { ...s.display, rolls: s.display.rolls.slice() } }),
  });
  if (app.ui.focusMap || app.ui.public && app.s.display.blank) {
    app.toast(`${name} · ${result.total}${app.ui.public && app.s.display.blank ? " · display blank" : ""}`);
  }
  return result;
}

export function syncDialog(app) {
  const store = app.store;
  if (store.conflict) {
    const remote = store.conflict;
    app.modal("Resolve changes", stack(
      `<p>Another device also changed this screen: <strong>${h(remote.label)}</strong> · ${readableDate(remote.at)}.</p>`,
      `<p>Download your local edits first if you want to compare. Keeping this tab creates a new version; the host version remains in history.</p>`,
      button("draft-download", "Download local edits"), button("resolve", "Load host version", "remote"),
      button("resolve", "Keep this tab’s changes", "local", "primary")));
  } else if (store.dirty || app.ui.saveError) {
    app.modal("Sync status", stack(
      `<p>${h(app.ui.saveError || "Saving changes to the host…")}</p>`,
      `<p>Keep this tab open. Edits retry automatically when the host is reachable.</p>`,
      button("draft-download", "Download local edits"), button("retry", "Retry now", "", "primary")));
  } else app.actions.history(app);
}

export const toolActions = {
  dice: app => app.panel("dice"),
  log: app => app.panel("log"),
  "log-filter"(app) { app.ui.onlyRolls = !app.ui.onlyRolls; app.renderDrawer(); },
  "log-more"(app) { app.ui.logLimit += 50; app.renderDrawer(); },
  visibility(app) {
    app.ui.public = !app.ui.public;
    app.refresh();
    app.toast(app.ui.public ? "Public rolls · sent to the player display" : "Private rolls · DM only");
  },
  "quick-roll": (app, formula) => app.roll(formula, formula),
  physical(app) {
    app.form("Record physical roll", stack(input("name", "Label", "Physical roll", "required"),
      number("total", "Total", "", -1000000, 1000000, "required autofocus"),
      input("detail", "Dice & modifiers"), check("show", "Public roll", app.ui.public)),
    v => app.change("Recorded roll", s => logRoll(s, v.name, { total: +v.total, formula: "Physical", detail: v.detail }, !!v.show)),
    { submit: "Record" });
  },
  macro(app, id) {
    const old = find(app.s.macros, id);
    app.form("Dice macro", stack(
      input("name", "Name", old?.name, "required autofocus"),
      input("formula", "Formula", old?.formula || $("#roll-form").elements.formula.value, "required"),
      old ? check("remove", "Delete macro") : ""),
    v => {
      if (!v.remove) rollFormula(v.formula, "normal", () => 1);
      app.change("Updated dice macros", s => {
        const data = { name: safeName(v.name), formula: v.formula };
        if (v.remove) s.macros = s.macros.filter(m => m.id !== id);
        else if (old) Object.assign(find(s.macros, id), data);
        else s.macros.push({ id: uid(), ...data });
      });
    });
  },
  "macro-roll"(app, id) {
    const macro = find(app.s.macros, id);
    app.roll(macro.formula, macro.name);
  },
  "layout-new"(app) {
    app.form("Save layout", input("name", "Layout name", app.s.mode + " layout", "required autofocus"),
      v => app.change("Saved layout", s => {
        s.layouts.push({ id: uid(), name: safeName(v.name), mode: s.mode,
          layout: { ...s.layout, panel: app.ui.panel === "settings" ? "library" : app.ui.panel } });
      }));
  },
  "layout-load"(app, id) {
    const layout = find(app.s.layouts, id);
    app.change("Applied layout", s => {
      s.mode = layout.mode;
      s.layout = { ...layout.layout };
    });
    app.go(layout.layout.panel);
  },
  "layout-delete"(app, id) {
    app.change("Removed layout", s => { s.layouts = s.layouts.filter(l => l.id !== id); });
  },
  "layout-reset"(app) {
    app.change("Reset layout", s => Object.assign(s.layout, { left: 300, right: 370, pinned: true }));
  },
  sync: syncDialog,
  "draft-download"(app) { download("vault-local-edits.json", app.s); },
  resolve(app, kind) {
    app.store.resolve(kind === "local");
    app.close();
    app.refresh();
  },
  async retry(app) {
    await app.store.sync();
    app.close();
    app.toast(app.ui.saveError || "Connected");
  },
  async history(app) {
    app.ui.versions = await request(`${app.base}/versions/list`);
    app.panel("versions");
  },
  async version(app, revision) {
    const version = await request(`${app.base}/versions/${revision}`);
    app.confirm(`Restore v${revision}`, `Return to ${version.label} from ${readableDate(version.at)}? The display will start blank.`, () => {
      app.change(`Restored v${revision}`, s => {
        Object.assign(s, version.state);
        s.display.blank = true;
      });
      app.go("library");
    });
  },
  async export(app) {
    if (!await app.store.flush()) return syncDialog(app);
    const link = document.createElement("a");
    link.href = app.base + "/export";
    link.download = "vault-campaign.json";
    link.click();
  },
};

export function changeEdition(app, edition) {
  if (app.s.edition === edition) return;
  app.confirm("Change campaign rules", `Use ${edition} rules for this campaign? Existing stat blocks stay as written.`, () => {
    app.ui.editionFilter = "current";
    app.change(`Changed to ${edition} rules`, s => {
      s.edition = edition;
      for (const a of [...s.party, ...(s.combat?.enemies || [])]) a.hp = Math.min(a.hp, maxHealth(s, a));
    });
    app.toast(`${edition} rules selected`);
  });
}
