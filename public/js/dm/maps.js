import { bindViewport, fitRect } from "./map_view.js";
import { drawTokens, editToken, groupButtons, mapTokens, placeGroup, tokenControls, visibleToken } from "./map_tokens.js";
import { active, actor, currentMap, find, fullyCovered, scene, uid } from "./domain.js";
import { mapEdit } from "./store.js";
import {
  $, assetInput, button, check, choice, empty, fieldGrid, h, icon, input, insertAsset, number, options,
  row, safeName, select, stack, title, tool,
} from "./ui.js";

export { visibleToken };

const tools = [
  ["pan", "Pan map"], ["move", "Move tokens"], ["place", "Place token"], ["reveal", "Reveal fog"], ["cover", "Paint fog"],
  ["measure", "Measure"], ["template", "Edit shapes"], ["circle", "Circle"], ["cone", "Cone"], ["line", "Line"], ["square", "Square"],
];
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

function brushMask(map, mask, point, cover, size, from = point) {
  let changed = false;
  const value = cover ? 1 : 0;
  // Pointer events can span several squares, especially on a zoomed-out grid.
  const dx = point.x - from.x, dy = point.y - from.y;
  const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
  for (let i = 1; i <= steps; i++) {
    const cx = from.x + Math.round(dx * i / steps), cy = from.y + Math.round(dy * i / steps);
    for (let y = cy - size + 1; y <= cy + size - 1; y++) {
      for (let x = cx - size + 1; x <= cx + size - 1; x++) {
        if (x < 0 || x >= map.cols || y < 0 || y >= map.rows) continue;
        const cell = y * map.cols + x;
        if (mask[cell] !== value) {
          mask[cell] = value;
          changed = true;
        }
      }
    }
  }
  return changed;
}

function coveredCells(mask) {
  const cells = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) cells.push(i);
  return cells;
}

export function paintFog(map, point, cover, size = 1, from = point) {
  const mask = fogMask(map);
  if (!brushMask(map, mask, point, cover, size, from)) return false;
  map.fog = coveredCells(mask);
  return true;
}

function dimensions(map) {
  const cell = Math.max(12, Math.min(96, Math.floor(1800 / Math.max(map.cols, map.rows))));
  return { width: map.cols * cell, height: map.rows * cell, cell };
}

export function containsPoint({ kind, start, end }, point) {
  const x = point.x - start.x, y = point.y - start.y;
  const dx = end.x - start.x, dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (!length || kind === "circle") return Math.hypot(x, y) <= length + .45;
  if (kind === "square") {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    return [x * Math.sign(dx || 1), y * Math.sign(dy || 1)].every(n => n >= 0 && n <= side);
  }
  const along = (x * dx + y * dy) / length;
  const across = Math.abs(x * dy - y * dx) / length;
  return along >= -.45 && along <= length + .45 && across <= (kind === "cone" ? along / 2 + .45 : .75);
}

export function moveShape(shape, dx, dy, map) {
  const { start, end } = shape;
  const shift = (delta, a, b, size) => Math.max(-Math.min(a, b), Math.min(delta, size - 1 - Math.max(a, b)));
  dx = shift(dx, start.x, end.x, map.cols);
  dy = shift(dy, start.y, end.y, map.rows);
  const move = p => ({ x: p.x + dx, y: p.y + dy });
  return { ...shape, start: move(start), end: move(end) };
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

function fogMask(map) {
  const mask = new Uint8Array(map.cols * map.rows);
  for (const cell of map.fog) mask[cell] = 1;
  return mask;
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
export function drawMap(canvas, map, image, state, publicView = false, preview = null, scale = 1, draftFog) {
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
  const fog = !publicView && draftFog ? draftFog : fogMask(map);
  if (!publicView) drawFog(ctx, fog, map.cols, cell, "#000a1099");
  drawTokens(ctx, mapTokens(state, map, publicView, fog), map, cell, scale, publicView);
  if (publicView) drawFog(ctx, fog, map.cols, cell, "#061013");
  else if (preview) drawShape(ctx, preview, cell, map.scale);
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

function pointFrom(event, canvas, map, clamp = true) {
  const rect = canvas.getBoundingClientRect();
  if (!clamp && (event.clientX < rect.left || event.clientX >= rect.right ||
      event.clientY < rect.top || event.clientY >= rect.bottom)) return null;
  return {
    x: Math.min(map.cols - 1, Math.max(0, Math.floor((event.clientX - rect.left) * map.cols / rect.width))),
    y: Math.min(map.rows - 1, Math.max(0, Math.floor((event.clientY - rect.top) * map.rows / rect.height))),
  };
}

function syncLocator(state, map) {
  const el = $(".zoom-controls [data-act=token-find]");
  if (!el) return;
  const current = active(state);
  const token = current && map.tokens.find(t => t.actorId === current.id);
  el.hidden = !token;
  if (!token) return;
  el.dataset.id = token.id;
  el.title = `Find ${current.name} on the map (L)`;
  el.setAttribute("aria-label", el.title);
}

function syncTools(app) {
  const tool = app.ui.mapTool;
  const brush = $('[data-change="brush"]');
  const select = $('[data-change="map-tool"]');
  select.value = tool;
  select.classList.toggle("editing", !["pan", "measure"].includes(tool));
  brush.value = app.ui.brush;
  brush.hidden = !["cover", "reveal"].includes(tool);
  $('.map-actions [data-act="token-edit"]').hidden = tool !== "pan";
  $(".pan-return").hidden = tool === "pan";
  $(".map-scroll").dataset.tool = tool;
  // Keep the canvas mounted as turns advance or the player display toggles.
  const { display, combat } = app.s;
  const share = $(".map-share");
  const shown = display.mapId === share.dataset.id && !display.blank;
  const action = shown ? "blank" : "map-show";
  if (share.dataset.act !== action) {
    share.dataset.act = action;
    share.classList.toggle("selected", shown);
    share.title = shown ? "Blank player display" : "Show this map to players";
    share.setAttribute("aria-label", share.title);
    share.innerHTML = icon(shown ? "eye" : "screen") +
      (shown ? "<span><span>Live · </span>Hide</span>" : "<span>Show<span> map</span></span>");
  }
  const advance = $('.map-combat [data-act="next-turn"]');
  if (advance) {
    syncLocator(app.s, currentMap(app.s));
    const a = active(app.s);
    const turn = $(".map-turn");
    const label = a ? `R${combat.round} · ${a.name}` : "";
    if (turn.textContent !== label) turn.textContent = label;
    const back = $(".map-title");
    back.title = [currentMap(app.s).name, label, "Back to fight"].filter(Boolean).join(" · ");
    back.setAttribute("aria-label", back.title);
    const text = combat.running ? "Next turn" : "Begin";
    if (advance.textContent !== text) advance.textContent = text;
    advance.disabled = !combat.order.length;
  }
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
  let scale, drag, pending, measurement, selected, lastControls;
  let turn = app.s.combat?.active;
  const distance = $("#map-distance");
  const inspector = $(".map-selection");
  function selectToken(id) {
    const token = id && find(map.tokens, id);
    selected = token?.id;
    const html = token ? tokenControls(app.s, map, token) : "";
    if (lastControls !== html) {
      lastControls = html;
      inspector.hidden = !token;
      inspector.innerHTML = html;
    }
  }
  function redraw() {
    const preview = drag?.shape || measurement;
    const text = preview ? `${measure(preview, map.scale)} ft.` : "";
    if (distance.textContent !== text) distance.textContent = text;
    drawMap(canvas, map, image, app.s, false, preview, scale, drag?.fog);
    // Local selection belongs only to this viewport, never to a shared frame.
    const token = selected && find(map.tokens, selected);
    if (token) {
      const ctx = canvas.getContext("2d");
      const cell = width / map.cols;
      ctx.save();
      ctx.strokeStyle = "#ffcd80";
      ctx.lineWidth = Math.max(2, Math.min(cell / 6, 2 / scale));
      ctx.strokeRect(token.x * cell, token.y * cell, cell, cell);
      ctx.restore();
    }
  }
  function preview() {
    if (!pending) pending = requestAnimationFrame(() => {
      pending = null;
      if (canvas.isConnected) redraw();
    });
  }
  function update(e) {
    if (!drag || drag.pointer !== e.pointerId) return;
    const point = pointFrom(e, canvas, map);
    if (point.x === drag.last?.x && point.y === drag.last.y) return;
    const { kind, tokenId, start } = drag;
    if (kind === "template") {
      map.shapes[drag.index] = moveShape(drag.original, point.x - start.x, point.y - start.y, map);
    } else if (kind === "move") Object.assign(find(map.tokens, tokenId), point);
    else if (kind === "cover" || kind === "reveal") {
      // Keep one private mask for the stroke, including skipped cells between
      // pointer events. Only materialize the saved list when the DM releases.
      drag.fog ??= fogMask(map);
      if (brushMask(map, drag.fog, point, kind === "cover", app.ui.brush, drag.last)) drag.changed = true;
    }
    else drag.shape = { kind, start, end: point };
    drag.last = point;
    preview();
  }
  app.viewport = bindViewport(canvas, app.ui.mapView, {
    rescale(ratio) {
      const initial = !scale;
      scale = ratio;
      if (initial || map.grid || map.tokens.length) redraw();
    },
    tap(e) {
      if (app.ui.mapTool !== "pan") return;
      const point = pointFrom(e, canvas, map, false);
      const token = point && map.tokens.findLast(t => t.x === point.x && t.y === point.y);
      if (!selected && !token) return;
      selectToken(selected === token?.id ? null : token?.id);
      redraw();
    },
    start(e) {
      const kind = app.ui.mapTool;
      if (kind === "pan") return false;
      const start = pointFrom(e, canvas, map);
      if (kind === "template") {
        const index = map.shapes.findLastIndex(shape => containsPoint(shape, start));
        if (index < 0) return false;
        drag = { pointer: e.pointerId, kind, start, index, original: map.shapes[index] };
        return true;
      }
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
      const { shape, fog, changed, index, original, last } = drag;
      drag = null;
      if (pending) { cancelAnimationFrame(pending); pending = null; }
      if (kind === "template") {
        redraw();
        if (last.x === start.x && last.y === start.y) return editShape(app, map.id, index);
        const moved = map.shapes[index];
        if (moved.start.x === original.start.x && moved.start.y === original.start.y) return;
        return app.change("Moved template", s => { find(s.maps, map.id).shapes[index] = moved; }, mapEdit(map.id, "shapes"));
      }
      if (kind === "place") {
        const end = pointFrom(e, canvas, map);
        if (start.x !== end.x || start.y !== end.y) return;
        app.ui.nextToken = start;
        return mapActions["token-edit"](app, "");
      }
      if (kind === "measure") {
        measurement = shape;
        return redraw();
      }
      if (fog) {
        if (!changed) return;
        map.fog = coveredCells(fog);
      }
      if (kind === "move") {
        const token = find(map.tokens, tokenId);
        if (token.x === start.x && token.y === start.y) return redraw();
      }
      if (shape) map.shapes.push(shape);
      const layer = shape ? "shapes" : kind === "move" ? "tokens" : "fog";
      app.change("Map · " + kind, s => {
        find(s.maps, map.id)[layer] = structuredClone(map[layer]);
      }, mapEdit(map.id, layer));
    },
    cancel() {
      if (!drag) return;
      drag = null;
      map = structuredClone(source);
      redraw();
      return true;
    },
  });
  app.viewport.canvas = canvas;
  app.viewport.select = id => {
    const token = find(map.tokens, id);
    if (!token) return app.toast("This token is no longer on the map.");
    app.viewport.locate(map, token);
    selectToken(id);
    redraw();
  };
  app.viewport.clearSelection = () => {
    if (!selected) return false;
    selectToken(null);
    redraw();
    canvas.parentElement.focus({ preventScroll: true });
    return true;
  };
  app.viewport.clearMeasure = () => {
    if (!measurement) return;
    measurement = null;
    redraw();
  };
  app.viewport.refresh = () => {
    const next = currentMap(app.s);
    const clearSelection = selected && turn !== app.s.combat?.active;
    turn = app.s.combat?.active;
    if (clearSelection) selectToken(null);
    if (source.tokens !== next.tokens) syncLocator(app.s, next);
    const nextSignature = mapSignature(app.s, next, false);
    if (signature === nextSignature) {
      if (selected) selectToken(selected);
      if (clearSelection) redraw();
      return;
    }
    if (drag && JSON.stringify(next) === JSON.stringify(source)) return;
    if (drag) app.toast("The map changed on another device. Please repeat the edit.");
    drag = null;
    source = next;
    signature = nextSignature;
    map = structuredClone(source);
    if (selected) selectToken(selected);
    redraw();
  };
}

export function renderMap(app, map) {
  const key = [map.id, map.image, map.cols, map.rows].join(":");
  if (app.ui.mapView?.key !== key) {
    app.ui.mapView = { key, zoom: 1, x: 0, y: 0 };
    app.ui.mapTool = "pan";
  }
  const { mode } = app.s;
  const combat = mode === "Combat" && app.s.combat;
  const back = mode === "Combat" ? "Back to fight" : "Back to scene";
  return `<div class="map-workspace" data-key="${h(key)}">
    <div class="map-bar">
      <div class="map-selection" role="group" aria-label="Selected token" hidden></div>
      <button class="map-title quiet-button" data-act="toggle-map" title="${back}" aria-label="${back}">
        ${icon("back")}${combat ? '<span class="map-turn" aria-live="polite"></span>' : ""}<span class="map-name">${h(map.name)}</span>
      </button>
      <div class="map-actions">
        <select data-change="map-tool" aria-label="Map tool">${options(tools, "pan")}</select>
        <select data-change="brush" aria-label="Brush size" hidden>
          ${options([[1,"1 cell"],[2,"3 × 3"],[3,"5 × 5"]], 1)}
        </select>
        ${button("token-edit", "+ Token", "", "small")}
        ${button("map-tool", "Pan", "pan", "small pan-return", "", "Return to Pan map (Esc)")}
        ${tool("open-map", "settings", "Map tools and tokens", map.id)}
        ${tool("map-help", "help", "Map controls and shortcuts")}
      </div>
      <button type="button" class="map-share" data-id="${h(map.id)}"></button>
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
        ${combat ? tool("token-find", "locate", "Find active participant (L)") : ""}
      </div>
      ${combat ? `<div class="row map-combat">
        ${button("area", "Area", "", "small")}
        ${button("next-turn", "Begin", "", "primary", "", "Advance turn (N)")}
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
  return stack(title(map.name, tool("map-help", "help", "Map controls and shortcuts") + tool("map-edit", "edit", "Edit map", id)),
    !selected || !app.ui.showMap ? button("map-use", selected ? "Open map" : app.s.mode === "Combat" && app.s.combat ? "Use in fight" : "Use in current scene", id, "primary") : "",
    `<small>${map.cols} × ${map.rows} · ${map.scale} ft/cell · ${fullyCovered(map) ? "Fully covered" :
      map.fog.length ? "Partly covered" : "Fully revealed"}</small>`,
    row(button("fog", "Cover all", id, "small", "cover"), button("fog", "Reveal all", id, "small", "reveal"),
      button("grid", map.grid ? "Hide grid" : "Show grid", id, "small")),
    row(map.shapes.length ? button("shapes-clear", "Clear templates", id, "small") : "",
      button(live ? "blank" : "map-show", live ? "Blank player display" : "Show to players", id, "small")),
    map.shapes.length ? title("Templates") : "",
    ...map.shapes.map((shape, i) => choice("shape-edit", id,
      tools.find(([kind]) => kind === shape.kind)?.[1] || "Template",
      `Cell ${shape.start.x + 1}, ${shape.start.y + 1} · ${measure(shape, map.scale)} ft`, "Edit", i)),
    title("Tokens", tool("token-edit", "plus", "Add token", "", "", id)),
    groupButtons(app.s, map),
    ...map.tokens.map(t => {
      const name = actor(app.s, t.actorId)?.name || t.name;
      const edit = choice("token-edit", t.id, name, `Cell ${t.x + 1}, ${t.y + 1}`,
        visibleToken(app.s, map, t) ? "Visible" : "Hidden", id);
      return selected && app.ui.showMap ? `<div class="row token-list-row">${edit}
        ${tool("token-find", "locate", "Find " + name + " on map", t.id)}</div>` : edit;
    }),
    button("map-delete", "Delete map", id, "warn small"));
}

function editShape(app, id, index) {
  const map = find(app.s.maps, id);
  const shape = map.shapes[index];
  const fields = (key, label) => fieldGrid(
    number(key + "X", label + " column", shape[key].x + 1, 1, map.cols, "required"),
    number(key + "Y", label + " row", shape[key].y + 1, 1, map.rows, "required"));
  app.form("Edit template", stack(
    select("kind", "Shape", tools.filter(([kind]) => ["circle", "cone", "line", "square"].includes(kind)), shape.kind),
    fields("start", "Origin"), fields("end", "End"),
    "<small>Drag with Edit shapes to move the whole template. Change the end cell to resize or rotate it.</small>"),
  (values, data, form, submitter) => {
    const remove = submitter?.value === "remove";
    const point = key => ({ x: +values[key + "X"] - 1, y: +values[key + "Y"] - 1 });
    app.change(remove ? "Removed template" : "Edited template", s => {
      const shapes = find(s.maps, id)?.shapes;
      if (JSON.stringify(shapes?.[index]) !== JSON.stringify(shape)) {
        throw new Error("This template changed. Close and reopen it.");
      }
      if (remove) shapes.splice(index, 1);
      else shapes[index] = { ...shape, kind: values.kind, start: point("start"), end: point("end") };
    }, mapEdit(id, "shapes"));
  }, { extra: '<button type="submit" class="warn" value="remove" formnovalidate>Remove</button>', first: true });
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

export const mapActions = {
  "map-retry"(app) {
    delete $("#battle-map").dataset.loading;
    $(".map-loading").textContent = "Loading map…";
    return bindMap(app);
  },
  "map-tool"(app, tool) {
    app.viewport?.cancelEdit();
    app.ui.mapTool = tool;
    syncTools(app);
    app.viewport?.clearSelection();
    app.viewport?.clearMeasure();
    if (tool === "pan") $(".map-scroll").focus({ preventScroll: true });
    if (tool === "template") app.toast("Drag a shape to move it. Tap to edit or remove.");
  },
  "map-help"(app) {
    app.modal("Map controls", stack(
      title("Navigate"), "<p>Drag to pan. Use the wheel or pinch to zoom. While editing, pan with two fingers, Space and drag, or the middle mouse button. Select Pan to return to navigation. Escape cancels an unfinished edit.</p>",
      title("Inspect a token"), "<p>In Pan map mode, tap a token to see its details, adjust HP or add a condition. Tap an empty cell or press Escape to deselect. Press L or use the target button beside Fit to find the active participant.</p>",
      title("Edit"), "<p>Pick a tool to move or place tokens, measure distance, paint fog or draw a template. Shaded squares and DM-only tokens stay hidden from players.</p>",
      title("Edit shapes"), "<p>Drag a template to move it. Tap it to resize, rotate or remove it. Choose an overlapping shape from Templates in map tools.</p>",
      title("Shortcuts"), "<p>Focus the map and use the arrow keys to pan, + and − to zoom, 0 to fit, and F to expand. Escape returns to the workspace.</p>"));
  },
  "map-edit": editMap,
  "shape-edit": editShape,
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
  "token-close": app => app.viewport?.clearSelection(),
  "token-find"(app, id) {
    if (!app.viewport) return app.toast("Wait for the map image to load.");
    if (!id) {
      const a = active(app.s);
      id = a && currentMap(app.s).tokens.find(t => t.actorId === a.id)?.id;
      if (!id) return app.toast("The active participant has no token on this map.");
    }
    app.stage();
    mapActions["map-tool"](app, "pan");
    app.viewport.select(id);
  },
  "token-edit": editToken,
  "token-group": placeGroup,
  "map-show"(app, id) {
    const map = find(app.s.maps, id);
    const share = (reveal = false) => {
      app.change(reveal ? "Revealed and shared map" : "Showing live map", s => {
        if (reveal) find(s.maps, id).fog = [];
        Object.assign(s.display, { blank: false, mapId: id, card: null });
      }, { immediate: true });
      app.toast(!reveal && fullyCovered(map) ? "Map covered · use Reveal fog to show squares" :
        "Map live · grid, fog and visible tokens update automatically");
    };
    if (!fullyCovered(map)) return share();
    app.form("Fog covers the entire map",
      `<p>Players will see a solid color until you use <strong>Reveal fog</strong> to uncover squares on ${h(map.name)}.</p>
       <p>Reveal all to share the whole map now. DM-only tokens stay hidden.</p>`,
      (values, data, form, submitter) => share(submitter?.value === "reveal"),
      { submit: "Keep fog and share", first: true,
        extra: '<button type="submit" value="reveal">Reveal all and share</button>' });
  },
  fog(app, id, action) {
    const change = () => app.change(action === "cover" ? "Covered map" : "Revealed map", s => {
      const m = find(s.maps, id);
      m.fog = action === "cover" ? Array.from({ length: m.cols * m.rows }, (_, i) => i) : [];
    }, mapEdit(id, "fog"));
    if (action === "reveal") app.confirm("Reveal entire map", "All map cells will be visible. DM-layer tokens stay hidden.", change);
    else change();
  },
  grid(app, id) {
    app.change("Toggled grid", s => { const map = find(s.maps, id); map.grid = !map.grid; }, mapEdit(id, "grid"));
  },
  "shapes-clear"(app, id) {
    app.change("Removed templates", s => { find(s.maps, id).shapes = []; }, mapEdit(id, "shapes"));
  },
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
