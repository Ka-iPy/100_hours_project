import {
  abilities, actor, actors, active, damageTypes, difficulty, event, exhaustion, find, integer, newEncounter,
  scene, signed, uid,
} from "./domain.js";
import {
  addMonster, applyArea, areaSaves, copyForTurn, finishCombat, initiative, launch, nextTurn, reinforce, removeCombatant,
  reorder, saveBonus, sortInitiative,
} from "./combat.js";
import { logRoll, rollFormula } from "./dice.js";
import { renderActor, renderParty } from "./party.js";
import {
  $, area, button, check, choice, chip, empty, fieldGrid, group, h, input, label, number, row, safeName, select,
  stack, title, tool,
} from "./ui.js";

export const planningParty = (s, enc) => enc.levels?.length ? enc.levels.map(level => ({ level })) : s.party;

function monsterCopy(m) {
  const { kind, subtitle, text, ...block } = m;
  return structuredClone(block);
}

export function budgetCard(s, enc) {
  const group = planningParty(s, enc);
  const d = difficulty(group, enc.groups, s.edition, !!enc.lair);
  const levels = group.filter(a => !a.absent).map(a => a.level);
  const legacy = s.edition === "2014";
  return `<div class="box stack">
    <div class="section-head">${label(`${s.edition} · ${legacy ? "XP thresholds" : "XP budgets"}`)}${chip(d.rating, "gold")}</div>
    <div>${h(d.count)} foes · ${d.xp.toLocaleString()} XP${legacy ? ` × ${d.multiplier} = <b>${d.adjusted.toLocaleString()} adjusted</b>` : ""}</div>
    ${row(...d.labels.map((name, i) => chip(`${name} ${d.thresholds[i].toLocaleString()}`, name === d.rating ? "gold" : "")))}
    <small>${levels.length ? `Levels ${levels.join(", ")}${enc.levels?.length ? " (planned)" : ""}` : "No active characters"}</small>
    ${d.warnings.map(t => `<small class="danger-text">${h(t)}</small>`).join("")}
    ${button("plan-levels", "Set planning levels", enc.id, "small quiet-button")}
  </div>`;
}

export function renderEncounters(app) {
  const { s } = app;
  const current = scene(s);
  return stack(
    row(button("encounter-new", "+ New encounter", "", "primary"), button("instant-combat", "Quick fight", "", "", "", "", !!s.combat)),
    button("random-encounter", "Generate from table"),
    !s.encounters.length ? empty("Save groups of monsters, reinforcements, a map and treasure. Launch straight from a scene.") : "",
    ...s.encounters.map(e => {
      const { xp, rating, count } = difficulty(planningParty(s, e), e.groups, s.edition, !!e.lair);
      return `<div class="box stack">${title(e.name, tool("reference", "edit", "Edit encounter", e.id))}
        <small>${count} creatures · ${xp} XP · ${h(rating)}</small>
        ${row(button("launch", "Launch", e.id, "primary", "", "", !!s.combat),
          button("attach-encounter", current.encounterIds.includes(e.id) ? "Detach" : "Attach to scene", e.id, "small"))}</div>`;
    }),
    s.reports.length ? title("Battle reports") + s.reports.map(r => choice("report", r.id, r.name, `${r.rounds} rounds · ${r.xp} XP`)).join("") : "",
  );
}

export function renderEncounter(app, id) {
  const s = app.s, enc = find(s.encounters, id);
  if (!enc) return empty("Encounter unavailable.");
  const attached = scene(s).encounterIds.includes(id);
  return stack(
    title(enc.name, tool("encounter-edit", "edit", "Edit details", id)),
    row(button("launch", "Launch", id, "primary", "", "", !!s.combat),
      button("attach-encounter", attached ? "Detach from scene" : "Attach to scene", id)),
    budgetCard(s, enc),
    button("browse-encounter", "+ Add monsters", id, "full"),
    ...enc.groups.map((g, i) => `<article class="box stack">
      ${title(`${g.count} × ${g.creature.name}`, chip(`CR ${g.creature.cr}`))}
      ${row(button("adjust-group", "−", id, "small", `${i}:-1`), button("adjust-group", "+", id, "small", `${i}:1`),
        button("group-edit", g.held ? "Reinforcements" : "Starting group", id, "small", i),
        button("group-block", "Stats", id, "small", i))}
      ${g.minion && s.edition === "2014" ? `<small>Excluded from multiplier count</small>` : ""}
    </article>`),
    enc.mapId ? `<p>Map: ${h(find(s.maps, enc.mapId)?.name || "Unavailable")}</p>` : "",
    ...[["Notes", enc.notes], ["Lair action · initiative 20", enc.lair], ["Treasure", enc.treasure]].filter(([, text]) => text)
      .map(([name, text]) => label(name) + `<p class="prose">${app.library.rich(text)}</p>`),
    row(button("encounter-duplicate", "Duplicate", id, "small"), button("encounter-delete", "Delete", id, "small warn")),
  );
}

function editEncounter(app, id) {
  const enc = find(app.s.encounters, id) || newEncounter("");
  app.form(id ? "Edit encounter" : "New encounter", stack(
    input("name", "Encounter name", enc.name, "autofocus required"),
    area("notes", "Tactics & notes", enc.notes, 3, "data-mention"),
    select("mapId", "Battle map", [["", "Use scene map"], ...app.s.maps.map(m => [m.id, m.name])], enc.mapId),
    area("lair", "Lair action (optional, initiative 20)", enc.lair, 2),
    area("treasure", "Treasure", enc.treasure, 2, "data-mention"),
    check("attach", "Attach to this scene", !id || scene(app.s).encounterIds.includes(id))),
  v => {
    app.change("Saved encounter", s => {
      const target = find(s.encounters, id) || enc;
      Object.assign(target, { name: safeName(v.name), notes: v.notes, mapId: v.mapId, lair: v.lair.trim(), treasure: v.treasure });
      if (!id) s.encounters.push(target);
      attach(scene(s), target.id, !!v.attach);
    });
    app.ui.builderId = enc.id;
    app.panel("encounter", enc.id);
  }, { submit: "Save encounter" });
}

function attach(target, id, enabled) {
  target.encounterIds = target.encounterIds.filter(k => k !== id);
  if (enabled) target.encounterIds.push(id);
}

function start(app, encounter) {
  app.ui.showMap = false;
  app.change(`Launch ${encounter.name}`, s => launch(s, encounter));
  app.stage();
}

export function renderTracker(app) {
  const { s } = app, fight = s.combat;
  if (!fight) return renderParty(app);
  const held = fight.enemies.filter(a => a.held);
  return `<div class="pane-title"><h2>${fight.running ? 'Round <span data-round></span>' : "Initiative"}</h2>
      ${button("next-turn", fight.running ? "Next turn →" : "Begin →", "", "primary", "", "Advance turn (N)", !fight.order.length)}</div>
    <div class="turn-actions stack">
      ${row(button("roll-party", "Roll PCs", "", "small"), button("sort-order", "Sort", "", "small"),
        button("combat-edit", "Edit order", "", "small"))}
      ${!fight.running ? `<small>Enter initiative, then sort. Drag a row to change the order.</small>` : ""}
    </div>
    <div class="pane-body roster-cards">
      <div class="actor-list stack"></div>
      ${held.length ? label("Hidden reinforcements") + held.map(a => choice("reinforce", a.id, a.name, "Roll in now", "Join")).join("") : ""}
      ${button("add-enemy", "+ Add monster", "", "small order-foe")}
    </div>`;
}

export function renderBattle(app) {
  const { s } = app, fight = s.combat;
  if (!fight) return stack(label("Combat"), "<h1>Choose an encounter</h1>", renderEncounters(app));
  const current = active(s);
  const next = current && fight.order.length > 1 ? actor(s, fight.order[(fight.order.indexOf(current.id) + 1) % fight.order.length]) : null;
  return stack(
    `<div class="combat-head">
      <div class="combat-name">${label(`Round ${fight.round} · ${fight.name}`)}
        ${next ? `<small>Next up · ${h(next.name)}</small>` : ""}</div>
      ${button("next-turn", current ? "Next turn →" : "Begin →", "", "primary phone-turn", "", "Advance turn (N)", !fight.order.length)}
      <div class="row combat-buttons">
        ${button("area", "Area effect", "", "small")}${button("add-enemy", "+ Monster", "", "small")}
        ${button("toggle-map", "Map", "", "small")}${button("finish", "End fight", "", "small warn quiet-button")}
      </div>
    </div>`,
    fight.notes ? group("Encounter notes", `<p class="prose">${app.library.rich(fight.notes)}</p>`) : "",
    current ? renderActor(app, current.id, true) : stack(
      title("Set initiative"),
      fight.order.length ? `<p class="muted">Monsters have rolled. Set the party’s initiative to begin.</p>`
        : `<p class="muted">Add a monster or bring in reinforcements to begin.</p>`,
      `<div class="row phone-setup">${button("roll-party", "Roll party initiative")}${button("tab", "Show order", "party")}</div>`,
      ...fight.order.map(id => { const a = actor(s, id); return choice("actor", a.id, a.name, a.hidden ? "Hidden" : "", String(a.initiative ?? "—")); }),
    ),
  );
}

function areaForm(app, defaults = {}) {
  const a = actors(app.s).filter(a => a.kind !== "lair" && !a.held && !a.removed && !a.absent);
  if (!a.length) throw new Error("Add at least one target.");
  app.form("Area effect", stack(
    fieldGrid(select("ability", "Save", abilities.map(k => [k, k.toUpperCase()]), defaults.ability || "dex"),
      number("dc", "DC", defaults.dc || 15, 1, 100, "required")),
    fieldGrid(input("amount", "Damage or dice", defaults.amount || "", 'required placeholder="8d6 or 28"'),
      select("type", "Damage type", [["", "Untyped"], ...damageTypes], defaults.type)),
    check("half", "Half damage on a successful save", defaults.half ?? true),
    row(button("area-select", "All", "all", "small"), button("area-select", "Party", "pc", "small"),
      button("area-select", "Enemies", "monster", "small"), button("area-select", "Clear", "none", "small")),
    ...a.map(t => check("target", t.name, false, t.id, `data-kind="${t.kind}"`))),
  (v, data) => {
    const selected = data.getAll("target");
    if (!selected.length) throw new Error("Choose targets.");
    const amount = rollFormula(v.amount);
    if (amount.total < 0) throw new Error("Damage must be positive.");
    const rows = areaSaves(app.s, selected, v.ability, +v.dc);
    app.form("Review saving throws", stack(
      `<p>${h(amount.formula)} = <b>${amount.total}</b> ${h(v.type)} · ${v.ability.toUpperCase()} DC ${v.dc}</p>`,
      `<small>Tick successful saves. Override any roll before applying damage.</small>`,
      ...rows.map(r => check("passed", `${r.name} · ${r.result.total}${r.automatic ? " (automatic failure)" : ""}`, r.passed, r.id))),
    (fields, choices) => {
      const success = choices.getAll("passed");
      app.change("Area damage", s => {
        logRoll(s, "Area damage", amount);
        applyArea(s, rows.map(r => ({ ...r, passed: success.includes(r.id) })),
          { ...v, amount: amount.total, dc: +v.dc, half: !!v.half });
      });
    }, { submit: "Apply damage" });
  }, { submit: "Roll saves" });
}

function finish(app) {
  const fight = app.s.combat;
  const enemies = fight.enemies.filter(a => !a.held && a.kind === "monster");
  const xp = enemies.filter(a => !a.hp || a.removed).reduce((sum, a) => sum + a.xp, 0);
  const total = enemies.reduce((sum, a) => sum + a.xp, 0);
  const pcs = app.s.party.filter(a => fight.order.includes(a.id)).length;
  app.form("End " + fight.name, stack(
    `<p>Round ${fight.round} · ${fight.damage} damage · ${enemies.length} foes · ${pcs} participating characters</p>`,
    `<p class="muted">Defeated or removed: ${xp} XP. All foes: ${total} XP. Awards are split evenly between participating characters and recorded at this table.</p>`,
    fieldGrid(number("xp", "Total XP to split", xp, 0, 100000000, "required"),
      number("gold", "Treasury (gp)", 0, 0, 100000000)),
    area("treasure", "Add to treasury", fight.treasure, 2), area("summary", "Outcome for the recap", "", 3),
    `<small>Turn-based effects end. Timers, HP and resources carry over.</small>`),
  v => {
    let report;
    app.change("Ended combat", s => { report = finishCombat(s, { ...v, xp: +v.xp, gold: +v.gold }); });
    app.ui.showMap = false;
    app.go("report", report.id);
  }, { submit: "End fight & award" });
}

export function renderReport(app, id) {
  const report = find(app.s.reports, id);
  if (!report) return empty("No report.");
  return stack(title(report.name), row(chip(`${report.rounds} round${report.rounds === 1 ? "" : "s"}`), chip(`${report.damage} damage`)),
    `<p>${h(report.enemies.join(", "))}</p>`, `<p>${report.xp} XP · ${report.share} XP each · ${report.gold} gp</p>`,
    `<p class="prose">${app.library.rich(report.treasure)}\n${app.library.rich(report.summary)}</p>`,
    button("panel", "Open treasury", "treasury"), button("panel", "Session notes", "journal"));
}

function sourceAction(app, id, index) {
  const live = actor(app.s, id);
  const block = live?.block || app.library.get(id);
  return { live, block, action: block?.actions[index] };
}

export const encounterActions = {
  "encounter-new": app => editEncounter(app, ""),
  "encounter-edit": editEncounter,
  "attach-encounter"(app, id) {
    app.change("Updated scene encounters", s => attach(scene(s), id, !scene(s).encounterIds.includes(id)));
  },
  "encounter-delete"(app, id) {
    app.confirm("Delete encounter", "Remove this encounter from all scenes? A running fight will continue.", () => {
      app.change("Deleted encounter", s => {
        s.encounters = s.encounters.filter(e => e.id !== id);
        for (const session of s.sessions) for (const scene of session.scenes) attach(scene, id, false);
      });
      app.go("encounters");
    });
  },
  "encounter-duplicate"(app, id) {
    const copy = structuredClone(find(app.s.encounters, id));
    copy.id = uid();
    copy.name += " copy";
    app.change("Duplicated encounter", s => s.encounters.push(copy));
    app.panel("encounter", copy.id);
  },
  "plan-levels"(app, id) {
    const enc = find(app.s.encounters, id);
    app.form("Planning party", input("levels", "One level per character", enc.levels?.join(", "), 'placeholder="3, 3, 4, 4"') +
      `<small>Leave blank to use your active party. This affects estimates only.</small>`, v => {
      const levels = v.levels.trim() ? v.levels.trim().split(/[,\s]+/).map(Number) : [];
      if (levels.length > 100 || levels.some(n => !Number.isInteger(n) || n < 1 || n > 20)) throw new Error("Use levels 1–20.");
      app.change("Set planning levels", s => { find(s.encounters, id).levels = levels; });
    });
  },
  "browse-encounter"(app, id) {
    app.ui.builderId = id;
    app.ui.kind = "monster";
    app.ui.query = "";
    app.panel("library");
  },
  "to-encounter"(app, id) {
    const creature = app.library.get(id);
    const suggested = app.ui.builderId || scene(app.s).encounterIds[0];
    app.form(`Add ${creature.name}`, stack(
      select("encounter", "Encounter", [...app.s.encounters.map(e => [e.id, e.name]), ["", "New encounter in this scene"]], suggested),
      number("count", "How many?", 1, 1, 150, "autofocus required"), check("held", "Hold as hidden reinforcements"),
      app.s.edition === "2014" ? check("minion", "Exclude from multiplier count (weak minions)") : ""),
    v => {
      let target;
      app.change("Added " + creature.name, s => {
        const enc = find(s.encounters, v.encounter) || newEncounter(creature.name + " encounter");
        if (!v.encounter) { s.encounters.push(enc); attach(scene(s), enc.id, true); }
        target = enc.id;
        enc.groups.push({ creature: monsterCopy(creature), count: +v.count, held: !!v.held, minion: !!v.minion });
      });
      app.ui.builderId = target;
      app.go("encounter", target);
    }, { submit: "Add group" });
  },
  "group-block"(app, id, index) {
    const creature = find(app.s.encounters, id).groups[index].creature;
    if (app.library.get(creature.id)) app.panel("reference", creature.id);
    else app.modal(creature.name, `<p class="prose">${h(creature.actions.map(a => a.name + ": " + a.text).join("\n"))}</p>`);
  },
  "adjust-group"(app, id, value) {
    const [index, delta] = value.split(":");
    app.change("Changed group size", s => {
      const groups = find(s.encounters, id).groups;
      groups[index].count = Math.min(150, groups[index].count + Number(delta));
      if (groups[index].count < 1) groups.splice(index, 1);
    });
  },
  "group-edit"(app, id, index) {
    const g = find(app.s.encounters, id).groups[index];
    app.form(g.creature.name, stack(number("count", "How many?", g.count, 1, 150, "required"),
      check("held", "Hidden reinforcements", g.held), check("minion", "Exclude from 2014 multiplier count", g.minion)), v => {
      app.change("Updated encounter group", s => Object.assign(find(s.encounters, id).groups[index],
        { count: +v.count, held: !!v.held, minion: !!v.minion }));
    });
  },
  launch(app, id) { start(app, find(app.s.encounters, id)); },
  "instant-combat"(app) { start(app, newEncounter(scene(app.s).name)); },
  "to-combat"(app, id, value) {
    const monster = app.library.get(id);
    if (!app.s.combat) {
      const encounter = newEncounter(monster.name);
      encounter.groups.push({ creature: monsterCopy(monster), count: 1 });
      return start(app, encounter);
    }
    app.change("Added " + monster.name, s => {
      addMonster(s, monster, value === "held");
      if (!s.combat.running) sortInitiative(s);
    });
    app.toast(value ? "Held in reserve" : "Added to initiative");
  },
  "add-enemy"(app) {
    app.ui.kind = "monster";
    app.ui.query = "";
    app.go("library");
    $("#find")?.focus();
  },
  "roll-party"(app) {
    app.change("Rolled party initiative", s => {
      for (const a of s.party.filter(a => s.combat.order.includes(a.id))) initiative(s, a);
      sortInitiative(s);
    });
  },
  "sort-order": app => app.change("Sorted initiative", sortInitiative),
  "next-turn"(app) {
    app.change("Next turn", s => nextTurn(s), { copy: copyForTurn, turnOnly: true });
    if (!app.ui.showMap) $("#stage").scrollTop = 0;
    $("#roster .active")?.scrollIntoView({ block: "nearest" });
  },
  "combat-edit"(app) {
    const fight = app.s.combat;
    app.form("Manage combat", stack(
      fieldGrid(number("round", "Round", fight.round, 1, 99999, "required"),
        select("active", "Active turn", [["", "Before first turn"], ...fight.order.map(id => [id, actor(app.s, id).name])], fight.active)),
      `<small>Changing the active turn here skips automatic start and end effects.</small>`,
      ...fight.order.map(id => number(id, actor(app.s, id).name, actor(app.s, id).initiative, -100, 200)),
      check("sort", "Sort by initiative", true)), v => {
      app.change("Edited turn order", s => {
        s.combat.round = +v.round;
        s.combat.active = v.active;
        s.combat.running = !!v.active;
        for (const id of s.combat.order) actor(s, id).initiative = v[id] === "" ? null : +v[id];
        if (v.sort) sortInitiative(s);
      });
    });
  },
  "move-actor"(app, id, delta) {
    app.change("Moved initiative", s => reorder(s.combat.order, id, s.combat.order.indexOf(id) + Number(delta), v => v));
  },
  "join-order"(app, id) {
    app.change("Added to initiative", s => {
      actor(s, id).absent = false;
      s.combat.order.push(id);
    });
  },
  bench(app, id) { app.change("Removed from initiative", s => removeCombatant(s, id)); },
  reinforce(app, id) { app.change("Reinforcements", s => reinforce(s, id)); },
  area: app => areaForm(app),
  "area-select"(app, kind) {
    for (const box of app.dialog.querySelectorAll("[data-kind]")) box.checked = kind === "all" || box.dataset.kind === kind;
  },
  finish,
  report: (app, id) => app.panel("report", id),
  "block-ability"(app, id, key) {
    const live = actor(app.s, id);
    const a = live || app.library.get(id);
    const bonus = live ? saveBonus(app.s, a, key) : a.saves[key];
    app.roll(`1d20${signed(bonus)}`, `${a.name} · ${key.toUpperCase()} save`, live && exhaustion(app.s, live, "save").disadvantage);
  },
  "block-attack"(app, id, index) {
    const { live, block, action } = sourceAction(app, id, index);
    const effect = live && exhaustion(app.s, live, "attack");
    app.roll(`1d20${signed(action.hit - (effect?.penalty || 0))}`, `${live?.name || block.name} · ${action.name}`, effect?.disadvantage);
  },
  "block-damage"(app, id, value) {
    const [i, j] = value.split(":");
    const { action } = sourceAction(app, id, i);
    app.roll(action.damage[j].formula, `${action.name} · ${action.damage[j].type}`);
  },
  "block-save"(app, id, index) {
    const { action } = sourceAction(app, id, index);
    areaForm(app, { ...action.save, amount: action.damage[0]?.formula || "0", type: action.damage[0]?.type });
  },
};
