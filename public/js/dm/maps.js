import { bindViewport, fitRect } from "./map_view.js";
import { actor, actors, currentMap, find, health, maxHealth, scene, uid } from "./domain.js";
import {
  $, assetInput, button, check, choice, empty, fieldGrid, h, icon, input, insertAsset, number, options,
  row, safeName, select, stack, title, tool,
} from "./ui.js";

const tools = [
  ["pan", "Pan map"], ["move", "Move tokens"], ["place", "Place token"], ["reveal", "Reveal fog"], ["cover", "Paint fog"],
  ["measure", "Measure"], ["circle", "Circle"], ["cone", "Cone"], ["line", "Line"], ["square", "Square"],
];
const colors = ["#83d8bb", "#efb973", "#ea8e84", "#81c6fa", "#ceb3f3", "#f4eedc"];
const images = new Map();

function imageFor(url) {
  if (!url) return Promise.resolve(null);
  if (!images.has(url)) {
    const image = new Image();
    image.src = url;
    images.set(url, image.decode().then(() => image).catch(() => {
      images.delete(url);
      throw new Error("Could not open this map image. Check the LAN connection or replace the file.");
    }));
    if (images.size > 6) images.delete(images.keys().next().value);
  }
  return images.get(url);
}

export function newMap(name, cols, rows, scale = 5) {
  return { id: uid(), name, cols, rows, scale, grid: true, image: "", tokens: [], shapes: [],
    fog: Array.from({ length: cols * rows }, (_, i) => i) };
}

export function measure(shape, scale) {
  const dx = shape.end.x - shape.start.x, dy = shape.end.y - shape.start.y;
  return Math.round(Math.hypot(dx, dy) * scale * 10) / 10;
}

export function paintFog(map, point, cover, size = 1, from = point) {
  const fog = new Set(map.fog);
  // Pointer events can span several squares, especially on a zoomed-out grid.
  const dx = point.x - from.x, dy = point.y - from.y;
  const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
  for (let i = 1; i <= steps; i++) {
    const cx = from.x + Math.round(dx * i / steps), cy = from.y + Math.round(dy * i / steps);
    for (let y = cy - size + 1; y <= cy + size - 1; y++) {
      for (let x = cx - size + 1; x <= cx + size - 1; x++) {
        if (x < 0 || x >= map.cols || y < 0 || y >= map.rows) continue;
        const cell = y * map.cols + x;
        if (cover) fog.add(cell);
        else fog.delete(cell);
      }
    }
  }
  if (fog.size === map.fog.length) return false;
  map.fog = [...fog];
  return true;
}

function dimensions(map) {
  const cell = Math.max(12, Math.min(96, Math.floor(1800 / Math.max(map.cols, map.rows))));
  return { width: map.cols * cell, height: map.rows * cell, cell };
}

function drawShape(ctx, shape, cell, scale) {
  const x = (shape.start.x + .5) * cell, y = (shape.start.y + .5) * cell;
  const dx = (shape.end.x - shape.start.x) * cell, dy = (shape.end.y - shape.start.y) * cell;
  const distance = Math.hypot(dx, dy);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#ffda90";
  ctx.fillStyle = "#ffbb443f";
  ctx.lineWidth = Math.max(2, cell / 22);
  ctx.beginPath();
  if (shape.kind === "circle") ctx.arc(0, 0, distance, 0, 2 * Math.PI);
  else if (shape.kind === "square") {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    ctx.rect(0, 0, side * Math.sign(dx || 1), side * Math.sign(dy || 1));
  } else if (shape.kind === "cone") {
    ctx.moveTo(0, 0);
    ctx.lineTo(dx - dy / 2, dy + dx / 2);
    ctx.lineTo(dx + dy / 2, dy - dx / 2);
    ctx.closePath();
  } else {
    ctx.moveTo(0, 0);
    ctx.lineTo(dx, dy);
    if (shape.kind === "line") ctx.lineWidth = cell * .75;
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff4d9";
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 4;
  ctx.textAlign = "center";
  ctx.font = `bold ${Math.max(12, cell * .35)}px sans-serif`;
  ctx.fillText(`${measure(shape, scale)} ft`, dx / 2, dy / 2 - 5);
  ctx.restore();
}

export function visibleToken(s, map, token) {
  return tokenVisible(token, actor(s, token.actorId)) &&
    !map.fog.includes(token.y * map.cols + token.x);
}

const tokenVisible = (token, a) => !token.hidden && (!token.actorId || !!a && !a.held && !a.hidden && !a.removed);

function fogMask(map) {
  const mask = new Uint8Array(map.cols * map.rows);
  for (const cell of map.fog) mask[cell] = 1;
  return mask;
}

// Drawing and change detection must agree on exactly what the table sees.
function mapTokens(state, map, publicView, fog) {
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

export function mapSignature(state, map, publicView) {
  const { image, cols, rows, grid, shapes, scale, fog } = map;
  const surface = publicView ? [image, cols, rows, grid, shapes, scale, fog] : map;
  return JSON.stringify([surface, mapTokens(state, map, publicView, fogMask(map))]);
}

function drawFog(ctx, fog, cols, cell, color) {
  ctx.fillStyle = color;
  // One rectangle per continuous run instead of 10,000 draw calls on a
  // covered 100 × 100 grid. The last pass on the public canvas stays opaque.
  for (let i = 0; i < fog.length;) {
    if (!fog[i]) { i++; continue; }
    const start = i++;
    while (fog[i] && i % cols) i++;
    ctx.fillRect(start % cols * cell, Math.floor(start / cols) * cell, (i - start) * cell, cell);
  }
}

// The player image is composed from scratch. Hidden tokens are not drawn, and
// every covered cell is filled opaquely before the image leaves the DM device.
export function drawMap(canvas, map, image, state, publicView = false, preview = null, scale = 1) {
  const { width, height, cell } = dimensions(map);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#234146";
  ctx.fillRect(0, 0, width, height);
  if (image) {
    const fit = fitRect(width, height, image.naturalWidth, image.naturalHeight);
    ctx.drawImage(image, fit.x, fit.y, fit.width, fit.height);
  }
  if (map.grid) {
    ctx.strokeStyle = "#e1ede366";
    // Thin lines can vanish when the fitted canvas is downsampled on a phone.
    ctx.lineWidth = Math.max(1, cell / 45, Math.min(cell / 8, 1 / scale));
    ctx.beginPath();
    for (let x = 0; x < width; x += cell) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = 0; y < height; y += cell) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();
  }
  for (const shape of map.shapes) drawShape(ctx, shape, cell, map.scale);
  if (preview && !publicView) drawShape(ctx, preview, cell, map.scale);
  const fog = fogMask(map);
  if (!publicView) drawFog(ctx, fog, map.cols, cell, "#000a1099");
  for (const token of mapTokens(state, map, publicView, fog)) {
    const { visible, active, name, text } = token;
    ctx.save();
    const center = (token.x + .5) * cell;
    ctx.translate(center, (token.y + .5) * cell);
    ctx.beginPath();
    ctx.arc(0, 0, cell * .43, 0, Math.PI * 2);
    ctx.fillStyle = colors[token.color] || colors[0];
    ctx.fill();
    ctx.lineWidth = Math.max(2, cell / 18);
    ctx.strokeStyle = active ? "#fff7cd" : "#112326";
    if (!visible) ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#102023";
    ctx.font = `bold ${cell * .35}px sans-serif`;
    const initials = name ? name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase() : "•";
    ctx.fillText(initials, 0, 0);
    if (text) {
      ctx.font = `bold ${Math.max(10, cell * .21)}px sans-serif`;
      const span = Math.min(width, cell * 3.5, ctx.measureText(text).width + 8);
      const x = Math.max(span / 2 - center, Math.min(0, width - span / 2 - center));
      const y = token.y === map.rows - 1 ? -cell * .46 : cell * .5;
      ctx.fillStyle = "#081418ed";
      ctx.fillRect(x - span / 2, y - Math.max(7, cell * .17), span, Math.max(14, cell * .34));
      ctx.fillStyle = "#fff3df";
      ctx.fillText(text, x, y, span - 4);
    }
    ctx.restore();
  }
  if (publicView) drawFog(ctx, fog, map.cols, cell, "#061013");
}

export async function prepareMap(app, state) {
  const d = state.display;
  if (d.blank || !d.mapId) return;
  const map = find(state.maps, d.mapId);
  if (!map) { d.blank = true; return; }
  const signature = mapSignature(state, map, true);
  if (signature === app.lastMap && d.card?.image === app.lastFrame) return;
  const image = await imageFor(app.store.asset(map.image));
  const canvas = document.createElement("canvas");
  drawMap(canvas, map, image, state, true);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .9));
  if (!blob) throw new Error("Unable to render the map.");
  if (app.s !== state) return;
  app.lastFrame = app.store.addAsset(blob, "jpg");
  d.card = { title: "", body: "", image: app.lastFrame };
  app.lastMap = signature;
  app.updatePreview();
}

function pointFrom(event, canvas, map) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.min(map.cols - 1, Math.max(0, Math.floor((event.clientX - rect.left) * map.cols / rect.width))),
    y: Math.min(map.rows - 1, Math.max(0, Math.floor((event.clientY - rect.top) * map.rows / rect.height))),
  };
}

function syncTools(app) {
  const tool = app.ui.mapTool;
  const brush = $('[data-change="brush"]');
  const select = $('[data-change="map-tool"]');
  select.value = tool;
  select.classList.toggle("editing", !["pan", "measure"].includes(tool));
  brush.value = app.ui.brush;
  brush.hidden = !["cover", "reveal"].includes(tool);
  $(".map-scroll").dataset.tool = tool;
}

export async function bindMap(app) {
  const canvas = $("#battle-map");
  if (canvas) syncTools(app);
  if (canvas && app.viewport?.canvas === canvas) return app.viewport.refresh();
  app.viewport?.destroy();
  app.viewport = null;
  if (!canvas || canvas.dataset.loading) return;
  canvas.dataset.loading = "true";
  let source = currentMap(app.s);
  const message = $(".map-loading");
  let image;
  try {
    image = await imageFor(app.store.asset(source.image));
  } catch (error) {
    if (canvas.isConnected) message.innerHTML = `<span>${h(error.message)}</span>${button("map-retry", "Retry image")}`;
    return;
  }
  if (!canvas.isConnected) return;
  message.hidden = true;
  source = currentMap(app.s);
  let map = structuredClone(source);
  let signature = mapSignature(app.s, map, false);
  const { width, height } = dimensions(map);
  canvas.width = width;
  canvas.height = height;
  let scale;
  const redraw = shape => drawMap(canvas, map, image, app.s, false, shape, scale);
  let drag, pending;
  function preview() {
    if (!pending) pending = requestAnimationFrame(() => {
      pending = null;
      if (canvas.isConnected) redraw(drag?.shape);
    });
  }
  function update(e) {
    if (!drag || drag.pointer !== e.pointerId) return;
    const point = pointFrom(e, canvas, map);
    if (point.x === drag.last?.x && point.y === drag.last.y) return;
    const { kind, tokenId, start } = drag;
    if (kind === "move") Object.assign(find(map.tokens, tokenId), point);
    else if (kind === "cover" || kind === "reveal") {
      if (paintFog(map, point, kind === "cover", app.ui.brush, drag.last)) drag.changed = true;
    }
    else {
      drag.shape = { kind, start, end: point };
      $("#map-distance").textContent = `${measure(drag.shape, map.scale)} ft.`;
    }
    drag.last = point;
    preview();
  }
  app.viewport = bindViewport(canvas, app.ui.mapView, {
    rescale(ratio) {
      const initial = !scale;
      scale = ratio;
      if (initial || map.grid) redraw(drag?.shape);
    },
    start(e) {
      const kind = app.ui.mapTool;
      if (kind === "pan") return false;
      const start = pointFrom(e, canvas, map);
      const token = map.tokens.findLast(t => t.x === start.x && t.y === start.y);
      if (kind === "move" && !token) return false;
      drag = { pointer: e.pointerId, kind, start, tokenId: token?.id };
      if (kind !== "place") update(e);
      return true;
    },
    move(e) {
      if (drag?.kind !== "place") update(e);
    },
    finish(e) {
      if (!drag) return;
      const { kind, start, tokenId } = drag;
      if (kind !== "place") update(e);
      const { shape, changed } = drag;
      drag = null;
      if (pending) { cancelAnimationFrame(pending); pending = null; }
      if (kind === "place") {
        const end = pointFrom(e, canvas, map);
        if (start.x !== end.x || start.y !== end.y) return;
        app.ui.nextToken = start;
        return mapActions["token-edit"](app, "");
      }
      if (kind === "measure") return redraw(shape);
      if ((kind === "reveal" || kind === "cover") && !changed) return;
      if (kind === "move") {
        const token = find(map.tokens, tokenId);
        if (token.x === start.x && token.y === start.y) return redraw();
      }
      if (shape) map.shapes.push(shape);
      app.change("Map · " + kind, s => Object.assign(find(s.maps, map.id), structuredClone(map)));
    },
    cancel() {
      if (!drag) return;
      drag = null;
      map = structuredClone(source);
      $("#map-distance").textContent = "";
      redraw();
    },
  });
  app.viewport.canvas = canvas;
  app.viewport.clearMeasure = () => {
    if (!$("#map-distance").textContent) return;
    $("#map-distance").textContent = "";
    redraw();
  };
  app.viewport.refresh = () => {
    const next = currentMap(app.s);
    const nextSignature = mapSignature(app.s, next, false);
    if (signature === nextSignature) return;
    if (drag && JSON.stringify(next) === JSON.stringify(source)) return;
    if (drag) app.toast("The map changed on another device. Please repeat the edit.");
    drag = null;
    source = next;
    signature = nextSignature;
    map = structuredClone(source);
    redraw();
  };
}

export function renderMap(app, map) {
  const key = [map.id, map.image, map.cols, map.rows].join(":");
  if (app.ui.mapView?.key !== key) {
    app.ui.mapView = { key, zoom: 1, x: 0, y: 0 };
    app.ui.mapTool = "pan";
  }
  const { display, mode } = app.s;
  const combat = mode === "Combat" && app.s.combat;
  const shown = display.mapId === map.id && !display.blank;
  const back = mode === "Combat" ? "Back to fight" : "Back to scene";
  const share = shown ? "Blank player display" : "Show this map to players";
  return `<div class="map-workspace" data-key="${h(key)}">
    <div class="map-bar">
      <button class="map-title quiet-button" data-act="toggle-map" title="${back}" aria-label="${back}">
        ${icon("back")}<span>${h(map.name)}</span>
      </button>
      <div class="map-actions">
        <select data-change="map-tool" aria-label="Map tool">${options(tools, "pan")}</select>
        <select data-change="brush" aria-label="Brush size" hidden>
          ${options([[1,"1 cell"],[2,"3 × 3"],[3,"5 × 5"]], 1)}
        </select>
        ${button("token-edit", "+ Token", "", "small")}
        ${tool("open-map", "settings", "Map tools and tokens", map.id)}
        ${tool("map-help", "help", "Map controls and shortcuts")}
      </div>
      <button class="map-share ${shown ? "selected" : ""}" data-act="${shown ? "blank" : "map-show"}"
        data-id="${h(map.id)}" title="${share}" aria-label="${share}">
        ${icon(shown ? "eye" : "screen")}${shown ? "Live · Hide" : "Show map"}
      </button>
      ${tool("map-focus", "expand", "Expand map (F)")}
    </div>
    <div class="map-scroll" data-tool="pan" role="region" tabindex="0"
      aria-label="Map viewport. Arrow keys pan, plus and minus zoom, 0 fits, F expands.">
      <canvas id="battle-map" aria-label="${h(map.name)}"></canvas>
      <div class="map-loading" role="status">Loading map…</div>
    </div>
    <div class="map-controls">
      <div class="map-meta">
        <small>${map.cols} × ${map.rows} · ${map.scale} ft/cell</small>
        <b id="map-distance"></b>
      </div>
      <div class="row zoom-controls">
        ${button("zoom", "−", "out", "", "", "Zoom out (−)")}
        <output class="map-percent">100%</output>
        ${button("zoom", "+", "in", "", "", "Zoom in (+)")}
        ${button("zoom", "Fit", "fit", "", "", "Fit the whole map (0)")}
      </div>
      ${combat ? `<div class="row map-combat">
        ${button("area", "Area", "", "small")}
        ${button("next-turn", combat.running ? "Next turn" : "Begin", "", "primary", "", "Advance turn (N)", !combat.order.length)}
      </div>` : ""}
    </div>
  </div>`;
}

export function renderMaps(app, id) {
  const map = find(app.s.maps, id);
  if (!map) return stack(button("map-edit", "+ New map", "", "primary"),
    !app.s.maps.length ? empty("Upload an image or start with a blank grid. New maps begin fully covered.") : "",
    ...app.s.maps.map(m => choice("open-map", m.id, m.name, `${m.cols} × ${m.rows} · ${m.tokens.length} tokens`,
      currentMap(app.s)?.id === m.id ? "Here" : "")));
  const selected = currentMap(app.s)?.id === id;
  const live = !app.s.display.blank && app.s.display.mapId === id;
  return stack(title(map.name, tool("map-edit", "edit", "Edit map", id)),
    !selected || !app.ui.showMap ? button("map-use", selected ? "Open map" : app.s.mode === "Combat" && app.s.combat ? "Use in fight" : "Use in current scene", id, "primary") : "",
    `<small>${map.cols} × ${map.rows} · ${map.scale} ft/cell · ${map.fog.length === map.cols * map.rows ? "Fully covered" :
      map.fog.length ? "Partly covered" : "Fully revealed"}</small>`,
    row(button("fog", "Cover all", id, "small", "cover"), button("fog", "Reveal all", id, "small", "reveal"),
      button("grid", map.grid ? "Hide grid" : "Show grid", id, "small")),
    row(map.shapes.length ? button("shapes-clear", "Clear templates", id, "small") : "",
      button(live ? "blank" : "map-show", live ? "Blank player display" : "Show to players", id, "small")),
    title("Tokens", tool("token-edit", "plus", "Add token", "", "", id)),
    ...map.tokens.map(t => choice("token-edit", t.id, actor(app.s, t.actorId)?.name || t.name, `Cell ${t.x + 1}, ${t.y + 1}`,
      visibleToken(app.s, map, t) ? "Visible" : "Hidden", id)),
    button("map-delete", "Delete map", id, "warn small"));
}

function useMap(s, id) {
  if (s.mode === "Combat" && s.combat) s.combat.mapId = id;
  else scene(s).mapId = id;
}

function editMap(app, id) {
  const current = find(app.s.maps, id);
  app.form(id ? "Map settings" : "New map", stack(
    input("name", "Map name", current?.name, "required autofocus"), assetInput("image", "Background image (optional)"),
    fieldGrid(number("cols", "Columns", current?.cols ?? 24, 2, 100, "required"),
      number("rows", "Rows", current?.rows ?? 16, 2, 100, "required"), number("scale", "Feet per square", current?.scale ?? 5, 1, 1000, "required")),
    !current ? check("fitGrid", "Match grid proportions to uploaded image", true) : "",
    check("grid", "Show grid", current?.grid ?? true),
    `<small>Choose the grid dimensions to match your image. Resizing or replacing a map resets fog to fully covered.</small>`),
  async v => {
    let cols = +v.cols, rows = +v.rows;
    if (v.image.size) {
      const url = URL.createObjectURL(v.image);
      try {
        const source = await imageFor(url);
        if (!current && v.fitGrid) {
          const fit = fitRect(cols, rows, source.naturalWidth, source.naturalHeight);
          cols = Math.max(2, Math.round(fit.width));
          rows = Math.max(2, Math.round(fit.height));
        }
      } finally {
        images.delete(url);
        URL.revokeObjectURL(url);
      }
    }
    const image = insertAsset(app.store, v.image) || current?.image || "";
    const map = newMap(safeName(v.name), cols, rows, +v.scale);
    map.grid = !!v.grid;
    map.image = image;
    if (current) {
      map.id = current.id;
      map.tokens = current.tokens.filter(t => t.x < map.cols && t.y < map.rows);
      if (map.cols === current.cols && map.rows === current.rows && current.image === image) {
        map.fog = current.fog;
        map.shapes = current.shapes;
      }
    }
    app.ui.showMap = true;
    app.ui.mapView = null;
    app.change("Saved map", s => {
      if (current) Object.assign(find(s.maps, id), map);
      else s.maps.push(map);
      useMap(s, map.id);
    });
    app.go("map", map.id);
    app.stage();
  });
  const fields = app.dialog.querySelector("form").elements;
  if (!current) {
    // Never silently override grid counts explicitly entered by the DM.
    for (const input of [fields.cols, fields.rows]) input.oninput = () => { fields.fitGrid.checked = false; };
  }
}

function editToken(app, id, mapId) {
  const map = find(app.s.maps, mapId) || currentMap(app.s);
  if (!map) throw new Error("Choose a map first.");
  const token = find(map.tokens, id);
  const point = token || app.ui.nextToken || { x: 0, y: 0 };
  app.ui.nextToken = null;
  const choices = actors(app.s).filter(a => a.kind !== "lair").map(a => [a.id, a.name]);
  app.form(id ? "Edit token" : "Place token", stack(
    select("actorId", "Character or monster", [["", "Custom token"], ...choices], token?.actorId),
    input("name", "Custom name", token?.name, 'placeholder="Marker"'),
    fieldGrid(number("x", "Column", point.x + 1, 1, map.cols, "required"), number("y", "Row", point.y + 1, 1, map.rows, "required"),
      select("color", "Color", ["Mint", "Gold", "Rose", "Blue", "Purple", "Ivory"].map((name, i) => [i, name]), token?.color)),
    check("hidden", "DM layer only", token?.hidden ?? true), id ? check("remove", "Remove token") : ""),
  v => app.change("Updated token", s => {
    const target = find(s.maps, map.id);
    const record = { id: id || uid(), actorId: v.actorId, name: safeName(v.name, "Marker"),
      x: +v.x - 1, y: +v.y - 1, color: +v.color, hidden: !!v.hidden };
    if (v.remove) target.tokens = target.tokens.filter(t => t.id !== id);
    else if (id) Object.assign(find(target.tokens, id), record);
    else target.tokens.push(record);
  }));
}

export const mapActions = {
  "map-retry"(app) {
    delete $("#battle-map").dataset.loading;
    $(".map-loading").textContent = "Loading map…";
    return bindMap(app);
  },
  "map-tool"(app, tool) {
    app.ui.mapTool = tool;
    syncTools(app);
    app.viewport?.clearMeasure();
  },
  "map-help"(app) {
    app.modal("Map controls", stack(
      title("Navigate"), "<p>Drag to pan. Use the wheel or pinch to zoom. While editing, pan with two fingers, Space and drag, or the middle mouse button.</p>",
      title("Edit"), "<p>Pick a tool to move or place tokens, measure distance, paint fog or draw a template. Shaded squares and DM-only tokens stay hidden from players.</p>",
      title("Shortcuts"), "<p>Focus the map and use the arrow keys to pan, + and − to zoom, 0 to fit, and F to expand. Escape returns to the workspace.</p>"));
  },
  "map-edit": editMap,
  "open-map": (app, id) => app.panel("map", id),
  "map-use"(app, id) {
    app.ui.showMap = true;
    app.ui.mapTool = "pan";
    if (currentMap(app.s)?.id !== id) app.change("Selected map", s => useMap(s, id));
    app.stage();
  },
  "toggle-map"(app) {
    if (!currentMap(app.s)) return app.go("maps");
    app.ui.showMap = !app.ui.showMap;
    if (app.ui.showMap) app.ui.mapTool = "pan";
    app.stage();
  },
  zoom(app, id) { app.viewport?.zoom(id); },
  "token-edit": editToken,
  "map-show"(app, id) {
    app.change("Showing live map", s => {
      Object.assign(s.display, { blank: false, mapId: id, card: null });
    }, { immediate: true });
    app.toast("Map live · grid, fog and visible tokens update automatically");
  },
  fog(app, id, action) {
    const change = () => app.change(action === "cover" ? "Covered map" : "Revealed map", s => {
      const m = find(s.maps, id);
      m.fog = action === "cover" ? Array.from({ length: m.cols * m.rows }, (_, i) => i) : [];
    });
    if (action === "reveal") app.confirm("Reveal entire map", "All map cells will be visible. DM-layer tokens stay hidden.", change);
    else change();
  },
  grid(app, id) { app.change("Toggled grid", s => { const map = find(s.maps, id); map.grid = !map.grid; }); },
  "shapes-clear"(app, id) { app.change("Removed templates", s => { find(s.maps, id).shapes = []; }); },
  "map-delete"(app, id) {
    app.confirm("Delete map", "Detach the map from all scenes and encounters?", () => {
      app.ui.showMap = false;
      app.change("Deleted map", s => {
        s.maps = s.maps.filter(m => m.id !== id);
        for (const r of [...s.encounters, ...s.sessions.flatMap(entry => entry.scenes), s.combat]) {
          if (r?.mapId === id) r.mapId = "";
        }
        if (s.display.mapId === id) Object.assign(s.display, { blank: true, mapId: "", card: null });
      });
      app.go("maps");
    });
  },
};
