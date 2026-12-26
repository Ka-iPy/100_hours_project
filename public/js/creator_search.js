// Match across a group and one of its options, e.g. "expertise stealth".
export function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}+]+/gu, " ").trim();
}

export function searchTerms(query) {
  const words = normalize(query).split(" ").filter(Boolean);
  return { active: words.length > 0, matches: text => words.every(word => text.includes(word)) };
}

export function backgroundText(background, edition, catalog) {
  return normalize([background.name, background.source, edition,
    ...(background.skillProficiencies || []).flatMap(row => [...Object.keys(row), ...(row.choose?.from || [])]),
    ...(background.feats || []).flatMap(row => Object.keys(row)),
    ...(background.entries || []).map(entry => entry.name),
    ...settingRequirements(background, [], catalog).keys()].join(" "));
}

function featByKey(catalog, key) {
  const ref = key.toLowerCase();
  return catalog.find(f => (f.name + "|" + f.source).toLowerCase() === ref);
}

export function proficiencySummary(rows = []) {
  const types = {
    anyArtisansTool: "artisan’s tool", anyMusicalInstrument: "musical instrument",
    anyGamingSet: "gaming set", anyLanguage: "language", anyTool: "tool", any: "skill",
  };
  const title = key => types[key] || key.replace(/(^|\s)\w/g, c => c.toUpperCase());
  return rows.map(row => {
    const parts = Object.keys(row).filter(key => row[key] === true).map(title);
    for (const [key, count] of Object.entries(row)) {
      if (typeof count === "number") parts.push(`Any ${count} ${title(key)}${count === 1 ? "" : "s"}`);
    }
    if (row.choose) parts.push("Choose " + (row.choose.count || 1) + " from " + row.choose.from.map(title).join(", "));
    return parts.join(", ");
  }).join(" or ");
}

// Keep the searchable benefits visible in the card's two-line preview.
export function backgroundSummary(background, catalog) {
  const skills = proficiencySummary(background.skillProficiencies);
  const feats = (background.feats || []).flatMap(row =>
    Object.keys(row).filter(key => row[key] === true).map(key => featByKey(catalog, key)?.name).filter(Boolean));
  const feature = background.entries?.find(e => e.name?.startsWith("Feature: "))?.name.slice(9);
  return [skills, feats.join(" or ") || feature].filter(Boolean).join(" · ");
}

// A background can require a setting directly or through its fixed feat.
// A feat picker with multiple alternatives has no requirement until chosen.
export function settingRequirements(background, feats, catalog) {
  const required = new Map();
  const check = item => {
    const paths = item?.prerequisite;
    if (!paths?.length || !paths.every(p => p.campaign?.length)) return;
    for (const path of paths) for (const setting of path.campaign) {
      if (!required.has(setting)) required.set(setting, new Set());
      required.get(setting).add(item.name);
    }
  };
  check(background);
  if (background?.feats?.length === 1) {
    for (const [key, fixed] of Object.entries(background.feats[0])) {
      if (fixed === true) check(featByKey(catalog, key));
    }
  }
  for (const feat of feats) check(feat);
  return required;
}

export function bindSearch(id, filter) {
  const input = document.getElementById(id);
  const output = input.parentElement.querySelector("output");
  let clear = input.parentElement.querySelector(".clear-filter");
  if (!clear) {
    clear = document.createElement("button");
    clear.type = "button";
    clear.className = "clear-filter";
    clear.textContent = "Clear";
    clear.setAttribute("aria-label", "Clear search");
    input.after(clear);
  }
  const apply = () => {
    const query = searchTerms(input.value);
    const { shown, total, label } = filter(query);
    clear.hidden = !input.value;
    output.textContent = !query.active ? "" : !shown ? "No matches" : label || shown + " of " + total;
  };
  clear.onclick = () => {
    input.value = "";
    apply();
    input.focus({ preventScroll: true });
  };
  input.oninput = apply;
  input.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === "Enter") event.preventDefault();
    if (event.key === "Escape") {
      event.preventDefault();
      clear.click();
    }
  };
  apply();
}

// Opening a matching section should not change which sections the player
// left open when the search is cleared.
export function filterSection(section, active, matches) {
  if (active && section.dataset.wasOpen === undefined) section.dataset.wasOpen = String(section.open);
  if (active) section.open = matches;
  else if (section.dataset.wasOpen !== undefined) {
    section.open = section.dataset.wasOpen === "true";
    delete section.dataset.wasOpen;
  }
  section.hidden = !matches;
}

// Include the character's automatic grants and explain why a feat is
// unavailable, without counting either as a pick or changing the preview.
function featureNotes(container, grants, locked) {
  const notes = grants.map(({ name, source, book, level, description }) => {
    const origin = [source !== name && source, book, level && "Level " + level].filter(Boolean).join(" · ");
    return { name, origin, description, key: normalize(name + " " + origin) };
  });
  for (const feat of locked) notes.push({ ...feat, key: normalize(feat.name + " level " + feat.level) });
  function render({ name, origin, description, level, reason }) {
    if (reason) {
      const entry = document.createElement("p");
      entry.className = "unavailable";
      entry.textContent = name + " · Unavailable at level " + level + " · " + reason;
      return entry;
    }
    const entry = document.createElement("details");
    entry.className = "choice-group";
    const summary = document.createElement("summary");
    const hint = document.createElement("small");
    hint.textContent = "Granted · " + origin;
    summary.append(name, hint);
    const text = document.createElement("p");
    text.className = "choice-description";
    text.textContent = window.Tags ? window.Tags.stripTags(description || "") : description;
    entry.append(summary, text);
    return entry;
  }
  return query => {
    const hits = query.active ? notes.filter(item => query.matches(item.key)) : [];
    container.replaceChildren(...hits.map(item => item.entry ??= render(item)));
    return hits.length;
  };
}

// Options share the same order across every select in a multi-pick group.
// Preserve the placeholder and any current selections, even when they don't
// match. Return only actual matches for the direct pick buttons.
export function filterOptions(row, query) {
  const all = query.matches(row.heading);
  const matches = [];
  if (!all) {
    for (let i = 1; i < row.options.length; i++) {
      if (query.matches(row.options[i])) matches.push(i);
    }
  }
  row.group.hidden = !all && !matches.length;
  if (!row.group.hidden && (!all || row.filtered)) {
    const visible = new Set(matches);
    for (const select of row.selects) {
      for (let i = 1; i < select.options.length; i++) {
        const option = select.options[i];
        const hide = !all && !option.selected && !visible.has(i);
        if (option.hidden !== hide) option.hidden = hide;
      }
    }
    row.filtered = !all;
  }
  return matches;
}

export function bindFeatures(input, rows, variants, notes, { grantedFeatures, locked }) {
  const filterNotes = featureNotes(notes, grantedFeatures, locked);
  const step = input.closest(".wizard-step-panel");
  const body = input.closest(".creator-main-body");
  input.parentElement.hidden = !(rows.length || variants.length || grantedFeatures.length || locked.length);
  if (input.parentElement.hidden) input.value = "";
  let lastValue = input.value;
  // Cache searchable text once per preview. Never rebuild a select or drop
  // a selection when filtering, including incomplete multi-pick groups.
  for (const row of rows) {
    const select = row.selects[0];
    row.heading = normalize([row.category, row.featureName, row.source, row.book, row.level && "level " + row.level].join(" "));
    row.options = select ? Array.from(select.options, option => normalize(row.heading + " " + option.text)) : [];
  }
  bindSearch(input.id, query => {
    step.classList.toggle("filtering-features", query.active);
    if (input.value !== lastValue) body.scrollTop = 0;
    lastValue = input.value;
    let shown = 0;
    for (const row of rows) {
      const matches = filterOptions(row, query);
      if (row.group.hidden) continue;
      shown++;
      row.matches.replaceChildren();
      // Offer a short list of direct picks as well as the filtered dropdowns.
      for (const index of matches.slice(0, 5)) {
        const option = row.selects[0].options[index];
        const target = row.selects.find(s => !s.value && !s.options[index].disabled) ||
          (row.selects.length === 1 && !option.disabled && !option.selected ? row.selects[0] : null);
        const pick = document.createElement("button");
        pick.type = "button";
        pick.textContent = option.text;
        pick.disabled = !target;
        pick.onclick = () => {
          target.value = option.value;
          target.dispatchEvent(new Event("change", { bubbles: true }));
        };
        row.matches.append(pick);
      }
    }
    for (const { panel, entries } of variants) {
      let matches = false;
      for (const { label, description, text } of entries) {
        const show = query.matches(text);
        label.hidden = description.hidden = !show;
        if (show) matches = true;
      }
      filterSection(panel, query.active, matches);
      if (matches) shown++;
    }
    shown += filterNotes(query);
    return { shown, label: shown === 1 ? "1 result" : shown + " results" };
  });
}
