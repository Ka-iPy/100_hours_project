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
export function featRequirements(paths = []) {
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
      if (path[key]) parts.push(path[key].map(item => item.name).join(" or ") + " " + key);
    }
    for (const feat of path.feat || []) {
      const [name, , display] = feat.split("|");
      parts.push((display || name) + " feat");
    }
    parts.push(...(path.feature || []), path.other, path.otherSummary?.entry);
    for (const proficiency of path.proficiency || []) {
      for (const [kind, value] of Object.entries(proficiency)) parts.push(value + " " + kind + " proficiency");
    }
    return parts.filter(Boolean).join(", ");
  }).filter(Boolean).join(" or ");
}
