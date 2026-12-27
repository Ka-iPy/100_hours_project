import { actor, actors, currentMap, find, health, maxHealth, uid } from "./domain.js";
import { mapEdit } from "./store.js";
import { button, check, fieldGrid, h, input, number, row, safeName, select, stack, tool } from "./ui.js";

const colors = ["#83d8bb", "#efb973", "#ea8e84", "#81c6fa", "#ceb3f3", "#f4eedc"];
const colorOptions = ["Mint", "Gold", "Rose", "Blue", "Purple", "Ivory"].map((name, i) => [i, name]);

export function visibleToken(s, map, token) {
  return tokenVisible(token, actor(s, token.actorId)) &&
    !map.fog.includes(token.y * map.cols + token.x);
}

const tokenVisible = (token, a) => !token.hidden && (!token.actorId || !!a && !a.held && !a.hidden && !a.absent && !a.removed);

// Drawing and change detection must agree on exactly what the table sees.
export function mapTokens(state, map, publicView, fog) {
  if (!map.tokens.length) return [];
  const { display } = state;
  const participants = new Map(actors(state).map(a => [a.id, a]));
  const tokens = [];
  for (const t of map.tokens) {
    const a = participants.get(t.actorId);
    const visible = tokenVisible(t, a) && !fog[t.y * map.cols + t.x];
    if (publicView && !visible) continue;
    const active = !!a && a.id === state.combat?.active && (!publicView || display.track);
    const name = !publicView || display.names ? a?.name || t.name : "";
    const status = a && (!publicView || display.health) && health(a, maxHealth(state, a));
    const tags = [name, a && !publicView && `AC ${a.ac} · ${a.hp} HP`, status !== "Unhurt" && status,
      a && (!publicView || display.conditions) && a.effects.filter(e => !publicView || !e.secret).map(e => e.name).join(", "),
      !visible && "Hidden"].filter(Boolean);
    tokens.push({ x: t.x, y: t.y, color: t.color, visible, active, name, text: tags.join(" · ") });
  }
  return tokens;
}

export function tokenMark(name, pixels = Infinity) {
  if (!name) return "•";
  const number = name.match(/\s(\d+)$/)?.[1];
  if (number) return number.length > 2 || pixels < 24 ? number : name[0].toUpperCase() + number;
  return name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
}

export function drawTokens(ctx, tokens, map, cell, scale, publicView) {
  if (!tokens.length) return;
  const width = cell * map.cols;
  const occupied = new Set(tokens.map(t => t.y * map.cols + t.x));
  const labels = [];
  for (const token of tokens) {
    const { visible, active, name, text } = token;
    ctx.save();
    const center = (token.x + .5) * cell;
    ctx.translate(center, (token.y + .5) * cell);
    ctx.beginPath();
    ctx.arc(0, 0, cell * .43, 0, Math.PI * 2);
    ctx.fillStyle = colors[token.color] || colors[0];
    ctx.fill();
    ctx.lineWidth = Math.max(2, cell / (active ? 10 : 18));
    ctx.strokeStyle = active ? "#ffdb84" : "#112326";
    if (!visible) ctx.setLineDash([cell / 8, cell / 10]);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#102023";
    const size = Math.max(cell * .36, Math.min(cell * .55, 12 / scale));
    ctx.font = `bold ${size}px sans-serif`;
    ctx.fillText(tokenMark(name, cell * scale), 0, 0, cell * .71);
    // On a fitted map, keep the token legible instead of compressing a
    // full stat line into a few pixels. The inspector works at every zoom.
    const index = token.y * map.cols + token.x;
    const crowded = (token.x > 0 && occupied.has(index - 1)) ||
      (token.x < map.cols - 1 && occupied.has(index + 1));
    if (text && (publicView || !crowded && cell * scale >= 40)) {
      const font = Math.max(cell * .18, 10 / scale);
      ctx.font = `bold ${font}px sans-serif`;
      const max = Math.min(width, cell * 3.6);
      const label = !publicView && ctx.measureText(text).width > max ? name : text;
      const span = Math.min(max, ctx.measureText(label).width + 8);
      const left = Math.max(0, Math.min(center - span / 2, width - span));
      const above = token.y === map.rows - 1;
      const boundary = token.y + (above ? 0 : 1);
      const y = (above ? -1 : 1) * (cell * .46 + font / 2);
      const row = token.y + (above ? -1 : 1);
      const overlap = labels.some(l => l.boundary === boundary && left < l.right && l.left < left + span);
      let blocked = row < 0 || row >= map.rows;
      for (let i = Math.floor(left / cell); i < Math.ceil((left + span) / cell); i++) {
        if (occupied.has(row * map.cols + i)) blocked = true;
      }
      if (overlap || blocked) { ctx.restore(); continue; }
      labels.push({ boundary, left, right: left + span });
      ctx.fillStyle = "#081418ed";
      ctx.fillRect(left - center, y - font / 2 - 2, span, font + 4);
      ctx.fillStyle = "#fff3df";
      ctx.fillText(label, left - center + span / 2, y, span - 4);
    }
    ctx.restore();
  }
}

export function tokenControls(state, map, token) {
  const a = actor(state, token.actorId);
  const name = a?.name || token.name;
  const fog = map.fog.includes(token.y * map.cols + token.x);
  const visibility = token.hidden ? "DM only" : !tokenVisible(token, a) ? "Hidden" : fog ? "In fog" : "Revealed";
  const detail = [a && `AC ${a.ac}`, visibility].filter(Boolean).join(" · ");
  const title = a ? "Open " + name : "Edit " + name;
  return `<button type="button" class="token-name quiet-button" title="${h(title)}"
      data-act="${a ? "actor" : "token-edit"}" data-id="${h(a?.id || token.id)}">
      <strong>${h(name)}</strong><small>${h(detail)}</small></button>
    <div class="token-actions">
      ${a ? button("hp", "−", a.id, "warn", "damage", "Damage " + name) +
        button("hp", `${a.hp}/${maxHealth(state, a)} HP${a.temp ? " +" + a.temp : ""}`, a.id, "token-hp") +
        button("hp", "+", a.id, "positive", "heal", "Heal " + name) +
        button("effect-add", a.effects.length ? `Effects (${a.effects.length})` : "Condition", a.id,
          a.effects.length ? "small selected" : "small", "", a.effects.map(e => e.name).join(", ") || "Add a condition") : ""}
      ${tool("token-edit", "edit", "Edit token", token.id)}
      ${tool("token-close", "close", "Deselect token (Esc)")}
    </div>`;
}

export function unplaced(state, map, kind) {
  const placed = new Set(map.tokens.map(t => t.actorId));
  const group = (kind === "party" ? state.party : state.combat?.enemies) || [];
  return group.filter(a => !placed.has(a.id) && !a.absent && !a.held && !a.removed && a.kind !== "lair");
}

// Fill from the middle of the chosen edge and continue in parallel rows.
// Existing markers keep their positions, including custom and hidden ones.
export function openCells(map, count, edge) {
  const occupied = new Set(map.tokens.map(t => t.y * map.cols + t.x));
  const vertical = edge === "left" || edge === "right";
  const across = vertical ? map.rows : map.cols, depth = vertical ? map.cols : map.rows;
  const center = (across - 1) / 2;
  const columns = Array.from({ length: across }, (_, i) => i)
    .sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
  const result = [];
  for (let d = 0; d < depth && result.length < count; d++) {
    const row = edge === "right" || edge === "bottom" ? depth - 1 - d : d;
    const free = columns.filter(col => !occupied.has(vertical ? col * map.cols + row : row * map.cols + col));
    for (const col of free.slice(0, count - result.length).sort((a, b) => a - b)) {
      result.push(vertical ? { x: row, y: col } : { x: col, y: row });
    }
  }
  return result;
}

export function groupButtons(state, map) {
  const buttons = [];
  for (const [kind, label] of [["party", "Place party"], ["foes", "Place enemies"]]) {
    const count = unplaced(state, map, kind).length;
    if (count) buttons.push(button("token-group", `${label} · ${count}`, map.id, "small grow", kind));
  }
  return buttons.length ? row(...buttons) : "";
}

export function placeGroup(app, id, kind) {
  const map = find(app.s.maps, id);
  const group = unplaced(app.s, map, kind);
  const party = kind === "party";
  const edges = [["bottom", "Bottom"], ["top", "Top"], ["left", "Left"], ["right", "Right"]];
  const label = party ? "Place party" : "Place enemies";
  const names = group.slice(0, 5).map(a => a.name).join(", ") + (group.length > 5 ? ` and ${group.length - 5} more` : "");
  const free = openCells(map, group.length, "top").length;
  if (!free) return app.modal(label, "<p>There are no free cells on this map.</p>");
  if (free < group.length) return app.modal(label,
    `<p>There are ${free} free cells for ${group.length} tokens. Make room or place individual tokens.</p>`);
  app.form(label, stack(
    `<p>${h(names)}</p>`,
    fieldGrid(select("edge", "Start from", edges, party ? "bottom" : "top"),
      select("color", "Color", colorOptions, party ? 0 : 2)),
    '<div class="token-preview" aria-hidden="true"></div>',
    check("hidden", "DM layer only", true),
    "<small>Existing tokens stay in place. Use Move tokens to adjust positions.</small>"),
  v => app.change(label, s => {
    const target = find(s.maps, id);
    const missing = target && unplaced(s, target, kind);
    if (!target || missing.length !== group.length || missing.some((a, i) => a.id !== group[i].id) ||
        target.cols !== map.cols || target.rows !== map.rows || JSON.stringify(target.tokens) !== JSON.stringify(map.tokens)) {
      throw new Error("The map or group changed. Reopen the form to review the new positions.");
    }
    const cells = openCells(target, missing.length, v.edge);
    for (const [i, a] of missing.entries()) {
      target.tokens.push({ id: uid(), actorId: a.id, name: a.name, ...cells[i], color: +v.color, hidden: !!v.hidden });
    }
  }, mapEdit(id, "tokens")), { submit: `Place ${group.length} token${group.length === 1 ? "" : "s"}` });
  const form = app.dialog.querySelector("form");
  function preview() {
    const cells = openCells(map, group.length, form.elements.edge.value);
    const dots = (rows, color) => rows.map(t =>
      `<circle cx="${+t.x + .5}" cy="${+t.y + .5}" r=".4" fill="${color}"/>`).join("");
    form.querySelector(".token-preview").innerHTML =
      `<svg viewBox="0 0 ${map.cols} ${map.rows}"><rect width="100%" height="100%" fill="#234146"/>
        ${dots(map.tokens, "#8a9c9f")}${dots(cells, colors[+form.elements.color.value])}</svg>`;
  }
  form.onchange = preview;
  preview();
}

export function editToken(app, id, mapId) {
  const map = find(app.s.maps, mapId) || currentMap(app.s);
  if (!map) throw new Error("Choose a map first.");
  const token = find(map.tokens, id);
  const point = token || app.ui.nextToken || openCells(map, 1, "bottom")[0] || { x: 0, y: 0 };
  app.ui.nextToken = null;
  const choices = actors(app.s).filter(a => a.kind !== "lair").map(a => [a.id, a.name]);
  app.form(id ? "Edit token" : "Place token", stack(
    !id ? groupButtons(app.s, map) : "",
    select("actorId", "Character or monster", [["", "Custom token"], ...choices], token?.actorId),
    input("name", "Custom name", token?.name, 'placeholder="Marker"'),
    fieldGrid(number("x", "Column", point.x + 1, 1, map.cols, "required"), number("y", "Row", point.y + 1, 1, map.rows, "required"),
      select("color", "Color", colorOptions, token?.color)),
    check("hidden", "DM layer only", token?.hidden ?? true), id ? check("remove", "Remove token") : ""),
  v => app.change("Updated token", s => {
    const target = find(s.maps, map.id);
    if (!target || target.cols !== map.cols || target.rows !== map.rows ||
        id && JSON.stringify(find(target.tokens, id)) !== JSON.stringify(token)) {
      throw new Error("This token or map changed. Reopen the form to review it.");
    }
    if (!v.remove && v.actorId && !actor(s, v.actorId)) throw new Error("Choose a current participant.");
    const record = { id: id || uid(), actorId: v.actorId, name: safeName(v.name, "Marker"),
      x: +v.x - 1, y: +v.y - 1, color: +v.color, hidden: !!v.hidden };
    if (v.remove) target.tokens = target.tokens.filter(t => t.id !== id);
    else if (id) Object.assign(find(target.tokens, id), record);
    else target.tokens.push(record);
  }, mapEdit(map.id, "tokens")));
  const fields = app.dialog.querySelector("form").elements;
  const showCustom = () => { fields.namedItem("name").closest("label").hidden = !!fields.actorId.value; };
  fields.actorId.onchange = showCustom;
  showCustom();
}
