// The creator and sheet share a selection model. Roll values, including values
// inside a range, survive preview refreshes and saves.
window.renderCreationTables = function (container, tables, selections, editing, onChange) {
  container.replaceChildren();
  function append(parent, tag, text, className) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  const visible = tables.filter(t => editing || (!t.trait && selections[t.id]?.length));
  container.hidden = !visible.length;
  if (!visible.length) return;
  container.className = 'story-tables';
  const heading = append(container, 'h3', 'Story choices');
  const tally = append(heading, 'span', '');
  function updateCount() {
    const n = tables.reduce((sum, table) => sum + (selections[table.id]?.length || 0), 0);
    tally.textContent = editing ? n + ' picked · optional' : '';
  }
  updateCount();
  for (const table of visible) {
    const { id, name, origin, source, limit, outcomes, roles } = table;
    const group = append(container, 'div', '', 'story-table');
    const title = append(group, 'h4', name);
    append(title, 'small', origin + ' · ' + source);
    const match = roll => outcomes.find(row => roll >= row.low && roll <= row.high);
    const picks = selections[id] || [];
    const describe = () => picks.map(roll => match(roll)?.text).join('\n');
    const slots = [];
    for (let i = 0; i < limit; i++) {
      const label = name + (roles ? ' · ' + roles[i] : limit > 1 ? ' ' + (i + 1) + ' of ' + limit : '');
      if (!editing) {
        if (picks[i] != null) append(group, 'p', (roles ? roles[i] + ' — ' : '') + match(picks[i])?.text);
        continue;
      }
      const row = append(group, 'div', '', 'story-row');
      const select = append(row, 'select', '');
      select.setAttribute('aria-label', label);
      select.add(new Option(roles?.[i] || (limit > 1 ? 'Choose ' + (i + 1) + ' of ' + limit : 'Choose…'), ''));
      for (const entry of outcomes) {
        const range = entry.low === entry.high ? entry.low : entry.low + '–' + entry.high;
        select.add(new Option(range + ' · ' + entry.text, entry.low));
      }
      const button = append(row, 'button', 'Roll ' + table.expression);
      button.type = 'button';
      button.setAttribute('aria-label', button.textContent + ' for ' + label);
      const result = append(row, 'p', '');
      result.setAttribute('aria-live', 'polite');
      slots.push({ row, select, result });
      function choose(value) {
        const previous = describe();
        if (value == null) picks.splice(i, 1);
        else picks[i] = value;
        if (picks.length) selections[id] = picks;
        else delete selections[id];
        onChange?.(table.trait, previous, describe());
        refresh();
        updateCount();
      }
      select.addEventListener('change', () => choose(select.value === '' ? null : Number(select.value)));
      button.addEventListener('click', () => {
        const used = picks.filter((_, index) => index !== i).map(match);
        // Bound rerolls even if the random source repeatedly hits a taken row.
        for (let attempt = 0; attempt < 32; attempt++) {
          let total = table.offset;
          for (let die = 0; die < table.count; die++) total += 1 + Math.floor(Math.random() * table.sides);
          if (!used.includes(match(total))) return choose(total);
        }
        const remaining = outcomes.find(entry => !used.includes(entry));
        if (remaining) choose(remaining.low);
      });
    }
    function refresh() {
      slots.forEach(({ row, select, result }, index) => {
        row.hidden = index > picks.length;
        const selected = match(picks[index]);
        select.value = selected?.low ?? '';
        for (const option of select.options) {
          option.disabled = option.value === '' ? !!roles && index < picks.length - 1 :
            picks.some((roll, j) => index !== j && match(roll)?.low === Number(option.value));
        }
        result.textContent = selected ? (roles ? roles[index] + ' · ' : '') + picks[index] + ' — ' + selected.text : '';
      });
    }
    refresh();
  }
};
