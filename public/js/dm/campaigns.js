import { copyField } from "./clipboard.js";

const settings = document.querySelector("#campaign-settings");
if (settings) {
  const fields = [...settings.querySelectorAll("textarea")];
  const message = settings.querySelector("[role=status]");
  function warn(event) {
    event.preventDefault();
    event.returnValue = "";
  }
  settings.oninput = () => {
    const dirty = fields.some(field => field.value !== field.defaultValue);
    if (dirty) window.addEventListener("beforeunload", warn);
    else window.removeEventListener("beforeunload", warn);
    message.textContent = dirty ? "Unsaved changes" : "";
  };
  settings.onsubmit = () => window.removeEventListener("beforeunload", warn);
}

const start = document.querySelector("#start-campaign");
if (start) {
  const panel = document.querySelector("#new-campaign");
  const close = document.querySelector("#cancel-campaign");
  const name = panel.querySelector("[name=name]");
  function expand(open) {
    panel.hidden = !open;
    start.setAttribute("aria-expanded", String(open));
  }
  expand(!panel.classList.contains("collapsed") || panel.matches(":target"));
  panel.classList.remove("collapsed");
  close.hidden = false;
  start.onclick = event => {
    event.preventDefault();
    expand(true);
    name.focus();
  };
  close.onclick = () => {
    expand(false);
    start.focus();
  };
  panel.onkeydown = event => {
    if (event.key === "Escape") close.click();
  };
}

const filter = document.querySelector("#campaign-filter");
if (filter) {
  const campaigns = Array.from(document.querySelectorAll(".campaign-row"), row => ({
    row, name: row.querySelector("h3").textContent.toLowerCase(),
  }));
  filter.parentElement.hidden = false;
  filter.oninput = () => {
    const query = filter.value.trim().toLowerCase();
    let count = 0;
    for (const { row, name } of campaigns) {
      row.hidden = !name.includes(query);
      if (!row.hidden) count++;
    }
    document.querySelector("#campaign-count").textContent = query ? count + " of " + campaigns.length : count + " campaigns";
    document.querySelector("#no-matches").hidden = count > 0;
  };
  filter.oninput();
}

for (const button of document.querySelectorAll("[data-copy]")) {
  const field = document.getElementById(button.dataset.copy);
  const status = document.querySelector("#copy-status");
  field.onclick = () => field.select();
  button.hidden = false;
  let reset;
  button.onclick = async () => {
    clearTimeout(reset);
    status.textContent = "";
    if (!await copyField(field)) {
      status.textContent = "Text selected. Use Copy on your device.";
      return;
    }
    button.textContent = "Copied";
    status.textContent = field.labels[0].textContent + " copied.";
    reset = setTimeout(() => { button.textContent = "Copy"; }, 2000);
  };
}
