(() => {
  const panel = document.getElementById("cast-metamagic");
  if (!panel) return;
  const { limit, maximum, points, adept, free } = JSON.parse(panel.dataset.training);
  const total = points + adept;
  const boxes = panel.querySelector("[data-options]");
  const fields = panel.querySelector("[data-controls]");
  const status = panel.querySelector("output");
  const progress = panel.querySelector("progress");
  const button = document.querySelector("[data-act=cast]");
  let entries = [];
  function list() {
    return entries.filter(e => e.input.checked).map(e => e.row);
  }
  function control(name, text, options) {
    const label = document.createElement("label");
    label.textContent = text + " ";
    const select = document.createElement("select");
    select.name = name;
    select.replaceChildren(...options);
    label.append(select);
    fields.append(label);
    return select;
  }
  function read() {
    if (!list().length) return {};
    const values = { metamagic: list().map(r => r.name) };
    for (const field of fields.querySelectorAll("select")) {
      if (field.value === "") continue;
      values[field.name] = ["empower", "empowerDice", "metamagicAdept"].includes(field.name) ? Number(field.value) : field.value;
    }
    return values;
  }
  function budget() {
    const selection = list();
    const { arcaneApotheosis } = read();
    const count = selection.filter(r => !r.conditional).length;
    const cost = selection.reduce((n, r) => n + (r.name === arcaneApotheosis ? 0 : r.cost), 0);
    const remaining = total - cost;
    progress.max = total || 1;
    progress.value = Math.max(0, remaining);
    status.textContent = [count + " / " + limit + " options", cost + " points reserved",
      remaining < 0 ? -remaining + " more needed" : remaining + " / " + total + " points left",
      adept && (adept + " from Adept")].filter(Boolean).join(" · ");
    button.disabled = remaining < 0;
    for (const { input, row } of entries) {
      input.disabled = !input.checked && !row.conditional && count >= limit;
    }
    const split = fields.querySelector("[name=metamagicAdept]");
    if (split) {
      const prior = split.value;
      split.replaceChildren(new Option("Use Adept points first", ""));
      for (let i = Math.max(0, cost - points); i <= Math.min(adept, cost); i++)
        split.add(new Option(i + " from Adept", i));
      if ([...split.options].some(o => o.value === prior)) split.value = prior;
      split.closest("label").hidden = !cost;
    }
  }
  function controls() {
    const selected = list();
    const previous = read();
    fields.replaceChildren();
    const transmute = selected.find(r => r.name === "Transmuted Spell");
    if (transmute) {
      const from = control("transmuteFrom", "Change damage from", transmute.types.map(t => new Option(t)));
      if (transmute.types.includes(previous.transmuteFrom)) from.value = previous.transmuteFrom;
      const to = control("transmute", "To", []);
      from.onchange = () => to.replaceChildren(...transmute.elements.filter(t => t !== from.value).map(t => new Option(t)));
      from.onchange();
      if (previous.transmute && previous.transmute !== from.value) to.value = previous.transmute;
    }
    if (selected.some(r => r.name === "Empowered Spell")) {
      const count = control("empowerDice", "Reroll up to", Array.from({ length: maximum }, (_, i) =>
        new Option((i + 1) + (i ? " dice" : " die"), i + 1)));
      count.value = previous.empowerDice ?? maximum;
      control("empower", "On the first eligible damage roll",
        [new Option("Below each die’s average", 0), ...Array.from({ length: 12 }, (_, i) =>
          new Option((i + 1) + " or less", i + 1))]).value = previous.empower ?? 0;
    }
    if (free && selected.length) {
      const waiver = control("arcaneApotheosis", "Arcane Apotheosis", [new Option("Save free use", ""),
        ...selected.map(r => new Option("Free · " + r.name, r.name))]);
      if (selected.some(r => r.name === previous.arcaneApotheosis)) waiver.value = previous.arcaneApotheosis;
    }
    if (adept && selected.length) control("metamagicAdept", "Payment", []);
    budget();
    if (previous.metamagicAdept != null) {
      const split = fields.querySelector("[name=metamagicAdept]");
      if (split && [...split.options].some(o => o.value === String(previous.metamagicAdept))) split.value = previous.metamagicAdept;
    }
  }
  const hint = row => {
    switch (row.name) {
      case "Quickened Spell": return "Bonus action";
      case "Extended Spell": return row.rounds + " rounds";
      case "Distant Spell": return row.range + " ft";
      case "Twinned Spell": return row.extraLevel ? "+1 effective level" : "Two creatures";
      case "Seeking Spell": return "Reroll first miss";
      case "Empowered Spell": return "Pay only on reroll";
      case "Careful Spell": return "Protect up to " + maximum;
      case "Heightened Spell": return row.source === "XPHB" ? "All saves by one target" : "First save";
      case "Subtle Spell": return row.source === "XPHB" ? "Keep costly or consumed materials" : "Skip verbal and somatic";
      default: return "Change damage type";
    }
  };
  function show(rows, update) {
    panel.hidden = !rows.length;
    boxes.replaceChildren();
    entries = rows.map(row => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = row.name;
      input.onchange = () => {
        controls();
        update(list(), maximum);
      };
      const description = document.createElement("small");
      description.textContent = hint(row) + " · " + row.source;
      label.append(input, " ", row.name, " · ", row.cost + (row.cost === 1 ? " point" : " points"), description);
      boxes.append(label);
      return { input, row };
    });
    controls();
    update([], maximum);
  }
  fields.addEventListener("change", budget);
  window.metamagicUI = { show, read };
})();
