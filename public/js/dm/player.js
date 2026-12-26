const form = document.getElementById("my-health");
const status = form.querySelector('[role="status"]');
const submit = form.querySelector("button");
const refresh = form.querySelector('button[type="button"]');
const fields = form.querySelector("fieldset");
const url = form.dataset.base + "/health";
let previous, editing = false, pending, writing = false;

async function sync(write = false) {
  if (writing || (pending && !write)) return;
  // A player submitting during a background poll takes precedence over it.
  pending?.abort();
  const request = new AbortController();
  pending = request;
  const timeout = setTimeout(() => request.abort(), 12000);
  writing = write;
  if (write) {
    fields.disabled = submit.disabled = refresh.disabled = true;
    status.textContent = "Saving HP…";
  }
  try {
    const options = write ? {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hp: +form.elements.hp.value, temp: +form.elements.temp.value, previous }),
    } : {};
    const response = await fetch(url, { ...options, signal: request.signal });
    if (response.redirected) throw new Error("Sign in again to reach your campaign.");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Cannot reach your character.");
    if (pending !== request || (editing && !write)) return;
    previous = { hp: data.hp, temp: data.temp };
    form.elements.hp.max = data.maxHP;
    form.elements.hp.value = data.hp;
    form.elements.temp.value = data.temp;
    document.getElementById("max-hp").textContent = `/ ${data.maxHP}`;
    status.textContent = `${data.name} · ${data.xp} XP awarded · ${write ? "HP saved" : "Connected"}`;
    const list = document.getElementById("grants");
    list.replaceChildren();
    for (const item of data.items) {
      const p = document.createElement("p");
      p.textContent = `${item.quantity} × ${item.name}` + (item.identity ? ` · ${item.identity}` : "");
      list.append(p);
    }
    editing = false;
  } catch (error) {
    if (pending === request) status.textContent = request.signal.aborted ? "Connection timed out. Try again." : error.message;
  } finally {
    clearTimeout(timeout);
    if (pending === request) {
      fields.disabled = submit.disabled = !previous;
      refresh.disabled = writing = false;
      pending = null;
    }
  }
}

form.oninput = () => { editing = true; };
form.onsubmit = e => { e.preventDefault(); sync(true); };
refresh.onclick = () => { editing = false; sync(); };
sync();
setInterval(() => { if (!document.hidden && !editing && !form.contains(document.activeElement)) sync(); }, 3000);
