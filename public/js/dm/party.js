import {
  abilities, actor, actors, addEffect, conditions, damageTypes, endConcentration, event, exhaustion,
  find, health, integer, list, maxHealth, newActor, passives, restoreHP, signed, uid,
} from "./domain.js";
import { changeHP, concentrationSave, deathSave, previewHP, saveBonus } from "./combat.js";
import { d20, logRoll } from "./dice.js";
import { importParty } from "./imports.js";
import { statBlock } from "./library.js";
import { request } from "./store.js";
import {
  area, button, cap, check, chip, choice, empty, fieldGrid, group, h, input, label,
  number, row, safeName, select, stack, title, tool,
} from "./ui.js";

const inspiration = s => s.edition === "2014" ? "Inspiration" : "Heroic Inspiration";
const abbreviations = { perception: "Per", insight: "Ins", investigation: "Inv" };
const rating = (s, a, skill) => {
  const { penalty, disadvantage } = exhaustion(s, a);
  return a.passives[skill] - penalty - (disadvantage ? 5 : 0);
};

function promptButtons(a) {
  return [
    a.checks.length ? button("focus-check", `CON save · DC ${a.checks[0].dc}`, a.id, "warn full") : "",
    a.deathDue && !a.hp && !a.dead && !a.stable ? button("death-save", "Death save due", a.id, "warn full") : "",
  ].join("");
}

function effectChips(a, removable = false) {
  return a.effects.map(effect => {
    const duration = ["start", "end"].includes(effect.timing) ? ` · ${effect.remaining}` : "";
    return row(button("condition-rule", effect.name + duration, effect.name, "small", "", effect.secret ? "DM only" : "View rule"),
      removable ? button("effect-end", "×", a.id, "small warn", effect.id, "Remove " + effect.name) : "");
  }).join("");
}

function effectDuration(s, effect) {
  if (effect.timing === "minutes") return `${Math.ceil((effect.until - s.clock) / 60)} min left`;
  if (!["start", "end"].includes(effect.timing)) return "Until removed";
  const anchor = actor(s, effect.anchorId)?.name;
  const when = anchor ? `${cap(effect.timing)} of ${anchor}’s turn` : "Turn unavailable";
  return `${when} · ${effect.remaining} turn${effect.remaining === 1 ? "" : "s"} left`;
}

export function actorCard(app, a, inFight = false) {
  const s = app.s;
  const max = maxHealth(s, a);
  const status = health(a, max);
  const tags = [
    a.hidden && chip("Hidden", "gold"),
    a.kind !== "lair" && status !== "Unhurt" && status !== "Hurt" && chip(status, "red"),
    a.inspiration && chip("★ " + inspiration(s), "gold"), a.exhaustion && chip(`Exhaustion ${a.exhaustion}`, "red"),
    a.concentration && button("concentrate", "◎ " + a.concentration, a.id, "small selected"), effectChips(a),
  ].filter(Boolean);
  const init = inFight ? `<span class="drag-handle" title="Drag to reorder" aria-hidden="true">⠿</span>
    <input class="initiative" type="number" aria-label="Initiative for ${h(a.name)}" placeholder="—" min="-100" max="200"
      data-change="initiative" data-id="${h(a.id)}" value="${h(a.initiative)}">` : "";
  return `<div class="row">${init}${button("actor", a.name, a.id, "actor-name grow")}
      ${a.kind === "lair" ? "" : chip(`AC ${a.ac}`)}</div>
    ${a.kind === "lair" ? "" : `
      <div class="hp-meter ${a.hp <= max / 2 ? "low" : ""}"><div style="width:${Math.min(100, 100 * a.hp / max)}%"></div></div>
      <div class="row">
        ${button("hp", "−", a.id, "warn", "damage", `Damage ${a.name}`)}
        ${button("hp", `${a.hp}/${max} HP${a.temp ? ` +${a.temp}` : ""}`, a.id, "hp-open")}
        ${button("hp", "+", a.id, "positive", "heal", `Heal ${a.name}`)}
        ${inFight ? button("reaction", a.reaction ? "R" : "R ×", a.id, a.reaction ? "selected small" : "small",
          "", a.reaction ? "Spend reaction" : "Restore reaction") : ""}
      </div>`}
    ${!inFight ? `<small class="passive-scores">${passives.map(k =>
      `<span title="${cap(k)}">${abbreviations[k]} <b>${rating(s, a, k)}</b></span>`).join("")}${a.absent ? "Away" : ""}</small>` : ""}
    ${tags.length ? row(...tags) : ""}${promptButtons(a)}`;
}

export function renderParty(app) {
  const { party } = app.s;
  return `<div class="pane-title"><h2>Party <small>${party.filter(a => !a.absent).length}</small></h2>
    ${party.length ? tool("party-import", "journal", "Import characters") + tool("edit-actor", "plus", "Add character") : ""}</div>
    <div class="pane-body roster-cards">
      ${party.length ? row(button("notice", "Passive checks", "", "grow small"), button("rest", "Rest", "", "small")) : stack(
        `<p class="muted">Invite players to link their sheets, or track a character here.</p>`,
        button("invites", "Invite players", "", "primary"),
        row(button("edit-actor", "+ Add character", "", "grow"), button("party-import", "Import JSON", "", "small")))}
      <div class="actor-list stack"></div>
      ${party.length ? button("invites", "Invite players", "", "small quiet-button") : ""}
    </div>`;
}

export function renderNotice(app) {
  const party = app.s.party.filter(a => !a.absent);
  const skill = app.ui.skill || "perception", dc = app.ui.noticeDC ?? 15;
  const score = a => rating(app.s, a, skill);
  return stack(
    fieldGrid(select("skill", "Passive score", passives.map(k => [k, cap(k)]), skill, 'data-change="notice"'),
      number("noticeDC", "DC", dc, 0, 100, 'data-change="notice"')),
    title("Passives", chip(`${party.filter(a => score(a) >= dc).length} meet DC ${dc}`)),
    ...party.sort((a, b) => score(b) - score(a)).map(a => choice("actor", a.id, a.name,
      score(a) >= dc ? "Meets DC" : "Below DC", score(a))),
    button("party-roll", `Secret ${cap(skill)} checks`, skill, "primary"),
    `<p class="hint">Uses the passive score minus 10 as the check bonus, with the campaign’s exhaustion rules.</p>`,
    ...(app.ui.checkResults || []).map(r => `<p>${h(r)}</p>`),
  );
}

function counter(a, name, value, max, key) {
  return `<div class="counter"><span>${h(name)}</span><div class="row">
    ${button("resource-step", "−", a.id, "small", `${key}:-1`, "Spend " + name, !value)}
    <b>${value} / ${max}</b>
    ${button("resource-step", "+", a.id, "small", `${key}:1`, "Restore " + name, value >= max)}</div></div>`;
}

function monsterCounters(a) {
  return [
    a.legendaryMax && counter(a, "Legendary actions", a.legendary, a.legendaryMax, "legendary"),
    a.resistanceMax && counter(a, "Legendary resistance", a.resistance, a.resistanceMax, "resistance"),
    ...a.recharge.map((r, i) => button("recharge", `${r.name} · ${r.ready ? "Ready" : `Recharge ${r.threshold}+`}` +
      (r.last ? ` · rolled ${r.last}` : ""), a.id, r.ready ? "small positive" : "small warn", i)),
  ].filter(Boolean).join("");
}

export function renderActor(app, id, active = false) {
  const { s } = app;
  const a = actor(s, id);
  if (!a) return empty("This participant is no longer in the scene.");
  const fight = s.combat;
  const inFight = fight?.order.includes(id);
  const controls = inFight ? row(
    button("move-actor", "↑", id, "small", "-1", "Earlier in initiative"),
    button("move-actor", "↓", id, "small", "1", "Later in initiative"),
    button("toggle-hidden", a.hidden ? "Reveal" : "Hide", id, "small"),
    button("bench", "Remove from order", id, "small warn"),
  ) : "";
  if (a.kind === "lair") return stack(title(a.name), `<p class="prose">${app.library.rich(a.notes)}</p>`, controls);
  const status = health(a, maxHealth(s, a));
  const level = a.kind === "pc" ? `Level ${a.level} · ${a.xp} XP awarded` : `CR ${a.block.cr} · ${a.xp} XP`;
  const stats = a.block ? statBlock(app, a.block, a) : stack(
    `<div class="stat-grid">${passives.map(k => `<div><small>${cap(k)}</small><b>${rating(s, a, k)}</b></div>`).join("")}</div>`,
    label("Saving throws · tap to roll"),
    `<div class="stat-grid">${abilities.map(k => button("block-ability", `${k.toUpperCase()} ${signed(saveBonus(s, a, k))}`, a.id)).join("")}</div>`,
    ...[["Spell save DC", a.dc], ["Speed", a.speed], ["Senses", a.senses], ["Languages", a.languages],
      ["Resistance", a.resist.join(", ")], ["Immunity", a.immune.join(", ")], ["Vulnerability", a.vulnerable.join(", ")],
      ["Condition immunities", a.conditionImmune.join(", ")], ["Notes", a.notes]].filter(([, value]) => value)
      .map(([key, value]) => `<p><strong>${h(key)}:</strong> ${app.library.rich(value)}</p>`),
  );
  const penalty = exhaustion(s, a);
  const changes = [penalty.penalty && `−${penalty.penalty} on D20 tests`, penalty.disadvantage && "Check disadvantage",
    exhaustion(s, a, "save").disadvantage && "Attack & save disadvantage", penalty.halfHP && "Half maximum HP", penalty.speed].filter(Boolean);
  return stack(
    `<div class="actor-title">
      <h3>${h(a.name)}</h3>${chip(`AC ${a.ac}`)}${chip(status, a.hp <= maxHealth(s, a) / 2 ? "red" : "")}
      ${tool("edit-actor", "edit", "Edit stats", id)}
    </div>`,
    `<small>${h([level, a.playerName, a.source, "Initiative " + signed(a.initBonus)].filter(Boolean).join(" · "))}</small>`,
    row(button("hp", "Damage", id, "warn", "damage"), button("hp", `${a.hp}/${maxHealth(s, a)} HP${a.temp ? ` +${a.temp}` : ""}`, id, "hp-open"),
      button("hp", "Heal", id, "positive", "heal")), promptButtons(a),
    a.kind === "pc" && !a.hp ? stack(
      `<p>Death saves: ${a.deathWins} successes · ${a.deathLosses} failures</p>`,
      row(!a.deathDue && !a.stable && !a.dead ? button("death-save", "Death save", id) : "",
        button("stabilize", "Stabilize", id), button("death-edit", "Override", id))) : "",
    row(button("effect-add", "+ Condition", id, "small"), button("concentrate", a.concentration ? "◎ " + a.concentration : "Concentrate", id,
      a.concentration ? "small selected" : "small"), button("reaction", a.reaction ? "Reaction ready" : "Reaction spent", id, a.reaction ? "small positive" : "small"),
      a.kind === "pc" ? button("inspire", (a.inspiration ? "★ " : "☆ ") + inspiration(s), id, a.inspiration ? "small selected" : "small") : "",
      button("exhaustion", `Exhaustion ${a.exhaustion}`, id, "small"),
      a.kind === "pc" && !a.resources.length ? button("resource-add", "+ Resource", id, "small") : ""),
    ...a.effects.map(e => {
      const source = actor(s, e.sourceId);
      const duration = effectDuration(s, e);
      return `<div class="box">${effectChips({ ...a, effects: [e] }, true)}
        <small>${h([duration, source?.name, e.linked && "Concentration", e.secret && "Private"].filter(Boolean).join(" · "))}</small></div>`;
    }),
    changes.length ? `<small>${h(changes.join(" · "))}</small>` : "",
    monsterCounters(a),
    a.resources.length ? title("Resources", tool("resource-add", "plus", "Add resource or slot", id)) : "",
    ...a.resources.map(r => `<div>${counter(a, r.name, r.left, r.max, r.id)}
      ${button("resource-add", `${r.reset} reset · Edit`, id, "text-link", r.id)}</div>`),
    stats, active && controls ? group("Turn order and visibility", controls) : controls,
    a.kind === "pc" ? row(
      a.sheetId ? button("refresh-actor", "Refresh from sheet", id, "small") : "",
      !fight ? button("absent", a.absent ? "Return to party" : "Mark away", id, "small") : "",
      !a.sheetId && !fight ? button("party-remove", "Remove", id, "small warn") : "",
      fight && !inFight ? button("join-order", "Add to initiative", id) : "",
    ) : "",
  );
}

function editActor(app, id) {
  const current = actor(app.s, id);
  const a = current || newActor();
  const body = stack(
    input("name", "Name", current?.name, 'required autofocus maxlength="120"'),
    fieldGrid(number("level", "Level", a.level, 1, 20), number("ac", "Armor class", a.ac, 0, 100),
      number("initBonus", "Initiative bonus", a.initBonus, -100, 100)),
    fieldGrid(number("maxHP", "Max HP", a.maxHP, 1, 1000000, "required"),
      number("hp", "Current HP", current?.hp, 0, 1000000, 'placeholder="Full"'), number("temp", "Temporary HP", a.temp)),
    label("Passive scores"), fieldGrid(...passives.map(k => number(k, cap(k), a.passives[k], -100, 100))),
    label("Saving throw bonuses"), fieldGrid(...abilities.map(k => number(k, k.toUpperCase(), a.saves[k], -100, 100))),
    fieldGrid(number("dc", "Spell save DC", a.dc), input("speed", "Speed", a.speed),
      input("senses", "Senses", a.senses), input("languages", "Languages", a.languages)),
    group("Damage & condition defenses", fieldGrid(...["resist", "immune", "vulnerable", "conditionImmune"].map((key, i) =>
      input(key, ["Resist", "Immune", "Vulnerable", "Condition immunities"][i], a[key].join(", "), 'placeholder="Comma-separated"')))),
    fieldGrid(number("exhaustion", "Exhaustion", a.exhaustion, 0, 6), number("xp", a.kind === "pc" ? "Awarded XP" : "XP value", a.xp, 0, 100000000),
      check("inspiration", inspiration(app.s), a.inspiration)),
    area("notes", "DM notes", a.notes, 2, "data-mention"));
  app.form(current ? "Edit table stats" : "Add character", body, v => {
    const fields = newActor({ ...v, inspiration: !!v.inspiration, saves: v, passives: v }, a.kind);
    app.change(`Saved ${fields.name}`, s => {
      if (!current) { s.party.push(fields); return; }
      const target = actor(s, id);
      for (const field of ["name", "level", "ac", "initBonus", "maxHP", "temp", "speed", "senses", "languages",
        "dc", "inspiration", "exhaustion", "saves", "passives", "resist", "immune", "vulnerable", "conditionImmune", "notes", "xp"]) {
        target[field] = fields[field];
      }
      restoreHP(target, Math.min(maxHealth(s, target), fields.hp));
      if (!target.hp) endConcentration(s, target);
    });
    if (!current) app.panel("actor", fields.id);
  }, { wide: true, submit: current ? "Save stats" : "Add character" });
}

function hpForm(app, id, mode) {
  const first = mode === "heal" ? "heal" : "damage";
  const actions = { damage: "Damage", heal: "Heal", temporary: "Grant temp HP", set: "Set HP", replace: "Set temp HP" };
  app.form(actor(app.s, id).name + " · Hit points", `<div class="stack hp-form">
    <output id="hp-preview" aria-live="polite"></output>
    <div class="hp-entry">
      ${select("operation", "Action", Object.entries(actions), first)}
      ${number("amount", "Amount", "", 0, 1000000, 'autofocus required inputmode="numeric"')}
    </div>
    <div class="row hp-presets">${[1, 5, 10, 15, 20].map(n => button("hp-preset", `+${n}`, n, "small")).join("")}</div>
    <div class="stack damage-options">
      ${fieldGrid(select("type", "Damage type", [["", "Untyped"], ...damageTypes]),
        select("override", "Defense", [["auto", "Automatic"], ["normal", "Ignore defenses"], ["resist", "Resistant"],
          ["immune", "Immune"], ["vulnerable", "Vulnerable"]]))}
      ${check("critical", "Critical hit (two failures at 0 HP)")}
    </div>
    <small class="temp-hint">Grant keeps the larger pool. Set replaces it.</small>
  </div>`, v => {
    app.change(actions[v.operation], s => changeHP(s, actor(s, id), v.operation, +v.amount, v.type, v.override, !!v.critical));
  }, { submit: actions[first] });

  const form = app.dialog.querySelector("form");
  function preview() {
    const a = actor(app.s, id);
    if (!a) {
      app.close();
      app.toast("This participant is no longer at the table.");
      return;
    }
    const { operation, amount, type, override } = form.elements;
    const action = operation.value;
    const next = previewHP(app.s, a, action, amount.value, type.value, override.value);
    const max = maxHealth(app.s, a);
    const summary = target => `${target.hp}/${max} HP${target.temp ? " + " + target.temp + " temp" : ""}`;
    form.querySelector(".damage-options").hidden = action !== "damage";
    form.querySelector(".temp-hint").hidden = !["temporary", "replace"].includes(action);
    form.querySelector(".primary").textContent = actions[action];
    form.querySelector("#hp-preview").innerHTML = `<span>${h(summary(a))}</span>` +
      (amount.value ? `<strong>→ ${h(summary(next))}</strong>` : "");
  }
  form.oninput = form.onchange = preview;
  form.addEventListener("statechange", preview);
  preview();
}

function effectForm(app, id) {
  const a = actor(app.s, id);
  const participants = actors(app.s).filter(x => !x.held && !x.removed).map(x => [x.id, x.name]);
  const activeId = app.s.combat?.active || "";
  const immunity = a.conditionImmune.length ? `<small>Normally immune: ${h(a.conditionImmune.join(", "))}. DM overrides are allowed.</small>` : "";
  app.form("Conditions · " + a.name, stack(
    '<div class="current-effects stack"></div>',
    input("name", "New condition or effect", "", 'required autocomplete="off" placeholder="Choose below or type a custom effect"'),
    '<div class="effect-presets">' + conditions.map(c => button("preset-effect", c, c, "small")).join("") + "</div>",
    immunity,
    fieldGrid(select("sourceId", "Source", [["", "Unspecified"], ...participants], activeId),
      select("timing", "Expires", [["manual", "Until removed"], ["start", "Start of turn"], ["end", "End of turn"], ["minutes", "In-game minutes"]])),
    fieldGrid(number("count", "Turns", 1, 1, 9999, 'required inputmode="numeric"'),
      select("anchorId", "Whose turn?", participants, id)),
    check("linked", "End when the source loses concentration"), check("secret", "Keep off player display")),
  v => {
    if (!v.name.trim()) throw new Error("Choose a condition or enter an effect.");
    if (v.anchorId && !actor(app.s, v.anchorId)) throw new Error("Choose a current participant for the turn.");
    if (v.linked && !actor(app.s, v.sourceId)?.concentration) throw new Error("Choose a concentrating source first.");
    app.change(`${a.name}: ${v.name}`, s => {
      const effect = addEffect(s, actor(s, id), { ...v, name: safeName(v.name), linked: !!v.linked, turns: v.count, minutes: v.count });
      effect.secret = !!v.secret;
    });
  }, { submit: "Apply condition" });
  const form = app.dialog.querySelector("form");
  const { timing, count, anchorId, sourceId, linked } = form.elements;
  const name = form.elements.namedItem("name");
  const presets = form.querySelectorAll("[data-act=preset-effect]");
  function update() {
    const byTurn = ["start", "end"].includes(timing.value);
    count.closest(".field-grid").hidden = count.disabled = timing.value === "manual";
    count.closest("label").firstChild.textContent = timing.value === "minutes" ? "Minutes" : "Turns";
    anchorId.closest("label").hidden = anchorId.disabled = !byTurn;
    linked.closest("label").hidden = linked.disabled = !actor(app.s, sourceId.value)?.concentration;
    if (linked.disabled) linked.checked = false;
  }
  function refreshEffects() {
    const target = actor(app.s, id);
    if (!target) {
      app.close();
      return app.toast("This participant is no longer at the table.");
    }
    const list = form.querySelector(".current-effects");
    list.hidden = !target.effects.length;
    list.innerHTML = target.effects.map(e => {
      const detail = [effectDuration(app.s, e), e.linked && "Concentration", e.secret && "DM only"].filter(Boolean).join(" · ");
      return `<div class="row"><div class="grow"><strong>${h(e.name)}</strong><small>${h(detail)}</small></div>` +
        button("effect-end", "Remove", id, "small warn", e.id, "Remove " + e.name) + "</div>";
    }).join("");
    update();
  }
  name.oninput = () => {
    for (const el of presets) {
      const selected = el.dataset.id.toLowerCase() === name.value.trim().toLowerCase();
      el.classList.toggle("selected", selected);
      el.setAttribute("aria-pressed", selected);
    }
  };
  form.onchange = update;
  form.addEventListener("statechange", refreshEffects);
  refreshEffects();
  if (!a.effects.length && matchMedia("(pointer: fine)").matches) name.focus();
}

function resolveSave(app, id, focus) {
  const a = actor(app.s, id);
  const mod = focus ? saveBonus(app.s, a, "con") : -exhaustion(app.s, a, "save").penalty;
  const dc = focus ? a.checks[0].dc : 10;
  const mode = exhaustion(app.s, a, "save").disadvantage ? "dis" : "normal";
  app.form(`${a.name} · ${focus ? "Concentration" : "Death save"}`, stack(
    `<p>${focus ? `${h(a.concentration)} · CON ` : "Death save "} ${signed(mod)} · DC ${dc}</p>`,
    number("natural", "Physical d20 (optional)", "", 1, 20, 'placeholder="Roll automatically"'),
    number("modifier", "Modifier", mod, -100, 100),
    select("mode", "Roll", [["normal", "Normal"], ["adv", "Advantage"], ["dis", "Disadvantage"]], mode)),
  (v, data, form, submitter) => {
    app.change(focus ? "Concentration save" : "Death save", s => {
      const target = actor(s, id);
      if (focus && submitter?.value) return concentrationSave(s, target, submitter.value === "pass");
      const result = v.natural ? { total: +v.natural + +v.modifier, natural: +v.natural, formula: "Physical d20", detail: v.natural }
        : d20(+v.modifier, v.mode);
      logRoll(s, `${a.name} · ${focus ? "Concentration" : "Death save"}`, result);
      if (focus) concentrationSave(s, target, result.total >= dc);
      else deathSave(s, target, result.natural, +v.modifier);
    });
  }, { submit: "Resolve save", first: true, extra: focus ? '<button value="pass">Pass</button><button value="fail">Fail</button>' : "" });
}

export const partyActions = {
  actor: (app, id) => app.panel("actor", id),
  notice: app => app.panel("notice"),
  "edit-actor": editActor,
  hp: hpForm,
  "hp-preset"(app, id) {
    const amount = app.dialog.querySelector('[name="amount"]');
    amount.value = Number(amount.value) + Number(id);
    amount.dispatchEvent(new Event("input", { bubbles: true }));
  },
  "party-import"(app) {
    app.form("Import characters", stack(
      `<p>Choose a Character Vault JSON file or a list of table characters. Imports are independent campaign copies.</p>`,
      `<input type="file" name="file" accept=".json,application/json" required>`,
      `<small>Example: [{"name":"Rin","level":3,"maxHP":24,"hp":20,"ac":15,"passives":{"perception":14}}]</small>`),
    async v => {
      if (v.file.size > 8 * 1024 * 1024) throw new Error("Use a JSON file under 8 MB.");
      const rows = importParty(JSON.parse(await v.file.text()));
      app.change(`Imported ${rows.length} characters`, s => s.party.push(...rows));
    }, { submit: "Import" });
  },
  "party-remove"(app, id) {
    app.confirm("Remove character", "Remove this campaign copy? Its rewards return to the treasury.", () => {
      app.change("Removed character", s => {
        endConcentration(s, actor(s, id));
        s.party = s.party.filter(a => a.id !== id);
        for (const item of s.world.items) if (item.owner === id) item.owner = "";
        for (const map of s.maps) map.tokens = map.tokens.filter(t => t.actorId !== id);
      });
      app.go("library");
    });
  },
  "refresh-actor"(app, id) {
    const a = actor(app.s, id);
    app.confirm("Refresh from sheet", "Replace this campaign copy’s stats, HP, conditions and resources with the player’s latest sheet? XP and DM notes stay here.", async () => {
      const latest = await request(app.base + "/sheets/" + encodeURIComponent(a.sheetId));
      app.change("Refreshed from character sheet", s => {
        const current = actor(s, id);
        endConcentration(s, current);
        for (const effect of latest.effects) effect.anchorId = id;
        Object.assign(current, latest, { id, xp: current.xp, initiative: current.initiative, hidden: current.hidden,
          notes: current.notes, absent: current.absent });
      });
    });
  },
  "party-roll"(app, skill) {
    app.ui.checkResults = [];
    app.change(`Secret ${skill} checks`, s => {
      for (const a of s.party.filter(p => !p.absent)) {
        const { disadvantage, penalty } = exhaustion(s, a);
        const result = d20(a.passives[skill] - 10 - penalty, disadvantage ? "dis" : "normal");
        logRoll(s, `${a.name} · ${skill}`, result);
        app.ui.checkResults.push(`${a.name}: ${result.total} · ${result.total >= (app.ui.noticeDC ?? 15) ? "Success" : "Failure"}`);
      }
    });
  },
  "effect-add": effectForm,
  "preset-effect"(app, id) {
    const field = app.dialog.querySelector('[name="name"]');
    field.value = id;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  },
  "effect-end"(app, id, effect, target) {
    const fromDialog = target?.closest(".current-effects");
    app.change("Removed effect", s => {
      const a = actor(s, id);
      a.effects = a.effects.filter(e => e.id !== effect);
    });
    if (fromDialog) app.close();
  },
  "condition-rule"(app, name) {
    const rule = app.library.rules.get(name.toLowerCase());
    if (rule) app.panel("reference", rule.id);
    else { app.ui.query = name; app.ui.kind = ""; app.panel("library"); }
  },
  concentrate(app, id) {
    const a = actor(app.s, id);
    app.form("Concentration · " + a.name, input("name", "Spell or effect (clear to end)", a.concentration, "autofocus"),
      v => app.change("Changed concentration", s => {
        const target = actor(s, id);
        if (target.concentration !== v.name.trim()) endConcentration(s, target);
        target.concentration = v.name.trim();
      }));
  },
  "focus-check": (app, id) => resolveSave(app, id, true),
  "death-save": (app, id) => resolveSave(app, id, false),
  stabilize(app, id) {
    app.change("Stabilized character", s => Object.assign(actor(s, id),
      { stable: true, dead: false, deathWins: 0, deathLosses: 0, deathDue: false }));
  },
  "death-edit"(app, id) {
    const a = actor(app.s, id);
    app.form("Death saves", fieldGrid(number("wins", "Successes", a.deathWins, 0, 3), number("losses", "Failures", a.deathLosses, 0, 3)),
      v => app.change("Adjusted death saves", s => Object.assign(actor(s, id),
        { deathWins: +v.wins, deathLosses: +v.losses, dead: +v.losses >= 3, stable: +v.wins >= 3 })));
  },
  exhaustion(app, id) {
    const a = actor(app.s, id);
    app.form(`Exhaustion · ${app.s.edition}`, number("level", "Level", a.exhaustion, 0, 6, "autofocus required"),
      v => app.change("Adjusted exhaustion", s => {
        const target = actor(s, id);
        target.exhaustion = +v.level;
        target.hp = Math.min(target.hp, maxHealth(s, target));
        if (target.exhaustion === 6) { target.hp = 0; endConcentration(s, target); }
      }));
  },
  "resource-add"(app, id, key) {
    const r = find(actor(app.s, id).resources, key);
    app.form("Resource or spell slot", stack(
      input("name", "Name", r?.name, 'required autofocus placeholder="Level 1 slot"'),
      fieldGrid(number("max", "Maximum", r?.max ?? 1, 1, 1000), number("left", "Remaining", r?.left, 0, 1000, 'placeholder="Full"')),
      select("reset", "Restore", [["short", "Short or long rest"], ["long", "Long rest"], ["turn", "Start of turn"], ["manual", "Manual"]], r?.reset || "long"),
      r ? check("remove", "Remove this resource") : ""),
    v => app.change("Updated resources", s => {
      const a = actor(s, id);
      const data = { name: safeName(v.name), max: +v.max, left: integer(v.left, 0, +v.max, +v.max), reset: v.reset };
      if (v.remove) a.resources = a.resources.filter(t => t.id !== key);
      else if (r) Object.assign(find(a.resources, key), data);
      else a.resources.push({ id: uid(), ...data });
    }));
  },
  "resource-step"(app, id, value) {
    const [key, delta] = value.split(":");
    app.change("Updated uses", s => {
      const a = actor(s, id);
      const r = find(a.resources, key);
      if (r) r.left = integer(r.left + Number(delta), 0, r.max);
      else if (["legendary", "resistance"].includes(key)) a[key] = integer(a[key] + Number(delta), 0, a[key + "Max"]);
    });
  },
  recharge(app, id, index) {
    app.change("Changed recharge", s => {
      const power = actor(s, id).recharge[index];
      power.ready = !power.ready;
      delete power.last;
    });
  },
  ...Object.fromEntries(Object.entries({ reaction: "reaction", inspire: "inspiration", absent: "absent", "toggle-hidden": "hidden" })
    .map(([action, field]) => [action, (app, id) => app.change(`Changed ${field}`, s => {
      const a = actor(s, id);
      a[field] = !a[field];
    })])),
};
