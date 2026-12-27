import { integer } from "./domain.js";

export const $ = (query, root = document) => root.querySelector(query);
export const $$ = (query, root = document) => [...root.querySelectorAll(query)];
export const h = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);
export const cap = value => String(value || "").replace(/^./, c => c.toUpperCase());
export const readableDate = at => new Date(at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
export const time = at => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const numeric = (obj, name, min, max) => integer(obj[name], min, max);
export const empty = text => `<p class="empty">${h(text)}</p>`;
export const row = (...elements) => `<div class="row wrap">${elements.join("")}</div>`;
export const stack = (...elements) => `<div class="stack">${elements.join("")}</div>`;
export const label = text => `<div class="eyebrow">${h(text)}</div>`;
export const chip = (text, cls = "") => `<span class="chip ${cls}">${h(text)}</span>`;
export const title = (name, side = "") => `<div class="section-head"><h3>${h(name)}</h3>${side}</div>`;
export const fieldGrid = (...elements) => `<div class="field-grid">${elements.join("")}</div>`;
export const group = (name, content, open = false) => `<details class="fold" ${open ? "open" : ""}>
  <summary>${h(name)}</summary><div class="stack">${content}</div></details>`;

const paths = {
  library: "M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20",
  swords: "M3 3l5 1 12 14-2 2L4 8zm12 12 5-5m-1 9 3 3M4 20l6-7m3-3 5-6 3-1-1 5-5 5M4 12l7 7",
  users: "M15 21v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4a4 4 0 0 1 0 7m1 3q5 1 5 7",
  journal: "M5 2h15v20H5zM3 6h4M3 12h4M3 18h4M10 7h6M10 11h4",
  tables: "M3 4h18v16H3ZM3 9h18M3 15h18M9 9v11",
  world: "M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  map: "M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17",
  locate: "M12 1v5m0 12v5M1 12h5m12 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  audio: "M9 18V5l12-3v13M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0m12-3a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  screen: "M2 4h20v13H2ZM8 21h8M12 17v4",
  blank: "M3 3l18 18M9 5q7-2 13 7l-3 4m-3 2Q8 22 2 12l4-5m5 4a2 2 0 0 0 3 3",
  clock: "M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 6v6l4 2",
  dice: "m12 2 10 6v9l-10 5-10-5V8zm0 0L6 16h12L12 2M2 8l4 8 6 6 6-6 4-8",
  undo: "M9 4 3 10l6 6M3 10h11q7 0 7 9",
  redo: "M15 4l6 6-6 6m6-6H10q-7 0-7 9",
  history: "M3 4v6h6M4 9a9 9 0 1 1 0 7M12 7v5l4 2",
  pin: "M8 3h8m-1 0 1 8 3 3v1H5v-1l3-3 1-8m3 12v7",
  settings: "M3 6h5m4 0h9M3 18h12m4 0h2M3 12h1m4 0h13M8 4h4v4H8ZM4 10h4v4H4ZM15 16h4v4h-4Z",
  close: "M5 5l14 14M19 5 5 19",
  back: "M10 5 3 12l7 7M3 12h18",
  plus: "M12 4v16M4 12h16",
  expand: "M9 4H4v5M15 4h5v5M4 15v5h5m6 0h5v-5",
  shrink: "M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6",
  help: "M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.01",
  edit: "m4 15 12-12 5 5L9 20l-6 1zM13 6l5 5",
  menu: "M4 6h16M4 12h16M4 18h16",
  star: "m12 2 3 7 7 .5-5 5 1.5 7L12 18l-6.5 3.5 1.5-7-5-5L9 9z",
  next: "M14 5l7 7-7 7m7-7H3",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3",
  eye: "M2 12Q12 -3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  note: "M4 3h16v12l-6 6H4zM14 21v-6h6M8 8h8M8 12h4",
};
export const icon = name => `<svg class="desk-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name] || paths.menu}"/></svg>`;

export function button(act, text, id = "", cls = "", value = "", hint = "", disabled = false) {
  const label = hint && /^[+−×→←↑↓]$/.test(text) ? `aria-label="${h(hint)}"` : "";
  return `<button type="button" class="${cls}" data-act="${act}" data-id="${h(id)}" data-value="${h(value)}"
    ${label} ${hint ? `title="${h(hint)}"` : ""} ${disabled ? "disabled" : ""}>${h(text)}</button>`;
}

export function tool(act, symbol, name, id = "", cls = "", value = "", disabled = false) {
  return `<button type="button" class="icon-button ${cls}" data-act="${act}" data-id="${h(id)}" data-value="${h(value)}"
    title="${h(name)}" aria-label="${h(name)}" ${disabled ? "disabled" : ""}>${icon(symbol)}</button>`;
}

export function choice(act, id, name, detail = "", badge = "", value = "", cls = "") {
  return `<button type="button" class="choice ${cls}" data-act="${act}" data-id="${h(id)}" data-value="${h(value)}">
    <span><strong>${h(name)}</strong>${detail ? `<small>${h(detail)}</small>` : ""}</span>
    ${badge ? chip(badge) : ""}</button>`;
}

export function input(name, label, value = "", attrs = "") {
  return `<label>${h(label)}<input type="text" name="${name}" value="${h(value)}" ${attrs}></label>`;
}

export function number(name, label, value = "", min = 0, max = 1000000, attrs = "") {
  return `<label>${h(label)}<input type="number" name="${name}" min="${min}" max="${max}" value="${h(value)}" ${attrs}></label>`;
}

export function area(name, label, value = "", rows = 3, attrs = "") {
  return `<label>${h(label)}<textarea name="${name}" rows="${rows}" ${attrs}>${h(value)}</textarea></label>`;
}

export function options(rows, current) {
  return rows.map(option => {
    const [value, text] = Array.isArray(option) ? option : [option, option];
    return `<option value="${h(value)}"${String(value) === String(current) ? " selected" : ""}>${h(text)}</option>`;
  }).join("");
}

export function select(name, label, rows, current, attrs = "") {
  return `<label>${h(label)}<select name="${name}" ${attrs}>${options(rows, current)}</select></label>`;
}

export function check(name, text, checked = false, value = "yes", attrs = "") {
  return `<label class="check"><input type="checkbox" name="${name}" value="${h(value)}" ${checked ? "checked" : ""} ${attrs}>${h(text)}</label>`;
}

export function assetInput(name, caption, audio = false) {
  return `<label>${h(caption)}<input type="file" name="${name}" accept="${audio ? "audio/mpeg,audio/ogg,audio/wav" : "image/png,image/jpeg,image/webp"}"></label>`;
}

export const downloadJSON = data => JSON.stringify(data, null, 2);

export function safeName(value, fallback = "Untitled") {
  return String(value || "").trim().slice(0, 120) || fallback;
}

export function insertAsset(store, file) {
  if (!file?.size) return "";
  const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp",
    "audio/mpeg": "mp3", "audio/ogg": "ogg", "audio/wav": "wav", "audio/x-wav": "wav" }[file.type];
  if (!ext) throw new Error("Choose a JPEG, PNG, WebP, MP3, Ogg or WAV file.");
  return store.addAsset(file, ext);
}
