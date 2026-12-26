// All options and item references come from the same catalog groups used on save.
window.renderStartingGear = function renderStartingGear(data, settings, onChange) {
  const root = document.getElementById("equipmentChoices");
  const summary = document.getElementById("equipmentSummary");
  const alternate = document.getElementById("equipmentGoldAlt");
  root.replaceChildren();
  summary.replaceChildren();
  alternate.replaceChildren();
  const element = (tag, css, text) => {
    const el = document.createElement(tag);
    if (css) el.className = css;
    if (text) el.textContent = text;
    return el;
  };
  const rows = new Map(settings.choices.map(r => [r.groupIndex, { ...r, picks: [...(r.picks || [])] }]));
  const meter = element("progress");
  meter.setAttribute("aria-label", "Starting items selected");
  const count = element("strong");
  count.setAttribute("role", "status");
  const next = element("button", "", "Next item");
  next.type = "button";
  next.onclick = () => [...root.querySelectorAll("[data-gear-slot]")].find(node => !node.value)?.focus();
  const budget = element("div", "choice-budget");
  budget.append(count, meter, next);
  const recap = element("details", "gear-summary");
  const heading = element("summary");
  const contents = element("div");
  recap.append(heading, contents);
  summary.append(budget, recap);
  const gold = element("input");
  gold.type = "checkbox";
  gold.checked = !!data.gold && settings.startingGold;
  if (data.gold && !settings.resume) {
    const label = element("label", "equip-gold-alt");
    label.append(gold, " Roll " + data.gold.label + " when saved in place of all class and background equipment");
    alternate.append(label);
    gold.onchange = update;
  }
  function update() {
    const active = [...root.querySelectorAll("[data-gear-slot]")];
    const filled = active.filter(s => s.value).length;
    budget.hidden = gold.checked || !active.length;
    root.hidden = gold.checked;
    meter.max = active.length || 1;
    meter.value = filled;
    count.textContent = filled + " / " + active.length + " chosen · " + (active.length - filled) + " left";
    budget.dataset.complete = filled === active.length;
    next.hidden = filled === active.length;
    const parts = [];
    if (gold.checked) parts.push("Starting wealth · " + data.gold.label + " · rolled once on save");
    else {
      for (const group of data.choices) {
        const row = rows.get(group.groupIndex);
        const option = group.options.find(o => o.key === row.choiceKey);
        for (const item of option.items) {
          if (item.types) continue;
          parts.push(item.name + (item.quantity > 1 ? " ×" + item.quantity : "") +
            (item.coins && item.data ? " with " + item.coins / 100 + " gp" : ""));
        }
      }
      for (const el of active) if (el.value) parts.push(el.value.split("|")[0]);
    }
    recap.hidden = !parts.length;
    heading.textContent = gold.checked ? "Starting wealth" : "Your starting gear";
    contents.textContent = parts.join(" · ");
    onChange([...rows.values()], gold.checked);
  }
  function description(parent, item, label) {
    window.showReferences(parent, [{ type: "item", refs: [item] }], { equipment: true, label });
  }
  function pick(parent, slot, row) {
    const field = element("div");
    const label = element("label", "gear-pick", slot.name);
    const select = element("select");
    select.dataset.gearSlot = slot.slot;
    select.add(new Option("Choose an item", ""));
    const choices = slot.matching ? slot.items.filter(i => settings.training.includes(i.training || i.name.toLowerCase())) : slot.items;
    if (!choices.length) select.options[0].textContent = "Pick matching training in step 5";
    for (const item of choices) {
      const meta = [item.weight != null && item.weight + " lb", item.value != null && item.value / 100 + " gp"].filter(Boolean);
      select.add(new Option([item.name, ...meta].join(" · "), item.name + "|" + item.source));
    }
    select.value = row.picks[slot.slot] || "";
    if (!select.value) select.selectedIndex = choices.length === 1 ? 1 : 0;
    const details = element("div");
    function selectItem() {
      row.picks[slot.slot] = select.value;
      details.replaceChildren();
      if (select.value) description(details, choices[select.selectedIndex - 1], "Item details");
    }
    selectItem();
    select.onchange = () => {
      selectItem();
      update();
    };
    label.append(select);
    field.append(label, details);
    parent.append(field);
  }
  if (settings.resume) {
    root.append(element("p", "gear-summary", "Current inventory, coins, attunement and charges will carry over."));
    for (const slot of settings.pending) {
      const row = rows.get(slot.groupIndex);
      if (!row) continue;
      pick(root, slot, row);
    }
  }
  for (const group of data.choices) {
    const { groupIndex, options, owner, source } = group;
    const current = rows.get(groupIndex);
    const selected = options.find(o => o.key === current?.choiceKey) || options[0];
    const row = current?.choiceKey === selected.key ? current : { groupIndex, choiceKey: selected.key, picks: [] };
    rows.set(groupIndex, row);
    const box = element("fieldset", "equip-group");
    const legend = element("legend", "equip-group-head");
    legend.append(element("span", "equip-group-num", String(groupIndex + 1)),
      element("span", "equip-group-text", owner + " · " + source + (group.isAutomatic ? " · Included" : " · Pick a package")));
    box.append(legend);
    const packages = element("div", "gear-packages");
    box.append(packages);
    const fields = element("div", "gear-picks");
    const panels = new Map();
    const render = option => {
      fields.replaceChildren();
      for (const slot of option.slots) pick(fields, slot, row);
      for (const [choice, panel] of panels) {
        panel.querySelector(".equip-option-card")?.classList.toggle("selected", choice === option);
        panel.querySelectorAll(".gear-category").forEach(entry => entry.hidden = choice === option);
      }
      if (option.slots.length) panels.get(option).append(fields);
      else fields.remove();
    };
    for (const option of options) {
      const panel = element("div", "gear-package");
      panels.set(option, panel);
      packages.append(panel);
      const label = element(group.isAutomatic ? "div" : "label", group.isAutomatic ? "equip-granted-card" : "equip-option-card");
      if (!group.isAutomatic) {
        const radio = element("input");
        radio.type = "radio";
        radio.name = "equip_group_" + groupIndex;
        radio.value = option.key;
        radio.checked = selected === option;
        radio.onchange = () => {
          if (!radio.checked) return;
          row.choiceKey = option.key;
          row.picks = [];
          render(option);
          update();
        };
        label.append(radio);
      }
      const title = group.isAutomatic ? "Included gear" : "Package " + option.key.toUpperCase();
      label.append(element("strong", "", title));
      const weight = option.items.reduce((n, i) => n + (i.data?.weight || 0) * i.quantity, 0);
      if (weight) label.append(element("small", "", "Known weight · " + Number(weight.toFixed(2)) + " lb"));
      const items = element("div", "gear-items");
      items.id = `gear-${groupIndex}-${option.key}`;
      label.querySelector("input")?.setAttribute("aria-describedby", items.id);
      for (const item of option.items) {
        const name = item.name + (item.quantity > 1 ? " ×" + item.quantity : "") +
          (item.coins && item.data ? " with " + item.coins / 100 + " gp" : "");
        if (item.data) description(items, item.data, name);
        else items.append(element("div", item.types ? "gear-entry gear-category" : "gear-entry", name));
      }
      panel.append(label, items);
    }
    render(selected);
    root.append(box);
  }
  if (!settings.resume && !data.choices.length) root.append(element("p", "", "No starting package in this source."));
  update();
};
