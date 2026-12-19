document.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("tab-rules");
  const message = document.getElementById("rule-message");
  if (location.hash === "#tab-rules") window.switchTab("tab-rules");
  const read = id => root.querySelector("#" + id).value;
  const spells = root.querySelector("#cast-spell");
  if (spells) {
    const payment = root.querySelector("#cast-payment");
    spells.onchange = () => {
      const repair = root.querySelector("#cast-repair-label");
      if (repair) repair.hidden = spells.value !== "Mending";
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
      const selector = root.querySelector("#cast-material");
      root.querySelector("#cast-requirement-label").hidden = !req.requirement;
      root.querySelector("#cast-requirement-label span").textContent = req.requirement || "";
      root.querySelector("#cast-requirement").checked = false;
      const needs = !!req.ritualGP || !!req.material && !["none", "magic item"].includes(req.source);
      root.querySelector("#cast-material-label").hidden = !needs;
      root.querySelector("#cast-optional-label").hidden = !req.material?.optional || !needs;
      root.querySelector("#cast-optional").checked = false;
      selector.replaceChildren();
      if (req.ritualGP) selector.add(new Option("Buy and consume · " + req.ritualGP + " gp", ""));
      else if (req.source !== "inventory") selector.add(new Option(req.source || "Choose a material", ""));
      for (const e of req.eligible) selector.add(new Option(e.name + " #" + (e.index + 1) +
        (e.value ? " · " + e.value / 100 + " gp" : "") + (req.material?.consumed ? " · consume 1" : ""), e.index));
      if (needs) selector.add(new Option("Provided separately at the table", "external"));
      root.querySelector("#cast-element-label").hidden = !req.elements?.length;
      root.querySelector("#cast-ward-label").hidden = !req.ward;
      payment.onchange = () => {
        const update = (meta = [], maximum) => {
          window.encounterUI?.spell(spells.selectedOptions[0], payment.selectedIndex, meta, maximum);
          const waived = req.waived[payment.selectedIndex];
          const subtle = meta.find(o => o.name === "Subtle Spell");
          const freeMaterial = subtle?.source === "XPHB" && !req.material?.specific;
          const material = needs && !waived && !freeMaterial;
          root.querySelector("#cast-material-label").hidden = !material;
          root.querySelector("#cast-optional-label").hidden = !req.material?.optional || !material;
          root.querySelector("#cast-needs").textContent = [
            meta.some(o => o.name === "Quickened Spell") ? "1 bonus action" : req.time,
            !subtle && req.verbal && "Verbal", !subtle && req.somatic && "Somatic",
            req.self && "Self only", req.intrinsic, req.ritualGP ? "Ritual · " + req.ritualGP + " gp in materials" :
              waived ? "Rune supplies the material" : material && "Material · " + req.material.text,
            ...(subtle?.reasons || waived || req.reasons),
          ].filter(Boolean).join(" · ");
        };
        if (window.metamagicUI) {
          const rows = JSON.parse(spells.selectedOptions[0].dataset.metamagic)[payment.selectedIndex] || [];
          window.metamagicUI.show(rows, update);
        } else update();
        const levels = req.recoveries[payment.selectedIndex] || [];
        root.querySelector("#cast-recover-label").hidden = !levels.length;
        root.querySelector("#cast-recover").replaceChildren(...levels.map(n => new Option("Recover level " + n, n)), new Option("Skip", 0));
      };
      payment.onchange();
      root.querySelector("[data-act=cast]").disabled = !costs.length;
    };
    spells.onchange();
  }
  for (const group of root.querySelectorAll('[data-preparations][data-kind="mastery"]')) {
    const selected = group.querySelector("[data-current-spell]");
    const replacement = group.querySelector("[data-replacement-spell]");
    const update = () => {
      const level = selected.selectedOptions[0]?.dataset.level;
      for (const option of replacement.options) option.disabled = option.dataset.level !== level;
      replacement.selectedIndex = [...replacement.options].findIndex(option => !option.disabled);
      group.querySelector("button").disabled = replacement.selectedIndex === -1;
    };
    selected.onchange = update;
    update();
  }
  for (const group of root.querySelectorAll("[data-study]")) {
    const spell = group.querySelector("[data-study-spell]");
    const scroll = group.querySelector("[data-study-scroll]");
    const access = group.querySelector("[data-study-access]");
    const button = group.querySelector("button");
    const render = () => {
      const { price, minutes, benefits, level } = spell.selectedOptions[0].dataset;
      if (scroll) {
        for (const opt of scroll.options) opt.disabled = !!opt.value && opt.dataset.level !== level;
        if (scroll.selectedOptions[0]?.disabled) scroll.value = "";
      }
      const cost = Number(price) * 100;
      const enough = Number(group.dataset.coins) >= cost;
      const text = [price + " gp", minutes + " min", benefits];
      if (scroll?.value) text.push("Arcana DC " + (10 + Number(level)) + ". Success or failure consumes this scroll.");
      if (!enough) text.push("Insufficient coins");
      group.querySelector("[data-study-terms]").textContent = text.filter(Boolean).join(" · ");
      group.querySelector("[data-study-confirm]").textContent = scroll?.value ? "This scroll contains the selected spell" :
        group.dataset.study === "Quicksmithing" ? "I have the schematic or instruction" : "I have access to the written spell";
      access.checked = false;
      button.disabled = true;
      access.onchange = () => { button.disabled = !enough || !access.checked; };
    };
    spell.onchange = render;
    if (scroll) scroll.onchange = render;
    render();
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
    if (type === "board") Object.assign(action, window.encounterUI.board(button));
    if (type === "artifice" || type === "activateItem") {
      const group = button.closest(".artifice-plan, .rule-line");
      const base = group.querySelector("[data-art-base]");
      const slot = group.querySelector("[data-art-slot]")?.selectedOptions[0];
      action.op = button.dataset.op;
      if (action.op === "return") action.point = JSON.parse(group.querySelector("[data-previous-point]").value);
      if (base) action.base = base.dataset.legacy === "true" ? Number(base.value) : base.value;
      if (slot && ["charge","refuel"].includes(action.op)) {
        action.book = slot.dataset.book;
        action.level = Number(slot.value);
      }
      if (action.op === "make") {
        action.resistance = group.querySelector("[data-art-resist]")?.value;
        action.attune = !!group.querySelector("[data-art-attune]")?.checked;
      }
      if (action.op === "transmute") action.index = Number(group.querySelector("[data-art-item]").value);
    }
    if (type === "transcribe") {
      const group = button.closest("[data-study]");
      const spell = group.querySelector("[data-study-spell]").selectedOptions[0];
      const scroll = group.querySelector("[data-study-scroll]")?.value;
      Object.assign(action, { book: group.dataset.study, name: spell.value, source: spell.dataset.source,
        access: group.querySelector("[data-study-access]").checked, index: scroll ? Number(scroll) : undefined });
    }
    if (type === "studyMastery")
      action.spells = [...root.querySelectorAll("[data-study-mastery]")].map(s => s.value).filter(Boolean);
    if (type === "prepare") {
      const group = button.closest("[data-preparations]");
      Object.assign(action, { book: group.dataset.book, kind: group.dataset.kind,
        remove: group.querySelector("[data-current-spell]").value, add: group.querySelector("[data-replacement-spell]").value });
    }
    if (type === "changeMastery") {
      const picker = button.closest(".mastery-picker");
      action.id = picker.dataset.masteryId;
      action.choices = [...picker.querySelectorAll("input:checked")].map(e => e.value);
    }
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
      for (const key of ["attack","silvered","adamantine","critical"]) action[key] = root.querySelector("#damage-" + key).checked;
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
    if (type === "concentration") {
      action.indomitable = !!root.querySelector("#concentration-indomitable")?.checked;
      action.sharpen = !!root.querySelector("#use-sharpener")?.checked;
      if (button.hasAttribute("data-roll")) action.roll = true;
      else action.success = button.dataset.success === "yes";
    }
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
      Object.assign(action, window.encounterUI?.readFields(root.querySelector("#roll-maneuver")));
      action.target = root.querySelector("#test-target").valueAsNumber;
      action.indomitable = !!root.querySelector("#roll-indomitable")?.checked;
      action.magicalStrength = !!root.querySelector("#magical-strength")?.checked;
      action.deferBonus = !!root.querySelector("#defer-bonus")?.checked;
    }
    if (type === "useFeature") {
      const row = button.closest(".rule-line");
      action.amount = row.querySelector("input")?.valueAsNumber;
      action.pool = row.querySelector("[data-feature-pool]")?.value;
      const points = row.querySelector("[data-adept-points]")?.value;
      if (points) action.restricted = Number(points);
    }
    if (type === "cast") {
      if (spells.value === "Mending" && root.querySelector("#cast-repair")?.value) action.repair = Number(read("cast-repair"));
      if (root.querySelector("#cast-sidekick")) action.sidekickBonus = root.querySelector("#cast-sidekick").checked;
      if (root.querySelector("#cast-requirement").checked) action.requirementMet = true;
      const material = root.querySelector("#cast-material-label").hidden ? "" : read("cast-material");
      if (material === "external") action.materialAvailable = true;
      else if (material) action.materialItemIndex = Number(material);
      action.consumeOptional = root.querySelector("#cast-optional").checked;
      action.useElementMinimum = root.querySelector("#cast-element").checked;
      action.createWard = root.querySelector("#cast-ward").checked;
      action.restoreSlot = Number(read("cast-recover"));
      Object.assign(action, { name: spells.value, source: spells.selectedOptions[0].dataset.source, book: spells.selectedOptions[0].dataset.book,
        payment: Number(read("cast-payment")), choice: read("cast-choice"), form: read("cast-form"), self: root.querySelector("#cast-self").checked });
      Object.assign(action, window.encounterUI?.targets(), window.metamagicUI?.read());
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
      window.encounterUI?.remember(action);
      history.replaceState(null, "", "#tab-rules");
      location.reload();
    } catch (error) {
      report(error.message);
      busy = false;
    }
  });
});
