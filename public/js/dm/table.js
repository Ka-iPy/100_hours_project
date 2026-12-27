import { followTurn, renderDisplay } from "./display.js";

const root = document.getElementById("table-display");
const base = location.pathname.replace(/\/$/, "");
// A projector link carries its key in the fragment, outside HTTP access logs.
const token = location.hash.slice(1);
const headers = token ? { "X-Table-Key": token } : {};
let etag, objectURL, imageId, timer, active;

function clear(message = "") {
  renderDisplay(root, { blank: true });
  root.textContent = message;
  if (objectURL) URL.revokeObjectURL(objectURL);
  objectURL = imageId = etag = null;
}

async function update() {
  if (document.hidden) return;
  const controller = active = new AbortController();
  const signal = controller.signal;
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`${base}/live`, {
      headers: etag ? { ...headers, "If-None-Match": etag } : headers, signal,
    });
    if (response.status === 304) return;
    if (!response.ok) return clear("This display is unavailable.");
    const view = await response.json();
    if (imageId !== view.card?.image) {
      clear();
      if (view.card?.image) {
        const image = await fetch(`${base}/visual/${view.card.image}`, { headers, signal });
        if (!image.ok) return clear("Retrying table image…");
        objectURL = URL.createObjectURL(await image.blob());
        imageId = view.card.image;
      }
    }
    renderDisplay(root, view, objectURL);
    etag = response.headers.get("ETag");
  } catch {
    if (controller === active) clear("Reconnecting…");
  } finally {
    clearTimeout(timeout);
    if (controller === active) timer = setTimeout(update, etag ? 500 : 1500);
  }
}

document.addEventListener("visibilitychange", () => {
  clearTimeout(timer);
  active?.abort();
  active = null;
  clear();
  update();
});

new ResizeObserver(() => followTurn(root)).observe(root);
root.addEventListener("dblclick", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else root.requestFullscreen?.();
});
update();
