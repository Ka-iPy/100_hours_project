// Parent and heritage grants stack unless the heritage explicitly replaces them.
// Within a single grant the array contains alternatives, not cumulative bonuses.
export function ancestryGrants(parent, child) {
  return [!child?.overwrite?.ability && parent?.ability, child?.ability].filter(Boolean);
}

export function abilityLabels(grant) {
  return [grant].flat().map(option => {
    const labels = [];
    for (const stat of ["str", "dex", "con", "int", "wis", "cha"]) {
      const amount = option[stat];
      if (typeof amount === "number") labels.push(`${stat.toUpperCase()} ${amount > 0 ? "+" : ""}${amount}`);
    }
    const choice = option.choose;
    if (choice?.entry) labels.push(choice.entry);
    else if (choice) {
      const from = choice.weighted?.from || choice.from;
      const weights = choice.weighted?.weights || Array(choice.count || 1).fill(choice.amount || 1);
      const scores = from.map(stat => stat.toUpperCase());
      const restriction = scores.length === 6 ? "" : ` (${scores.join(", ")})`;
      if (weights.length === 1) {
        labels.push(`+${weights[0]} to ${restriction ? scores.join(" or ") : "any score"}`);
      } else if (weights.every(n => n === weights[0])) {
        labels.push(`+${weights[0]} to ${weights.length} different scores${restriction}`);
      } else {
        labels.push(`${weights.map(n => "+" + n).join(" and ")} to different scores${restriction}`);
      }
    }
    if (option.max) labels.push(`Maximum score: ${option.max}`);
    return labels;
  });
}

// Each request writes to its own container, so switching cards cannot replace a newer selection.
export async function showClassFeatures(container, entity, level, variants) {
  const { name, source, className, classSource } = entity;
  const query = new URLSearchParams({ name, source });
  if (className) {
    query.set("className", className);
    query.set("classSource", classSource);
  }
  for (const variant of variants) query.append("variant", variant);
  container.textContent = "Loading features…";
  try {
    const response = await fetch("/api/class-features?" + query);
    if (!response.ok) throw new Error("Feature lookup failed");
    const features = await response.json();
    container.replaceChildren();
    if (!features.length) container.textContent = "No feature descriptions available for this printing.";
    for (const feature of features) {
      const details = document.createElement("details");
      details.open = feature.level <= level;
      const summary = document.createElement("summary");
      const label = document.createElement("small");
      label.textContent = "Level " + feature.level + " · " + feature.source;
      summary.append(feature.name, label);
      const description = document.createElement("p");
      description.textContent = feature.description;
      details.append(summary, description);
      showReferences(details, feature.references);
      container.append(details);
    }
  } catch {
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "rpg-btn rpg-btn-secondary";
    retry.textContent = "Retry";
    retry.onclick = () => showClassFeatures(container, entity, level, variants);
    container.replaceChildren("Couldn’t load features. ", retry);
  }
}

// Each object is one qualifying path. A level can be class-specific.
export function featRequirements(paths = [], categories = { D: "Dragonmark" }) {
  return paths.map(path => {
    const parts = [...(path.campaign || [])];
    if (path.level) {
      const cls = path.level.class?.name;
      parts.push((cls ? cls + " level " : "Level ") + (path.level.level ?? path.level));
    }
    if (path.ability) parts.push(path.ability.map(set =>
      Object.entries(set).map(([stat, score]) => stat.toUpperCase() + " " + score + "+").join(" and ")
    ).join(" or "));
    if (path.spellcasting || path.spellcasting2020 || path.spellcastingFeature) parts.push("Spellcasting");
    for (const key of ["background", "race"]) {
      if (path[key]) parts.push(path[key].map(item =>
        key === "race" && item.displayEntry || [item.subrace, item.name, key].filter(Boolean).join(" ")).join(" or "));
    }
    for (const category of path.featCategory || []) parts.push((categories[category] || category) + " feat");
    for (const category of path.exclusiveFeatCategory || []) parts.push("No other " + (categories[category] || category) + " feat");
    for (const feat of path.feat || []) {
      const [name, , display] = feat.split("|");
      parts.push((display || name) + " feat");
    }
    parts.push(...(path.feature || []), path.other, path.otherSummary?.entry);
    for (const proficiency of path.proficiency || []) {
      for (const [kind, value] of Object.entries(proficiency)) {
        const label = value === "shield" ? value : value + " " + (kind === "weaponGroup" ? "weapon" : kind);
        parts.push(label + " proficiency");
      }
    }
    return parts.filter(Boolean).join(", ");
  }).filter(Boolean).join(" or ");
}

export function showReferences(panel, groups, { equipment = false, label } = {}) {
  if (!groups?.length) return;
  const section = document.createElement(equipment ? 'div' : 'details');
  section.className = 'inspector-references';
  if (!equipment) {
    const title = document.createElement('summary');
    title.textContent = 'Related rules (' + groups.reduce((n, group) => n + group.refs.length, 0) + ')';
    section.append(title);
  }
  for (const { type, refs } of groups) {
    for (const { name, source, hash } of refs) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = label || [equipment && 'Details', name, source].filter(Boolean).join(' · ');
      const text = document.createElement('p');
      details.append(summary, text);
      details.ontoggle = async () => {
        if (!details.open || details.dataset.loaded) return;
        details.dataset.loaded = 'true';
        text.textContent = 'Loading…';
        try {
          const query = new URLSearchParams({ type, name, source: source || '' });
          if (hash) query.set('hash', hash);
          const response = await fetch('/api/lookup?' + query);
          if (!response.ok) throw new Error();
          const row = await response.json();
          const description = Tags.stripTags(row.description || row.detail || row.sourceFull || source);
          const stats = type === 'item' ? [Parser.itemValueToFull(row, { isShortForm: true }),
            Parser.itemWeightToFull(row)].filter(Boolean).join(' · ') : '';
          const meta = [stats, label && source].filter(Boolean).join(' · ');
          text.textContent = [meta, description].filter(Boolean).join('\n');
        } catch {
          delete details.dataset.loaded;
          text.textContent = 'Unable to load this printing. Close and reopen to retry.';
        }
      };
      section.append(details);
    }
  }
  panel.append(section);
}
