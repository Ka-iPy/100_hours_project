// Coordinates are relative to the fitted map. The view belongs to this device,
// never to campaign history or the image sent to the player display.
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

export function fitRect(width, height, imageWidth, imageHeight) {
  const scale = Math.min(width / imageWidth, height / imageHeight);
  const w = Math.min(width, imageWidth * scale), h = Math.min(height, imageHeight * scale);
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}

export function frame(view, width, height, canvas) {
  const fit = fitRect(width, height, canvas.width, canvas.height);
  const w = fit.width * view.zoom, h = fit.height * view.zoom;
  const dx = Math.max(0, (w - width) / 2), dy = Math.max(0, (h - height) / 2);
  const x = clamp(view.x * w, -dx, dx), y = clamp(view.y * h, -dy, dy);
  view.x = x / w;
  view.y = y / h;
  return { x: (width - w) / 2 + x, y: (height - h) / 2 + y, width: w, height: h };
}

export function transform(view, rect, from, to, factor) {
  const zoom = clamp(view.zoom * factor, 1, 8);
  const ratio = zoom / view.zoom;
  // Keep the point under the cursor or between the fingers stationary.
  view.x = view.x / ratio + (to.x - rect.x - rect.width / 2 - ratio * (from.x - rect.x - rect.width / 2)) / (rect.width * ratio);
  view.y = view.y / ratio + (to.y - rect.y - rect.height / 2 - ratio * (from.y - rect.y - rect.height / 2)) / (rect.height * ratio);
  view.zoom = zoom;
}

export function focusCell(view, fit, map, token) {
  view.zoom = clamp(Math.max(view.zoom, 52 * map.cols / fit.width), 1, 8);
  view.x = .5 - (token.x + .5) / map.cols;
  view.y = .5 - (token.y + .5) / map.rows;
}

function gesture(points) {
  const [a, b] = points.values();
  if (!b) return { ...a, span: 1 };
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)) };
}

export function bindViewport(canvas, view, edit) {
  const box = canvas.parentElement;
  const pointers = new Map();
  let navigating = false, space = false, tap;
  const controls = box.parentElement;
  const percent = controls.querySelector(".map-percent");
  const out = controls.querySelector('[data-act="zoom"][data-id="out"]');
  const plus = controls.querySelector('[data-act="zoom"][data-id="in"]');
  let width, height, lastZoom, lastWidth, resizeTimer;
  function paint() {
    if (!width || !height) return;
    const rect = frame(view, width, height, canvas);
    canvas.style.transform = `translate3d(${rect.x}px,${rect.y}px,0) scale(${view.zoom})`;
    if (lastWidth !== rect.width) {
      clearTimeout(resizeTimer);
      const rescale = () => edit.rescale(rect.width / canvas.width);
      // Keep wheel and pinch gestures on the transform path. Refine the
      // rendered grid only after the new zoom or pane size has settled.
      if (lastWidth) resizeTimer = setTimeout(rescale, 70);
      else rescale();
      lastWidth = rect.width;
    }
    if (lastZoom === view.zoom) return;
    lastZoom = view.zoom;
    percent.textContent = Math.round(view.zoom * 100) + "%";
    out.disabled = view.zoom <= 1;
    plus.disabled = view.zoom >= 8;
  }
  function fit() {
    width = box.clientWidth;
    height = box.clientHeight;
    if (!width || !height) return;
    const base = fitRect(width, height, canvas.width, canvas.height);
    canvas.style.width = base.width + "px";
    canvas.style.height = base.height + "px";
    paint();
  }
  const resize = new ResizeObserver(fit);
  resize.observe(box);
  fit();
  const point = e => ({ x: e.clientX, y: e.clientY });
  function zoom(factor, anchor) {
    if (pointers.size || !width || !height) return;
    if (!factor) Object.assign(view, { zoom: 1, x: 0, y: 0 });
    else {
      const rect = box.getBoundingClientRect();
      anchor ??= { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      transform(view, canvas.getBoundingClientRect(), anchor, anchor, factor);
    }
    paint();
  }
  box.addEventListener("wheel", e => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.clientHeight : 1);
    zoom(Math.exp(-clamp(delta, -300, 300) * .002), point(e));
  }, { passive: false });
  box.onkeydown = e => {
    if (pointers.size || e.ctrlKey || e.metaKey || e.altKey || !width || !height) return;
    const step = e.shiftKey ? .5 : .1;
    const dx = e.key === "ArrowRight" ? -1 : e.key === "ArrowLeft" ? 1 : 0;
    const dy = e.key === "ArrowDown" ? -1 : e.key === "ArrowUp" ? 1 : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    view.x += dx * step * width / rect.width;
    view.y += dy * step * height / rect.height;
    paint();
  };

  function spaceKey(event) {
    if (event.code !== "Space") return;
    if (event.type === "keyup") return resetSpace();
    if (!width || !height || document.querySelector("dialog[open]") || event.target.closest("input,textarea,[contenteditable]")) return;
    if (!box.matches(":hover") && event.target.closest("select,button")) return;
    event.preventDefault();
    space = true;
    box.classList.toggle("pan", space);
  }
  function resetSpace() { space = false; box.classList.remove("pan"); }
  window.addEventListener("keydown", spaceKey);
  window.addEventListener("keyup", spaceKey);
  window.addEventListener("blur", resetSpace);

  box.onpointerdown = e => {
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    box.focus({ preventScroll: true });
    box.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, point(e));
    if (pointers.size > 1) edit.cancel();
    const pan = pointers.size > 1 || e.button === 1 || space;
    navigating = pan || e.target !== canvas || !edit.start(e);
    // A second pointer, a pan modifier or a drag rules out a tap for the
    // whole gesture, even when the pointer ends back over the same token.
    tap = !pan && navigating ? { ...point(e), radius: e.pointerType === "touch" ? 9 : 4 } : null;
    box.classList.toggle("dragging", navigating);
  };
  const withinTap = e => tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) <= tap.radius;
  box.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    if (withinTap(e)) return;
    tap = null;
    const before = gesture(pointers);
    pointers.set(e.pointerId, point(e));
    if (!navigating) return edit.move(e);
    const after = gesture(pointers);
    transform(view, canvas.getBoundingClientRect(), before, after, after.span / before.span);
    paint();
  };
  function end(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (!pointers.size) box.classList.remove("dragging");
    const inspect = e.type === "pointerup" && withinTap(e);
    tap = null;
    if (inspect) return edit.tap(e);
    if (!navigating) {
      if (e.type === "pointerup") edit.finish(e);
      else edit.cancel();
    }
  }
  box.onpointerup = box.onpointercancel = box.onlostpointercapture = end;
  return {
    cancelEdit: edit.cancel,
    locate(map, token) {
      // The map may have just returned from a phone drawer.
      fit();
      if (pointers.size || !width || !height) return;
      focusCell(view, fitRect(width, height, canvas.width, canvas.height), map, token);
      paint();
      box.focus({ preventScroll: true });
    },
    zoom: id => zoom(id === "in" ? 1.25 : id === "out" ? .8 : 0),
    destroy() {
      clearTimeout(resizeTimer);
      resize.disconnect();
      window.removeEventListener("keydown", spaceKey);
      window.removeEventListener("keyup", spaceKey);
      window.removeEventListener("blur", resetSpace);
    },
  };
}
