import { event, uid } from "./domain.js";

const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObject = v => v && typeof v === "object" && !Array.isArray(v);
const keyed = v => Array.isArray(v) && v.every(row => row && typeof row.id === "string");

// Merge disjoint edits, including a player's HP update while the DM types.
// Two edits to one value require an explicit decision, never last-writer-wins.
export function mergeChanges(base, local, remote) {
  if (equal(local, base)) return remote;
  if (equal(remote, base) || equal(remote, local)) return local;
  if ([base, local, remote].every(isObject)) {
    const keys = new Set([...Object.keys(local), ...Object.keys(remote)]);
    return Object.fromEntries([...keys].map(k => [k, mergeChanges(base[k], local[k], remote[k])])
      .filter(([, v]) => v !== undefined));
  }
  if ([base, local, remote].every(keyed)) {
    const indexes = [base, local, remote].map(rows => new Map(rows.map(row => [row.id, row])));
    const [before, mine, theirs] = indexes;
    const commonOrder = map => [...map.keys()].filter(k => indexes.every(index => index.has(k)));
    const original = commonOrder(before);
    const changed = !equal(original, commonOrder(mine));
    if (changed && !equal(original, commonOrder(theirs)) && !equal(commonOrder(mine), commonOrder(theirs))) {
      throw new Error("Both devices reordered the same list.");
    }
    const order = changed ? [mine, theirs] : [theirs, mine];
    const keys = new Set(order.flatMap(map => [...map.keys()]));
    return [...keys].map(k => mergeChanges(before.get(k), mine.get(k), theirs.get(k))).filter(Boolean);
  }
  throw new Error("Both devices changed the same value.");
}

export async function request(url, options = {}) {
  const response = await fetch(url, { ...options, redirect: "manual",
    signal: options.signal || AbortSignal.timeout(12000) });
  if (response.status === 204) return null;
  if (response.type === "opaqueredirect" || response.status === 401) {
    throw Object.assign(new Error("Please sign in to this campaign again."), { status: 401 });
  }
  const data = response.headers.get("Content-Type")?.includes("application/json") ? await response.json() : {};
  if (!response.ok) throw Object.assign(new Error(data.error || `Request failed (${response.status}).`),
    { status: response.status, current: data.current });
  return data;
}

export const jsonRequest = (method, body) => ({
  method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

// Only this layer, the event log and the generated player frame can change.
// The rest of the campaign may still be in use by undo or an in-flight save.
export function mapEdit(id, layer) {
  return {
    mapOnly: id, layer,
    copy: s => ({
      ...s, log: s.log.slice(), display: { ...s.display },
      maps: s.maps.map(m => m.id === id ? { ...m, [layer]: structuredClone(m[layer]) } : m),
    }),
  };
}

export function download(file, data) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  link.href = url;
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export class ScreenStore {
  constructor(base, onStatus, onRemote) {
    this.base = base;
    this.onStatus = onStatus;
    this.onRemote = onRemote;
    this.undo = [];
    this.redo = [];
    this.pendingMedia = new Map();
    this.urls = new Map();
    this.draftKey = `vault-draft:${base}`;
    this.dirty = false;
    this.sequence = 0;
  }

  async open() {
    const data = await request(this.base + "/state");
    this.adopt(data);
    let draft;
    try { draft = JSON.parse(sessionStorage.getItem(this.draftKey)); } catch { /* Storage disabled. */ }
    if (draft?.state && draft.operation !== data.operation && !equal(draft.state, data.state)) {
      this.state = draft.state;
      this.mark("Recovered edits");
      if (draft.revision !== data.revision) this.setConflict(data);
    } else this.clearDraft();
    window.addEventListener("online", () => this.sync());
    window.addEventListener("beforeunload", e => {
      if (this.dirty) {
        this.remember();
        e.preventDefault();
        e.returnValue = "";
      }
    });
    window.addEventListener("pagehide", () => this.remember());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.remember();
      this.sync();
    });
    this.poll = setInterval(() => this.sync(), 2200);
  }

  adopt(data) {
    this.revision = data.revision;
    this.saved = data.state;
    this.state = structuredClone(data.state);
    this.size = JSON.stringify(data.state).length;
    this.group = "";
    if (data.campaign) this.campaign = data.campaign;
    if (data.link !== undefined) this.link = data.link;
    this.dirty = false;
    this.conflict = null;
    this.onStatus("Saved");
  }

  clearDraft() {
    clearTimeout(this.draftTimer);
    this.draftOperation = null;
    try { sessionStorage.removeItem(this.draftKey); } catch { /* See open(). */ }
  }

  remember() {
    clearTimeout(this.draftTimer);
    if (!this.dirty || this.draftOperation === this.operation && this.draftRevision === this.revision) return;
    try {
      const draft = JSON.stringify({
        revision: this.revision, state: this.state, operation: this.operation,
      });
      this.size = draft.length;
      sessionStorage.setItem(this.draftKey, draft);
      this.draftOperation = this.operation;
      this.draftRevision = this.revision;
    } catch {
      // The live state stays in memory. beforeunload prevents silent loss.
      this.onStatus("Keep tab open", "Local draft storage is full.");
    }
  }

  mark(label, delay = 220) {
    this.sequence++;
    this.dirty = true;
    this.label = label;
    this.operation = uid();
    // Web Storage is synchronous. Coalesce bursts and write on tab exit even
    // when the host is offline or a conflict is waiting for the DM.
    clearTimeout(this.draftTimer);
    this.draftTimer = setTimeout(() => this.remember(), 150);
    if (this.conflict) return;
    this.onStatus("Saving…");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), delay);
  }

  change(label, edit, { group = "", log = true, immediate = false, copy = structuredClone } = {}) {
    const now = Date.now();
    const continuation = group && this.group === group && now - this.lastChange < 1500;
    const previous = this.state;
    const next = copy(previous);
    edit(next);
    if (!continuation) {
      if (log && previous.log[0]?.id === next.log[0]?.id) event(next, label);
      this.undo.push({ state: previous, label });
      // Avoid retaining hundreds of MB for large campaigns.
      const limit = Math.min(80, Math.max(4, Math.floor(24000000 / (this.size || 1))));
      if (this.undo.length > limit) this.undo.splice(0, this.undo.length - limit);
    }
    this.group = group;
    this.lastChange = now;
    this.redo = [];
    this.state = next;
    this.mark(label, immediate ? 0 : group ? 650 : 220);
  }

  step(back) {
    const item = (back ? this.undo : this.redo).pop();
    if (!item) return;
    (back ? this.redo : this.undo).push({ state: this.state, label: item.label });
    this.state = item.state;
    this.group = "";
    this.mark(`${back ? "Undo" : "Redo"}: ${item.label}`);
  }

  asset(file) {
    return this.urls.get(file) || (file ? `${this.base}/media/${encodeURIComponent(file)}` : "");
  }

  addAsset(blob, ext, file = `${uid()}.${ext}`) {
    if (blob.size > 16 * 1024 * 1024) throw new Error("Choose a file under 16 MB.");
    this.pendingMedia.set(file, blob);
    this.urls.set(file, URL.createObjectURL(blob));
    return file;
  }

  async upload() {
    for (const [file, blob] of this.pendingMedia) {
      await request(`${this.base}/media/${file}`, {
        method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: blob,
        signal: AbortSignal.timeout(45000),
      });
      this.pendingMedia.delete(file);
    }
    // Live fog and token edits can generate a new JPEG every few seconds.
    // Older assets are still available from the host for undo and history.
    while (this.urls.size > 8) {
      const [file, url] = this.urls.entries().next().value;
      URL.revokeObjectURL(url);
      this.urls.delete(file);
    }
  }

  setConflict(remote) {
    this.conflict = remote;
    clearTimeout(this.timer);
    this.onStatus("Resolve changes", "Another device also edited this screen. Select to review.");
  }

  resolve(useLocal) {
    const data = this.conflict;
    if (!data) return;
    this.undo = [];
    this.redo = [];
    if (useLocal) {
      this.revision = data.revision;
      this.saved = data.state;
      this.conflict = null;
      this.mark("Kept local screen", 0);
    } else {
      this.adopt(data);
      this.clearDraft();
    }
  }

  async flush() {
    if (this.writing) return this.writing;
    if (!this.dirty || this.conflict) return !this.dirty;
    this.writing = this.write().finally(() => { this.writing = null; });
    return this.writing;
  }

  async write() {
    try {
      while (this.dirty && !this.conflict) {
        const preparing = this.sequence;
        if (this.prepare) await this.prepare(this.state);
        await this.upload();
        if (this.sequence !== preparing) continue;
        const { state, sequence, operation, label, revision } = this;
        const update = jsonRequest("PUT", { state, revision, label, operation });
        this.size = update.body.length;
        const result = await request(this.base + "/state", update);
        this.revision = result.revision;
        this.saved = state;
        this.dirty = sequence !== this.sequence;
        if (this.dirty) this.remember();
      }
      this.clearDraft();
      this.onStatus("Saved");
      return true;
    } catch (error) {
      this.remember();
      if (error.status === 409 && error.current) {
        const remote = error.current;
        try {
          const merged = mergeChanges(this.saved, this.state, remote.state);
          merged.log.sort((a, b) => b.at - a.at);
          this.state = merged;
          this.revision = remote.revision;
          this.saved = remote.state;
          this.undo = [];
          this.redo = [];
          this.mark(this.label, 100);
          this.onRemote();
        } catch {
          this.setConflict(remote);
        }
      } else this.onStatus(error.status ? "Save failed" : "Offline · queued", error.message);
      return false;
    }
  }

  async sync() {
    if (this.conflict || this.writing || this.reading) return;
    if (this.dirty) return this.flush();
    if (document.hidden) return;
    this.reading = true;
    const start = this.sequence;
    try {
      const data = await request(`${this.base}/state?since=${this.revision}`);
      if (this.sequence !== start) return;
      if (data) {
        this.adopt(data);
        this.undo = [];
        this.redo = [];
        this.onRemote();
      } else this.onStatus("Saved");
    } catch (error) {
      if (this.sequence === start) this.onStatus(error.status ? "Disconnected" : "Offline", error.message);
    } finally {
      this.reading = false;
    }
  }
}
