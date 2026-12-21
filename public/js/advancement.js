// The first class owns starting equipment and saves. Each later class has its
// own spell and feature choices. The name sequence records interleaved levels.
function createAdvancement(classes, subclasses, primary, switchBook, inspectClass) {
  const panel = document.getElementById("advancement");
  const tabs = document.getElementById("spell-books");
  const extra = [];
  let order = [];
  let activeBook = 0;
  const rows = () => [primary(), ...extra];
  const dataFor = row => classes.find(c => c.name === row.name && c.source === row.source);
  const available = row => subclasses.filter(s => s.className === row.name && s.classSource === row.source &&
    row.level >= (dataFor(row)?.subclassLevel || 1));

  function sync() {
    const counts = new Map(rows().map(c => [c.name, c.level]));
    order = order.filter(name => {
      if (!counts.get(name)) return false;
      counts.set(name, counts.get(name) - 1);
      return true;
    });
    for (const [name, levels] of counts) {
      for (let n = 0; n < levels; n++) order.push(name);
    }
  }

  function button(label, click) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.onclick = click;
    return el;
  }

  function control(label, input) {
    const el = document.createElement("label");
    el.append(label, input);
    return el;
  }

  function training(c) {
    const req = c.multiclassing?.requirements;
    const fields = c.primaryAbility || req?.or?.flatMap(set => Object.keys(set).map(key => ({ [key]: true }))) || (req ? [req] : []);
    return fields.map(set => Object.keys(set).map(k => k.toUpperCase() + " 13").join(" and ")).join(" or ");
  }

  function render() {
    panel.replaceChildren();
    const first = primary();
    if (!first.name) return;
    const data = dataFor(first);
    if (!data || !training(data)) return;
    sync();
    const total = order.length;
    const header = document.createElement("strong");
    header.id = "level-budget";
    header.textContent = "Level " + total + " / 20 · " + (total > 20 ? "Remove " + (total - 20) + " levels" :
      20 - total + " available");
    header.className = total > 20 ? "over-level" : "";
    const firstInfo = document.createElement("small");
    firstInfo.textContent = first.name + " is your starting class. Multiclass requirement · " + training(data);
    panel.append(header, firstInfo);
    for (const [i, row] of extra.entries()) {
      const group = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = row.name + " · " + row.source + " · " + training(dataFor(row));
      const levels = document.createElement("input");
      levels.type = "number";
      levels.min = 1;
      levels.max = Math.max(1, 20 - total + row.level);
      levels.value = row.level;
      levels.onchange = () => {
        const next = levels.valueAsNumber;
        if (!Number.isInteger(next) || next < 1 || next > 20) return levels.reportValidity();
        row.level = next;
        if (!available(row).some(s => s.name === row.subclass && s.source === row.subclassSource)) {
          delete row.subclass;
          delete row.subclassSource;
        }
        render();
        inspectClass(row);
      };
      group.append(legend, control(row.name + " levels", levels));
      const subs = available(row);
      if (subs.length) {
        const select = document.createElement("select");
        select.add(new Option("Choose later", ""));
        for (const [index, s] of subs.entries()) {
          select.add(new Option(s.name + " · " + s.source, index, false,
            row.subclass === s.name && row.subclassSource === s.source));
        }
        select.onchange = () => {
          const sub = subs[select.value];
          row.subclass = sub?.name;
          row.subclassSource = sub?.source;
          inspectClass(row);
        };
        group.append(control(row.name + " subclass", select));
      }
      group.append(button("Remove " + row.name, () => {
        extra.splice(i, 1);
        activeBook = 0;
        render();
        inspectClass();
      }));
      panel.append(group);
    }
    const add = document.createElement("select");
    add.id = "additional-class";
    add.add(new Option("Choose a class", ""));
    const options = classes.filter(c => c.edition === data.edition && training(c) && !rows().some(r => r.name === c.name));
    for (const [i,c] of options.entries()) add.add(new Option(c.name + " · " + c.source + " · " + training(c), i));
    add.disabled = total >= 20 || !options.length;
    const insert = button("Add class", () => {
      const c = options[add.value];
      if (!c || total >= 20) return;
      extra.push({ name: c.name, source: c.source, level: 1, selectedSpells: [], selectedCantrips: [], variants: [], ...wizardSelections() });
      render();
      inspectClass(extra.at(-1));
      panel.querySelector("fieldset:last-of-type input")?.focus();
    });
    insert.disabled = true;
    add.onchange = () => { insert.disabled = !add.value; };
    panel.append(control("Multiclass", add), insert);
    if (!extra.length) return;
    const sequence = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Level order · " + order.join(" → ");
    sequence.append(summary);
    for (let i = 1; i < order.length; i++) {
      const select = document.createElement("select");
      for (const { name } of rows()) {
        if (order.slice(1).includes(name)) select.add(new Option(name, name, false, order[i] === name));
      }
      select.onchange = () => {
        const selected = select.value;
        let swap = order.indexOf(selected, i + 1);
        if (swap === -1) swap = order.indexOf(selected, 1);
        [order[i], order[swap]] = [order[swap], order[i]];
        render();
        panel.querySelector("details").open = true;
        panel.querySelectorAll("details select")[i - 1].focus();
      };
      sequence.append(control("Level " + (i + 1), select));
    }
    panel.append(sequence);
  }

  function bookTabs() {
    tabs.replaceChildren();
    if (!extra.length) return;
    for (const [i,row] of rows().entries()) {
      const tab = button(row.name + " · " + row.level, () => {
        activeBook = i;
        switchBook();
      });
      tab.setAttribute("aria-pressed", String(activeBook === i));
      tabs.append(tab);
    }
  }

  return {
    render, rows, bookTabs,
    current: () => rows()[activeBook] || primary(),
    selectBook(name) { activeBook = Math.max(0, rows().findIndex(c => c.name === name)); },
    restore(entries, sequence) {
      extra.splice(0, extra.length, ...entries.map(row => ({ ...row, ...wizardSelections(row) })));
      activeBook = 0;
      order = [...sequence];
      render();
    },
    reset() { extra.length = 0; order = []; activeBook = 0; panel.replaceChildren(); },
    payload() {
      if (!extra.length) return {};
      sync();
      return { additionalClasses: extra, levelOrder: [...order] };
    },
  };
}
