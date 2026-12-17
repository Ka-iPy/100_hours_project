// The server supplies the rules for the current class and level. Recount
// from the complete selection, including spells hidden by the search box.
function spellLimits(row, context) {
  const panel = document.getElementById("spell-limits");
  const limits = [...(context.limits || []), ...(context.wizard?.limits || []).map(limit => ({
    ...limit, label: "Level " + limit.tier + " or higher",
  }))];
  const spells = row.selectedSpells;
  const cantrips = row.selectedCantrips;
  const names = new Set([...spells, ...cantrips].map(s => s.name));
  const counts = (rule, spell) => rule.tier ? spell.level >= rule.tier : rule.names.includes(spell.name);
  panel.replaceChildren();
  panel.hidden = !limits.length;
  for (const rule of limits) {
    const picks = rule.field === "all" ? [...spells, ...cantrips] : row[rule.field];
    const used = rule.retained ? rule.retained.filter(n => !picks.some(s => n === s.name)).length :
      spells.filter(s => counts(rule, s)).length;
    const badge = document.createElement("span");
    badge.className = "spell-limit";
    const left = rule.count - used;
    badge.textContent = rule.label + " · " + used + " / " + rule.count + " · " +
      (left < 0 ? -left + " over" : left + " left");
    badge.dataset.state = left < 0 ? "invalid" : left ? "open" : "full";
    panel.append(badge);
    rule.full = left <= 0;
  }
  return (card, spell, cantrip) => {
    const picked = names.has(spell.name);
    let reason = "";
    if (!picked && (cantrip ? cantrips.length >= context.maxCantrips : spells.length >= context.maxSpells))
      reason = "All choices used. Remove a selection first.";
    for (const rule of limits) {
      if (!rule.full) continue;
      if (rule.retained) {
        if (picked && rule.retained.includes(spell.name)) reason = rule.label + " · no replacements left";
      } else if (!picked && !cantrip && counts(rule, spell)) reason = rule.label + " · limit reached";
    }
    if (!reason) return;
    card.disabled = true;
    card.title = reason;
    const note = document.createElement("span");
    note.className = "spell-limit-note";
    note.textContent = reason;
    card.append(note);
  };
}
