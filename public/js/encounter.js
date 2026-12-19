(() => {
  const panel = document.getElementById("encounter");
  if (!panel) return;
  const actors = JSON.parse(panel.dataset.actors);
  const targetPanel = document.getElementById("cast-targets");
  const filter = document.getElementById("creature-filter");
  const stateKey = "encounter:" + location.pathname;
  if (filter) {
    const select = document.getElementById("creature-select");
    const choices = [...select.options];
    filter.addEventListener("input", () => {
      const words = filter.value.toLowerCase().trim().split(/\s+/);
      select.replaceChildren(...choices.filter(o => words.every(word => o.text.toLowerCase().includes(word))));
      panel.querySelector("[data-op=add]").disabled = !select.options.length || actors.length >= 32;
    });
  }
  for (const picker of document.querySelectorAll(".mastery-picker")) {
    const save = picker.querySelector("button");
    if (!save) continue;
    const update = () => {
      const left = Number(picker.dataset.count) - picker.querySelectorAll("input:checked").length;
      picker.querySelector("output").textContent = left < 0 ? "Remove " + -left : left + " remaining";
      save.disabled = left !== 0;
    };
    update();
    picker.addEventListener("change", update);
  }

  for (const picker of document.querySelectorAll("[data-maneuvers]")) {
    const scope = picker.closest("[data-scope]") || picker;
    const choice = scope.querySelector(picker.dataset.maneuvers === "reaction" ? "[data-param=reaction]" : "[data-param=maneuver]");
    const update = () => {
      const name = choice.value;
      for (const label of picker.querySelectorAll("[data-when],[data-die],[data-attack-number]")) {
        label.hidden = !name || !!label.dataset.when && !label.dataset.when.split("|").includes(name);
        for (const field of label.querySelectorAll("[data-param]")) field.disabled = label.hidden;
      }
      const id = scope.querySelector("[data-param=target]")?.value;
      for (const select of picker.querySelectorAll("select")) {
        for (const option of select.querySelectorAll("[data-owner]")) {
          option.hidden = option.disabled = !!id && option.dataset.owner !== id;
        }
        if (select.selectedOptions[0]?.disabled || select.selectedIndex < 0)
          select.selectedIndex = [...select.options].findIndex(o => !o.disabled);
      }
    };
    scope.addEventListener("change", update);
    update();
  }
  function readFields(scope) {
    const fields = {};
    if (!scope) return fields;
    for (const field of scope.querySelectorAll("[data-param]")) {
      if (field.disabled) continue;
      const key = field.dataset.param;
      if (key === "heldItem") fields[key] = field.value;
      else if (key === "maneuverAt") fields[key] = field.valueAsNumber - 1;
      else if (field.type === "checkbox") fields[key] = field.checked;
      else if (field.type === "number" || ["cover","action","plan","index","repel","counterIndex","allyAttack","maneuverFeet"].includes(key)) fields[key] = field.value === "" ? null : Number(field.value);
      else if (field.value) fields[key] = field.value;
    }
    for (const el of scope.querySelectorAll("[data-list]")) {
      const entries = fields[el.dataset.list] ??= [];
      if (el.checked || el.tagName === "SELECT" && el.value) entries.push(el.value);
    }
    for (const el of scope.querySelectorAll("[data-point]")) {
      const point = fields[el.dataset.point] ??= {};
      point[el.dataset.axis] = el.valueAsNumber;
    }
    return fields;
  }

  function board(button) {
    const op = button.dataset.op;
    const fields = { op, actor: button.closest("[data-actor]")?.dataset.actor, ...readFields(button.closest("[data-scope]")) };
    if (button.hasAttribute("data-bonus")) fields.bonus = true;
    if (button.dataset.creature) {
      fields.creature = true;
      fields.rustItems = {};
      for (const input of button.closest("[data-scope]").querySelectorAll("[data-rust-index]"))
        if (input.value) fields.rustItems[input.dataset.rustIndex] = input.value;
      if (fields.moreTargets) {
        fields.targets = [fields.target];
        for (const id of fields.moreTargets)
          fields.targets.push(id === "same" ? fields.target : id === "previous" ? fields.targets.at(-1) : id);
        delete fields.moreTargets;
      }
    }
    if (op === "hide" && button.closest("[data-scope]")?.querySelector("[data-ambush]")?.checked) fields.maneuver = "Ambush";
    if (op === "add") fields.source = document.getElementById("creature-select").selectedOptions[0]?.dataset.source;
    if (op === "begin") fields.initiative = Object.fromEntries([...panel.querySelectorAll("[data-initiative]")]
      .filter(el => el.value).map(el => [el.dataset.initiative, el.valueAsNumber]));
    return fields;
  }

  const element = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  function position(parent, key, text, x) {
    const wrap = element("div", text, "rule-line");
    for (const axis of ["x","y","z"]) {
      const label = element("label", axis.toUpperCase() + " ", "board-coordinate");
      const input = element("input");
      Object.assign(input, { type: "number", step: "5", min: "-10000", max: "10000", value: axis === "x" ? x : 0 });
      input.dataset.axis = axis;
      input.dataset.point = key;
      label.append(input);
      wrap.append(label);
    }
    parent.append(wrap);
  }
  function select(parent, text, options) {
    const label = element("label", text + " ");
    const field = element("select");
    for (const option of options) field.add(option);
    label.append(field);
    parent.append(label);
    return field;
  }
  for (const picker of panel.querySelectorAll("select[data-power]")) {
    const scope = picker.closest("[data-scope]");
    const wrap = scope.querySelector("[data-power-options]");
    if (!wrap) continue;
    const owner = picker.closest("[data-actor]").dataset.actor;
    const target = scope.querySelector("[data-param=target]");
    const update = () => {
      target.onchange = null;
      wrap.replaceChildren();
      const selected = picker.selectedOptions[0];
      const area = JSON.parse(selected?.dataset.area || "null");
      const plans = JSON.parse(selected?.dataset.plans || "[]");
      if (plans.length) {
        const plan = select(wrap,"Multiattack",plans.map((p,i) => new Option(p.label,i)));
        plan.disabled = plans.length === 1;
        plan.dataset.param = "plan";
        const hits = element("div",null,"rule-line");
        wrap.append(hits);
        const refresh = () => {
          hits.replaceChildren();
          const p = plans[plan.selectedIndex];
          if (p.follow) hits.append("The last attack requires a hit against the same target.");
          if (p.follow && p.sequence.length === 2) return;
          for (let i = 1; i < p.sequence.length; i++) {
            if (p.follow && i === p.sequence.length-1) {
              const previous = element("input");
              previous.type = "checkbox";
              previous.hidden = previous.checked = true;
              previous.dataset.list = "moreTargets";
              previous.value = "previous";
              hits.append(previous);
              continue;
            }
            const list = [new Option("Same as first","same"),...[...target.options].map(o => new Option(o.textContent,o.value))];
            select(hits,(p.die ? "Possible hit " : "Target ") + (i+1),list).dataset.list = "moreTargets";
          }
        };
        plan.addEventListener("change",refresh);
        refresh();
      }
      if (selected?.dataset.rust === "true") {
        const indexes = plans.length ? [1,2] : [0];
        for (const i of indexes) {
          const id = i && wrap.querySelectorAll("[data-list=moreTargets]")[i-1];
          const field = select(wrap,"Metal item · target " + (i+1),[]);
          field.dataset.rustIndex = i;
          const options = () => {
            const owner = actors.find(a => a.id === (!id || id.value === "same" ? target.value : id.value));
            const items = owner?.metal || [];
            field.replaceChildren(...items.map(item => new Option(item.name + (item.penalty ? " · −" + item.penalty : ""),item.key)));
            if (!items.length) field.add(new Option("No eligible metal items",""));
          };
          if (id) id.addEventListener("change",options);
          const previous = target.onchange;
          target.onchange = () => { previous?.(); options(); };
          options();
        }
      }
      if (!area) return;
      const direction = ["cone","line"].includes(area.type);
      const label = [area.size + " ft " + area.type, area.width && area.width + " ft wide",
        area.range && "range " + area.range + " ft", area.hostile ? "Enemies only" : area.choose ? "" : "All creatures in the area"];
      wrap.append(element("p", label.filter(Boolean).join(" · ")));
      if (direction || !area.self) {
        const choose = select(wrap, direction ? "Aim" : "Center", [
          new Option(direction ? "Toward target" : "On target", "target"), new Option("Grid coordinates","point")]);
        const field = element("div");
        wrap.append(field);
        choose.addEventListener("change", () => {
          field.replaceChildren();
          if (choose.value !== "point") return;
          position(field, direction ? "aim" : "point", "Grid point", 5);
          const at = actors.find(a => a.id === target.value).position;
          for (const el of field.querySelectorAll("[data-axis]")) el.value = at[el.dataset.axis];
        });
      }
      if (area.choose) boxes(wrap,"chosen","Affect selected creatures",actors.filter(a => a.id !== owner));
    };
    picker.addEventListener("change",update);
    update();
  }

  function boxes(parent, key, text, list, count) {
    const wrap = element("div", null, "rule-line");
    const hint = element("output");
    wrap.append(element("strong", text), hint);
    for (const a of list) {
      const label = element("label");
      const field = element("input");
      field.type = "checkbox";
      field.dataset.list = key;
      field.value = a.id;
      label.append(field, " " + a.name + " · " + a.distance + " ft");
      wrap.append(label);
    }
    const refresh = () => {
      const chosen = wrap.querySelectorAll("input:checked").length;
      hint.textContent = count != null ? chosen + " / " + count + " selected" : chosen + " selected";
      for (const field of wrap.querySelectorAll("input")) field.disabled = !field.checked && chosen >= count;
    };
    wrap.addEventListener("change", refresh);
    refresh();
    parent.append(wrap);
  }

  function summon(rules) {
    const choices = JSON.parse(targetPanel.dataset.summons);
    const controls = element("div", null, "rule-line");
    const amounts = [1,2,4,8].map(n => new Option((n * rules.cap) + " · CR " + (2 / n) + " or lower", n));
    const count = select(controls, "Summoning option", amounts);
    targetPanel.append(controls);
    const rows = element("div");
    const change = () => {
      rows.replaceChildren();
      const amount = Number(count.value);
      const allowed = choices.filter(o => {
        const [n,d = 1] = o.cr.split("/").map(Number);
        return n / d <= 2 / amount;
      });
      for (let i = 0; i < amount * rules.cap; i++) {
        const row = element("div", null, "rule-line");
        row.dataset.summon = "";
        select(row, "Beast " + (i + 1), allowed.map(a => new Option(a.name + " · CR " + a.cr, a.name))).dataset.param = "name";
        position(row, "position", "", 5 * (1 + i % 8));
        row.querySelector('[data-axis="y"]').value = -5 * (1 + Math.floor(i / 8));
        rows.append(row);
      }
    };
    targetPanel.append(rows);
    count.addEventListener("change", change);
    change();
  }

  function spell(option, index, meta = [], maximum) {
    if (!targetPanel) return;
    targetPanel.replaceChildren();
    const rules = JSON.parse(option.dataset.targets || "[]")[index];
    const maneuver = document.getElementById("cast-maneuver");
    if (maneuver) {
      maneuver.hidden = !rules || rules.kind !== "attack" || rules.name === "Magic Missile";
      const number = maneuver.querySelector("[data-param=maneuverAt]");
      if (number) {
        number.max = (rules?.count || 1) + Number(meta.some(o => o.name === "Twinned Spell"));
        number.value = 1;
      }
      const picker = maneuver.querySelector("[data-param=maneuver]");
      if (picker) {
        picker.value = "";
        picker.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    const self = document.getElementById("cast-self");
    self.checked = false;
    self.closest("label").hidden = !!rules;
    const choices = rules?.choices || JSON.parse(option.dataset.choices);
    document.getElementById("cast-choice-label").hidden = !choices.length;
    document.getElementById("cast-choice").replaceChildren(...choices.map(c => new Option(c)));
    if (!rules) {
      targetPanel.append("No automatic target resolution for this casting. Apply any remaining outcomes at the table.");
      return;
    }
    const distant = meta.find(o => o.name === "Distant Spell");
    if (distant) rules.range = distant.range;
    if (meta.some(o => o.name === "Twinned Spell")) rules.count++;
    if (rules.kind === "self") {
      targetPanel.append("Targets you.");
      self.checked = true;
      return;
    }
    if (rules.kind === "summon") return summon(rules);
    for (const [key, label] of [["agonizing", "Agonizing Blast · add Charisma to damage"],
      ["pull", "Grasp of Hadar · pull on the first hit"], ["lethargy", "Lance of Lethargy · slow on the first hit"]]) {
      if (!rules[key]) continue;
      const control = element("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = key === "agonizing";
      box.dataset.param = key;
      control.append(box, label);
      targetPanel.append(control);
    }
    const { area, range, kind } = rules;
    if (kind === "teleport") return position(targetPanel, "point", "Destination · " + range + " ft", 5);
    if (area) {
      const details = [area.size + " ft " + area.type, area.height && area.height + " ft high", area.width && area.width + " ft wide",
        area.self ? "from you" : "within " + range + " ft"].filter(Boolean);
      targetPanel.append(element("strong", details.join(" · ")));
      if (!area.self) position(targetPanel, "point", "Center", 5);
      if (["cone","line"].includes(area.type) || area.self && area.type === "cube") position(targetPanel, "aim", "Aim toward", 5);
      if (rules.name === "Spirit Guardians") boxes(targetPanel, "exclude", "Protect from the effect", actors.filter(a => a.id !== "self"));
      if (kind === "blast" && targetPanel.dataset.leading === "true")
        boxes(targetPanel, "shareEvasion", "Share Leading Evasion if making the same Dexterity save", actors.filter(a => a.id !== "self" && a.distance <= 5));
      if (!rules.select && kind !== "heal") targetPanel.append(element("p", "The area determines who is affected, including allies."));
    }
    const candidates = actors.filter(a => (area || a.distance <= range) && (a.id === "self" || a.cover !== 99) &&
      (!rules.sight || a.visible) && (!rules.willing || a.willing) && (!rules.type || rules.type === a.type) &&
      (kind !== "mark" || a.id !== "self" && a.hp));
    if (!area || rules.select || kind === "heal") {
      const message = [!area && range + " ft", rules.sight && "visible", rules.willing && "willing", rules.type].filter(Boolean);
      if (message.length) targetPanel.append(element("p", message.join(" · ")));
      if (rules.repeated) {
        const wrap = element("div", null, "rule-grid");
        for (let i = 0; i < rules.count; i++) {
          const options = candidates.map(a => new Option(a.name + " · " + a.distance + " ft", a.id));
          if (i) options.unshift(new Option("Same as first", ""));
          select(wrap, "Hit " + (i + 1) + " of " + rules.count, options).dataset.list = "targets";
        }
        targetPanel.append(wrap);
      } else if (candidates.length) boxes(targetPanel, "targets", "Choose targets", candidates,
        rules.select && kind === "blast" ? candidates.length : rules.count);
      else targetPanel.append(element("p", "No eligible targets at this distance."));
    }
    const affected = rules.name === "Ice Knife" ? actors : candidates;
    if (meta.some(o => o.name === "Careful Spell"))
      boxes(targetPanel, "careful", "Protect affected creatures", affected.filter(a => a.id !== "self"), maximum);
    if (meta.some(o => o.name === "Heightened Spell"))
      select(targetPanel, "Disadvantage on saves", affected.map(a => new Option(a.name, a.id))).dataset.param = "heightened";
    if (rules.repel) {
      for (let i = 0; i < rules.count; i++) {
        const label = "Repelling Blast" + (rules.count > 1 ? " · hit " + (i + 1) : "");
        select(targetPanel, label, [0, 5, 10].map(n => new Option(n ? n + " ft" : "Skip", n))).dataset.list = "repelling";
      }
    }
    if (targetPanel.dataset.project === "true" && ["blast","attack","save"].includes(kind)) {
      const entries = actors.filter(a => a.id !== "self" && a.distance <= 30 && a.visible);
      select(targetPanel, "Projected Ward", [new Option("Skip",""), ...entries.map(a => new Option(a.name, a.id))]).dataset.param = "project";
    }
  }
  function targets() {
    if (!targetPanel) return {};
    const summons = [...targetPanel.querySelectorAll("[data-summon]")];
    if (summons.length) return { summons: summons.map(readFields) };
    const fields = readFields(targetPanel);
    const maneuver = document.getElementById("cast-maneuver");
    if (maneuver && !maneuver.hidden) Object.assign(fields, readFields(maneuver));
    const hits = [...targetPanel.querySelectorAll("select[data-list=targets]")];
    if (fields.repelling) fields.repelling = fields.repelling.map(Number);
    if (hits.length) fields.targets = hits.map(el => el.value || hits[0].value);
    return fields;
  }

  function remember(action) {
    if (!["cast","board","changeMastery"].includes(action.type)) return;
    const id = action.type === "cast" ? "cast-heading" : "encounter";
    try { sessionStorage.setItem(stateKey, id); } catch { /* Browser storage can be disabled. */ }
  }
  window.addEventListener("load", () => {
    try {
      const id = sessionStorage.getItem(stateKey);
      sessionStorage.removeItem(stateKey);
      if (id && location.hash === "#tab-rules") document.getElementById(id)?.scrollIntoView({ block: "start" });
    } catch { /* Scrolling is optional. */ }
  });
  window.encounterUI = { board, remember, spell, targets, readFields };
})();
