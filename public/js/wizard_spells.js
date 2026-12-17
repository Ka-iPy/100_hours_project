// The primary class row is a temporary view, so keep the selection arrays
// stable across spellbook tabs, searches and review.
function wizardSelections(row = {}) {
  return Object.fromEntries(["preparedSpells","masteredSpells","signatureSpells"].map(key => [key, row[key] || []]));
}

function wizardPicker(row, context, added) {
  const panel = document.getElementById("wizard-preparations");
  panel.replaceChildren();
  panel.hidden = row.name !== "Wizard" || !context;
  if (panel.hidden) return;
  const details = context.wizard;
  const normal = row.selectedSpells;
  const all = [...Object.values(context.spellList).flat(), ...(details?.extra || [])];
  const same = (a,b) => a.name === b.name && a.source === b.source;
  const known = [...normal, ...(details?.extra || [])].map(s => all.find(o => same(s,o))).filter(Boolean);
  const revised = row.source === "XPHB";
  const max = details?.max ?? context.numPrepared;
  const selected = (picks, spell) => picks.some(s => same(s, spell));
  const ref = ({ name, source }) => ({ name, source });
  const keep = (picks, eligible) => picks.splice(0, picks.length, ...picks.filter(eligible));
  const canMaster = s => row.level >= 18 && [1,2].includes(s.level) &&
    (!revised || s.time?.some(t => t.unit === "action" && t.number === 1));
  const canSign = s => row.level === 20 && s.level === 3;
  const { preparedSpells, masteredSpells, signatureSpells } = row;
  keep(masteredSpells, pick => known.some(s => same(s, pick) && canMaster(s)));
  keep(signatureSpells, pick => known.some(s => same(s, pick) && canSign(s)));
  const fixed = spell => selected(signatureSpells,spell) || revised && selected(masteredSpells,spell);
  keep(preparedSpells, pick => known.some(s => same(s, pick) && !fixed(s)));
  if (added && preparedSpells.length < max && !fixed(added) && !selected(preparedSpells, added))
    preparedSpells.push(ref(added));

  const element = (tag, text = "") => {
    const e = document.createElement(tag);
    e.textContent = text;
    return e;
  };
  const meter = element("progress");
  meter.max = max;
  meter.setAttribute("aria-label", "Prepared Wizard spells");
  panel.append(element("h3", "Wizard preparations"), meter);
  panel.append(element("p", "Prepare spells from your spellbook. Rituals can still be cast from the book. Always-prepared spells use no picks."));
  const budget = element("output");
  budget.setAttribute("aria-live", "polite");
  panel.append(budget);
  const grid = element("div");
  grid.className = "wizard-picks";
  const refresh = () => {
    const left = max - preparedSpells.length;
    budget.textContent = preparedSpells.length + " / " + max + " prepared · " +
      (left >= 0 ? left + " left" : "Remove " + -left) +
      (row.level >= 18 ? " · " + masteredSpells.length + " / 2 mastered" : "") +
      (row.level >= 20 ? " · " + signatureSpells.length + " / 2 signatures" : "");
    meter.value = preparedSpells.length;
    for (const checkbox of grid.querySelectorAll("[data-wizard-choice=prepared]"))
      checkbox.disabled = !checkbox.checked && left <= 0;
  };
  const toggle = (parent, spell, picks, text, group) => {
    const label = element("label");
    const input = element("input");
    input.type = "checkbox";
    input.checked = selected(picks, spell);
    input.dataset.wizardChoice = group;
    input.value = spell.name;
    if (group === "mastered") input.disabled = !input.checked && known.some(s => s.level === spell.level && selected(picks,s));
    else if (group === "signature") input.disabled = !input.checked && picks.length >= 2;
    input.onchange = () => {
      if (input.checked) picks.push(ref(spell));
      else keep(picks, pick => !same(pick,spell));
      if (group === "prepared") return refresh();
      wizardPicker(row, context);
      [...panel.querySelectorAll("[data-wizard-choice]")].find(e => e.dataset.wizardChoice === group && e.value === spell.name)?.focus();
    };
    label.append(input, " " + text);
    parent.append(label);
  };
  if (!known.length) panel.append(element("p", "Add spells below to start preparing them."));
  for (const spell of known) {
    const wrap = element("div");
    const title = spell.name + " · L" + spell.level;
    if (fixed(spell)) wrap.append(element("strong", title + " · Always prepared"));
    else toggle(wrap, spell, preparedSpells, title, "prepared");
    if (canMaster(spell)) toggle(wrap, spell, masteredSpells, "Master level " + spell.level, "mastered");
    if (canSign(spell)) toggle(wrap, spell, signatureSpells, "Signature spell", "signature");
    grid.append(wrap);
  }
  panel.append(grid);
  refresh();
}
