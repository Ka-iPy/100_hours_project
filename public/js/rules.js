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
      const req = JSON.parse(spells.selectedOptions[0].dataset.requirements);
      const label = [req.time, req.verbal && "Verbal", req.somatic && "Somatic",
        req.material && "Material · " + req.material.text, ...req.reasons].filter(Boolean);
      root.querySelector("#cast-needs").textContent = label.join(" · ");
      const selector = root.querySelector("#cast-material");
      const needs = !!req.material && !["none", "magic item"].includes(req.source);
      root.querySelector("#cast-material-label").hidden = !needs;
      root.querySelector("#cast-optional-label").hidden = !req.material?.optional || !needs;
      root.querySelector("#cast-optional").checked = false;
      selector.replaceChildren();
      if (req.source !== "inventory") selector.add(new Option(req.source || "Choose a material", ""));
      for (const e of req.eligible) selector.add(new Option(e.name + " #" + (e.index + 1) +
        (e.value ? " · " + e.value / 100 + " gp" : "") + (req.material?.consumed ? " · consume 1" : ""), e.index));
      if (needs) selector.add(new Option("Provided separately at the table", "external"));
      root.querySelector("#cast-ward-label").hidden = !req.ward;
      payment.onchange = () => {
        const waived = req.waived[payment.selectedIndex];
        root.querySelector("#cast-material-label").hidden = !needs || !!waived;
        root.querySelector("#cast-optional-label").hidden = !req.material?.optional || !needs || !!waived;
        root.querySelector("#cast-needs").textContent = (waived
          ? [req.time, req.verbal && "Verbal", req.somatic && "Somatic", "Rune supplies the material", ...waived].filter(Boolean)
          : label).join(" · ");
        const levels = req.recoveries[payment.selectedIndex] || [];
        root.querySelector("#cast-recover-label").hidden = !levels.length;
        root.querySelector("#cast-recover").replaceChildren(...levels.map(n => new Option("Recover level " + n, n)), new Option("Skip", 0));
      };
      payment.onchange();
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
    if (type === "inscribe") action.choices = [...root.querySelectorAll("[data-rune]")].filter(el => el.value !== "")
      .map(el => ({ rune: el.dataset.rune, index: Number(el.value) }));
    if (type === "replaceTraining") action.name = read("training-pick");
    if (type === "learnForm") {
      action.name = read("learn-form");
      action.replace = root.querySelector("#replace-form")?.value;
    }
    if (type === "start" && name === "Wild Shape") {
      action.form = read("active-form");
      action.gear = [...root.querySelectorAll("[data-form-gear]")].map(el => ({
        index: Number(el.dataset.formGear), mode: el.value,
      }));
    }
    if (type === "secondWind") action.amount = Number(read("wind-roll"));
    if (type === "death-save") action.periapt = root.querySelector("#life-periapt")?.checked;
    if (type === "heal" || type === "revive") action.amount = Number(read("life-amount"));
    if (type === "revive") action.source = read("revival-source");
    if (type === "damage") {
      action.critical = root.querySelector("#damage-critical").checked;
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
    if (type === "hitDie" || type === "speedyRecovery") {
      const input = button.closest(".rule-line").querySelector("[data-die-roll]");
      if (input.value) action.amount = input.valueAsNumber;
    }
    if (type === "beginRest" || type === "advanceTime") {
      if (root.querySelector("#clock-hour")) action.hour = Number(read("clock-hour"));
      if (type === "advanceTime") action.minutes = Number(button.dataset.finish || read("clock-minutes"));
    }
    if (type === "interruptRest") action.reason = "exertion";
    const rest = type === "advanceTime" && (button.dataset.finish || Number(button.dataset.left) === action.minutes)
      ? button.dataset.rest : type;
    if (rest === "shortRest") {
      const dice = [...root.querySelectorAll("[data-rest-die]")].filter(el => el.valueAsNumber > 0);
      if (dice.length) action.dice = Object.fromEntries(dice.map(el => [el.dataset.restDie, el.valueAsNumber]));
      action.meal = action.ingredients = !!root.querySelector("#rest-meal")?.checked;
      action.song = !!root.querySelector("#rest-song")?.checked;
    }
    if (rest === "longRest" && root.querySelector("#recover-first")) action.order = [read("recover-first")];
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
    if (type === "rollTest") {
      action.target = root.querySelector("#test-target").valueAsNumber;
      action.deferBonus = !!root.querySelector("#defer-bonus")?.checked;
    }
    if (type === "useFeature") action.amount = button.closest(".rule-line").querySelector("input")?.valueAsNumber;
    if (type === "cast") {
      const material = read("cast-material");
      if (material === "external") action.materialAvailable = true;
      else if (material) action.materialItemIndex = Number(material);
      action.consumeOptional = root.querySelector("#cast-optional").checked;
      action.createWard = root.querySelector("#cast-ward").checked;
      action.restoreSlot = Number(read("cast-recover"));
      Object.assign(action, { name: spells.value, book: spells.selectedOptions[0].dataset.book,
        payment: Number(read("cast-payment")), choice: read("cast-choice"), form: read("cast-form"), self: root.querySelector("#cast-self").checked });
    }
    if (type === "story") {
      action.campaign = read("story-campaign");
      action.renown = root.querySelector("#story-renown").valueAsNumber;
    }
    if (type === "addItem") {
      action.quantity = Number(read("library-quantity"));
      action.base = read("library-base");
      action.buy = button.hasAttribute("data-buy");
    }
    if (["store","retrieve","storeCoins","retrieveCoins"].includes(type)) {
      const part = button.closest(".storage-part");
      const field = key => part.querySelector('[data-pack="' + key + '"]');
      action.containerIndex = Number(part.dataset.bag);
      action.section = Number(part.dataset.section);
      if (type === "store") {
        if (!field("item").value) return report("Choose a loose item first.");
        action.index = Number(field("item").value);
        action.quantity = field("count").valueAsNumber;
        action.volume = field("volume")?.valueAsNumber;
      } else if (type === "retrieve") {
        action.contentIndex = Number(button.dataset.row);
        action.quantity = button.closest(".rule-line").querySelector("input").valueAsNumber;
      } else action.coins = { [field("coin").value]: field("amount").valueAsNumber };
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
      action.approval = read("library-approval");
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
      const requestId = crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint32Array(4))].join("-");
      const body = JSON.stringify({ revision: window.characterRevision, ruleAction: action, requestId });
      const submit = () => fetch(location.pathname, { method: "PUT", headers: { "Content-Type": "application/json" }, body });
      // If the response got lost after saving, a retry returns the same event.
      const response = await submit().catch(submit);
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
