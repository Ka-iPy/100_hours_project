import { reorder } from "./combat.js";
import { actor, integer, modeNames, note } from "./domain.js";
import { editNote } from "./journal.js";
import { libraryHome, pageSize, results } from "./library.js";
import { changeEdition } from "./tools.js";
import { $, $$, button, choice, h, tool } from "./ui.js";

export function showDialog(dialog, title, body, save, options = {}) {
  const primary = save ? '<button class="primary" type="submit">' + h(options.submit || "Save") + "</button>" : "";
  const extra = options.extra || "";
  dialog.classList.toggle("wide", !!options.wide);
  dialog.innerHTML = '<form><div class="dialog-head"><h2 id="dialog-title">' + h(title) + "</h2>" +
    tool("cancel", "close", "Close") + '</div><div class="dialog-body stack">' + body +
    '</div><div class="dialog-actions"><span class="dialog-error" role="alert"></span>' +
    button("cancel", save ? "Cancel" : "Close", "", "quiet-button") +
    (options.first ? primary + extra : extra + primary) + "</div></form>";
  const form = $("form", dialog);
  form.onsubmit = async event => {
    event.preventDefault();
    if (!save || form.ariaBusy === "true") return;
    form.ariaBusy = "true";
    try {
      const data = new FormData(form);
      await save(Object.fromEntries(data), data, form, event.submitter);
      // An area save can open a second form to resolve damage.
      if (form.isConnected) dialog.close();
    } catch (error) {
      $(".dialog-error", form).textContent = error.message;
    } finally {
      form.ariaBusy = "false";
    }
  };
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $("[autofocus]", form)?.focus();
}

function bindMentions(app) {
  const menu = $("#mentions");
  let field, start, matches, selected;
  function hide() { menu.hidden = true; }
  function select(index) {
    selected = index;
    const rows = $$("button", menu);
    rows.forEach((el, i) => el.classList.toggle("selected", i === index));
    rows[index].scrollIntoView({ block: "nearest" });
  }
  function insert() {
    field.setRangeText("@{" + matches[selected].name + "} ", start, field.selectionStart, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.focus();
    hide();
  }
  document.addEventListener("input", ({ target }) => {
    hide();
    if (!target.hasAttribute("data-mention")) return;
    const match = /@([^@{}\n]{1,50})$/.exec(target.value.slice(0, target.selectionStart));
    if (!match) return;
    field = target;
    start = match.index;
    matches = app.library.search(match[1], "", "current", {}, 6).slice(0, 6);
    if (!matches.length) return;
    (field.closest("dialog") || document.body).append(menu);
    menu.innerHTML = matches.map((r, i) => choice("mention", i, r.name, r.source || r.kind)).join("");
    menu.hidden = false;
    const rect = field.getBoundingClientRect();
    menu.style.left = Math.max(4, Math.min(rect.left, innerWidth - menu.offsetWidth - 8)) + "px";
    menu.style.top = Math.max(4, rect.bottom + menu.offsetHeight < innerHeight ? rect.bottom : rect.top - menu.offsetHeight) + "px";
    select(0);
  });
  menu.addEventListener("pointerdown", event => {
    const row = event.target.closest("button");
    if (!row) return;
    event.preventDefault();
    selected = +row.dataset.id;
    insert();
  });
  document.addEventListener("focusout", e => { if (e.target === field) hide(); });
  document.addEventListener("keydown", e => {
    if (menu.hidden || e.target !== field || !["Escape", "Enter", "ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    if (e.key === "Escape") hide();
    else if (e.key === "Enter") insert();
    else select((selected + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
  });
}

function bindLayout(app) {
  for (const grip of $$(".grip")) {
    const side = grip.dataset.grip;
    const direction = side === "left" ? 1 : -1;
    const width = value => integer(value, 225, side === "left" ? 470 : 660);
    const commit = value => app.change("Resized panel", s => { s.layout[side] = width(value); }, { log: false, group: side });
    grip.onkeydown = e => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      commit(app.s.layout[side] + (e.key === "ArrowRight" ? 20 : -20) * direction);
    };
    grip.onpointerdown = event => {
      const initial = app.s.layout[side];
      const size = e => width(initial + (e.clientX - event.clientX) * direction);
      grip.setPointerCapture(event.pointerId);
      grip.onpointermove = e => $("#workspace").style.setProperty("--" + side, size(e) + "px");
      grip.onpointerup = e => commit(size(e));
      grip.onlostpointercapture = () => {
        grip.onpointermove = grip.onpointerup = null;
        $("#workspace").style.setProperty("--" + side, app.s.layout[side] + "px");
      };
    };
  }
  const roster = $("#roster");
  let dragged;
  roster.ondragstart = e => {
    dragged = e.target.closest("[draggable=true]")?.dataset.actor;
    if (dragged) e.dataTransfer.setData("text/plain", dragged);
  };
  roster.ondragover = e => { if (dragged) e.preventDefault(); };
  roster.ondragend = () => { dragged = null; };
  roster.ondrop = e => {
    e.preventDefault();
    const target = e.target.closest("[data-actor]")?.dataset.actor;
    if (!target || !dragged || target === dragged) return;
    app.change("Reordered initiative", s => reorder(s.combat.order, dragged, s.combat.order.indexOf(target), id => id));
    dragged = null;
  };
}

function bindSearch(app) {
  const drawer = $("#drawer");
  drawer.addEventListener("keydown", e => {
    if (e.target.id !== "find" || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    const results = $("#library-results");
    if (e.key === "Escape") {
      e.preventDefault();
      if (e.target.value) {
        e.target.value = "";
        e.target.dispatchEvent(new Event("input", { bubbles: true }));
      } else if (app.ui.back.length) app.actions.back(app);
      else app.actions["close-drawer"](app);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) return;
    const items = $$("button[data-act=reference]", results);
    if (!items.length) return;
    e.preventDefault();
    const current = items.findIndex(el => el.classList.contains("highlight"));
    if (e.key === "Enter") {
      items[Math.max(current, 0)].click();
      return;
    }
    const next = e.key === "ArrowDown" ? (current + 1) % items.length : current <= 0 ? items.length - 1 : current - 1;
    items[current]?.classList.remove("highlight");
    items[next].classList.add("highlight");
    items[next].scrollIntoView({ block: "nearest" });
  });
}

export function bindControls(app, updateHistory) {
  const { ui, actions, dialog } = app;
  async function run(action, id = "", value = "", target) {
    if (!Object.hasOwn(actions, action)) return;
    try {
      await actions[action](app, id, value, target);
    } catch (error) {
      if (dialog.open) $(".dialog-error", dialog).textContent = error.message;
      else app.toast(error.message);
    }
  }
  bindMentions(app);
  bindLayout(app);
  bindSearch(app);
  // A normal trip back to the campaign or a profile switch should save
  // pending typing first. Keep the workspace open if it needs attention.
  let leaving = false;
  async function leave(event, proceed) {
    if (!app.store.dirty) return;
    event.preventDefault();
    if (leaving) return;
    leaving = true;
    const saved = await app.store.flush();
    leaving = false;
    if (saved) proceed();
    else run("sync");
  }
  $("#desk").addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (link && !link.target && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      leave(event, () => location.assign(link.href));
    }
  });
  $("#account-menu").addEventListener("submit", event => {
    const form = event.target;
    leave(event, () => form.requestSubmit(event.submitter));
  });
  document.addEventListener("click", event => {
    const target = event.target.closest("[data-act]");
    if (!target || target.disabled) return;
    event.preventDefault();
    const { act, id, value } = target.dataset;
    if (target.closest(".tool-menu")) dialog.close();
    run(act, id, value, target);
  });

  $("#roll-form").onsubmit = e => {
    e.preventDefault();
    run("quick-roll", e.target.elements.formula.value);
  };
  $("#jot-form").onsubmit = e => {
    e.preventDefault();
    const input = e.target.elements.jot;
    if (!input.value.trim()) return;
    app.change("Quick note", s => note(s, input.value.trim()));
    input.value = "";
    app.toast("Added to session notes");
  };
  document.addEventListener("input", ({ target }) => {
    const path = target.dataset.write;
    if (path) {
      editNote(app, path, target.value);
      updateHistory();
    } else if (target.id === "find") {
      ui.query = target.value;
      ui.limit = pageSize;
      $("#drawer").scrollTop = 0;
      $("#library-results").innerHTML = ui.query || ui.kind ? results(app) : libraryHome(app);
    } else if (target.id === "volume") app.sound.level(+target.value / 100);
  });
  document.addEventListener("change", ({ target }) => {
    const { change, id } = target.dataset;
    const { name, value } = target;
    switch (change) {
      case "kind":
      case "printing":
      case "filter":
        if (change === "filter") ui.filters[name] = value;
        else ui[change === "kind" ? "kind" : "editionFilter"] = value;
        ui.limit = pageSize;
        app.renderDrawer(true);
        break;
      case "session": run("session-go", value); break;
      case "scene": run("scene-go", value); break;
      case "mode": run("mode", value); break;
      case "edition": changeEdition(app, value); target.value = app.s.edition; break;
      case "notice":
        ui[name] = name === "noticeDC" ? integer(value, 0, 100) : value;
        app.renderDrawer();
        break;
      case "initiative":
        app.store.change("Set initiative", s => {
          actor(s, id).initiative = value === "" ? null : integer(value, -100, 200);
        });
        updateHistory();
        app.renderStage();
        break;
      case "map-tool": run("map-tool", value); break;
      case "brush": ui.brush = +value; break;
      case "display":
        app.change("Updated player display", s => { s.display[name] = target.checked; }, { immediate: true });
        break;
    }
  });
  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || dialog.open || event.altKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && key === "k") {
      event.preventDefault();
      run("search");
      return;
    }
    if (event.target.closest("input,select,textarea,[contenteditable]") && key !== "escape") return;
    if (modifier && key !== "z") return;
    if (key === "escape" && ui.showMap && !event.repeat) {
      const onMap = event.target.closest(".map-workspace") || ui.focusMap;
      if (app.viewport?.cancelEdit()) return run("map-tool", "pan");
      if (onMap && app.viewport?.clearSelection()) return;
      if (ui.focusMap) return run("map-focus");
      if (onMap && ui.mapTool !== "pan") return run("map-tool", "pan");
    }
    if (!modifier && ui.showMap && ["f", "l", "+", "=", "-", "0"].includes(key) && $(".map-scroll")?.clientWidth) {
      event.preventDefault();
      if (key === "f") return !event.repeat && run("map-focus");
      if (key === "l") return !event.repeat && app.s.mode === "Combat" && run("token-find");
      return run("zoom", key === "0" ? "fit" : key === "-" ? "out" : "in");
    }
    if (key === "n" && (app.s.mode !== "Combat" || !app.s.combat?.order.length)) return;
    const escape = ui.open && ui.back.length ? "back" : "close-drawer";
    const action = { "/": "search", n: "next-turn", b: "blank", j: "jot", escape }[key];
    if (modifier) run(event.shiftKey ? "redo" : "undo");
    else if (key === "r") $("#roll-form").elements.formula.select();
    else if (["1", "2", "3"].includes(key)) run("mode", modeNames[+key - 1]);
    else if (action && !event.repeat) run(action);
    else return;
    event.preventDefault();
  });
}
