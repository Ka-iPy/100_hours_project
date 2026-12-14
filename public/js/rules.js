document.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("tab-rules");
  const message = document.getElementById("rule-message");
  if (location.hash === "#tab-rules") window.switchTab("tab-rules");
  const read = id => root.querySelector("#" + id).value;
  const spells = root.querySelector("#cast-spell");
  if (spells) {
    const payment = root.querySelector("#cast-payment");
    spells.onchange = () => {
      const choices = JSON.parse(spells.selectedOptions[0].dataset.choices);
      root.querySelector("#cast-choice-label").hidden = !choices.length;
      root.querySelector("#cast-choice").replaceChildren(...choices.map(name => new Option(name)));
      const forms = JSON.parse(spells.selectedOptions[0].dataset.forms);
      root.querySelector("#cast-form-label").hidden = !forms.length;
      root.querySelector("#cast-form").replaceChildren(...forms.map(name => new Option(name)));
      const costs = JSON.parse(spells.selectedOptions[0].dataset.payments);
      payment.replaceChildren(...costs.map((label, i) => new Option(label, i)));
      if (!costs.length) payment.add(new Option("Prepare spell or recover slots"));
      root.querySelector("[data-act=cast]").disabled = !costs.length;
    };
    spells.onchange();
  }
  let busy = false;
  root.addEventListener("click", async event => {
    const button = event.target.closest("[data-act]");
    if (!button || busy) return;
    const report = text => {
      message.textContent = text;
      message.scrollIntoView({ block: "center" });
    };
    if (document.getElementById("edit-toggle").classList.contains("hidden")) return report("Save or cancel edits first.");
    const { act: type, name, index, level } = button.dataset;
    const action = { type, name };
    if (button.hasAttribute("data-persistent")) action.persistent = true;
    if (index != null) action.index = Number(index);
    if (level) action.level = Number(level);
    if (["createSlot", "convertSlot"].includes(type)) action.level = Number(read("slot-level"));
    if (type === "arcaneRecovery") action.levels = read("recover").split(",").map(Number);
    if (type === "learnForm") {
      action.name = read("learn-form");
      action.replace = root.querySelector("#replace-form")?.value;
    }
    if (type === "start" && name === "Wild Shape") action.form = read("active-form");
    if (type === "secondWind") action.amount = Number(read("wind-roll"));
    if (type === "damage") {
      action.amount = Number(read("damage-amount"));
      action.dexSave = read("damage-save");
      action.reaction = root.querySelector("#damage-reaction")?.value;
      action.rescue = root.querySelector("#damage-rescue")?.value;
      if (action.rescue === "Relentless Rage") action.save = root.querySelector("#rage-save").valueAsNumber;
    }
    if (type === "project") action.amount = Number(read("ward-damage"));
    if (type === "wardSlot") action.level = Number(read("ward-level"));
    if (type === "recover") {
      action.condition = button.dataset.conditionName || undefined;
      action.amount = button.closest(".rule-line").querySelector("input")?.valueAsNumber;
    }
    if (type === "concentration") action.success = button.dataset.success === "yes";
    if (type === "hitDie") action.amount = button.closest(".rule-line").querySelector("input").valueAsNumber;
    if (type === "context") {
      action.fields = { conditions: [...root.querySelectorAll("[data-condition]:checked")].map(el => el.dataset.condition) };
      for (const el of root.querySelectorAll("[data-field]")) {
        action.fields[el.dataset.field] = el.type === "checkbox" ? el.checked : el.type === "number" ? el.valueAsNumber : el.value;
      }
    }
    if (type === "exchange") {
      action.level = Number(read("exchange-level"));
      action.amount = name === "Nature Magician" ? Number(read("exchange-uses")) : 1;
    }
    if (type === "rollTest") action.target = root.querySelector("#test-target").valueAsNumber;
    if (type === "useFeature") action.amount = button.closest(".rule-line").querySelector("input")?.valueAsNumber;
    if (type === "cast") {
      Object.assign(action, { name: spells.value, book: spells.selectedOptions[0].dataset.book,
        payment: Number(read("cast-payment")), choice: read("cast-choice"), form: read("cast-form"), self: root.querySelector("#cast-self").checked });
    }
    if (type === "story") {
      action.campaign = read("story-campaign");
      action.renown = root.querySelector("#story-renown").valueAsNumber;
    }
    if (type === "addItem") {
      action.quantity = Number(read("library-quantity"));
      action.buy = button.hasAttribute("data-buy");
    }
    if (type === "sell") action.quantity = Number(read("sell-" + index));
    if (type === "toolCheck") {
      action.task = Number(read("task-" + index));
      action.skill = read("skill-" + index);
    }
    if (["addItem","rollRule","pinRule","forgetRule"].includes(type)) {
      action.id = root.querySelector("#library-entry").dataset.id;
      action.expression = button.dataset.expression;
      if (button.dataset.table != null) action.table = Number(button.dataset.table);
      action.note = read("library-note");
      action.maximum = Number(read("library-max"));
      action.recharge = read("library-recharge");
      action.choices = [...root.querySelectorAll("#library-choices fieldset")].map(el =>
        [...el.querySelectorAll("input:checked")].map(input => input.value));
    }
    if (type === "override") {
      action.ruleId = read("mod-rule");
      const kind = read("mod-kind");
      const value = read("mod-value").trim();
      Object.assign(action, { kind, name: read("mod-name"), trigger: read("mod-trigger"), scale: read("mod-scale"),
        remaining: Number(read("mod-time")), value: ["dice","resist","immune","vulnerable"].includes(kind) ? value : Number(value) });
    }
    busy = true;
    try {
      const response = await fetch(location.pathname, { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: window.characterRevision, ruleAction: action }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      history.replaceState(null, "", "#tab-rules");
      location.reload();
    } catch (error) {
      report(error.message);
      busy = false;
    }
  });
});
